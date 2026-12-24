// The oasis: a small pond in a hollow beside the range, ringed by date palms and a little green. Pure decoration, placed from a seed.
// Palm geometry is plain maths (a bent, ringed trunk and a crown of feathered fronds), so it builds in Node and is tested there.
// Draw cost: two instanced meshes per palm shape plus the water; shells and bursts can knock palms down (destroyNear).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeLitMaterial } from '../render/materials.js';
import { mulberry32 } from '../render/params.js';
import { OASIS } from './heightfield.js';

/** A trunk: rings of 9 vertices up a curve that leans, thick at the foot, with raised leaf-scar rings. Returns BufferGeometry with vertex colours. */
export function trunkGeometry(rnd, h, lean, leanDir) {
  const ROWS = 16, SEG = 9, pos = [], col = [], idx = [];
  const curve = (t) => ({ x: Math.cos(leanDir) * lean * t * t * h, z: Math.sin(leanDir) * lean * t * t * h, y: t * h });
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS, c = curve(t), rad = (0.26 - 0.1 * t + 0.1 * Math.max(0, 0.12 - t) / 0.12 * 0.5) * (r % 2 ? 1 : 1.12);   // flared foot, ringed
    const shade = 0.78 + 0.22 * rnd();
    for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2; pos.push(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad); col.push(0.34 * shade, 0.26 * shade, 0.17 * shade); }
  }
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SEG; s++) { const a = r * SEG + s, b = r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, top: curve(1) };
}

