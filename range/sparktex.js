// A round spark sprite: a white-hot core in a short orange halo with a soft edge, so a spark reads as a bright dot from afar and as a round
// glowing bead up close (never a flat square). No image file: built from numbers once and shared.
import * as THREE from 'three';

let tex = null;
export function sparkTexture() {
  if (tex) return tex;
  const N = 64, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, core = Math.max(0, 1 - r / 0.3), halo = Math.max(0, 1 - r) ** 2.2, a = Math.min(1, core * 1.4 + halo * 0.9), i = 4 * (y * N + x);
    px[i] = 255; px[i + 1] = Math.round(190 + 65 * Math.min(1, core * 2)); px[i + 2] = Math.round(110 + 145 * Math.min(1, core * 1.6)); px[i + 3] = Math.round(255 * a);
  }
  tex = new THREE.DataTexture(px, N, N); tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}
