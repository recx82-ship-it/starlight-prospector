// Starlight Prospector — a small seeded random source.
// One clear job: deterministic randomness, so the same seed always builds the
// same sector and the same staged screenshot, every run.

/** Mulberry32: a tiny, fast seeded generator. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll a number in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry of an array. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