/** One frond in its own frame: the rib runs along +x (length L), arching up then drooping, with leaflets on both sides sweeping forward and down. */
export function frondGeometry(rnd, L, droop) {
  const LEAF = 15, pos = [], col = [], idx = [];
  const rib = (t) => ({ x: L * t, y: L * (0.42 * t - droop * t * t), z: 0 });
  const tan = (t) => { const e = 0.01, a = rib(t), b = rib(t + e); const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy); return { x: dx / n, y: dy / n }; };
  const push = (p, g) => { pos.push(p.x, p.y, p.z); col.push(0.13 + 0.1 * g, 0.3 + 0.16 * g, 0.1 + 0.05 * g); return pos.length / 3 - 1; };
  for (let i = 0; i < LEAF; i++) {
    const t = 0.12 + 0.86 * i / (LEAF - 1), a = rib(t), tg = tan(t), len = L * 0.3 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (0.85 + 0.3 * rnd()), g = rnd();
    for (const side of [-1, 1]) {
      // the leaflet points out to the side, forward along the rib, and hangs down
      const dir = { x: tg.x * 0.55, y: tg.y * 0.55 - 0.55, z: side * 0.8 }, n = Math.hypot(dir.x, dir.y, dir.z);
      const tip = { x: a.x + dir.x / n * len, y: a.y + dir.y / n * len, z: dir.z / n * len }, w = L * 0.026;
      const p0 = push({ x: a.x - tg.x * w, y: a.y - tg.y * w, z: 0 }, g), p1 = push({ x: a.x + tg.x * w, y: a.y + tg.y * w, z: 0 }, g), p2 = push(tip, g * 0.6);
      idx.push(p0, p1, p2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A crown: 11 to 14 fronds spread round the top, the outer ones drooping more. */
export function crownGeometry(rnd, size) {
  const n = 11 + Math.floor(rnd() * 4), parts = [];
  for (let i = 0; i < n; i++) {
    const g = frondGeometry(rnd, size * (0.85 + 0.3 * rnd()), 0.55 + 0.7 * rnd());
    g.rotateZ(0.25 - rnd() * 0.5); g.rotateY(i / n * Math.PI * 2 + rnd() * 0.25);
    parts.push(g);
  }
  const m = mergeGeometries(parts); parts.forEach((g) => g.dispose()); return m;
}

/** An olive crown: a loose cluster of flattened, rounded blobs in silvery grey-green, wider than it is tall. */
export function oliveCrownGeometry(rnd, size, tint = [0.30, 0.38, 0.22], blobs = 8) {
  const parts = [];
  for (let i = 0; i < blobs; i++) {
    const g = new THREE.IcosahedronGeometry(1, 1), a = rnd() * Math.PI * 2, r = size * 0.55 * Math.sqrt(rnd()), s = size * (0.45 + 0.3 * rnd());
    g.scale(s * 1.25, s * 0.8, s * 1.25); g.translate(Math.cos(a) * r, (rnd() - 0.3) * size * 0.4, Math.sin(a) * r);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), tone = 0.85 + 0.3 * rnd();
    for (let k = 0; k < n; k++) {
      const up = Math.max(0, Math.min(1, g.attributes.position.getY(k) / size + 0.5)), v = tone * (0.8 + 0.35 * up);
      col[3 * k] = tint[0] * v;
      col[3 * k + 1] = tint[1] * v;
      col[3 * k + 2] = tint[2] * v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g.index ? g.toNonIndexed() : g);
  }
  const m = mergeGeometries(parts); parts.forEach((g) => g.dispose()); return m;
}

/** The ring of palms (and the water). Returns {destroyNear, palms, stats, dispose}. */
export function buildOasis(scene, { groundAt, seed = 21, count = 26, kind = 'palm', groves = [], clear = () => false } = {}) {
  const oak = kind === 'oak', olive = kind === 'olive' || oak;   // oaks and elms of the bocage stand like the olives, in groves, but taller and darker
  const rnd = mulberry32(seed), group = new THREE.Group(), own = [];
  const trunkMat = makeLitMaterial({ vertexColors: true, roughness: 1 }), leafMat = makeLitMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, env: 0.1 });
  own.push(trunkMat, leafMat);
  const variants = [0, 1, 2].map(() => {
    const h = oak ? 3.2 + rnd() * 1.4 : olive ? 1.6 + rnd() * 0.9 : 6 + rnd() * 5, lean = olive ? 0.12 + rnd() * 0.2 : 0.05 + rnd() * 0.12, dir = rnd() * 6.283, t = trunkGeometry(rnd, h, lean, dir),
      c = oak ? oliveCrownGeometry(rnd, 3.6 + rnd() * 1.2, [0.14, 0.26, 0.10], 15) : olive ? oliveCrownGeometry(rnd, 2.2 + rnd() * 0.8) : crownGeometry(rnd, 2.6 + rnd() * 0.8);
    c.translate(t.top.x, t.top.y, t.top.z); own.push(t.geometry, c); return { t, c, h, slots: [] };
  });
  const perVar = Math.ceil(count / variants.length);
  for (const v of variants) {
    v.trunks = new THREE.InstancedMesh(v.t.geometry, trunkMat, perVar); v.crowns = new THREE.InstancedMesh(v.c, leafMat, perVar);
    v.trunks.castShadow = v.crowns.castShadow = true; v.trunks.receiveShadow = true; v.trunks.frustumCulled = v.crowns.frustumCulled = false; v.trunks.count = v.crowns.count = 0;
    group.add(v.trunks, v.crowns);
  }
  const palms = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) {
    // most stand on a ring round the water, the rest scatter further out; none within 2 m of the pond's edge
    const ring = i < count * 0.7, a = rnd() * 6.283, r = ring ? OASIS.pond + 2.5 + rnd() * 5 : OASIS.pond + 8 + rnd() * 10;
    let x = OASIS.x + Math.cos(a) * r, z = OASIS.z + Math.sin(a) * r;
    if (olive) { const g = groves[i % groves.length], rr = g.r * Math.sqrt(rnd()); x = g.x + Math.cos(a) * rr; z = g.z + Math.sin(a) * rr; }   // olives stand in groves, not round water
    const v = variants[i % variants.length], s = 0.75 + rnd() * 0.5, k = v.slots.length;
    if (k >= perVar || clear(x, z)) continue;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.283); sc.set(s, s, s); p.set(x, groundAt(x, z) - 0.05, z); m4.compose(p, q, sc);
    v.trunks.setMatrixAt(k, m4); v.crowns.setMatrixAt(k, m4); v.slots.push(k); v.trunks.count = v.crowns.count = k + 1;
    palms.push({ x, z, v, k, h: v.h * s, r: olive ? (oak ? 1.6 : 1.2) : 0.4, colour: oak ? 0x3a5a2a : olive ? 0x6a7a4a : 0x5a7a3a, gone: false, y: groundAt(x, z) });
  }
  for (const v of variants) { v.trunks.instanceMatrix.needsUpdate = v.crowns.instanceMatrix.needsUpdate = true; }

  // the pond: a disc just under the rim of the hollow, reflecting the sky
  if (olive) { scene.add(group); return { destroyNear: (...a) => destroyNear(...a), palms, waterY: 0, triangles: 0, group, dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } }; }
  const waterY = -OASIS.depth * 0.9, pondG = new THREE.CircleGeometry(OASIS.pond * 1.3, 40).rotateX(-Math.PI / 2); own.push(pondG);
  const waterMat = makeLitMaterial({ color: new THREE.Color(0.02, 0.2, 0.22), roughness: 0.2, metalness: 0, env: 0.22, transparent: true, opacity: 0.95 }); own.push(waterMat);
  const water = new THREE.Mesh(pondG, waterMat); water.position.set(OASIS.x, waterY, OASIS.z); water.receiveShadow = true; group.add(water);
  scene.add(group);

  function destroyNear(x, z, r, maxH = 99) {
    const broke = [];
    for (const pl of palms) {
      if (pl.gone || pl.h > maxH + 8) continue;
      if (Math.hypot(pl.x - x, pl.z - z) > r + pl.r) continue;
      pl.gone = true; pl.v.trunks.setMatrixAt(pl.k, zero); pl.v.crowns.setMatrixAt(pl.k, zero); pl.v.trunks.instanceMatrix.needsUpdate = pl.v.crowns.instanceMatrix.needsUpdate = true;
      broke.push({ x: pl.x, y: pl.y + pl.h * 0.6, z: pl.z, colour: pl.colour });
    }
    return broke;
  }
  const triangles = variants.reduce((n, v) => n + (v.t.geometry.index.count + v.c.index.count) / 3 * v.slots.length, 0);
  return { destroyNear, palms, waterY, triangles, group, dispose() { scene.remove(group); own.forEach((o) => o.dispose()); } };
}
