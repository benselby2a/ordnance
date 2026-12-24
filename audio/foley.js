// The sounds of working the gun: a plan of timed events per action, kept pure so it can be tested, and the player that turns
// events into synthesized sound (no files) using modal synthesis (audio/modal.js). Event types:
//   strike - metal hits metal: {t, part ('block'|'latch'|'brass'|'round'), v (0..1 how hard)}
//   scrape - metal sliding on metal for dur seconds: {t, dur, g}
// How hard a strike is follows how fast the part moves: a quick action (short duration) is a harder hit.
import { bounces } from './modal.js';
import { renderStrike, renderScrape } from './render.js';
const CACHE = new Map();   // rendered strikes, by part, hardness, variant and context

/** Tuning values for the drill sounds. */
export const TUNING = { pitch: 1, decay: 1, bright: 1, wet: 0.18, vary: 1, level: 1 };

/** A small seeded random number generator (mulberry32), so a given action number always sounds the same. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * @param {string} kind  the drill step: openBreech, closeBreech, load, ram, unload, recock
 * @param {number} dur  how long the action takes (s)
 * @param {{eject?:boolean}} o  eject: a fired case drops out as the breech opens
 */
export function foleyPlan(kind, dur, { eject = false } = {}) {
  const d = Math.max(0.15, kind === 'load' ? Math.min(dur, 0.4) : dur), speed = Math.max(0.35, Math.min(1, 0.55 / d));   // a quicker action hits harder
  const S = (t, part, v, dk = 1) => ({ type: 'strike', t, part, v, dk });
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
      S(d * 0.7, 'latch', 0.4, 0.55),                                                // the rim meets the extractor
      S(d * 0.85, 'round', 0.5, 0.55),                                                    // seated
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
      // rendered at sample level (audio/render.js), a few variants of each kept so no two strikes are quite alike
      const v = Math.max(0.05, Math.min(1, e.v * (1 + jit * 0.12))), variant = Math.floor(rand() * 4), q = Math.round(v * 5);
      const dk = e.dk ?? 1, key = [e.part, q, variant, c.sampleRate, T.decay * dk, T.bright].join('|');
      let buf = CACHE.get(key);
      if (!buf) {
        const d = renderStrike(e.part, q / 5 || 0.1, c.sampleRate, { seed: variant + 1, decay: T.decay * dk, bright: T.bright });
        buf = c.createBuffer(1, d.length, c.sampleRate);
        buf.copyToChannel(d, 0);
        CACHE.set(key, buf);
      }
      const src = c.createBufferSource(); src.buffer = buf; src.playbackRate.value = T.pitch * (1 + jit * 0.03);
      const g = c.createGain(); g.gain.value = (0.3 + 0.6 * v) * T.level; src.connect(g); g.connect(dest); src.start(t);
    } else if (e.type === 'scrape') {   // sliding metal: irregular slips ringing two resonances
      const buf = c.createBuffer(1, Math.ceil(c.sampleRate * (e.dur + 0.05)), c.sampleRate), d = renderScrape(e.dur, 1, c.sampleRate, { seed: Math.floor(rand() * 1e6), pitch: T.pitch });
      buf.copyToChannel(d, 0);
      const src = c.createBufferSource(); src.buffer = buf; const g = c.createGain(); g.gain.value = e.g * 1.7 * T.level; src.connect(g); g.connect(dest); src.start(t);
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
