// Shared helpers for the render engine: query-parameter tuning and small maths.
// Extracted from canyon/scene.js (task 1.L1a). Safe to import in Node (no DOM
// access at load time), so the helpers can be unit-tested.

export const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

/** A tunable number: ?name=value overrides the default (docs/engine.md, Tuning parameters). */
export const num = (k, d) => (Q.has(k) ? parseFloat(Q.get(k)) : d);

/** Fixed for the session: changing resolution mid-drag rebuilds every screen-sized buffer. */
export const DPR = Q.has('dpr') ? num('dpr', 1) : Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Halton low-discrepancy sequence, for sub-pixel jitter and soft-shadow sampling. */
export const halton = (i, b) => {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
};

/** Seeded generator for render-side randomness (clouds, noise texture). Not the sim's rng. */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const quadVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
