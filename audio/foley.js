// The sounds of working the gun: a plan of timed events per action, kept pure so it can be tested, and the player that turns
// events into synthesized sound (no files) using modal synthesis (audio/modal.js). Event types:
//   strike - metal hits metal: {t, part ('block'|'latch'|'brass'|'round'), v (0..1 how hard)}
//   scrape - metal sliding on metal for dur seconds: {t, dur, g}
// How hard a strike is follows how fast the part moves: a quick action (short duration) is a harder hit.
import { strikeModes, transientFreq, bounces, PARTS } from './modal.js';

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
      const v = Math.max(0.05, Math.min(1, e.v * (1 + jit * 0.12))), pitchJ = 1 + jit * 0.025, P = PARTS[e.part];
      // 1. the ring: every mode is a pair of slightly detuned oscillators (they beat, as real metal does), starting a touch sharp
      //    and settling, and the ring is excited by a short burst of noise through the mode's own band-pass rather than by a pure tone
      for (const m of strikeModes(e.part, v, { pitch: T.pitch * pitchJ, decay: T.decay * 0.75, bright: T.bright })) {
        if (m.f > 15000 || m.g < 0.005) continue;
        const det = 1 + (0.002 + 0.004 * rand()) * (rand() < 0.5 ? -1 : 1);
        for (const [k, f] of [[0.6, m.f], [0.4, m.f * det]]) {
          const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.02);
          const g = c.createGain(); env(g, t, 0.4 * k * m.g * T.level, 0.0008, m.tau * (k > 0.5 ? 1 : 0.8)); o.connect(g); g.connect(dest); o.start(t); o.stop(t + m.tau + 0.1);
        }
      }
      // 2. the body: a dull thump from the mass of the part, with a little noise round it
      { const o = c.createOscillator(); o.type = 'sine'; const f0 = 70 + 160 * (1 - Math.min(1, P.mass)) ** 0.5 * 0.7 + 40 * rand();
        o.frequency.setValueAtTime(f0 * 1.3, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.03);
        const g = c.createGain(); env(g, t, 0.35 * v * (0.4 + 0.6 * Math.min(1, P.mass + 0.2)) * T.level, 0.001, 0.03 + 0.06 * P.mass); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2); }
      // 3. the contact: a sharp click, then one or two tiny rebounds a few ms apart, each different (metal never lands once, cleanly)
      const clicks = 1 + (v > 0.35 ? 1 : 0) + (rand() < 0.5 ? 1 : 0);
      for (let k = 0; k < clicks; k++) {
        const tk = t + (k === 0 ? 0 : 0.004 + 0.016 * k * rand()), lvl = (k === 0 ? 0.55 : 0.28 / k) * v * T.level;
        const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.8 + 0.5 * rand();
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = transientFreq(e.part, v, T.bright) * (0.7 + 0.7 * rand()); bp.Q.value = 0.7 + rand();
        const ng = c.createGain(); env(ng, tk, lvl, 0.0004, 0.008 + 0.018 * v); src.connect(bp); bp.connect(ng); ng.connect(dest); src.start(tk, rand() * 1.5, 0.08);
      }
    } else if (e.type === 'scrape') {   // sliding metal: gritty noise, not a clean band: stick-slip chatter, random catches, a pitch that drifts
      const grit = c.createBufferSource(); grit.buffer = noise; grit.playbackRate.value = 0.6 + rand() * 0.3;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(1700 * T.pitch, t); bp.frequency.linearRampToValueAtTime((800 + rand() * 400) * T.pitch, t + e.dur);
      const hi = c.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 500;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.g * T.level, t + Math.min(0.06, e.dur / 3)); g.gain.setValueAtTime(e.g * T.level, t + e.dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + e.dur);
      const chat = c.createGain(); chat.gain.value = 0.55;
      for (const [fr, am] of [[26 + rand() * 20, 0.3], [71 + rand() * 40, 0.22]]) { const lfo = c.createOscillator(); lfo.type = rand() < 0.5 ? 'triangle' : 'sawtooth'; lfo.frequency.value = fr; const lg = c.createGain(); lg.gain.value = am; lfo.connect(lg); lg.connect(chat.gain); lfo.start(t); lfo.stop(t + e.dur + 0.05); }
      grit.connect(bp); bp.connect(hi); hi.connect(chat); chat.connect(g); g.connect(dest); grit.start(t, 0.2 + rand(), Math.min(2, e.dur + 0.05));
      const n = Math.round(4 + e.dur * 22);   // little catches as the metal skips
      for (let k = 0; k < n; k++) {
        const tk = t + rand() * e.dur, src = c.createBufferSource(); src.buffer = noise;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = (1500 + 3500 * rand()) * T.pitch; f.Q.value = 1.5;
        const cg = c.createGain(); env(cg, tk, e.g * (0.6 + 1.4 * rand()) * T.level, 0.0005, 0.006 + 0.01 * rand()); src.connect(f); f.connect(cg); cg.connect(dest); src.start(tk, rand() * 1.5, 0.05);
      }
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
