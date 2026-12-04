// Starlight Prospector — everything the eye sees.
// One clear job: take a world and paint one frame on the canvas — the sector,
// the ship, the HUD with its resource figures, the discovery log, the minimap
// and the title and ending screens. It never changes the world.

import { DOCK, FUEL, HULL, MISSION_SECONDS, UI, VIEW, WORLD } from './config.js';
import { dist, objectivesDone, planetPos, SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, targets } from './world.js';

const TAU = Math.PI * 2;

/** The camera: where the view's top-left sits in world units. */
export function makeCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, world) {
  const tx = world.ship.x - VIEW.width / 2;
  const ty = world.ship.y - VIEW.height / 2;
  camera.x += (tx - camera.x) * 0.08;
  camera.y += (ty - camera.y) * 0.08;
  camera.x = Math.max(-120, Math.min(WORLD.width - VIEW.width + 120, camera.x));
  camera.y = Math.max(-120, Math.min(WORLD.height - VIEW.height + 120, camera.y));
}

/** Screen pixel → world unit, for clicks on the map. */
export function screenToWorld(camera, sx, sy, canvas) {
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  return { x: camera.x + (sx * scale), y: camera.y + (sy * scale) };
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTime(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Wrap one log line to the panel's width. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.strokeStyle = 'rgba(220,238,247,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = UI.ink;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function drawWorld(ctx, world, camera, opts = {}) {
  const { paused = false } = opts;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);

  // --- Deep space: a vertical wash, then nebulae, then the stars. ---
  const wash = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  wash.addColorStop(0, '#070d1d');
  wash.addColorStop(0.55, '#040814');
  wash.addColorStop(1, '#0a0618');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const n of world.nebulae) {
    const sx = n.x - camera.x;
    const sy = n.y - camera.y;
    if (sx < -n.r || sx > VIEW.width + n.r || sy < -n.r || sy > VIEW.height + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.hue + Math.round(n.a * 255).toString(16).padStart(2, '0'));
    g.addColorStop(1, n.hue + '00');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  for (const s of world.stars) {
    const sx = s.x - camera.x * s.depth;
    const sy = s.y - camera.y * s.depth;
    if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.elapsed * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#cfe8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- The star everything orbits: Ember, an orange dwarf. ---
  const sx = world.cx - camera.x;
  const sy = world.cy - camera.y;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 190);
  glow.addColorStop(0, 'rgba(255, 176, 92, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 122, 40, 0.16)');
  glow.addColorStop(1, 'rgba(255, 122, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 190, sy - 190, 380, 380);
  const starBody = ctx.createRadialGradient(sx - 12, sy - 12, 4, sx, sy, 52);
  starBody.addColorStop(0, '#fff3c4');
  starBody.addColorStop(0.5, '#ffb05c');
  starBody.addColorStop(1, '#e86a1e');
  ctx.fillStyle = starBody;
  ctx.beginPath();
  ctx.arc(sx, sy, 52, 0, TAU);
  ctx.fill();
  ctx.fillStyle = UI.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER', sx, sy + 74);

  // --- Orbit rings, faint, so the map reads at a glance. ---
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.07)';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(sx, sy, p.orbit, 0, TAU);
    ctx.stroke();
  }

  // --- The nav line to a clicked target. ---
  if (world.nav) {
    const nx = world.nav.x - camera.x;
    const ny = world.nav.y - camera.y;
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x - camera.x, world.ship.y - camera.y);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = UI.accent;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const d = Math.round(dist(world.ship.x, world.ship.y, world.nav.x, world.nav.y));
    ctx.fillText(`${world.nav.label} · ${d}u`, nx + 10, ny - 8);
  }

  // --- Planets: a lit disc, bands, craters, a name, a state. ---
  for (const p of world.planets) {
    const pos = planetPos(p, world.elapsed);
    const px = pos.x - camera.x;
    const py = pos.y - camera.y;
    if (px < -p.radius - 140 || px > VIEW.width + p.radius + 140
      || py < -p.radius - 140 || py > VIEW.height + p.radius + 140) continue;
    const body = ctx.createRadialGradient(px - p.radius * 0.35, py - p.radius * 0.35, p.radius * 0.1, px, py, p.radius);
    body.addColorStop(0, p.land);
    body.addColorStop(0.6, p.sea);
    body.addColorStop(1, p.sky);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, py, p.radius, 0, TAU);
    ctx.fill();
    // Surface marks.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const s of p.spots) {
      ctx.beginPath();
      ctx.arc(px + Math.cos(s.a) * s.r, py + Math.sin(s.a) * s.r, s.s, 0, TAU);
      ctx.fill();
    }
    // Atmosphere rim on the lit side.
    ctx.strokeStyle = p.cloud;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, p.radius - 1, -2.4, -0.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.gasGiant) {
      ctx.strokeStyle = 'rgba(247, 227, 176, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, p.radius * 1.45, p.radius * 0.32, -0.35, 0, TAU);
      ctx.stroke();
    }
    // Name and state.
    ctx.textAlign = 'center';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = UI.ink;
    ctx.fillText(p.name.toUpperCase(), px, py - p.radius - 22);
    ctx.font = '12px system-ui, sans-serif';
    if (p.harvested) {
      ctx.fillStyle = UI.green;
      ctx.fillText(`✓ ${p.resource} secured`, px, py - p.radius - 8);
    } else if (p.scanned) {
      ctx.fillStyle = UI.amber;
      ctx.fillText(`${p.resource} · ${p.value} cr`, px, py - p.radius - 8);
    } else {
      ctx.fillStyle = UI.dim;
      ctx.fillText('uncharted', px, py - p.radius - 8);
    }
  }

  // --- The derelict Longwinter: a dark hull with one warm window. ---
  const dl = world.derelict;
  const dx = dl.x - camera.x;
  const dy = dl.y - camera.y;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(dl.rot);
  ctx.fillStyle = '#5a6672';
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 14, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#39434d';
  ctx.fillRect(-30, -20, 60, 6);
  ctx.fillStyle = '#ffc857';
  ctx.beginPath();
  ctx.arc(18, -4, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = UI.ink;
  ctx.fillText('THE LONGWINTER', dx, dy - 52);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = dl.harvested ? UI.green : dl.scanned ? UI.amber : UI.dim;
  ctx.fillText(dl.harvested ? '✓ Derelict Cache secured' : dl.scanned ? 'Derelict Cache · 260 cr' : 'uncharted', dx, dy - 38);

  // --- Wayfarer Station: a slow-spinning ring with docking arms. ---
  const stx = world.station.x - camera.x;
  const sty = world.station.y - camera.y;
  ctx.save();
  ctx.translate(stx, sty);
  ctx.rotate(world.station.rot);
  ctx.strokeStyle = '#9fc4d6';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#6a8a9c';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#cfe8f2';
  ctx.beginPath();
  ctx.arc(stx, sty, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = UI.ink;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAYFARER STATION', stx, sty - 58);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = UI.dim;
  ctx.fillText('dock to refuel', stx, sty - 44);

  // --- Asteroids: tumbling rock. ---
  for (const a of world.asteroids) {
    const ax = a.x - camera.x;
    const ay = a.y - camera.y;
    if (ax < -40 || ax > VIEW.width + 40 || ay < -40 || ay > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6e6258';
    ctx.beginPath();
    a.verts.forEach((v, i) => {
      const vx = Math.cos(v.a) * a.radius * v.d;
      const vy = Math.sin(v.a) * a.radius * v.d;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawShip(ctx, world, camera);

  // --- Scan and harvest rings around the working body. ---
  if (world.scan) {
    const t = world.scan.target;
    const tx = t.x - camera.x;
    const ty = t.y - camera.y;
    ctx.strokeStyle = UI.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, t.radius + 16, -Math.PI / 2, -Math.PI / 2 + TAU * world.scan.progress);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(tx, ty, t.radius + 16, 0, TAU);
    ctx.stroke();
    label(ctx, tx, ty - t.radius - 48, `SCANNING ${t.name.toUpperCase()}…`, UI.accent);
  }
  if (world.harvest) {
    const t = world.harvest.target;
    const tx = t.x - camera.x;
    const ty = t.y - camera.y;
    const shx = world.ship.x - camera.x;
    const shy = world.ship.y - camera.y;
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(shx, shy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(6, 18, 30, 0.8)';
    ctx.fillRect(tx - 70, ty - t.radius - 58, 140, 16);
    ctx.fillStyle = UI.amber;
    ctx.fillRect(tx - 69, ty - t.radius - 57, 138 * world.harvest.progress, 14);
    ctx.strokeStyle = 'rgba(220,238,247,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx - 70.5, ty - t.radius - 58.5, 140, 16);
    label(ctx, tx, ty - t.radius - 82, `HARVESTING ${t.name.toUpperCase()}`, UI.amber);
  }

  drawHud(ctx, world);
  drawLog(ctx, world);
  drawMinimap(ctx, world, camera);
  drawPrompt(ctx, world);

  if (paused) {
    ctx.fillStyle = 'rgba(3, 8, 16, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = UI.ink;
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 6);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = UI.dim;
    ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 24);
  }
}

function label(ctx, x, y, text, color) {
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** The ship: a dart silhouette you know at a glance, flame when it burns. */
function drawShip(ctx, world, camera) {
  const ship = world.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 16 + 5 * Math.sin(world.elapsed * 31) + 3 * Math.sin(world.elapsed * 57);
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-13 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = ship.hitFlash > 0 ? '#ff8a7a' : '#d7e9f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a6a86';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7fe7ff';
  ctx.beginPath();
  ctx.arc(5, 0, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Docking hint ring.
  const dockD = dist(ship.x, ship.y, world.station.x, world.station.y);
  if (dockD < DOCK.range + 90) {
    ctx.strokeStyle = 'rgba(143, 227, 136, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(world.station.x - camera.x, world.station.y - camera.y, DOCK.range + world.station.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** Top bar: credits, fuel, hull, clock, objectives — the resource figures. */
function drawHud(ctx, world) {
  const obj = objectivesDone(world);
  ctx.fillStyle = UI.panel;
  ctx.fillRect(0, 0, VIEW.width, 54);
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(VIEW.width, 54.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = UI.amber;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${world.credits.toLocaleString('en-US')} cr`, 16, 35);
  ctx.fillStyle = UI.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('CREDITS', 16, 48);

  bar(ctx, 190, 14, 170, 16, world.ship.fuel / FUEL.max, '#4fc3e8', `FUEL ${Math.round(world.ship.fuel)}`);
  bar(ctx, 190, 34, 170, 16, world.ship.hull / HULL.max, world.ship.hull > 35 ? '#8fe388' : '#ff6b5e', `HULL ${Math.round(world.ship.hull)}`);

  ctx.textAlign = 'center';
  ctx.fillStyle = world.timeLeft < 60 ? UI.red : UI.ink;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.timeLeft), VIEW.width / 2, 32);
  ctx.fillStyle = UI.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SURVEY WINDOW', VIEW.width / 2, 47);

  ctx.textAlign = 'right';
  ctx.fillStyle = UI.ink;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`Surveyed ${obj.scanned}/9  ·  Hauled ${obj.harvested}/9`, VIEW.width - 16, 26);
  ctx.fillStyle = obj.artifact ? UI.green : UI.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(obj.artifact ? '✦ Vault Relic recovered' : '✦ Vault Relic still out there', VIEW.width - 16, 44);
}

/** Right-hand panel: the log of what was found, newest first. */
function drawLog(ctx, world) {
  const x = VIEW.width - 316;
  const y = 66;
  const w = 300;
  const entries = [...world.log].reverse().slice(0, 6);
  // Measure first: each entry wraps to one or two lines.
  ctx.font = '12.5px system-ui, sans-serif';
  const rows = [];
  for (const e of entries) {
    const lines = wrapText(ctx, e.text, w - 56);
    rows.push({ entry: e, lines });
  }
  const height = 30 + rows.reduce((sum, r) => sum + r.lines.length * 16 + 6, 0);
  ctx.fillStyle = UI.panel;
  ctx.fillRect(x, y, w, height);
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, height);
  ctx.fillStyle = UI.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 19);
  let cy = y + 38;
  for (const { entry, lines } of rows) {
    ctx.fillStyle = entry.kind === 'found' ? UI.green : entry.kind === 'warn' ? UI.amber : UI.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(fmtTime(entry.t), x + 12, cy);
    ctx.fillStyle = entry.kind === 'found' ? '#d8f5d2' : entry.kind === 'warn' ? '#ffe9bd' : UI.ink;
    ctx.font = '12.5px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, x + 48, cy + i * 16);
    });
    cy += lines.length * 16 + 6;
  }
  if (entries.length === 0) {
    ctx.fillStyle = UI.dim;
    ctx.font = '12.5px system-ui, sans-serif';
    ctx.fillText('Nothing found yet — fly to a world.', x + 12, y + 38);
  }
}

/** Bottom-left: the whole sector at a glance, with the ship on it. */
function drawMinimap(ctx, world, camera) {
  const w = 208;
  const h = 152;
  const x = 16;
  const y = VIEW.height - h - 16;
  const kx = w / WORLD.width;
  const ky = h / WORLD.height;
  ctx.fillStyle = UI.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = UI.accent;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 8, y + 15);
  // View rectangle.
  ctx.strokeStyle = 'rgba(220,238,247,0.35)';
  ctx.strokeRect(x + camera.x * kx, y + camera.y * ky, VIEW.width * kx, VIEW.height * ky);
  // Star.
  ctx.fillStyle = '#ffb05c';
  ctx.beginPath();
  ctx.arc(x + world.cx * kx, y + world.cy * ky, 4, 0, TAU);
  ctx.fill();
  // Planets: amber once scanned, green once hauled, dim before.
  for (const p of world.planets) {
    const pos = planetPos(p, world.elapsed);
    ctx.fillStyle = p.harvested ? UI.green : p.scanned ? UI.amber : '#7d99a8';
    ctx.beginPath();
    ctx.arc(x + pos.x * kx, y + pos.y * ky, p.harvested || p.scanned ? 3.5 : 2.5, 0, TAU);
    ctx.fill();
  }
  // Derelict and station.
  ctx.fillStyle = world.derelict.harvested ? UI.green : '#c2a6e8';
  ctx.beginPath();
  ctx.arc(x + world.derelict.x * kx, y + world.derelict.y * ky, 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#cfe8f2';
  ctx.fillRect(x + world.station.x * kx - 2.5, y + world.station.y * ky - 2.5, 5, 5);
  // The ship: a small cyan arrow.
  const sx = x + world.ship.x * kx;
  const sy = y + world.ship.y * ky;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = UI.accent;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The one-line prompt under the ship: what E does right now. */
function drawPrompt(ctx, world) {
  if (world.screen !== SCREEN_PLAY) return;
  let text = '';
  if (world.scan) text = `Scanning ${world.scan.target.name}… hold steady`;
  else if (world.harvest) text = `Harvesting ${world.harvest.target.name}… hold steady`;
  else {
    const t = targets(world).find((cand) => {
      const d = dist(world.ship.x, world.ship.y, cand.x, cand.y) - cand.radius;
      return d < 300;
    });
    if (t) {
      if (!t.ref.scanned) text = `E — Scan ${t.name}`;
      else if (!t.ref.harvested) text = `E — Harvest ${t.name} (${t.ref.resource}, ${t.ref.value} cr)`;
      else text = `${t.name} worked — nothing left here`;
    } else {
      const dockD = dist(world.ship.x, world.ship.y, world.station.x, world.station.y);
      if (dockD < DOCK.range + 90) text = 'Slow inside the ring — Wayfarer Station refuels you';
      else text = 'WASD / arrows to fly · E to scan & harvest · click a world to mark it';
    }
  }
  ctx.font = '600 14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 28;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 44;
  ctx.fillStyle = UI.panel;
  ctx.fillRect(x, y, w, 30);
  ctx.strokeStyle = UI.panelEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 30);
  ctx.fillStyle = UI.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 20);
}

/** Title screen over the live sector. */
export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 8, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A SURVEY IN THE EMBER SECTOR', VIEW.width / 2, 128);
  ctx.fillStyle = UI.ink;
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('STARLIGHT', VIEW.width / 2, 196);
  ctx.fillText('PROSPECTOR', VIEW.width / 2, 262);
  ctx.fillStyle = UI.dim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Eight worlds. One derelict. Six minutes. Fly out, scan them, haul them home.', VIEW.width / 2, 300);
  const lines = [
    ['W / ↑', 'burn the main drive (fuel drains)'],
    ['A D / ← →', 'swing the nose'],
    ['S / ↓ or Space', 'retro brake'],
    ['E', 'scan, then harvest a world in range'],
    ['Click a world', 'mark it on the map'],
    ['P', 'pause'],
  ];
  ctx.font = '14px system-ui, sans-serif';
  let y = 348;
  for (const [key, desc] of lines) {
    ctx.fillStyle = UI.accent;
    ctx.textAlign = 'right';
    ctx.fillText(key, VIEW.width / 2 - 12, y);
    ctx.fillStyle = UI.ink;
    ctx.textAlign = 'left';
    ctx.fillText(desc, VIEW.width / 2 + 12, y);
    y += 26;
  }
  ctx.fillStyle = UI.amber;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER to launch', VIEW.width / 2, y + 26);
  ctx.fillStyle = UI.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Dock at Wayfarer Station to refuel · gas giants top the tanks · mind the asteroid belt', VIEW.width / 2, y + 52);
}

/** Ending screen: won or lost, with the run's numbers. */
export function drawEnd(ctx, world) {
  const won = world.screen === SCREEN_WON;
  ctx.fillStyle = 'rgba(3, 8, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pw = 620;
  const ph = 380;
  const px = (VIEW.width - pw) / 2;
  const py = (VIEW.height - ph) / 2;
  ctx.fillStyle = UI.panel;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = won ? 'rgba(143, 227, 136, 0.6)' : 'rgba(255, 107, 94, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? UI.green : UI.red;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION ENDED', VIEW.width / 2, py + 62);
  ctx.fillStyle = UI.ink;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(world.overReason, VIEW.width / 2, py + 94);
  const obj = objectivesDone(world);
  const rows = [
    ['Credits hauled', `${world.credits.toLocaleString('en-US')} cr`],
    ['Worlds scanned', `${obj.scanned} / 9`],
    ['Harvests completed', `${obj.harvested} / 9`],
    ['Vault Relic', obj.artifact ? 'Recovered ✦' : 'Not recovered'],
    ['Asteroid strikes', `${world.stats.hits}`],
    ['Distance flown', `${Math.round(world.stats.distance).toLocaleString('en-US')}u`],
    ['Time used', fmtTime(MISSION_SECONDS - world.timeLeft)],
  ];
  ctx.font = '15px system-ui, sans-serif';
  let y = py + 132;
  for (const [k, v] of rows) {
    ctx.fillStyle = UI.dim;
    ctx.textAlign = 'right';
    ctx.fillText(k, VIEW.width / 2 - 10, y);
    ctx.fillStyle = UI.ink;
    ctx.textAlign = 'left';
    ctx.fillText(v, VIEW.width / 2 + 10, y);
    y += 26;
  }
  ctx.fillStyle = UI.amber;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to fly again', VIEW.width / 2, py + ph - 22);
}

export { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON };
