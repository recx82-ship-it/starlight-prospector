// Starlight Prospector — tuning constants and the sector's worlds.
// One clear job: every number the game balances on lives here, so a balance
// change is one edit and the rest of the code never hard-codes a value.

export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 5200, height: 3800 };

/** Mission window, seconds of survey time before the window closes. */
export const MISSION_SECONDS = 360;

export const SHIP = {
  radius: 14,
  /** Acceleration while the main drive burns, units per second squared. */
  thrust: 300,
  /** How fast the nose swings, radians per second. */
  turnRate: 3.6,
  /** Exponential drag on velocity, per second. */
  drag: 0.28,
  maxSpeed: 430,
  /** Retro burn strength, units per second squared. */
  brake: 340,
};

export const FUEL = {
  max: 100,
  /** Burned per second at full thrust. */
  thrustDrain: 0.6,
  /** Solar trickle while the drive is idle, per second. */
  solarTrickle: 0.8,
  /** Burned to run one harvest cycle. */
  harvestCost: 4,
  /** Gained back by tapping a gas giant's harvest. */
  gasGiantRefund: 22,
  /** Refuel rate while docked at Wayfarer Station, per second. */
  dockRate: 45,
};

export const HULL = {
  max: 100,
  /** Hull lost on an asteroid strike. */
  asteroidHit: 12,
  /** Seconds of grace after a strike before another can land. */
  hitGrace: 1.2,
};

export const SCAN = {
  /** Seconds a scan takes once it starts. */
  seconds: 1.2,
  /** How close the ship must be to start one, units. */
  range: 300,
  /** Credits paid for survey data. */
  payout: 25,
};

export const HARVEST = {
  /** Seconds a harvest cycle takes. */
  seconds: 2.6,
  /** How close the ship must be, units. */
  range: 300,
};

/** The station's docking ring: inside it and slow, the ship refuels. */
export const DOCK = { range: 110, maxSpeed: 70 };

/**
 * The eight worlds worth reaching. Each carries its own resource, its payout,
 * the colour of its skies and the line the log writes when it is found.
 * Names, colours and blurbs are the game's own invention.
 */
export const PLANETS = [
  {
    id: 'virelle', name: 'Virelle', resource: 'Water Ice', value: 140,
    orbit: 520, angle: 0.6, speed: 0.010, radius: 64,
    sea: '#1d7f8c', land: '#2fae8f', cloud: '#bfe9e2', sky: '#0e3a4a',
    blurb: 'subglacial seas under a teal sky — ice worth more than gold out here',
  },
  {
    id: 'cinderfell', name: 'Cinderfell', resource: 'Magma Crystal', value: 180,
    orbit: 720, angle: 2.4, speed: -0.007, radius: 58,
    sea: '#8c1d12', land: '#d84a1f', cloud: '#f2a541', sky: '#3a0e08',
    blurb: 'a cracked volcanic crust, crystals glowing in the lava seams',
  },
  {
    id: 'meridian', name: 'Pale Meridian', resource: 'Helium-3', value: 160,
    orbit: 920, angle: 4.2, speed: 0.006, radius: 72,
    sea: '#cfe8f2', land: '#8fb8cc', cloud: '#ffffff', sky: '#274b63',
    blurb: 'a frozen giant whose pale clouds hide fusion fuel',
  },
  {
    id: 'thistledown', name: 'Thistledown', resource: 'Xenoflora', value: 200,
    orbit: 1100, angle: 5.6, speed: -0.005, radius: 66,
    sea: '#2f7a3a', land: '#7cc24a', cloud: '#dff2c2', sky: '#12351f',
    blurb: 'a garden world — spores in the air that the labs will pay for',
  },
  {
    id: 'hollow', name: 'The Hollow', resource: 'Helium-3', value: 170,
    orbit: 1300, angle: 1.3, speed: 0.004, radius: 96,
    sea: '#c98f4e', land: '#e8b878', cloud: '#f7e3b0', sky: '#4a2f12',
    blurb: 'a banded gas giant; skim its clouds and the tanks fill themselves',
    gasGiant: true,
  },
  {
    id: 'rust', name: 'Rust Anchorage', resource: 'Salvage Iron', value: 120,
    orbit: 1440, angle: 3.5, speed: -0.0035, radius: 60,
    sea: '#a3542c', land: '#d08a4a', cloud: '#e8c9a0', sky: '#40200f',
    blurb: 'dunes of rusted metal — an old colony\'s bones, still worth hauling',
  },
  {
    id: 'gale', name: "Gale's Eye", resource: 'Storm Gas', value: 190,
    orbit: 1580, angle: 0.2, speed: 0.003, radius: 78,
    sea: '#5a4a8c', land: '#8f7cc2', cloud: '#d9ccf2', sky: '#241a3d',
    blurb: 'a violet storm the size of a moon, crackling with exotic gas',
  },
  {
    id: 'quiet', name: 'Quiet Vault', resource: 'Vault Relic', value: 320,
    orbit: 1700, angle: 4.9, speed: -0.0025, radius: 52,
    sea: '#3d4a5a', land: '#6a7a8c', cloud: '#c2ccd6', sky: '#101820',
    blurb: 'a dead world with one door still warm — something old waits inside',
    artifact: true,
  },
];

/** Wayfarer Station, home: where the ship launches and refuels. */
export const STATION = { orbit: 380, angle: 3.9, radius: 46 };

/** The derelict worth a detour: the survey's ninth objective. */
export const DERELICT = {
  id: 'derelict', name: 'The Longwinter', resource: 'Derelict Cache', value: 260,
  x: 600, y: 3300, radius: 40,
  blurb: 'a generation ship, dark for eighty years — its hold is still sealed',
};

/** Asteroid belt: a ring of drifting rock between the inner and outer worlds. */
export const BELT = { orbit: 1190, width: 160, count: 32 };

/** Colours the interface is drawn in. */
export const UI = {
  ink: '#dceef7',
  dim: '#8fb0c2',
  faint: '#5d7d90',
  accent: '#7fe7ff',
  amber: '#ffc857',
  green: '#8fe388',
  red: '#ff6b5e',
  panel: 'rgba(6, 18, 30, 0.78)',
  panelEdge: 'rgba(127, 231, 255, 0.28)',
};
