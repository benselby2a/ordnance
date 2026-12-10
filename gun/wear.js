// Procedural paint and metal wear (task 3.L3): small tiling textures made from a seeded generator, no image files.
// They multiply the material colour: mottled paint with chipped spots and grime streaks, and brushed bare steel.
import * as THREE from 'three';

function lattice(N, seed) {
  let s = seed >>> 0; const g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; g[i] = s / 4294967296; }
  return g;
}
const smooth = (t) => t * t * (3 - 2 * t);
function fbm(x, y, size, grids) {   // tiling value noise, three octaves; x and y in 0..1
  let v = 0, amp = 0.5, tot = 0;
  grids.forEach((g, o) => {
    const N = 8 << o, fx = x * N, fy = y * N, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
    const at = (i, j) => g[((j % N + N) % N) * N + ((i % N + N) % N)];
    v += amp * ((at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty); tot += amp; amp *= 0.5;
  });
  return v / tot;
}

/** Worn paint: white-ish mottle, dark grime that runs down, and chips that show bare metal (lighter) or rust (darker, warm). */
export function wornPaintTexture(seed = 7, size = 128, { camo = false } = {}) {
  const grids = [lattice(8, seed), lattice(16, seed + 1), lattice(32, seed + 2)], chips = lattice(size, seed + 9);
  const cg = camo ? [lattice(8, seed + 40), lattice(16, seed + 41)] : null;
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, n = fbm(u, v, size, grids);
    let r = 0.84 + 0.22 * n, g = r, b = r;
    const streak = fbm(u * 3 % 1, v * 0.4, size, grids); r -= 0.11 * streak; g -= 0.11 * streak; b -= 0.13 * streak;   // grime running down
    if (cg) {   // disruptive camouflage: wavy ribbons of a darker mud-brown along the contours of a second noise field, soft edged
      const m = fbm(u, v, size, cg), k = 1 - smooth(Math.min(1, Math.max(0, (Math.abs(m - 0.5) - 0.09) / 0.03)));
      r *= 1 - 0.27 * k; g *= 1 - 0.32 * k; b *= 1 - 0.4 * k;
    }
    const c = chips[y * size + x];
    if (c > 0.985 && n > 0.45) { r = 1.0; g = 0.97; b = 0.92; }                    // chip to bare metal
    else if (c > 0.972 && n > 0.5) { r = 0.95; g = 0.55; b = 0.32; }              // rust bloom
    const i = 4 * (y * size + x);
    d[i] = Math.max(0, Math.min(255, r * 255)); d[i + 1] = Math.max(0, Math.min(255, g * 255)); d[i + 2] = Math.max(0, Math.min(255, b * 255)); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Brushed metal: faint streaks along one direction. */
export function brushedTexture(seed = 3, size = 128) {
  const g = lattice(8, seed), rows = lattice(size, seed + 5), d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = 0.86 + 0.14 * rows[y] * (0.6 + 0.4 * fbm(x / size, y / size, size, [g, lattice(16, seed + 1), lattice(32, seed + 2)])), i = 4 * (y * size + x);
    d[i] = d[i + 1] = d[i + 2] = Math.round(v * 255); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/**
 * Fine surface detail for bare and painted metal: a bump map of cast-metal grain, pitting and weld-like seams, and a roughness map in
 * which wear polishes some patches and leaves others dull. Grey values; the bump is read from the red channel, roughness from green.
 */
export function metalMaps(seed = 5, size = 128) {
  const grids = [lattice(8, seed), lattice(16, seed + 1), lattice(32, seed + 2)], pits = lattice(size, seed + 4);
  const b = new Uint8Array(size * size * 4), r = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, n = fbm(u, v, size, grids), i = 4 * (y * size + x);
    let h = 0.5 + 0.35 * (n - 0.5) + 0.12 * (pits[(y * 7 + x * 13) % (size * size)] - 0.5);   // grain
    if (pits[y * size + x] > 0.992) h -= 0.3;                                                   // a pit
    const seam = Math.abs(((v * 2) % 1) - 0.5) < 0.012 ? 0.18 : 0;                              // a raised seam every half tile
    h += seam;
    const g = Math.max(0, Math.min(255, h * 255)); b[i] = b[i + 1] = b[i + 2] = g; b[i + 3] = 255;
    const rough = Math.max(0.35, Math.min(1, 0.62 + 0.5 * (n - 0.5) + 0.1 * (pits[y * size + x] - 0.5)));
    r[i] = 255; r[i + 1] = Math.round(rough * 255); r[i + 2] = 255; r[i + 3] = 255;
  }
  const mk = (d) => { const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { bump: mk(b), rough: mk(r) };
}
