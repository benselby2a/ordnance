// Procedural sprite textures for fire and smoke (no image files): turbulent, lumpy blobs instead of smooth round discs, so a fireball
// billows and a smoke column looks like gas, not a stack of ping-pong balls. Pure maths into a DataTexture; the same seed gives the same texture.
import * as THREE from 'three';
import { mulberry32, FXTEX } from '../render/params.js';

const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/** Tileable value noise on an n by n lattice, interpolated: returns f(x, y) in 0..1 for x, y in 0..1. */
function lattice(n, seed) {
  const r = mulberry32(seed), t = new Float64Array(n * n); for (let i = 0; i < t.length; i++) t[i] = r();
  return (x, y) => {
    const fx = x * n, fy = y * n, i = Math.floor(fx), j = Math.floor(fy), u = sm(fx - i), v = sm(fy - j);
    const a = t[(j % n) * n + (i % n)], b = t[(j % n) * n + ((i + 1) % n)], c = t[((j + 1) % n) * n + (i % n)], d = t[((j + 1) % n) * n + ((i + 1) % n)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
/** Four octaves of lattice noise, 0..1. */
export function turbulence(seed) {
  const o = [lattice(4, seed), lattice(8, seed + 1), lattice(16, seed + 2), lattice(32, seed + 3)];
  return (x, y) => (o[0](x, y) * 0.5 + o[1](x, y) * 0.28 + o[2](x, y) * 0.15 + o[3](x, y) * 0.07);
}

function make(N, fn) {
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = fn((x + 0.5) / N, (y + 0.5) / N), i = 4 * (y * N + x);
    px[i] = px[i + 1] = px[i + 2] = 255;
    px[i + 3] = Math.round(255 * Math.min(1, Math.max(0, a)));
  }
  const t = new THREE.DataTexture(px, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** A puff of smoke: a round body with a lumpy, torn edge and thinner patches. White; colour it with the material. */
export function smokeTexture(seed = 7, N = 64 * FXTEX) {
  const f = turbulence(seed);
  return make(N, (x, y) => { const d = Math.hypot(x - 0.5, y - 0.5) * 2, n = f(x, y); return sm((1 - d) * 1.5 - (1 - n) * 0.75) * (0.55 + 0.45 * n); });
}

/** A fireball: a bright core fading to a ragged, turbulent edge. White; colour it with the material (additive). */
export function fireTexture(seed = 11, N = 64 * FXTEX) {
  const f = turbulence(seed);
  return make(N, (x, y) => { const d = Math.hypot(x - 0.5, y - 0.5) * 2, n = f(x, y), core = Math.max(0, 1 - d); return Math.pow(core, 1.25) * (0.45 + 1.05 * n) + 0.25 * core * core * core; });
}
