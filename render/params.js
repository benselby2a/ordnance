// Shared helpers for the render engine: query-parameter tuning and small maths.
// Extracted from canyon/scene.js (task 1.L1a). Safe to import in Node (no DOM
// access at load time), so the helpers can be unit-tested.

export const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

/**
 * Quality presets (the cog menu's Quality setting, kept in localStorage 'ord-ui'): values used when a parameter is not in the
 * query. 'high' is the engine's own defaults. A change takes effect on the next load.
 */
export const QUALITY = {
  saver: { msaa: 0, dprMax: 1, accum: 2, ao: 0, dof: 0, lensfx: 0, fx: 1, ambientfps: 4 },   // Battery saver: the least drawing (fewer stills averaged, slower ambient motion, no dust or weather)
  low: { msaa: 2, dprMax: 1, accum: 4, ao: 0, dof: 0, lensfx: 0, fx: 1 },
  medium: { msaa: 4, dprMax: 1.5, accum: 12, ao: 0.2, dof: 0.008, lensfx: 0.6, ambientfps: 24 },
  high: { dprMax: 2, lensfx: 1, ambientfps: 24 },
};
export const qualityName = () => {
  let q; try { q = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('ord-ui') || '{}').quality : undefined; } catch { /* private mode */ }
  if (QUALITY[q]) return q;
  return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';   // phones start on medium
};
const PRESET = QUALITY[qualityName()];

/** Model detail: how many times finer curved surfaces are drawn (round parts of the vehicles, tanks and the gun). Battery saver and low quality keep the original. */
export const DETAIL = ['saver', 'low'].includes(qualityName()) ? 1 : 2;
export const seg = (n) => (n <= 6 ? n : Math.max(3, Math.round(n * DETAIL)));   // hexagonal bolt heads and the like (6 sides or fewer) stay as they are

/** A tunable number: ?name=value overrides the default (docs/engine.md, Tuning parameters). */
export const num = (k, d) => (Q.has(k) ? parseFloat(Q.get(k)) : (k in PRESET ? PRESET[k] : d));

/** Special-effects definition: how many times finer the smoke, fire and spark effects are than the original (more particles, sharper textures). 5 by default; 'low' quality keeps the original; ?fx=N overrides. */
export const FX = Math.max(1, num('fx', 5));
export const FXTEX = FX >= 4 ? 4 : FX >= 2 ? 2 : 1;   // texture size multiplier (the particle count follows FX itself)

/** Fixed for the session: changing resolution mid-drag rebuilds every screen-sized buffer. */
export const DPR = Q.has('dpr') ? num('dpr', 1) : Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, PRESET.dprMax);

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
