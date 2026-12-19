// Modal synthesis of struck metal (route 1 of the sound work). A struck bar or plate does not make one pitch: it rings at
// several fixed, inharmonic frequencies, each dying away at its own rate. Each part of the gun is a short table of modes
// [ratio to the fundamental, decay time in s, relative level]. Ratios for a free bar are 1 : 2.76 : 5.40 : 8.93 (a standard
// result for transverse vibration); a plate is closer to 1 : 1.59 : 2.14 : 2.30 : 2.65. The fundamentals and decays are
// estimates chosen by ear.

export const BAR = [1, 2.76, 5.4, 8.93], PLATE = [1, 1.59, 2.14, 2.3, 2.65];
const modes = (ratios, decays, levels) => ratios.map((r, i) => [r, decays[i], levels[i]]);

/** f0: fundamental in Hz. noise: centre of the strike transient in Hz (the 'tick' of the contact). */
export const PARTS = {
  block: { f0: 210, modes: modes(BAR, [0.22, 0.12, 0.07, 0.04], [1, 0.7, 0.45, 0.25]), noise: 1800, mass: 1 },       // breech block: heavy steel
  latch: { f0: 1250, modes: modes(BAR, [0.10, 0.06, 0.035, 0.02], [1, 0.8, 0.5, 0.3]), noise: 4200, mass: 0.15 },    // catch and extractor: small steel
  brass: { f0: 2900, modes: modes([1, 2.32, 4.25, 6.63], [0.32, 0.2, 0.12, 0.08], [1, 0.65, 0.45, 0.3]), noise: 6500, mass: 0.2 },   // a cartridge case: bright, rings on
  round: { f0: 600, modes: modes(BAR, [0.09, 0.05, 0.03, 0.02], [1, 0.6, 0.35, 0.2]), noise: 2600, mass: 0.5 },       // a loaded round: dull, short
  hit: { f0: 1050, modes: modes([1, 1.59, 2.14, 2.65, 3.4], [0.07, 0.05, 0.035, 0.028, 0.02], [1, 0.9, 0.7, 0.6, 0.45]), noise: 4800, mass: 0.9 },   // the sharp clank of a shell striking armour: high, dry and short, not a ringing tube
  plate: { f0: 420, modes: modes(PLATE, [0.5, 0.35, 0.28, 0.22, 0.15], [1, 0.8, 0.6, 0.5, 0.4]), noise: 2200, mass: 3 },   // an armour plate or tank hull: long ring
};

/** The mode list for a strike: scaled by pitch and decay tuning and by how hard (v 0..1) it is hit. Pure. */
export function strikeModes(part, v, { pitch = 1, decay = 1, bright = 1 } = {}) {
  const P = PARTS[part]; if (!P) throw new Error('unknown part ' + part);
  const hard = Math.max(0.05, Math.min(1, v));
  // a harder strike excites the upper modes more; a heavy part rings lower and longer
  return P.modes.map(([r, d, g], i) => ({
    f: P.f0 * pitch * r, tau: d * decay * (0.6 + 0.4 * hard), g: g * Math.pow(hard, 1 + 0.5 * i * bright * 0.5) * hard,
  }));
}

/** Frequency of the contact transient (Hz): a harder strike is brighter. */
export const transientFreq = (part, v, bright = 1) => PARTS[part].noise * bright * (0.5 + 0.9 * Math.max(0.05, Math.min(1, v)));

/** A bouncing object's strike times and speeds, from the restitution e: each bounce is e times the speed of the one before. */
export function bounces(v0, e = 0.5, g = 9.8, n = 5) {
  const out = []; let t = 0, v = v0;
  for (let i = 0; i < n; i++) { out.push({ t, v: v / v0 }); t += 2 * v / g; v *= e; if (v < 0.15) break; }
  return out;
}
