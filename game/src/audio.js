// Starlight Prospector — sound, synthesized, no audio files.
// One clear job: every beep, ping and thud the game makes, built from
// oscillators at run time so the game ships no sound assets at all.

let ctx = null;
let thrustNodes = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

/** A short tone: frequency, seconds, shape, volume, optional slide. */
function tone(freq, seconds, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  const ac = audio();
  if (!ac || ac.state === 'suspended') return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** The drive hum while the ship burns: one low sawtooth, held, then cut. */
export function thrustStart() {
  const ac = audio();
  if (!ac || thrustNodes) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.035, ac.currentTime + 0.12);
    osc.connect(g).connect(ac.destination);
    osc.start();
    thrustNodes = { osc, g };
  } catch {
    thrustNodes = null;
  }
}

export function thrustStop() {
  if (!thrustNodes || !ctx) return;
  try {
    const { osc, g } = thrustNodes;
    g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Already gone.
  }
  thrustNodes = null;
}

/** The scan's answering ping. */
export function ping() {
  tone(880, 0.35, 'sine', 0.07, 1320);
}

/** A discovery lands: a rising three-note chime. */
export function fanfare() {
  tone(523, 0.16, 'triangle', 0.09);
  tone(659, 0.16, 'triangle', 0.09, null, 0.09);
  tone(784, 0.3, 'triangle', 0.1, null, 0.18);
}

/** A harvest cycle completes: a warm two-note tick. */
export function harvestDone() {
  tone(392, 0.12, 'triangle', 0.08);
  tone(587, 0.2, 'triangle', 0.08, null, 0.08);
}

/** An asteroid strike: a low thud. */
export function thud() {
  tone(90, 0.25, 'square', 0.1, 45);
}

/** A small UI click. */
export function click() {
  tone(1200, 0.05, 'sine', 0.05);
}

/** Unlock audio on the first real gesture (browsers gate it). */
export function unlock() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
