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
  const roof = new THREE.CylinderGeometry(0.2, 1, 1.8 * size, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(W * 0.78, 1, D * 0.78); roof.translate(0, H + 0.9 * size, 0); parts.push(tint(roof.toNonIndexed(), TILE));
  const lean = new THREE.CylinderGeometry(0.15, 1, 1.0 * size, 4, 1); lean.rotateY(Math.PI / 4); lean.scale(W * 0.34, 1, D * 0.5); lean.translate(W * 0.72, H * 0.62 + 0.5 * size, D * 0.1); parts.push(tint(lean.toNonIndexed(), TILE));
  parts.push(box(0.7 * size, 1.6 * size, 0.7 * size, -W * 0.25, H + 1.5 * size, -D * 0.1, STONE));
  parts.push(box(1.1 * size, 2.0 * size, 0.1, 0, 1.0 * size, D / 2 + 0.02, WOOD));   // the door
  for (const x of [-3, -1.6, 1.8, 3.1]) parts.push(box(0.9 * size, 1.2 * size, 0.08, x * size, 2.4 * size, D / 2 + 0.03, DARK), box(0.45 * size, 1.2 * size, 0.1, x * size - 0.5 * size, 2.4 * size, D / 2 + 0.05, WOOD));
  for (const x of [-2, 2]) parts.push(box(0.8 * size, 1.1 * size, 0.08, W / 2 + 0.03, 2.4 * size, x * size * 0.8, DARK, Math.PI / 2));
  return parts;
}

/** A dry stone wall from a to b: blocks about 3.5 m long following the ground, each a little different in height and shade. */
export function wallParts(a, b, groundAt, rnd) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.5)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), parts = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = Math.min(groundAt(x0, z0), groundAt(x1, z1)), h = 0.95 + 0.3 * rnd();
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
export function buildScenery(scene, { groundAt, items = [], seed = 77 } = {}) {
  const rnd = mulberry32(seed), group = new THREE.Group(), parts = [];
  for (const it of items) {
    if (it.kind === 'farmhouse') { const y = groundAt(it.x, it.z); parts.push(...place(farmhouseParts(it.size ?? 1), it.x, y - 0.1, it.z, it.yaw ?? 0)); }
    else if (it.kind === 'wall') parts.push(...wallParts(it.from, it.to, groundAt, rnd));
    else if (it.kind === 'bridge') { const y = groundAt(it.x, it.z); parts.push(...place(bridgeParts(y), it.x, 0, it.z, Math.PI / 2 * 0)); }
  }
  const mat = makeLitMaterial({ vertexColors: true, roughness: 0.95 });
  const geo = parts.length ? mergeGeometries(parts, false) : null; parts.forEach((g) => g.dispose());
  let triangles = 0;
  if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); triangles = geo.attributes.position.count / 3; }
  scene.add(group);
  return { group, triangles, dispose() { scene.remove(group); geo?.dispose(); mat.dispose(); } };
}
