// Armour plates in the range (task 4.A1): the plate blocks with a stand, and hit marks (a hole with a torn lip,
// a dent with a scorch ring, or a bright skid) drawn where the shot arrived. Marks are procedural textures.
import * as THREE from 'three';
import { masonryTextures } from './paint.js';
import { gatherSkin, cutMark } from './wrap.js';
import { toRender } from '../sim/frames.js';
import { brushedTexture } from '../gun/wear.js';

const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Smooth angular noise: a ragged edge round a hole. */
const ragged = (th, seed, k = 6) => {
  const p = (th + Math.PI) / (2 * Math.PI) * k, i = Math.floor(p), f = p - i, e = f * f * (3 - 2 * f);
  return hash(seed + (i % k)) * (1 - e) + hash(seed + ((i + 1) % k)) * e;
};
function markTexture(kind) {   // 128x128 RGBA drawn in code: a torn hole, a dished dent, a bright gouge
  const N = 128, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, i = 4 * (y * N + x), rr = Math.hypot(u, v), th = Math.atan2(v, u);
    let r = 0, g = 0, b = 0, a = 0;
    if (kind === 'hole') {
      const edge = 0.26 + 0.12 * ragged(th, 3, 7), petal = 0.52 + 0.2 * ragged(th, 17, 7);          // a ragged hole, then petals of torn metal bent outward
      const soot = Math.max(0, 1 - rr) * (0.55 + 0.45 * ragged(th * 3, 29, 12));                       // black streaks thrown out round the hole
      if (rr < edge) { r = g = b = 3; a = 255; }
      else if (rr < petal) {
        const k = (rr - edge) / (petal - edge), lit = 0.55 + 0.45 * Math.cos(th * 3.5 + 1);
        r = (200 - 80 * k) * lit;
        g = (188 - 80 * k) * lit;
        b = (172 - 80 * k) * lit;
        a = 255 * (1 - k * 0.35);
      }
      else if (rr < 1) { const k = (rr - petal) / (1 - petal); r = g = b = 16; a = 190 * soot * (1 - k * 0.6); }
    } else if (kind === 'dent') {
      const shade = Math.cos(th - 0.8);   // lit from the upper left: a bright rim on one side, shadow on the other
      if (rr < 0.4) { const k = rr / 0.4; r = 50 + 60 * (1 - k) * (-shade * 0.5 + 0.5); g = r * 0.97; b = r * 0.93; a = 230; }
      else if (rr < 0.62) {
        const k = (rr - 0.4) / 0.22, lit = 0.35 + 0.65 * (shade * 0.5 + 0.5);
        r = 215 * lit * (1 - 0.3 * k);
        g = 208 * lit * (1 - 0.3 * k);
        b = 195 * lit * (1 - 0.3 * k);
        a = 255 * (1 - k * 0.5);
      }
      else if (rr < 1) { r = g = b = 28; a = 120 * (1 - (rr - 0.62) / 0.38) * (0.6 + 0.4 * ragged(th * 2, 41, 9)); }
    } else if (kind === 'burn') {   // a scorched, heat-tinted smudge with soot thrown out in streaks
      const streak = 0.55 + 0.45 * ragged(th * 5, 61, 16), fall = Math.max(0, 1 - rr);
      if (rr < 1) { const tint = Math.max(0, 1 - Math.abs(rr - 0.38) / 0.22); r = 16 + 75 * tint; g = 12 + 40 * tint; b = 9 + 14 * tint; a = 255 * Math.pow(fall, 0.9) * streak; }
    } else if (kind === 'chips') {   // flecks of paint knocked off to show bare steel, with scratches radiating from the centre
      const cell = 7, cx = Math.floor(x / cell), cy = Math.floor(y / cell), h1 = hash(cx * 17 + cy * 131 + 5), h2 = hash(cx * 53 + cy * 7 + 9);
      const fx = (x % cell) / cell - 0.5 - (h1 - 0.5) * 0.5, fy = (y % cell) / cell - 0.5 - (h2 - 0.5) * 0.5, density = Math.pow(Math.max(0, 1 - rr), 0.8);
      const size = (0.08 + 0.3 * hash(cx * 29 + cy * 3 + 1) * hash(cx * 5 + cy * 41 + 2)) * (0.4 + density) * (1 + 0.5 * ragged(th * 4 + cx, 9, 7));
      if (h1 < 0.1 + 0.6 * density && rr < 0.98 && Math.hypot(fx, fy) < size) { const bare = h2 > 0.28; r = bare ? 118 : 92; g = bare ? 115 : 56; b = bare ? 108 : 36; a = 225; }
      else if (h1 < 0.15 + 0.7 * density && rr < 0.98 && Math.hypot(fx, fy) < size + 0.1) { r = g = b = 20; a = 190; }   // a dark lip round each chip
      const ang = Math.abs(((th + Math.PI) / (Math.PI / 4.5)) % 1 - 0.5), ray = Math.floor((th + Math.PI) / (Math.PI / 4.5));
      if (rr > 0.18 && rr < 0.3 + 0.35 * hash(ray + 70) && ang * rr < 0.008 + 0.012 * hash(ray + 3)) { r = 170; g = 165; b = 155; a = Math.max(a, 70 * (1 - rr)); }   // a scratch
    } else {   // skid: a bright gouge along u, a dark soot smear beside it, and a few flecks
      const w = Math.abs(v) * (3.5 + 2 * ragged(u * 3, 5, 10)), along = Math.abs(u);
      if (w < 1 && along < 0.98) { const k = 1 - w; r = 225; g = 214; b = 196; a = 245 * k * (1 - along * 0.55); }
      else if (Math.abs(v) < 0.55 && along < 0.95) { r = g = b = 22; a = 90 * (1 - Math.abs(v) / 0.55) * (1 - along * 0.5); }
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = Math.max(0, Math.min(255, a));
  }
  const t = new THREE.DataTexture(d, N, N); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** @param {THREE.Scene} scene @param {{x:number,y:number,z:number}} origin the trunnion in the render frame */
export function createPlates(scene, origin) {
  const group = new THREE.Group(); scene.add(group);
  const own = [], tex = { hole: markTexture('hole'), dent: markTexture('dent'), skid: markTexture('skid'), burn: markTexture('burn'), chips: markTexture('chips') }; own.push(...Object.values(tex));
  const brush = brushedTexture(11); own.push(brush);
  const mats = {
    plain: new THREE.MeshStandardMaterial({ color: 0x7c817e, roughness: 0.55, metalness: 0.7, map: brush }),
    hard: new THREE.MeshStandardMaterial({ color: 0x5e6a76, roughness: 0.4, metalness: 0.8, map: brush }),
    tank: new THREE.MeshStandardMaterial({ color: 0x6d6c5c, roughness: 0.75, metalness: 0.45 }),
    track: new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.9, metalness: 0.3 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xe8561c, roughness: 0.6, emissive: 0x8a2a08, emissiveIntensity: 0.6 }),
    stand: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.9, metalness: 0 }),
  }; own.push(...Object.values(mats));
  const colours = new Map(), colour = (c) => {
    if (!colours.has(c)) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.35 }); colours.set(c, m); own.push(m); }
    return colours.get(c);
  };
  const masonry = new Map();   // brick and sandbag materials, made when first needed
  const masonryMat = (kind) => {
    if (!masonry.has(kind)) {
      const t = masonryTextures(kind), m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2.5, roughness: 0.95, metalness: 0 });
      m.userData.tile = t.tile;
      masonry.set(kind, m);
      own.push(m, t.map, t.bump);
    }
    return masonry.get(kind);
  };
  /** Scale a box's UVs so a texture repeat covers tile[0] x tile[1] metres on every face. */
  const tileUV = (geo, w, h, d, tile) => {
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // +x -x +y -y +z -z
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile[0], uv.getY(i) * dims[f][1] / tile[1]); }
    uv.needsUpdate = true; return geo;
  };
  const byId = new Map(); let items = [], worn = [];   // worn: the marks that lie on a vehicle's model

  function clear() {
    takeOff();
    for (const it of items) { group.remove(it.node); it.node.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.userData.mat) o.userData.mat.dispose(); }); }
    items = [];
    byId.clear();
  }

  /** Build meshes for plates made by sim/plates.js makePlate. */
  function set(plates) {
    clear();
    for (const p of plates) {
      const R = (v) => toRender({ x: v[0], y: v[1], z: v[2] }, origin, true), n = R(p.n), t1 = R(p.t1), up = R(p.up), c = toRender({ x: p.c[0], y: p.c[1], z: p.c[2] }, origin);
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(t1.x, t1.y, t1.z), new THREE.Vector3(up.x, up.y, up.z), new THREE.Vector3(n.x, n.y, n.z));
      const q = new THREE.Quaternion().setFromRotationMatrix(basis);
      const node = new THREE.Group(); node.position.set(c.x - n.x * p.e / 2, c.y - n.y * p.e / 2, c.z - n.z * p.e / 2); node.quaternion.copy(q);
      const mm = p.material ? masonryMat(p.material) : null, slab = new THREE.Mesh(mm ? tileUV(new THREE.BoxGeometry(p.width, p.height, p.e), p.width, p.height, p.e, mm.userData.tile)
        : new THREE.BoxGeometry(p.width, p.height, p.e), mm ? mm : p.tankId ? (p.running ? mats.track : p.color ? colour(p.color) : mats.tank) : p.faceHardened ? mats.hard : mats.plain);
      slab.castShadow = slab.receiveShadow = true;
      slab.visible = !p.hideSlab;
      node.add(slab);
      const cols = [];   // a wall is built of columns, so a hit can bring part of it down
      if (mm) {
        slab.visible = false;
        const N = Math.max(6, Math.round(p.width / 0.3)), cw = p.width / N;   /* columns 0.3 m wide: twice as fine as they were */
        for (let i = 0; i < N; i++) {
          const c = new THREE.Mesh(tileUV(new THREE.BoxGeometry(cw, p.height, p.e), cw, p.height, p.e, mm.userData.tile), mm);
          c.position.x = -p.width / 2 + cw * (i + 0.5);
          c.castShadow = c.receiveShadow = true;
          c.userData.cx = c.position.x;
          c.userData.cw = cw;
          c.userData.h = p.height;
          node.add(c);
          cols.push(c);
        }
      }
      // a bright painted border so the target reads against the dunes at range
      if (!p.tankId) for (const [w, h, x, y] of [[p.width + 0.3, 0.12, 0, p.height / 2 + 0.06], [p.width + 0.3, 0.12, 0, -p.height / 2 - 0.06], [0.12, p.height, -p.width / 2 - 0.06, 0],
        [0.12, p.height, p.width / 2 + 0.06, 0]]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, p.e + 0.02), mats.frame);
        f.position.set(x, y, 0);
        node.add(f);
      }
      // a stand: two posts behind the plate
      if (!p.tankId) for (const sx of [-0.35, 0.35]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, p.height * 0.9 + 1.6, 0.12), mats.stand);
        post.position.set(sx * p.width, -p.height * 0.05 - 0.8, -p.e / 2 - 0.1);
        post.castShadow = true;
        node.add(post);
      }
      group.add(node);
      const it = { plate: p, node, cols, rubble: [] }; items.push(it); byId.set(p.id, it);
    }
  }

  /** A mark where the shot arrived: `armour` is the shotResult.armour object (u, w across and up the plate). */
  function mark(armour, snap = null, body = null) {   // body: the vehicle's model, whose skin the mark is cut from; snap: {point, normal} in the world frame: where the model's own skin is, if it is not where the plate is
    const it = byId.get(armour.plateId); if (!it) return;
    const kind = armour.outcome === 'perforated' ? 'hole' : armour.outcome === 'ricochet' ? 'skid' : 'dent';
    const size = kind === 'skid' ? 0.36 : 0.16 + 0.07 * Math.min(2, armour.energyFraction);
    const hv = (k) => hash(armour.u * 37.1 + armour.w * 91.7 + k), tank = !!it.plate.tankId, z0 = it.plate.e / 2 + (it.plate.hideSlab ? 0.03 : 0.002);
    let skin = null;
    const lay = (kindTex, w, h, off, order, roll = 0) => {   // one decal layer; later layers sit a hair closer to the viewer
      if (body) { wear(skin, kindTex, w, h, 0.004 + 4 * off, order, roll); return; }
      const m = new THREE.MeshBasicMaterial({ map: tex[kindTex], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); plane.userData.mat = m; plane.rotation.z = roll;
      if (snap) {   // lie on the model's skin: the normal, turned into the plate's frame, and a hair off the surface
        it.node.updateWorldMatrix(true, false);
        const inv = it.node.matrixWorld.clone().invert(), p = snap.point.clone().addScaledVector(snap.normal, 0.004 + 4 * off).applyMatrix4(inv),
          nl = snap.normal.clone().transformDirection(inv).normalize();
        plane.position.copy(p); plane.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nl); plane.rotateZ(roll);
      } else plane.position.set(armour.u, armour.w, z0 + off);
      it.node.add(plane); return plane;
    };
    if (tank) {   // on a vehicle a hit leaves a scorched patch, a scatter of chipped paint and a dished mark, each turned a different way
      const big = Math.min(1.6, 0.8 + 0.4 * armour.energyFraction);
      if (body) {
        const at = snap?.point ?? it.node.localToWorld(new THREE.Vector3(armour.u, armour.w, z0)), out = snap?.normal ?? new THREE.Vector3(0, 0, 1).transformDirection(it.node.matrixWorld);
        skin = gatherSkin(body, at, out, size * 5.2 * big * 0.75);   // as far as the largest layer's corners
      }
      if (kind !== 'skid') { lay('burn', size * 5.2 * big, size * 5.2 * big, 0.0004, 2, hv(1) * 6.28); lay('chips', size * 3.6 * big, size * 3.6 * big, 0.0008, 3, hv(2) * 6.28); }
      else { lay('burn', size * 2.4, size * 0.9, 0.0004, 2); lay('chips', size * 1.6, size * 1.1, 0.0008, 3); }
      lay(kind, size * (kind === 'skid' ? 1.5 : 1.7), size * (kind === 'skid' ? 0.45 : 1.7), 0.0012, 4, kind === 'hole' ? hv(3) * 6.28 : 0);
      return;
    }
    lay(kind, size, kind === 'skid' ? size * 0.3 : size, 0, 2);
  }
  /**
   * A shot into masonry. Each column of the wall (0.3 m wide) is cut down by a crater centred on the hit at height v (up the plate): columns near the
   * centre come down altogether, the ones round it are broken off at a height that follows the crater's curve plus a ragged amount that differs
   * with every hit, and loose bricks or bags tumble out onto the ground in front. Returns where the debris should fly from, or null.
   */
  function damage(plateId, u, r, v = null) {
    const it = byId.get(plateId); if (!it || !it.cols.length) return null; let hit = false;
    const H = it.plate.height, e = it.plate.e, seed = u * 37.1 + (v ?? 0) * 91.7 + r * 13.3, vv = v ?? 0;
    for (const c of it.cols) {
      const dx = Math.abs(c.userData.cx - u), reach = r + 0.2 * hash(seed + c.userData.cx * 5.1); if (dx > reach) continue;
      const bite = Math.sqrt(Math.max(0, 1 - (dx / reach) ** 2));   // 1 at the middle of the crater, 0 at its edge
      const rag = (hash(seed + c.userData.cx * 17.3) - 0.5) * 0.45 * r;   // each column breaks at its own height
      // the column keeps what is below the crater: lower where the crater is deeper; the middle columns come down whole
      const h = bite > 0.82 ? 0.06 * H : Math.max(0.06 * H, Math.min(c.userData.h, vv + H / 2 - r * bite * 1.1 + rag));
      if (h >= c.userData.h - 0.02) continue;
      c.geometry.dispose();
      c.geometry = tileUV(new THREE.BoxGeometry(c.userData.cw, h, e), c.userData.cw, h, e, c.material.userData.tile);
      c.userData.h = h;
      c.position.y = -H / 2 + h / 2;
      c.userData.down = true;
      hit = true;
    }
    if (!hit) return null;
    const mm = it.cols[0].material, n = 5 + Math.floor(hash(seed + 3) * 6);   // loose pieces on the ground in front of the wall
    for (let k = 0; k < n && it.rubble.length < 48; k++) {
      const sz = 0.1 + 0.2 * hash(seed + k * 7.7), m = new THREE.Mesh(tileUV(new THREE.BoxGeometry(sz * (1 + hash(seed + k) * 0.8), sz * (0.6 + hash(seed + k + 9) * 0.5), sz), sz, sz, sz,
        mm.userData.tile), mm);
      m.position.set(u + (hash(seed + k * 3.1) - 0.5) * r * 2.2, -H / 2 + sz * 0.3, e / 2 + 0.05 + hash(seed + k * 5.3) * (0.4 + r * 0.5));
      m.rotation.set(hash(seed + k * 1.3) * 0.6, hash(seed + k * 2.9) * 6.28, hash(seed + k * 4.1) * 0.6);
      m.castShadow = m.receiveShadow = true; it.node.add(m); it.rubble.push(m);
    }
    const pt = new THREE.Vector3(u, vv, 0); it.node.localToWorld(pt); return pt;
  }
  /** Put one layer of a mark on every part of the vehicle it touches. */
  function wear(skin, kindTex, w, h, lift, order, roll) {
    const m = new THREE.MeshBasicMaterial({ map: tex[kindTex], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order });
    for (const part of skin.parts) {
      const cut = cutMark(skin, part, { w, h, lift, roll }); if (!cut) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cut.position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(cut.uv, 2));
      const q = new THREE.Mesh(g, m); q.userData.decal = true; q.renderOrder = order; part.obj.add(q); worn.push(q);
    }
  }
  function takeOff() { for (const q of worn) { q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); } worn = []; }
  function clearMarks() { takeOff(); for (const it of items) for (const ch of [...it.node.children]) if (ch.userData.mat) { it.node.remove(ch); ch.geometry.dispose(); ch.userData.mat.dispose(); } }

  return { group, set, mark, damage, clearMarks, clear, get worn() {
    return worn;
  }, get count() {
    return items.length;
  }, get fallen() {
    return items.reduce((n, i) => n + i.cols.filter((c) => c.userData.down).length, 0);
  }, get plates() {
    return items.map((i) => i.plate);
  }, dispose() {
    clear();
    scene.remove(group);
    own.forEach((o) => o.dispose());
  } };
}
