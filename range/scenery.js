// Farm scenery for the Sicilian range: farmhouses, dry stone walls and a stone bridge, each kind merged into one vertex-coloured mesh.
// Decoration only: shells pass through it (keep it off the line of fire; data/environments/sicily.js places it). Plain maths and boxes, no image files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';

const tint = (g, c, jitter = 0, rnd = null) => {   // paint a geometry one colour (a little varied), as vertex colours
  const n = g.attributes.position.count, col = new Float32Array(n * 3), k = jitter && rnd ? 1 + (rnd() - 0.5) * jitter : 1;
  for (let i = 0; i < n; i++) { col[3 * i] = c[0] * k; col[3 * i + 1] = c[1] * k; col[3 * i + 2] = c[2] * k; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
};
const box = (w, h, d, x, y, z, c, ry = 0, rnd = null, jitter = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return tint(g.index ? g.toNonIndexed() : g, c, jitter, rnd);
};
const place = (parts, x, y, z, yaw) => parts.map((g) => { g.rotateY(yaw); g.translate(x, y, z); return g; });

const STUCCO = [0.80, 0.72, 0.55], STONE = [0.56, 0.52, 0.44], TILE = [0.62, 0.30, 0.20], DARK = [0.06, 0.05, 0.04], WOOD = [0.30, 0.20, 0.12];

/** A farmhouse (local frame, door side toward +z): a stuccoed block with a terracotta hip roof, a low annex, a chimney, a door and shuttered windows. */
export function farmhouseParts(size = 1) {
  const parts = [], W = 9 * size, D = 6.5 * size, H = 4.2 * size;
  parts.push(box(W, H, D, 0, H / 2, 0, STUCCO), box(W * 0.45, H * 0.62, D * 0.7, W * 0.72, H * 0.31, D * 0.1, STUCCO));
  const roof = new THREE.CylinderGeometry(0.2, 1, 1.8 * size, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.scale(W * 0.78, 1, D * 0.78);
  roof.translate(0, H + 0.9 * size, 0);
  parts.push(tint(roof.toNonIndexed(), TILE));
  const lean = new THREE.CylinderGeometry(0.15, 1, 1.0 * size, 4, 1);
  lean.rotateY(Math.PI / 4);
  lean.scale(W * 0.34, 1, D * 0.5);
  lean.translate(W * 0.72, H * 0.62 + 0.5 * size, D * 0.1);
  parts.push(tint(lean.toNonIndexed(), TILE));
  parts.push(box(0.7 * size, 1.6 * size, 0.7 * size, -W * 0.25, H + 1.5 * size, -D * 0.1, STONE));
  parts.push(box(1.1 * size, 2.0 * size, 0.1, 0, 1.0 * size, D / 2 + 0.02, WOOD));   // the door
  for (const x of [-3, -1.6, 1.8, 3.1]) parts.push(box(0.9 * size, 1.2 * size, 0.08, x * size, 2.4 * size, D / 2 + 0.03, DARK),
    box(0.45 * size, 1.2 * size, 0.1, x * size - 0.5 * size, 2.4 * size, D / 2 + 0.05, WOOD));
  for (const x of [-2, 2]) parts.push(box(0.8 * size, 1.1 * size, 0.08, W / 2 + 0.03, 2.4 * size, x * size * 0.8, DARK, Math.PI / 2));
  return parts;
}

const SLATE = [0.24, 0.25, 0.28], NSTONE = [0.62, 0.58, 0.48], BANK = [0.30, 0.24, 0.15], HEDGE = [0.13, 0.24, 0.09];

/** A tiling relief of long low swell crests with short wind chop on them (greyscale), for the sea's bump map. */
function waveTexture() {
  if (typeof document === 'undefined') return null;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = mulberry32(5);
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 34; i++) {   // crests: short bright dashes with a dark trough beside each, wrapped so the tile joins
    const x = r() * N, y = r() * N, len = 18 + r() * 40, w = 1 + r() * 2;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x + dx, y + dy, len, w);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(x + dx + 2, y + dy + w, len, w);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

/** A Norman cottage or barn (door side toward +z): grey-buff stone, a steep slate roof with gable ends, a chimney. */
export function cottageParts(size = 1, long = 1) {
  const parts = [], W = 10 * size * long, D = 6 * size, H = 3.6 * size;
  parts.push(box(W, H, D, 0, H / 2, 0, NSTONE));
  const roof = new THREE.CylinderGeometry(1, 1, W + 0.8, 3, 1); roof.rotateZ(Math.PI / 2); roof.scale(1, 1.5 * size, (D / 2 + 0.5) / 1); roof.rotateX(0);
  roof.translate(0, H + 0.35 * size, 0); parts.push(tint(roof.toNonIndexed(), SLATE));
  parts.push(box(0.8 * size, 1.8 * size, 0.8 * size, W * 0.3, H + 1.4 * size, 0, NSTONE));
  parts.push(box(1.0 * size, 2.0 * size, 0.1, -W * 0.15, 1.0 * size, D / 2 + 0.02, WOOD));
  for (const x of [-0.38, 0.1, 0.35]) {
    parts.push(box(0.8 * size, 1.1 * size, 0.08, x * W, 2.2 * size, D / 2 + 0.03, DARK));
    parts.push(box(1.0 * size, 0.12, 0.2, x * W, 1.6 * size, D / 2 + 0.08, [0.70, 0.67, 0.58]));   // the sill
    for (const sx of [-1, 1]) parts.push(box(0.35 * size, 1.1 * size, 0.06, x * W + sx * 0.65 * size, 2.2 * size, D / 2 + 0.06, [0.25, 0.32, 0.30]));   // grey-green shutters
  }
  parts.push(box(1.4 * size, 0.1, 0.35, -W * 0.15, 2.1 * size, D / 2 + 0.15, [0.70, 0.67, 0.58]));   // the lintel over the door
  parts.push(box(0.9 * size, 0.25 * size, 0.9 * size, W * 0.3, H + 2.4 * size, 0, [0.40, 0.22, 0.16]));   // the chimney pot
  parts.push(box(W + 0.9, 0.12, 0.3, 0, H + 1.8 * size, 0, [0.20, 0.21, 0.24]));   // the roof ridge cap
  for (const sx of [-1, 1]) parts.push(box(0.35, H, 0.35, sx * (W / 2), H / 2, D / 2, [0.70, 0.66, 0.56]));   // dressed stone corners
  return parts;
}

/** A shell-damaged cottage: four stone walls broken down to uneven heights, a gable end still standing, rubble and fallen beams, no roof. */
export function ruinParts(size = 1, rnd = Math.random) {
  const parts = [], W = 9 * size, D = 6 * size;
  const wall = (len, ax, x, z, hmax) => {   // a wall in short columns, each broken to its own height
    const n = Math.max(2, Math.round(len / 1.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5, h = hmax * (0.25 + 0.75 * rnd() * rnd() + (i === 0 || i === n - 1 ? 0.3 : 0));
      parts.push(ax ? box(len / n + 0.03, h, 0.5, x + t * len, h / 2, z, NSTONE, 0, rnd, 0.35) : box(0.5, h, len / n + 0.03, x, h / 2, z + t * len, NSTONE, 0, rnd, 0.35));
    }
  };
  wall(W, true, 0, D / 2, 3.4 * size); wall(W, true, 0, -D / 2, 2.2 * size); wall(D, false, -W / 2, 0, 5.0 * size); wall(D, false, W / 2, 0, 1.6 * size);
  const g = new THREE.BoxGeometry(0.4, 0.4, 0.4); g.dispose();
  // rubble
  for (let i = 0; i < 18; i++) parts.push(box(0.3 + 0.5 * rnd(), 0.2 + 0.3 * rnd(), 0.3 + 0.5 * rnd(), (rnd() - 0.5) * (W + 2), 0.15, (rnd() - 0.5) * (D + 3), [0.5 + 0.1 * rnd(), 0.46, 0.4],
    rnd() * 3));
  for (let i = 0; i < 4; i++) parts.push(box(3.5 * size, 0.18, 0.2, (rnd() - 0.5) * W * 0.6, 0.3 + 0.2 * rnd(), (rnd() - 0.5) * D * 0.5, WOOD, rnd() * 3));   // fallen beams
  return parts;
}

/** A village church: a stone nave with a slate roof and a square tower topped by a slate spire. */
export function churchParts(size = 1) {
  const parts = [], L = 16 * size, W = 7 * size, H = 6 * size;
  parts.push(box(L, H, W, 0, H / 2, 0, NSTONE));
  const roof = new THREE.CylinderGeometry(1, 1, L + 0.6, 3, 1);
  roof.rotateZ(Math.PI / 2);
  roof.scale(1, 1.8 * size, W / 2 + 0.4);
  roof.translate(0, H + 0.4 * size, 0);
  parts.push(tint(roof.toNonIndexed(), SLATE));
  parts.push(box(4.2 * size, 15 * size, 4.2 * size, -L / 2 + 1.5 * size, 7.5 * size, 0, NSTONE));
  const spire = new THREE.CylinderGeometry(0.05, 1, 7 * size, 4, 1);
  spire.rotateY(Math.PI / 4);
  spire.scale(2.7 * size, 1, 2.7 * size);
  spire.translate(-L / 2 + 1.5 * size, 15 * size + 3.5 * size, 0);
  parts.push(tint(spire.toNonIndexed(), SLATE));
  for (const x of [-4, 0, 4]) parts.push(box(0.6 * size, 2.4 * size, 0.1, x * size, 3.2 * size, W / 2 + 0.03, DARK));
  for (const x of [-5.5, -1.8, 1.8, 5.5]) for (const sz of [-1, 1]) parts.push(box(0.7 * size, H * 0.85, 0.9 * size, x * size, H * 0.42, sz * (W / 2 + 0.3), NSTONE));   // buttresses
  // the belfry openings
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) parts.push(box(dx ? 0.1 : 1.1 * size, 2.0 * size, dz ? 0.1 : 1.1 * size, -L / 2 + 1.5 * size + dx * 2.15 * size, 13.2 * size,
    dz * 2.15 * size, DARK));
  // the cross
  parts.push(box(0.12, 1.4 * size, 0.12, -L / 2 + 1.5 * size, 15 * size + 7.6 * size, 0, [0.15, 0.14, 0.13]), box(0.7 * size, 0.12, 0.12, -L / 2 + 1.5 * size, 15 * size + 7.9 * size, 0,
    [0.15, 0.14, 0.13]));
  parts.push(box(1.8 * size, 2.8 * size, 0.2, -L / 2 - 0.3, 1.4 * size, 0, WOOD, 0));   // west door
  return parts;
}

const CONC = [0.50, 0.50, 0.47], SEA = [0.16, 0.34, 0.50], IRON = [0.16, 0.14, 0.12];

/** A concrete pillbox: a squat block with a firing slit, a flat roof and a sloping earth bank piled against the back. */
export function bunkerParts(size = 1) {
  const W = 6 * size, D = 4.5 * size, H = 2.4 * size, parts = [];
  parts.push(box(W, H, D, 0, H / 2, 0, CONC), box(W + 0.4, 0.3, D + 0.4, 0, H + 0.15, 0, [0.44, 0.44, 0.41]));
  parts.push(box(W * 0.5, 0.35 * size, 0.1, 0, H * 0.62, D / 2 + 0.02, DARK));   // the firing slit
  const bank = new THREE.CylinderGeometry(0.4, 1, 1.6 * size, 4, 1);
  bank.rotateY(Math.PI / 4);
  bank.scale(W * 0.8, 1, D * 0.7);
  bank.translate(0, 0.8 * size, -D * 0.55);
  parts.push(tint(bank.toNonIndexed(), BANK));
  return parts;
}

/** A row of beach obstacles from a to b: crossed iron girders (Czech hedgehogs) every few metres. */
export function hedgehogParts(a, b, groundAt, rnd) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4)), parts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * 1.2, z = a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * 1.2, y = groundAt(x, z), yaw = rnd() * 3;
    for (const [rx, rz] of [[0.9, 0], [0, 0.9], [0.65, 0.65]]) {
      const g = new THREE.BoxGeometry(0.12, 1.5, 0.12);
      g.rotateZ(rx * 0.6);
      g.rotateX(rz * 0.6);
      g.rotateY(yaw);
      g.translate(x, y + 0.7, z);
      parts.push(tint(g.index ? g.toNonIndexed() : g, IRON, 0.3, rnd));
    }
  }
  return parts;
}

