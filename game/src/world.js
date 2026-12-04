// Starlight Prospector — the sector and the rules that run it.
// One clear job: build a fresh sector from a seed, then step it forward one
// tick at a time (ship, planets, asteroids, scans, harvests, the clock).
// It knows nothing about drawing or input: the caller hands it an input frame.

import { BELT, DERELICT, DOCK, FUEL, HARVEST, HULL, MISSION_SECONDS, PLANETS, SCAN, SHIP, STATION, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_HARVESTED = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;

const TAU = Math.PI * 2;

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function angleDiff(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** A fresh sector: star, worlds, belt, station, derelict and a new ship. */
export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;

  // Background stars, three depths for parallax, and soft nebula clouds.
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: range(rng, 0.6, 2.1), depth: 0.25 + rng() * 0.6,
      tw: range(rng, 0, TAU), warm: rng() < 0.28,
    });
  }
  const nebulae = [];
  const nebulaHues = ['#1d4a6b', '#4a2a5e', '#14503f', '#5e2a1d', '#2a3a6b'];
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: range(rng, 320, 720), hue: nebulaHues[i % nebulaHues.length],
      a: range(rng, 0.05, 0.11),
    });
  }

  const planets = PLANETS.map((p) => ({
    ...p,
    // Surface detail, fixed per world so it never shimmers between frames.
    spots: Array.from({ length: 9 }, () => ({
      a: rng() * TAU, r: range(rng, 0.15, 0.8) * p.radius,
      s: range(rng, 0.08, 0.22) * p.radius,
    })),
    scanned: false,
    harvested: false,
  }));

  const asteroids = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const a = rng() * TAU;
    const r = BELT.orbit + range(rng, -BELT.width / 2, BELT.width / 2);
    asteroids.push({
      x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r,
      vx: range(rng, -9, 9), vy: range(rng, -9, 9),
      radius: range(rng, 10, 26), rot: rng() * TAU, spin: range(rng, -0.12, 0.12),
      verts: Array.from({ length: 8 }, (_, k) => {
        const va = (k / 8) * TAU;
        return { a: va, d: range(rng, 0.7, 1.05) };
      }),
    });
  }
  // A few strays outside the belt, so the open dark has teeth too.
  for (let i = 0; i < 6; i += 1) {
    asteroids.push({
      x: range(rng, 200, WORLD.width - 200), y: range(rng, 200, WORLD.height - 200),
      vx: range(rng, -7, 7), vy: range(rng, -7, 7),
      radius: range(rng, 9, 18), rot: rng() * TAU, spin: range(rng, -0.1, 0.1),
      verts: Array.from({ length: 8 }, (_, k) => ({ a: (k / 8) * TAU, d: range(rng, 0.7, 1.05) })),
    });
  }

  const station = {
    ...STATION,
    x: cx + Math.cos(STATION.angle) * STATION.orbit,
    y: cy + Math.sin(STATION.angle) * STATION.orbit,
    rot: 0,
  };
  const derelict = { ...DERELICT, scanned: false, harvested: false, rot: 0.4 };

  // The ship launches beside the station, nose out toward the sector.
  const ship = {
    x: station.x + 150, y: station.y + 40,
    vx: 0, vy: 0, angle: angleTo(station.x, station.y, cx, cy) + 0.5,
    fuel: FUEL.max, hull: HULL.max, thrusting: false, hitFlash: 0,
  };

  return {
    seed,
    cx, cy,
    stars, nebulae, planets, asteroids, station, derelict,
    ship,
    credits: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    screen: SCREEN_TITLE,
    log: [],
    scan: null, // { target, progress } while a scan runs
    harvest: null, // { target, progress } while a harvest runs
    nav: null, // { x, y, label } where the pilot clicked
    stats: { scans: 0, harvests: 0, hits: 0, distance: 0, docked: 0 },
    hitGrace: 0,
    overReason: '',
    // Mission briefing lines, so the log is never empty at launch.
    briefed: false,
  };
}

/** Where a planet is right now: it rides its orbit around the star. */
export function planetPos(planet, elapsed) {
  const a = planet.angle + planet.speed * elapsed;
  return {
    x: 2600 + Math.cos(a) * planet.orbit,
    y: 1900 + Math.sin(a) * planet.orbit,
  };
}

