// Starlight Prospector — the game loop and the screens.
// One clear job: own the canvas, the clock and the state machine (title,
// playing, paused, won, lost), and hand the world one input frame per tick.
// With ?shot=<name>&seed=<n> in the address it stages one scene instead and
// paints a single frame, for the screenshots.

import { VIEW } from './config.js';
import { attachInput, makeInput, readFrame } from './input.js';
import { drawEnd, drawTitle, drawWorld, makeCamera, screenToWorld, updateCamera } from './render.js';
import { stagedWorld } from './shots.js';
import { EVENT_HARVESTED, EVENT_HIT, EVENT_SCANNED, launch, makeWorld, reset, SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, step, targets } from './world.js';
import { click, fanfare, harvestDone, ping, thrustStart, thrustStop, thud, unlock } from './audio.js';
import { dist } from './world.js';

const STEP = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

if (shotName) {
  // One staged frame, then stop: the screenshot is the game itself, played
  // forward by the real rules from a fresh world.
  const { world, screen } = stagedWorld(shotName, seed);
  const camera = makeCamera();
  // Frame the action: centre the camera on the ship for play scenes. On the
  // cover, slide the frame toward Virelle so a world shares it with the
  // station and the star instead of empty dark.
  const coverDX = shotName === 'cover' ? 300 : 0;
  const coverDY = shotName === 'cover' ? 300 : 0;
  camera.x = world.ship.x - VIEW.width / 2 + coverDX;
  camera.y = world.ship.y - VIEW.height / 2 + coverDY;
  camera.x = Math.max(-120, Math.min(5200 - VIEW.width + 120, camera.x));
  camera.y = Math.max(-120, Math.min(3800 - VIEW.height + 120, camera.y));
  drawWorld(ctx, world, camera);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_WON || screen === SCREEN_LOST) drawEnd(ctx, world);
  window.__shot = { screen, credits: world.credits, timeLeft: world.timeLeft };
  window.__shotReady = true;
  setStatus(`Starlight Prospector, staged shot ${shotName}: ${world.credits} credits.`);
} else {
  const world = makeWorld(seed);
  const camera = makeCamera();
  const input = makeInput();
  attachInput(input, canvas);
  let paused = false;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const f = readFrame(input);

    if (f.confirm && world.screen === SCREEN_TITLE) {
      unlock();
      click();
      launch(world);
    }
    if (f.restart && (world.screen === SCREEN_WON || world.screen === SCREEN_LOST)) {
      reset(world);
      paused = false;
    }
    if (f.pause && world.screen === SCREEN_PLAY) paused = !paused;

    // A click on the map marks a body as the nav target.
    if (f.click && world.screen === SCREEN_PLAY) {
      const w = screenToWorld(camera, f.clickX, f.clickY, canvas);
      let best = null;
      let bestD = Infinity;
      for (const t of targets(world)) {
        const d = dist(w.x, w.y, t.x, t.y);
        if (d < t.radius + 30 && d < bestD) {
          best = t;
          bestD = d;
        }
      }
      if (best) {
        world.nav = { x: best.x, y: best.y, label: best.name };
        click();
      } else {
        world.nav = null;
      }
    }

    if (!paused && world.screen === SCREEN_PLAY) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        const events = step(world, STEP, f);
        if (events & EVENT_SCANNED) {
          ping();
          fanfare();
        }
        if (events & EVENT_HARVESTED) harvestDone();
        if (events & EVENT_HIT) thud();
        acc -= STEP;
        guard += 1;
      }
      if (world.ship.thrusting) thrustStart();
      else thrustStop();
    } else {
      thrustStop();
    }

    updateCamera(camera, world);
    drawWorld(ctx, world, camera, { paused });
    if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
    if (world.screen === SCREEN_WON || world.screen === SCREEN_LOST) drawEnd(ctx, world);

    if (world.screen === SCREEN_PLAY) {
      setStatus(`Starlight Prospector: ${world.credits} credits, fuel ${Math.round(world.ship.fuel)}, hull ${Math.round(world.ship.hull)}, ${Math.round(world.timeLeft)} seconds left.`);
    }
    requestAnimationFrame(frame);
  }

  updateCamera(camera, world);
  requestAnimationFrame(frame);
}