/** A hedgerow from a to b: an earth bank about a metre high topped by a dense hedge, in short lumpy blocks that follow the ground. */
export function hedgeParts(a, b, groundAt, rnd, gaps = [], lumps = 4, clear = () => false) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (lumps >= 4 ? 3 : 4.5))), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), parts = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, cx = a[0] + (b[0] - a[0]) * t, cz = a[1] + (b[1] - a[1]) * t;
    if (gaps.some((g) => Math.hypot(cx - g[0], cz - g[1]) < g[2]) || clear(cx, cz)) continue;   // a gateway, or a road through
    const y = groundAt(cx, cz), h = 2.0 + 1.3 * rnd(), seg = L / n + 0.2;
    parts.push(box(seg, 0.9, 2.0, cx, y + 0.35, cz, BANK, -ang, rnd, 0.25));
    parts.push(box(seg, h * 0.8, 1.3, cx, y + 0.8 + h * 0.4, cz, HEDGE, -ang, rnd, 0.4));   // the dense core
    for (let k = 0; k < lumps; k++) {   // leafy lumps along the top and both faces, each a squashed low-poly ball in its own green, so the outline is ragged and not a block
      const bl = new THREE.IcosahedronGeometry(1, 0), r = 0.7 + 0.6 * rnd(), top = k < 2, off = (k - (lumps - 1) / 2) * seg / lumps, sd = k % 2 ? 1 : -1;
      bl.scale(r * 1.5, r * (0.8 + 0.4 * rnd()), r * 1.1); bl.rotateY(rnd() * 3);
      const lx = off * Math.cos(ang), lz = off * Math.sin(ang), nx = -Math.sin(ang) * sd * (top ? 0 : 0.8), nz = Math.cos(ang) * sd * (top ? 0 : 0.8);
      bl.translate(cx + lx + nx, y + 0.8 + (top ? h + 0.1 : h * (0.3 + 0.5 * rnd())), cz + lz + nz);
      const hue = 0.85 + 0.5 * rnd(); parts.push(tint(bl.toNonIndexed(), [0.12 * hue, 0.24 * hue, 0.07 * hue], 0.3, rnd));
    }
  }
  return parts;
}

