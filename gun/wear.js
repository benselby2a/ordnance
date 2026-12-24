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
  // years of use: long scrapes where gear has dragged across the paint, clusters of chips along edges, oily dark smears and dust-pale patches
  let rs = (seed * 7 + 3) >>> 0; const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; };
  const px = (x, y, f, tint) => {
    const i = 4 * (((Math.round(y) % size) + size) % size * size + ((Math.round(x) % size) + size) % size);
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, d[i + k] * f + (tint ? tint[k] : 0)));
  };
  for (let k = 0; k < Math.round(size / 5); k++) {   // scrapes
    let x = rnd() * size, y = rnd() * size; const a = rnd() * 3.14, len = size * (0.06 + 0.22 * rnd());
    for (let t = 0; t < len; t++) { px(x, y, 1.18, [14, 12, 10]); if (rnd() < 0.35) px(x + 1, y, 0.85); x += Math.cos(a); y += Math.sin(a) + (rnd() - 0.5) * 0.4; }
  }
  for (let k = 0; k < Math.round(size / 8); k++) {   // chip clusters
    const cx = rnd() * size, cy = rnd() * size, n = 3 + Math.floor(rnd() * 8);
    for (let j = 0; j < n; j++) { const x = cx + (rnd() - 0.5) * 14, y = cy + (rnd() - 0.5) * 14, r = 0.6 + rnd() * 1.6, bare = rnd() < 0.7;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) < r) px(x + dx, y + dy, bare ? 0.5 : 0.8, bare ? [20, 20, 22] : [40, 8, 0]); }
  }
  for (let k = 0; k < 6; k++) {   // oil smears and dust patches
    const cx = rnd() * size, cy = rnd() * size, r = size * (0.04 + 0.07 * rnd()), dark = k % 2 === 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const q = Math.hypot(dx, dy) / r;
      if (q < 1) px(cx + dx, cy + dy * 1.6, dark ? 1 - 0.22 * (1 - q) : 1 + 0.12 * (1 - q), dark ? null : [10, 8, 4]);
    }
  }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Brushed metal: faint streaks along one direction. */
export function brushedTexture(seed = 3, size = 128) {
  const g = lattice(8, seed), rows = lattice(size, seed + 5), d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = 0.86 + 0.14 * rows[y] * (0.6 + 0.4 * fbm(x / size, y / size, size, [g, lattice(16, seed + 1), lattice(32, seed + 2)])), i = 4 * (y * size + x);
    d[i] = d[i + 1] = d[i + 2] = Math.round(v * 255); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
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
  const mk = (d) => {
    const t = new THREE.DataTexture(d, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return { bump: mk(b), rough: mk(r) };
}

/**
 * Marks and chips for a small instrument: hairline scratches, paint chips with a pale edge, and a few dull rubbed patches.
 * Returns a colour multiplier map and a matching bump map. `paint` chips show dark bare steel; otherwise the marks are bright metal.
 */
export function scuffTexture(seed = 21, size = 256, { paint = true } = {}) {
  let s = seed >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const grids = [lattice(8, seed), lattice(16, seed + 1), lattice(32, seed + 2)];
  const col = new Float32Array(size * size).fill(1), hgt = new Float32Array(size * size).fill(0.5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {   // faint rubbed patches
    const n = fbm(x / size, y / size, size, grids); col[y * size + x] = 0.93 + 0.12 * n;
  }
  const put = (x, y, c, h) => { const i = ((Math.round(y) % size + size) % size) * size + ((Math.round(x) % size + size) % size); col[i] = c; hgt[i] = h; };
  for (let k = 0; k < 26; k++) {   // scratches: short, thin, mostly along the tube
    let x = rnd() * size, y = rnd() * size; const a = (rnd() < 0.7 ? 0 : rnd() * Math.PI) + (rnd() - 0.5) * 0.3, len = 8 + rnd() * 34, br = paint ? 1.35 : 1.7;
    for (let t = 0; t < len; t++) { put(x, y, br, 0.28); x += Math.cos(a); y += Math.sin(a) + (rnd() - 0.5) * 0.3; }
  }
  for (let k = 0; k < 22; k++) {   // chips: a small ragged blob, dark bare steel inside with a pale edge
    const cx = rnd() * size, cy = rnd() * size, r = 1.2 + rnd() * 2.6;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dy) * (0.8 + 0.4 * rnd());
      if (d < r) put(cx + dx, cy + dy, paint ? 0.34 : 1.6, 0.2);
      else if (d < r + 1) put(cx + dx, cy + dy, paint ? 1.3 : 1.2, 0.62);
    }
  }
  const c = new Uint8Array(size * size * 4), b = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, col[i] * 190)), h = Math.max(0, Math.min(255, hgt[i] * 255));
    c[4 * i] = c[4 * i + 1] = c[4 * i + 2] = v; c[4 * i + 3] = 255; b[4 * i] = b[4 * i + 1] = b[4 * i + 2] = h; b[4 * i + 3] = 255;
  }
  const mk = (d, srgb) => {
    const t = new THREE.DataTexture(d, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(c, true), bump: mk(b, false) };
}
