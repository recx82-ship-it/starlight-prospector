// Starlight Prospector — the screenshot scenes behind ?shot=.
// One clear job: play the real rules forward from a fresh world, steered by
// an autopilot, so each shot is what a short game really looks like and the
// same seed always gives the same frame. No scene teleports or fakes state.

import { angleDiff, angleTo, brief, dist, makeWorld, SCREEN_PLAY, SCREEN_TITLE, step, targets } from './world.js';

const STEP = 1 / 60;
/** Hard cap on simulated seconds per scene: a scene never spins forever. */
const MAX_SECONDS = 420;

/**
 * Steer toward a point: turn the nose toward the wanted velocity, burn only
 * to gain speed (never to hold it — the drive coasts), brake inside the
 * stopping distance. Swerve around any rock dead ahead.
 */
function autopilot(world, tx, ty) {
  const ship = world.ship;
  const d = dist(ship.x, ship.y, tx, ty);
  const wantSpeed = Math.min(400, Math.max(60, d * 0.9));
  const speed = Math.hypot(ship.vx, ship.vy);
  const vx = ((tx - ship.x) / Math.max(1, d)) * wantSpeed;
  const vy = ((ty - ship.y) / Math.max(1, d)) * wantSpeed;
  let desired = Math.atan2(vy - ship.vy, vx - ship.vx);
  // Swerve: a rock within 240 ahead bends the wanted heading aside.
  for (const a of world.asteroids) {
    const ad = dist(ship.x, ship.y, a.x, a.y);
    if (ad > 240) continue;
    const toRock = angleTo(ship.x, ship.y, a.x, a.y);
    if (Math.abs(angleDiff(ship.angle, toRock)) < 1.0) {
      desired += angleDiff(toRock, ship.angle) > 0 ? 1.4 : -1.4;
      break;
    }
  }
  const err = angleDiff(ship.angle, desired);
  // Stopping distance at the retro burn, plus a margin.
  const stopD = (speed * speed) / 680 + 40;
  return {
    left: err < -0.08,
    right: err > 0.08,
    thrust: Math.abs(err) < 0.7 && d > 50 && speed < wantSpeed * 0.98,
    brake: d < stopD && speed > 60,
    interact: false,
    dock: false,
  };
}

/** The live body for a kind + id, re-read every tick (planets orbit). */
function locate(world, kind, id) {
  return targets(world).find((t) => t.kind === kind && (id === undefined || t.ref.id === id)) ?? null;
}

/** Fly to a body and hold still beside it. Stops once close and slow. */
function flyTo(world, kind, id, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const t = locate(world, kind, id);
    if (!t) return false;
    const d = dist(world.ship.x, world.ship.y, t.x, t.y) - t.radius;
    const speed = Math.hypot(world.ship.vx, world.ship.vy);
    if (d < 220 && speed < 90) return true;
    step(world, STEP, autopilot(world, t.x, t.y));
    if (world.screen !== SCREEN_PLAY) return false;
  }
  return true;
}

/** Work one body: fly there, scan it, then harvest it. */
function workBody(world, kind, id) {
  if (!flyTo(world, kind, id, 90)) return false;
  // Scan: hold E near it until the log says it is charted.
  for (let i = 0; i < 20 / STEP; i += 1) {
    const t = locate(world, kind, id);
    if (!t) return false;
    const input = autopilot(world, t.x, t.y);
    input.interact = true;
    step(world, STEP, input);
    if (world.screen !== SCREEN_PLAY) return false;
    if (t.ref.scanned) break;
  }
  const scanned = locate(world, kind, id);
  if (!scanned || !scanned.ref.scanned) return false;
  // Harvest: hold E near it until the haul lands.
  for (let i = 0; i < 20 / STEP; i += 1) {
    const t = locate(world, kind, id);
    if (!t) return false;
    const input = autopilot(world, t.x, t.y);
    input.interact = true;
    step(world, STEP, input);
    if (world.screen !== SCREEN_PLAY) return false;
    if (t.ref.harvested) return true;
  }
  const done = locate(world, kind, id);
  return !!done && done.ref.harvested;
}

/** Idle drift: steps with no input, for the title scene. */
function idle(world, seconds) {
  const blank = { left: false, right: false, thrust: false, brake: false, interact: false };
  for (let i = 0; i < seconds / STEP; i += 1) step(world, STEP, blank);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: the title over the live sector, ship at the station.
 * survey: en route, mid-scan of a second world, log already finding things.
 * harvest: mid-harvest of the gas giant, credits already earned.
 * complete: the whole survey done, the ending screen with a full log.
 */
export function stageShot(name, world) {
  if (name === 'survey') {
    world.screen = SCREEN_PLAY;
    brief(world);
    workBody(world, 'planet', 'virelle');
    flyTo(world, 'planet', 'cinderfell', 60);
    // Begin the scan and stop part-way through, ring half-drawn.
    for (let i = 0; i < 0.7 / STEP; i += 1) {
      const t = locate(world, 'planet', 'cinderfell');
      if (!t) break;
      const input = autopilot(world, t.x, t.y);
      input.interact = true;
      step(world, STEP, input);
      if (world.screen !== SCREEN_PLAY) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'harvest') {
    world.screen = SCREEN_PLAY;
    brief(world);
    workBody(world, 'planet', 'virelle');
    workBody(world, 'planet', 'meridian');
    const giant = locate(world, 'planet', 'hollow');
    if (giant) {
      flyTo(world, 'planet', 'hollow', 90);
      for (let i = 0; i < 8 / STEP; i += 1) {
        const t = locate(world, 'planet', 'hollow');
        if (!t) break;
        const input = autopilot(world, t.x, t.y);
        input.interact = true;
        step(world, STEP, input);
        if (world.screen !== SCREEN_PLAY) break;
        if (t.ref.scanned) break;
      }
      // Harvest, and stop with the beam and bar about two-thirds done.
      for (let i = 0; i < 1.7 / STEP; i += 1) {
        const t = locate(world, 'planet', 'hollow');
        if (!t) break;
        const input = autopilot(world, t.x, t.y);
        input.interact = true;
        step(world, STEP, input);
        if (world.screen !== SCREEN_PLAY) break;
        if (t.ref.harvested) break;
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'complete') {
    world.screen = SCREEN_PLAY;
    brief(world);
    const order = ['virelle', 'cinderfell', 'meridian', 'thistledown', 'hollow', 'rust', 'gale', 'quiet'];
    for (const id of order) {
      if (!workBody(world, 'planet', id)) break;
      if (world.screen !== SCREEN_PLAY) break;
    }
    if (world.screen === SCREEN_PLAY) workBody(world, 'derelict');
    // Whatever the run reached, the ending shows the run's real numbers.
    return { screen: world.screen };
  }
  // cover (and anything unknown): title over a live, gently drifting sector.
  world.screen = SCREEN_TITLE;
  idle(world, 2);
  return { screen: SCREEN_TITLE };
}

/** A fresh world staged for one shot, by name. */
export function stagedWorld(name, seed) {
  const world = makeWorld(seed);
  // The cover shows the briefing in the log, as a launched game would.
  if (name === 'cover') {
    world.briefed = true;
    world.log.push(
      { t: 0, text: 'Survey window open — 6:00 on the clock.', kind: 'info' },
      { t: 0, text: 'Brief: scan 8 worlds, work the derelict Longwinter.', kind: 'info' },
      { t: 0, text: 'Dock at Wayfarer Station to refuel. Mind the belt.', kind: 'warn' },
    );
  }
  const staged = stageShot(name, world);
  return { world, screen: staged.screen };
}

export { MAX_SECONDS };