/** A dry stone wall from a to b: blocks about 3.5 m long following the ground, each a little different in height and shade. */
export function wallParts(a, b, groundAt, rnd, clear = () => false) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.5)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), parts = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (clear(cx, cz)) continue; const y = Math.min(groundAt(x0, z0), groundAt(x1, z1)), h = 0.95 + 0.3 * rnd();
    parts.push(box(L / n + 0.05, h + 0.3, 0.55, cx, y + h / 2 - 0.15, cz, STONE, -ang, rnd, 0.3));
    parts.push(box(L / n * 0.9, 0.12, 0.62, cx, y + h + 0.1, cz, [0.50, 0.46, 0.38], -ang, rnd, 0.2));   // the capping stones
  }
  return parts;
}

/** A stone bridge over the dry stream (road along x, stream along z): parapets on both sides and a dark arch mouth at each end of the embankment. */
export function bridgeParts(deckY, half = 6, span = 13) {
  const parts = [];
  for (const sz of [-1, 1]) {
    parts.push(box(span * 2 + 2, 0.9, 0.5, 0, deckY + 0.45, sz * (half - 0.3), STONE), box(span * 2 + 2, 0.12, 0.62, 0, deckY + 0.95, sz * (half - 0.3), [0.5, 0.46, 0.38]));
    for (const x of [-span, span]) parts.push(box(0.8, 1.2, 0.8, x, deckY + 0.6, sz * (half - 0.3), STONE));   // end posts
  }
  parts.push(box(span * 2 + 2, 0.12, half * 2 - 0.4, 0, deckY + 0.02, 0, [0.55, 0.5, 0.4]));   // the road
  return parts;
}