export function stationPos(world) {
  return { x: world.station.x, y: world.station.y };
}

/** Every body the ship can scan or harvest, with its live position. */
export function targets(world) {
  const list = world.planets.map((p) => {
    const pos = planetPos(p, world.elapsed);
    return { kind: 'planet', ref: p, name: p.name, x: pos.x, y: pos.y, radius: p.radius };
  });
  list.push({
    kind: 'derelict', ref: world.derelict, name: world.derelict.name,
    x: world.derelict.x, y: world.derelict.y, radius: world.derelict.radius,
  });
  return list;
}

/** The nearest scannable body in range, if any. */
export function nearestTarget(world) {
  const ship = world.ship;
  let best = null;
  let bestD = Infinity;
  for (const t of targets(world)) {
    const d = dist(ship.x, ship.y, t.x, t.y) - t.radius;
    if (d < SCAN.range && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/** Objectives done so far, out of the nine (eight worlds + the derelict). */
export function objectivesDone(world) {
  const scanned = world.planets.filter((p) => p.scanned).length
    + (world.derelict.scanned ? 1 : 0);
  const harvested = world.planets.filter((p) => p.harvested).length
    + (world.derelict.harvested ? 1 : 0);
  const artifact = world.planets.find((p) => p.artifact)?.harvested ?? false;
  return { scanned, harvested, artifact, total: 9 };
}

function addLog(world, text, kind = 'info') {
  world.log.push({ t: world.elapsed, text, kind });
  if (world.log.length > 40) world.log.shift();
}

export function brief(world) {
  if (world.briefed) return;
  world.briefed = true;
  addLog(world, 'Survey window open — 6:00 on the clock.', 'info');
  addLog(world, 'Brief: scan 8 worlds, work the derelict Longwinter.', 'info');
  addLog(world, 'Dock at Wayfarer Station to refuel. Mind the belt.', 'warn');
}

/**
 * One fixed tick. `input` is { left, right, thrust, brake, interact, dock }.
 * Returns an event bitmask for sounds and screens.
 */
export function step(world, dt, input) {
  let events = EVENT_NONE;
  const ship = world.ship;
  if (world.screen === SCREEN_WON || world.screen === SCREEN_LOST) return events;
  if (world.screen !== SCREEN_PLAY) return events;

  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    return endMission(world, 'The survey window closed with work still out there.');
  }

  // --- Ship handling: turn, burn, drift, brake. ---
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;
  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL.thrustDrain * dt);
    ship.thrusting = true;
  } else if (!input.thrust) {
    ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.solarTrickle * dt);
  }
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 0) {
      const cut = Math.min(sp, SHIP.brake * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    }
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const px = ship.x;
  const py = ship.y;
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x + ship.vx * dt));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y + ship.vy * dt));
  if (ship.x !== px + ship.vx * dt || ship.y !== py + ship.vy * dt) {
    ship.vx *= -0.25;
    ship.vy *= -0.25;
  }
  world.stats.distance += Math.hypot(ship.x - px, ship.y - py);
  if (ship.hitFlash > 0) ship.hitFlash -= dt;
  if (world.hitGrace > 0) world.hitGrace -= dt;

  // --- Planets ride their orbits; asteroids drift and tumble. ---
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 30) a.x = WORLD.width - 30;
    if (a.x > WORLD.width - 30) a.x = 30;
    if (a.y < 30) a.y = WORLD.height - 30;
    if (a.y > WORLD.height - 30) a.y = 30;
  }
  world.station.rot += dt * 0.15;

  // --- Docking: slow inside the ring, the tanks fill. ---
  const st = stationPos(world);
  const dockD = dist(ship.x, ship.y, st.x, st.y);
  const shipSpeed = Math.hypot(ship.vx, ship.vy);
  const docked = dockD < DOCK.range + world.station.radius && shipSpeed < DOCK.maxSpeed;
  if (docked && ship.fuel < FUEL.max) {
    ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.dockRate * dt);
    world.stats.docked += dt;
  }

  // --- Asteroid strikes: a hit costs hull and shoves the ship clear. ---
  if (world.hitGrace <= 0) {
    for (const a of world.asteroids) {
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.radius + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - HULL.asteroidHit);
        ship.hitFlash = 0.5;
        world.hitGrace = HULL.hitGrace;
        world.stats.hits += 1;
        const push = angleTo(a.x, a.y, ship.x, ship.y);
        ship.vx += Math.cos(push) * 190;
        ship.vy += Math.sin(push) * 190;
        addLog(world, `Hull strike in the belt — ${HULL.asteroidHit} hull lost.`, 'warn');
        events |= EVENT_HIT;
        if (ship.hull <= 0) return endMission(world, 'The hull gave out in the belt.');
        break;
      }
    }
  }

  // --- Planets are solid: the ship slides around them, never through. ---
  for (const t of targets(world)) {
    const d = dist(ship.x, ship.y, t.x, t.y);
    const min = t.radius + SHIP.radius + 2;
    if (d < min && d > 0.01) {
      const push = angleTo(t.x, t.y, ship.x, ship.y);
      ship.x = t.x + Math.cos(push) * min;
      ship.y = t.y + Math.sin(push) * min;
      const into = ship.vx * Math.cos(push) + ship.vy * Math.sin(push);
      if (into < 0) {
        ship.vx -= Math.cos(push) * into * 1.4;
        ship.vy -= Math.sin(push) * into * 1.4;
      }
    }
  }

  // --- Scan and harvest: one key, one job at a time, near a body. ---
  const target = nearestTarget(world);
  if (world.scan) {
    const t = world.scan.target;
    const stillNear = dist(ship.x, ship.y, t.x, t.y) - t.radius < SCAN.range + 60;
    if (!stillNear) {
      world.scan = null;
      addLog(world, 'Scan lost — drifted out of range.', 'warn');
    } else {
      world.scan.progress += dt / SCAN.seconds;
      if (world.scan.progress >= 1) {
        const ref = t.ref;
        ref.scanned = true;
        world.scan = null;
        world.credits += SCAN.payout;
        world.stats.scans += 1;
        addLog(world, `Scanned ${t.name} — ${ref.resource}. ${ref.blurb}`, 'found');
        events |= EVENT_SCANNED;
        if (objectivesDone(world).scanned === 9) {
          addLog(world, 'All nine sites charted. Bring the haul home.', 'found');
        }
      }
    }
  } else if (world.harvest) {
    const t = world.harvest.target;
    const stillNear = dist(ship.x, ship.y, t.x, t.y) - t.radius < HARVEST.range + 60;
    if (!stillNear) {
      world.harvest = null;
      addLog(world, 'Harvest cut short — drifted out of range.', 'warn');
    } else {
      world.harvest.progress += dt / HARVEST.seconds;
      if (world.harvest.progress >= 1) {
        const ref = t.ref;
        ref.harvested = true;
        world.harvest = null;
        world.credits += ref.value;
        world.stats.harvests += 1;
        ship.fuel = Math.max(0, ship.fuel - FUEL.harvestCost);
        if (ref.gasGiant) {
          ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.gasGiantRefund);
          addLog(world, `Harvested ${t.name} — ${ref.resource} (+${ref.value} cr, tanks topped from the clouds).`, 'found');
        } else {
          addLog(world, `Harvested ${t.name} — ${ref.resource} secured (+${ref.value} cr).`, 'found');
        }
        events |= EVENT_HARVESTED;
        if (objectivesDone(world).harvested === 9) {
          world.screen = SCREEN_WON;
          world.overReason = 'Survey complete — every world worked, every cache hauled.';
          return events | EVENT_OVER;
        }
      }
    }
  } else if (input.interact && target) {
    const ref = target.ref;
    if (!ref.scanned) {
      world.scan = { target, progress: 0 };
    } else if (!ref.harvested) {
      world.harvest = { target, progress: 0 };
    }
  }

  return events;
}

/** Start the mission from the title screen. */
export function launch(world) {
  world.screen = SCREEN_PLAY;
  brief(world);
}

function endMission(world, reason) {
  world.screen = SCREEN_LOST;
  world.overReason = reason;
  world.scan = null;
  world.harvest = null;
  return EVENT_OVER;
}

/** Fresh world, same seed: the restart path. */
export function reset(world) {
  const fresh = makeWorld(world.seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  world.screen = SCREEN_PLAY;
  brief(world);
}
