// Armour plates in the range (task 4.A1): the plate blocks with a stand, and hit marks (a hole with a torn lip,
// a dent with a scorch ring, or a bright skid) drawn where the shot arrived. Marks are procedural textures.
import * as THREE from 'three';
import { masonryTextures } from './paint.js';
import { toRender } from '../sim/frames.js';
import { brushedTexture } from '../gun/wear.js';

function markTexture(kind) {   // 64x64 RGBA drawn in code
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, i = 4 * (y * N + x);
    let r = 0, g = 0, b = 0, a = 0;
    if (kind === 'hole') {
      const rr = Math.hypot(u, v);
      if (rr < 0.5) { r = g = b = 5; a = 255; }                                          // the hole
      else if (rr < 0.72) { const k = (rr - 0.5) / 0.22; r = 170 - 60 * k; g = 160 - 60 * k; b = 150 - 60 * k; a = 255 * (1 - k * 0.5); }   // the torn bright lip
      else if (rr < 1) { r = g = b = 20; a = 140 * (1 - (rr - 0.72) / 0.28); }           // scorch
    } else if (kind === 'dent') {
      const rr = Math.hypot(u, v);
      if (rr < 0.45) { r = 35; g = 33; b = 30; a = 235; }                                // the crater
      else if (rr < 0.75) { const k = (rr - 0.45) / 0.3; r = 190 - 80 * k; g = 185 - 80 * k; b = 175 - 80 * k; a = 255 * (1 - k * 0.4); }   // the bright rim
      else if (rr < 1) { r = g = b = 15; a = 120 * (1 - (rr - 0.75) / 0.25); }
    } else {   // skid: a long bright gouge along u
      const w = Math.abs(v) * 5, along = Math.abs(u);
      if (w < 1 && along < 0.98) { const k = 1 - w; r = 215; g = 205; b = 190; a = 230 * k * (1 - along * 0.6); }
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = Math.max(0, Math.min(255, a));
  }
  const t = new THREE.DataTexture(d, N, N); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/** @param {THREE.Scene} scene @param {{x:number,y:number,z:number}} origin the trunnion in the render frame */
export function createPlates(scene, origin) {
  const group = new THREE.Group(); scene.add(group);
  const own = [], tex = { hole: markTexture('hole'), dent: markTexture('dent'), skid: markTexture('skid') }; own.push(...Object.values(tex));
  const brush = brushedTexture(11); own.push(brush);
  const mats = {
    plain: new THREE.MeshStandardMaterial({ color: 0x7c817e, roughness: 0.55, metalness: 0.7, map: brush }),
    hard: new THREE.MeshStandardMaterial({ color: 0x5e6a76, roughness: 0.4, metalness: 0.8, map: brush }),
    tank: new THREE.MeshStandardMaterial({ color: 0x6d6c5c, roughness: 0.75, metalness: 0.45 }),
    track: new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.9, metalness: 0.3 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xe8561c, roughness: 0.6, emissive: 0x8a2a08, emissiveIntensity: 0.6 }),
    stand: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.9, metalness: 0 }),
  }; own.push(...Object.values(mats));
  const colours = new Map(), colour = (c) => { if (!colours.has(c)) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.35 }); colours.set(c, m); own.push(m); } return colours.get(c); };
  const masonry = new Map();   // brick and sandbag materials, made when first needed
  const masonryMat = (kind) => {
    if (!masonry.has(kind)) { const t = masonryTextures(kind), m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2.5, roughness: 0.95, metalness: 0 }); m.userData.tile = t.tile; masonry.set(kind, m); own.push(m, t.map, t.bump); }
    return masonry.get(kind);
  };
  /** Scale a box's UVs so a texture repeat covers tile[0] x tile[1] metres on every face. */
  const tileUV = (geo, w, h, d, tile) => {
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // +x -x +y -y +z -z
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile[0], uv.getY(i) * dims[f][1] / tile[1]); }
    uv.needsUpdate = true; return geo;
  };
  const byId = new Map(); let items = [];

  function clear() { for (const it of items) { group.remove(it.node); it.node.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.userData.mat) o.userData.mat.dispose(); }); } items = []; byId.clear(); }

  /** Build meshes for plates made by sim/plates.js makePlate. */
  function set(plates) {
    clear();
    for (const p of plates) {
      const R = (v) => toRender({ x: v[0], y: v[1], z: v[2] }, origin, true), n = R(p.n), t1 = R(p.t1), up = R(p.up), c = toRender({ x: p.c[0], y: p.c[1], z: p.c[2] }, origin);
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(t1.x, t1.y, t1.z), new THREE.Vector3(up.x, up.y, up.z), new THREE.Vector3(n.x, n.y, n.z));
      const q = new THREE.Quaternion().setFromRotationMatrix(basis);
      const node = new THREE.Group(); node.position.set(c.x - n.x * p.e / 2, c.y - n.y * p.e / 2, c.z - n.z * p.e / 2); node.quaternion.copy(q);
      const mm = p.material ? masonryMat(p.material) : null, slab = new THREE.Mesh(mm ? tileUV(new THREE.BoxGeometry(p.width, p.height, p.e), p.width, p.height, p.e, mm.userData.tile) : new THREE.BoxGeometry(p.width, p.height, p.e), mm ? mm : p.tankId ? (p.running ? mats.track : p.color ? colour(p.color) : mats.tank) : p.faceHardened ? mats.hard : mats.plain); slab.castShadow = slab.receiveShadow = true; slab.visible = !p.hideSlab; node.add(slab);
      // a bright painted border so the target reads against the dunes at range
      if (!p.tankId) for (const [w, h, x, y] of [[p.width + 0.3, 0.12, 0, p.height / 2 + 0.06], [p.width + 0.3, 0.12, 0, -p.height / 2 - 0.06], [0.12, p.height, -p.width / 2 - 0.06, 0], [0.12, p.height, p.width / 2 + 0.06, 0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, p.e + 0.02), mats.frame); f.position.set(x, y, 0); node.add(f); }
      // a stand: two posts behind the plate
      if (!p.tankId) for (const sx of [-0.35, 0.35]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, p.height * 0.9 + 1.6, 0.12), mats.stand); post.position.set(sx * p.width, -p.height * 0.05 - 0.8, -p.e / 2 - 0.1); post.castShadow = true; node.add(post); }
      group.add(node);
      const it = { plate: p, node }; items.push(it); byId.set(p.id, it);
    }
  }

  /** A mark where the shot arrived: `armour` is the shotResult.armour object (u, w across and up the plate). */
  function mark(armour) {
    const it = byId.get(armour.plateId); if (!it) return;
    const kind = armour.outcome === 'perforated' ? 'hole' : armour.outcome === 'ricochet' ? 'skid' : 'dent';
    const size = kind === 'skid' ? 0.34 : 0.1 + 0.05 * Math.min(2, armour.energyFraction);
    const m = new THREE.MeshBasicMaterial({ map: tex[kind], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(size * (kind === 'skid' ? 1 : 1), size * (kind === 'skid' ? 0.3 : 1)), m); plane.userData.mat = m;
    plane.position.set(armour.u, armour.w, it.plate.e / 2 + 0.002);
    it.node.add(plane);
  }
  function clearMarks() { for (const it of items) for (const ch of [...it.node.children]) if (ch.userData.mat) { it.node.remove(ch); ch.geometry.dispose(); ch.userData.mat.dispose(); } }

  return { group, set, mark, clearMarks, clear, get count() { return items.length; }, get plates() { return items.map((i) => i.plate); }, dispose() { clear(); scene.remove(group); own.forEach((o) => o.dispose()); } };
}
