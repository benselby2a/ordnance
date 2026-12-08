// The cached 3D noise texture (docs/engine.md, Noise). Four tiling noise fields are
// computed once into a small 3D texture and shaders read them with a lookup,
// instead of working noise out per pixel (about 60 evaluations: far too slow on
// phones). Extracted from canyon/scene.js (task 1.L1a).
import * as THREE from 'three';
import { mulberry32 } from './params.js';

const NOISE_N = 64;
export function makeNoiseTexture() {
  const N = NOISE_N, N3 = N * N * N, rnd = mulberry32(0x6A09E667);
  const data = new Uint8Array(N3 * 4), acc = new Float32Array(N3);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let ch = 0; ch < 4; ch++) {
    acc.fill(0);
    let amp = 0.5;
    for (const cell of [4, 2, 1]) {
      const M = N / cell, lat = new Float32Array(M * M * M);
      for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      // per-axis lattice index pair and smoothed weight for every texel coordinate
      const i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N);
      for (let x = 0; x < N; x++) { const f = x / cell, k = Math.floor(f); i0[x] = k % M; i1[x] = (k + 1) % M; w[x] = sm(f - k); }
      let o = 0;
      for (let z = 0; z < N; z++) {
        const z0 = i0[z] * M * M, z1 = i1[z] * M * M, wz = w[z];
        for (let y = 0; y < N; y++) {
          const y0 = i0[y] * M, y1 = i1[y] * M, wy = w[y];
          const a = z0 + y0, b = z0 + y1, c = z1 + y0, d = z1 + y1;
          for (let x = 0; x < N; x++, o++) {
            const x0 = i0[x], x1 = i1[x], wx = w[x];
            const e = lat[a + x0] + (lat[a + x1] - lat[a + x0]) * wx, f = lat[b + x0] + (lat[b + x1] - lat[b + x0]) * wx;
            const g = lat[c + x0] + (lat[c + x1] - lat[c + x0]) * wx, h = lat[d + x0] + (lat[d + x1] - lat[d + x0]) * wx;
            const p = e + (f - e) * wy, q = g + (h - g) * wy;
            acc[o] += amp * (p + (q - p) * wz);
          }
        }
      }
      amp *= 0.5;
    }
    for (let i = 0; i < N3; i++) data[i * 4 + ch] = Math.round(acc[i] * 255);
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

let cached = null;
/** The shared noise texture, built on first use. */
export const getNoise = () => (cached ||= makeNoiseTexture());
