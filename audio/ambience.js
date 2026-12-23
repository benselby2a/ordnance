// The quiet life of the place: wind that follows the weather, rain, the sea, guns a long way off, and the engines of moving vehicles.
// All kept well under the drill and the gun, and pushed down for a moment when the gun fires (audio/blast.js owns the levels).
import { rng } from './foley.js';

const TAU = 2 * Math.PI, pole = (f, sr) => 1 - Math.exp(-TAU * f / sr);

/** Cross-fade the end of `raw` into its start so it loops with no seam. */
function loop(raw, fade) {
  const n = raw.length - fade, out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i / fade; out[i] = i < fade ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; }
  return norm(out);
}
function norm(out, peak = 0.9) { let m = 1e-9; for (const x of out) m = Math.max(m, Math.abs(x)); for (let i = 0; i < out.length; i++) out[i] *= peak / m; return out; }

/** Seamless beds, one channel each: 'wind' (soft gusts), 'rain' (a steady hiss with a patter so dense it is smooth), 'sea' (slow breakers). */
export function renderBed(kind, sr, { seed = 1, seconds = 7 } = {}) {
  const R = rng(seed * 3571 + kind.length), fade = Math.floor(sr * 0.8), n = Math.floor(sr * seconds) + fade, raw = new Float32Array(n);
  let a = 0, b = 0, h = 0, g = 0.5, gT = 0.5, k = 0.05; const off = R() * TAU, len = n - fade;
  const kh = pole({ wind: 90, rain: 700, sea: 80 }[kind] ?? 90, sr), ks = pole(0.5, sr);
  for (let i = 0; i < n; i++) {
    if (i % 12000 === 0) gT = R();
    g += (gT - g) * ks;
    if ((i & 63) === 0) k = pole(kind === 'wind' ? 260 + 520 * g : kind === 'rain' ? 6500 : 350 + 1500 * Math.pow(0.5 + 0.5 * Math.sin(TAU * i / len + off), 3), sr);
    a += (R() * 2 - 1 - a) * k; b += (a - b) * k; h += (b - h) * kh;
    raw[i] = (b - h) * (kind === 'wind' ? 0.35 + 0.9 * g : kind === 'rain' ? 0.9 + 0.2 * g : 0.25 + Math.pow(0.5 + 0.5 * Math.sin(TAU * i / len + off), 2));
  }
  return loop(raw, fade);
}

/** Engines by vehicle: firing rate in Hz (estimates: a V12 at cruising speed, a six-cylinder lorry), roughness, and how much track clatter. */
export const ENGINES = { panzer: { f: 92, rough: 0.35, track: 0.25 }, halftrack: { f: 78, rough: 0.3, track: 0.3 }, truck: { f: 66, rough: 0.25, track: 0 } };

/** A running engine as a seamless loop (a whole number of cycles): uneven firing, exhaust noise, and the tracks. */
export function renderEngine(kind, sr, { seed = 1 } = {}) {
  const E = ENGINES[kind] ?? ENGINES.truck, R = rng(seed * 877 + kind.length), fade = Math.floor(sr * 0.25), n = Math.floor(sr * 2.4) + fade, raw = new Float32Array(n);
  const cyl = Array.from({ length: 6 }, () => 1 + (R() - 0.5) * 2 * E.rough), kn = pole(700, sr), kl = pole(1100, sr), kt = pole(2600, sr); let ph = 0, nz = 0, lp = 0, t1 = 0, t2 = 0;
  for (let i = 0; i < n; i++) {
    ph += E.f * (1 + 0.012 * Math.sin(TAU * 1.25 * i / sr)) / sr; const c = Math.floor(ph) % 6, u = ph - Math.floor(ph), w = R() * 2 - 1;
    nz += (w - nz) * kn; const x = cyl[c] * Math.exp(-u * 5) * Math.sin(TAU * u * 1.5) + nz * 0.9 * cyl[c] * Math.exp(-u * 3);
    lp += (x - lp) * kl; t1 += (w - t1) * kt; t2 += (t1 - t2) * kt * 0.3;
    raw[i] = lp + E.track * (t1 - t2) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * 7.5 * i / sr), 2)) * 0.8;   // links laid down one after another: a soft pulse in the noise, not a click
  }
  return loop(raw, fade);
}

/** How loud the wind is for a wind speed in miles an hour: a breath even on a still day. */
export const windLevel = (mph) => 0.25 + 0.75 * Math.min(1, Math.max(0, mph || 0) / 25);