/**
 * @param {THREE.Scene} scene
 * @param {{groundAt:(x:number,z:number)=>number, items:object[], seed?:number}} o
 * @returns {{group:THREE.Group, triangles:number, dispose:()=>void}}
 */
export function buildScenery(scene, { groundAt, items = [], seed = 77, lumps = 4, clear = () => false } = {}) {
  const rnd = mulberry32(seed), group = new THREE.Group(), parts = [], seas = [], own = [], runs = [];   // runs: each hedge in 150 m lengths, each its own mesh so the ones out of view are not drawn
  for (const it of items) {
    if (it.kind === 'farmhouse') { const y = groundAt(it.x, it.z); parts.push(...place(farmhouseParts(it.size ?? 1), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'wall') parts.push(...wallParts(it.from, it.to, groundAt, rnd, clear));
    else if (it.kind === 'cottage') { const y = groundAt(it.x, it.z); parts.push(...place(cottageParts(it.size ?? 1, it.long ?? 1), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'ruin') { const y = groundAt(it.x, it.z); parts.push(...place(ruinParts(it.size ?? 1, rnd), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'church') { const y = groundAt(it.x, it.z); parts.push(...place(churchParts(it.size ?? 1), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'bunker') { const y = groundAt(it.x, it.z); parts.push(...place(bunkerParts(it.size ?? 1), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'hedgehogs') parts.push(...hedgehogParts(it.from, it.to, groundAt, rnd));
    // the sea (its own mesh) and lines of foam along the shore
    else if (it.kind === 'sea') {
      seas.push(it);
      for (const [dx, w, a] of [[0.6, 2.6, 0.9], [4, 1.2, 0.6], [11, 0.8, 0.4]]) {
        const f = new THREE.PlaneGeometry(w, 5800);
        f.rotateX(-Math.PI / 2);
        f.translate(it.x - dx, (it.y ?? 0.05) + 0.04, -2500);
        parts.push(tint(f.toNonIndexed(), [0.86 * a + 0.14, 0.88 * a + 0.12, 0.88 * a + 0.1]));
      }
    }
    else if (it.kind === 'hedge') {
      const L = Math.hypot(it.to[0] - it.from[0], it.to[1] - it.from[1]), n = Math.max(1, Math.ceil(L / 150));
      for (let i = 0; i < n; i++) {
        const a = [it.from[0] + (it.to[0] - it.from[0]) * i / n, it.from[1] + (it.to[1] - it.from[1]) * i / n], b = [it.from[0] + (it.to[0] - it.from[0]) * (i + 1) / n,
          it.from[1] + (it.to[1] - it.from[1]) * (i + 1) / n];
        runs.push(hedgeParts(a, b, groundAt, rnd, it.gaps ?? [], lumps, clear));
      }
    }
    else if (it.kind === 'bridge') { const y = groundAt(it.x, it.z); parts.push(...place(bridgeParts(y), it.x, 0, it.z, Math.PI / 2 * 0)); }
  }
  const mat = makeLitMaterial({ vertexColors: true, roughness: 0.95 });
  const geo = parts.length ? mergeGeometries(parts, false) : null; parts.forEach((g) => g.dispose());
  let triangles = 0;
  if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); triangles = geo.attributes.position.count / 3; }
  const runGeos = [];
  for (const rp of runs) {
    if (!rp.length) continue;
    const g = mergeGeometries(rp, false);
    rp.forEach((q) => q.dispose());
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    runGeos.push(g);
    triangles += g.attributes.position.count / 3;
  }
  for (const it of seas) {   // the sea: a plane with a tiling wave relief, lit like water (glossy), so it catches the sky
    const tex = waveTexture(); if (tex) { tex.repeat.set(4000 / 9, 6000 / 9); own.push(tex); }
    const sm = makeLitMaterial({ color: new THREE.Color(...SEA), roughness: 0.18, metalness: 0.1, ...(tex ? { bumpMap: tex, bumpScale: 3 } : {}) }); own.push(sm);
    const sg = new THREE.PlaneGeometry(4000, 6000); sg.rotateX(-Math.PI / 2); sg.translate(it.x - 2000, it.y ?? 0.05, -2500); own.push(sg);
    const sea = new THREE.Mesh(sg, sm); sea.receiveShadow = true; sea.frustumCulled = false; group.add(sea);
  }
  scene.add(group);
  return { group, triangles, dispose() { scene.remove(group); geo?.dispose(); runGeos.forEach((g) => g.dispose()); mat.dispose(); own.forEach((o) => o.dispose()); } };
}
