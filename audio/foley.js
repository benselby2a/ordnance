// The sounds of working the gun: a plan of timed events per action, kept pure so it can be tested, and the player that turns
// events into synthesized sound (no files) using modal synthesis (audio/modal.js). Event types:
//   strike - metal hits metal: {t, part ('block'|'latch'|'brass'|'round'), v (0..1 how hard)}
//   scrape - metal sliding on metal for dur seconds: {t, dur, g}
// How hard a strike is follows how fast the part moves: a quick action (short duration) is a harder hit.
import { strikeModes, transientFreq, bounces } from './modal.js';

/** Tuning values for the drill sounds. */
export const TUNING = { pitch: 1, decay: 1, bright: 1, wet: 0.18, vary: 1, level: 1 };

/** A small seeded random number generator (mulberry32), so a given action number always sounds the same. */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * @param {string} kind  the drill step: openBreech, closeBreech, load, ram, unload, recock
 * @param {number} dur  how long the action takes (s)
 * @param {{eject?:boolean}} o  eject: a fired case drops out as the breech opens
 */
export function foleyPlan(kind, dur, { eject = false } = {}) {
  const d = Math.max(0.15, dur), speed = Math.max(0.35, Math.min(1, 0.55 / d));   // a quicker action hits harder
  const S = (t, part, v) => ({ type: 'strike', t, part, v });
  switch (kind) {
    case 'openBreech': return [
      S(0, 'latch', 0.6),                                                           // the catch lets go
      { type: 'scrape', t: 0.05, dur: d * 0.8, g: 0.3 },                            // the block drops
      S(d, 'block', 0.45 + 0.3 * speed),                                            // and stops at the bottom
      ...(eject ? [S(d * 0.7, 'block', 0.2), ...bounces(0.8, 0.5).map((b) => S(d + 0.1 + b.t, 'brass', 0.7 * b.v))] : []),
    ];
    case 'closeBreech': return [
      { type: 'scrape', t: 0, dur: d * 0.8, g: 0.3 },                               // the block rises
      S(d * 0.9, 'block', 0.6 + 0.4 * speed),                                       // slams shut
      S(d * 0.9 + 0.04, 'latch', 0.8),                                              // the catch drops in
    ];
    case 'load': return [
      { type: 'scrape', t: 0, dur: d * 0.7, g: 0.25 },                              // the round slides in over the block
      S(d * 0.7, 'latch', 0.4),                                                     // the rim meets the extractor
      S(d * 0.85, 'round', 0.5),                                                    // seated
    ];
    case 'ram': return [S(d * 0.4, 'round', 0.85), S(d * 0.4 + 0.03, 'block', 0.35), S(d * 0.4 + 0.05, 'latch', 0.5)];
    case 'unload': return [S(0, 'latch', 0.5), { type: 'scrape', t: 0.05, dur: d * 0.7, g: 0.25 }, S(d * 0.8, 'round', 0.3)];
    case 'recock': return [S(0, 'latch', 0.8), { type: 'scrape', t: 0.04, dur: 0.12, g: 0.2 }, S(Math.min(d, 0.3), 'latch', 0.9)];
    default: return [];
  }
}

/**
 * Play a plan through a Web Audio context. `dest` is the bus (dry plus a room send), `noise` a shared noise buffer,
 * `seed` makes the small variations (pitch, level, timing) the same for the same action number.
 */
export function playFoley(c, dest, noise, plan, t0, seed = 1, T = TUNING) {
  const rand = rng(seed * 7919 + 13);
  const env = (g, t, peak, attack, decay) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); };
  for (const e of plan) {
    const jit = (rand() - 0.5) * 2 * T.vary, t = t0 + e.t + Math.max(0, jit * 0.006);
    if (e.type === 'strike') {
      const v = Math.max(0.05, Math.min(1, e.v * (1 + jit * 0.12))), pitchJ = 1 + jit * 0.025;
      for (const m of strikeModes(e.part, v, { pitch: T.pitch * pitchJ, decay: T.decay, bright: T.bright })) {
        if (m.f > 15000 || m.g < 0.005) continue;
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = m.f;
        const g = c.createGain(); env(g, t, 0.45 * m.g * T.level, 0.0008, m.tau); o.connect(g); g.connect(dest); o.start(t); o.stop(t + m.tau + 0.1);
      }
      const src = c.createBufferSource(); src.buffer = noise;   // the contact transient: a few ms of noise whose brightness follows the hardness
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = transientFreq(e.part, v, T.bright); bp.Q.value = 1.4;
      const ng = c.createGain(); env(ng, t, 0.5 * v * T.level, 0.0005, 0.012 + 0.02 * v); src.connect(bp); bp.connect(ng); ng.connect(dest); src.start(t, (rand() * 1.5), 0.08);
    } else if (e.type === 'scrape') {   // sliding metal: bandpassed noise that chatters (stick-slip) and drifts in pitch
      const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.7 + rand() * 0.2;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(1600 * T.pitch, t); bp.frequency.linearRampToValueAtTime((850 + rand() * 300) * T.pitch, t + e.dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.g * T.level, t + Math.min(0.05, e.dur / 3)); g.gain.setValueAtTime(e.g * T.level, t + e.dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + e.dur);
      const chat = c.createGain(); chat.gain.value = 0.6; const lfo = c.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 38 + rand() * 30;
      const lg = c.createGain(); lg.gain.value = 0.4; lfo.connect(lg); lg.connect(chat.gain);
      src.connect(bp); bp.connect(chat); chat.connect(g); g.connect(dest); src.start(t, 0.2, Math.min(2, e.dur + 0.05)); lfo.start(t); lfo.stop(t + e.dur + 0.05);
    }
  }
}

/** A short synthetic room: early reflections and a quick, darkening tail. Returns Float32Array samples. */
export function roomImpulse(sampleRate, seconds = 0.45, seed = 5) {
  const n = Math.floor(sampleRate * seconds), out = new Float32Array(n), r = rng(seed);
  let lp = 0;
  for (let i = 0; i < n; i++) { const t = i / sampleRate, x = (r() * 2 - 1) * Math.exp(-t / 0.09); lp += (x - lp) * Math.max(0.12, 0.9 - t * 2.4); out[i] = lp; }   // the tail loses its highs as it decays
  for (const [dt, g] of [[0.011, 0.6], [0.019, 0.45], [0.031, 0.35], [0.047, 0.25]]) out[Math.floor(dt * sampleRate)] += g;   // early reflections
  return out;
}
