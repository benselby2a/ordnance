// Range props (task 1.C4): distance boards at exact distances from the trunnion, and
// the firing point, sandbags and an ammunition box. Render frame (docs/conventions.md).
// A board stands on the range centre line at distance d from the trunnion measured along -z,
// so "1,000 yd" is the same number here as in the sim (the origin comes from data/range.js).
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { contactBlob } from '../render/contact.js';
import { rbox } from '../gun/rbox.js';
import { staticShot } from './shell3d.js';
import { trunnionRender } from '../sim/frames.js';

const BOARD_W = 3.2, BOARD_H = 2.2, POST_H = 3.0;

function labelTexture(text) {
  if (typeof document === 'undefined') return null;          // Node tests build without a canvas
  const c = document.createElement('canvas'); c.width = 256; c.height = 176;
  const g = c.getContext('2d');
  g.fillStyle = '#efe9d8'; g.fillRect(0, 0, 256, 176);
  g.fillStyle = '#b3261e'; g.fillRect(0, 0, 256, 18); g.fillRect(0, 158, 256, 18);
  g.fillStyle = '#1b1b1b'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

/** Spilled sand: a low heap that runs out to nothing at an uneven rim, one unit in radius and height, its rim just under the ground. */
function heapGeometry() {
  const g = new THREE.LatheGeometry([[0.001, 0.75], [0.16, 0.69], [0.34, 0.47], [0.55, 0.17], [0.78, -0.08], [1.05, -0.3]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 14),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5); P.setX(i, x * k); P.setZ(i, z * k); }
  g.computeVertexNormals(); return g;
}

/**
 * @param {THREE.Scene} scene
 * @param {{range: typeof import('../data/range.js').default, groundAt: (x:number,z:number)=>number}} opts
 * @returns {{ boards: {yd:number, d:number, position: THREE.Vector3, object: THREE.Object3D}[], group: THREE.Group, dispose: () => void }}
 */
export function buildProps(scene, { range, groundAt, boards: showBoards = true }) {
  const tr = trunnionRender(range);
  const group = new THREE.Group(), disposables = [];
  const mat = (p) => { const m = makeLitMaterial(p); disposables.push(m); return m; };
  const geo = (g) => { disposables.push(g); return g; };
  const wood = mat({ color: new THREE.Color(0.30, 0.22, 0.14), roughness: 0.9 });
  const postGeo = geo(new THREE.BoxGeometry(0.12, POST_H, 0.12));
  const boardGeo = geo(new THREE.BoxGeometry(BOARD_W, BOARD_H, 0.06));

  const breakables = [];   // boards: what a stray shell can knock down
  const boards = range.boardsYd.map((yd, i) => {
    const d = range.boardsM[i], z = tr.z - d, x = -9, y0 = groundAt(x, z);
    const obj = new THREE.Group(); obj.position.set(x, y0, z);
    for (const px of [-BOARD_W * 0.38, BOARD_W * 0.38]) {
      const p = new THREE.Mesh(postGeo, wood); p.position.set(px, POST_H / 2, 0); p.castShadow = p.receiveShadow = true; obj.add(p);
    }
    const tex = labelTexture(String(yd)); if (tex) disposables.push(tex);
    const face = mat({ map: tex, color: tex ? 0xffffff : 0xe8e2d0, roughness: 0.8 });
    const edge = mat({ color: 0xe8e2d0, roughness: 0.8 });
    const b = new THREE.Mesh(boardGeo, [edge, edge, edge, edge, face, edge]);   // +z face looks back at the gun
    b.position.set(0, POST_H - BOARD_H / 2 + 0.3, 0); b.castShadow = b.receiveShadow = true; obj.add(b);
    group.add(obj); obj.visible = showBoards; if (showBoards) breakables.push({ nodes: [obj], x, z, r: 1.6, h: 3, colour: 0xe8e2d0 });   // a mission can take the distance boards away
    return { yd, d, position: obj.position, object: obj };
  });

  // firing point: a rough, half-finished ring of sandbags: uneven courses, gaps, slumped and fallen bags, a few left lying about
  // a lumpy, pillowed bag: a subdivided box with its ends pinched, a bulging belly and noisy lumps (a function of position, so the faces stay joined)
  const bagGeo = geo((() => {
    const g = new THREE.BoxGeometry(0.5, 0.2, 0.28, 12, 6, 7), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const u = x / 0.25, e = Math.abs(u);
      const belly = 1 + 0.15 * (1 - u * u), pinch = 1 - 0.4 * Math.pow(e, 4);   // fat in the middle, squeezed and puckered at the ends
      const lump = 1 + 0.035 * Math.sin(x * 23 + z * 17) * Math.sin(y * 29 + x * 11) + 0.025 * Math.sin(z * 31 - y * 19 + 2);
      y = y * belly * pinch * lump + 0.03 * (1 - u * u) * Math.sign(y || 1) * 0 + 0.006 * Math.sin(x * 40 + z * 33);
      z *= pinch * (1 + 0.12 * (1 - u * u)) * lump; x *= 1 - 0.04 * Math.abs(z / 0.14);
      P.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const N = g.attributes.normal;   // faces were separate: blend each normal toward the one from a rounded body so the bag reads as a soft pillow, not a block
    for (let i = 0; i < P.count; i++) {
      const rx = P.getX(i) / 0.0625, ry = P.getY(i) / 0.02, rz = P.getZ(i) / 0.02 * 0.25, l = Math.hypot(rx, ry, rz) || 1;
      N.setXYZ(i, N.getX(i) * 0.4 + rx / l, N.getY(i) * 0.4 + ry / l, N.getZ(i) * 0.4 + rz / l);
    }
    for (let i = 0; i < N.count; i++) { const l = Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) || 1; N.setXYZ(i, N.getX(i) / l, N.getY(i) / l, N.getZ(i) / l); }
    return g;
  })());
  let burlap = null;
  if (typeof document !== 'undefined') {   // coarse woven sacking with a stitched seam near each end, stains, and a darker patchy dusting of sand
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    let sd = 77; const r = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.fillStyle = 'rgb(205,190,160)'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 6) for (let x = 0; x < S; x += 6) {
      const sh = 140 + r() * 90, odd = ((x + y) / 6) & 1;
      g.fillStyle = `rgb(${sh},${sh * 0.93},${sh * 0.76})`;
      g.fillRect(x, y, odd ? 6 : 4, odd ? 4 : 6);
      g.fillStyle = 'rgba(40,30,18,0.35)';
      g.fillRect(x, y + (odd ? 4 : 0), odd ? 6 : 4, 1);
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(70,55,35,${0.04 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * S, r() * S, 6 + r() * 26, 4 + r() * 14, r() * 3, 0, 7); g.fill(); }
    // loose fibres
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(250,240,210,${0.15 + r() * 0.2})`;
      g.lineWidth = 1;
      g.beginPath();
      const x = r() * S, y = r() * S;
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 22, y + (r() - 0.5) * 22);
      g.stroke();
    }
    for (const ex of [14, 242]) {   // stitching: a zigzag of dark thread with pale lengths between, and a puckered ridge
      g.fillStyle = 'rgba(50,38,24,0.3)'; g.fillRect(ex - 5, 0, 10, S);
      for (let y = 2; y < S; y += 9) {
        g.strokeStyle = 'rgba(40,30,20,0.9)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(ex - 4 + r() * 2, y);
        g.lineTo(ex + 4 - r() * 2, y + 6);
        g.stroke();
        g.strokeStyle = 'rgba(235,222,190,0.55)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(ex + 4, y + 6);
        g.lineTo(ex - 4, y + 9);
        g.stroke();
      }
    }
    burlap = new THREE.CanvasTexture(c); burlap.colorSpace = THREE.SRGBColorSpace; burlap.anisotropy = 16; disposables.push(burlap);
  }
  const bagMat = mat({ color: new THREE.Color(1, 1, 1), roughness: 1, map: burlap, bumpMap: burlap, bumpScale: 0.35 });
  const MAXB = 110, bags = new THREE.InstancedMesh(bagGeo, bagMat, MAXB);
  const sandMat = mat({ color: new THREE.Color(0.60, 0.45, 0.27), roughness: 1 });
  const MAXS = 260, sand = new THREE.InstancedMesh(geo(heapGeometry()), sandMat, MAXS);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), col = new THREE.Color();
  let rs = 91; const rnd = () => (rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296, jit = (k) => (rnd() - 0.5) * 2 * k;
  let n = 0, ns = 0;
  const heap = (x, z, rx, ry, rz) => {
    if (ns >= MAXS) return;
    e.set(0, rnd() * 6.28, 0);
    q.setFromEuler(e);
    s.set(rx, ry, rz);
    v.set(x, groundAt(x, z) + ry * 0.25, z);
    m4.compose(v, q, s);
    sand.setMatrixAt(ns++, m4);
  };
  const bag = (x, z, yaw, lift, tilt = 0, roll = 0, sc = 0.78 + 0.55 * rnd() * (rnd() < 0.2 ? 0.8 : 1)) => {   // sizes run from small half-filled bags to fat ones
    if (n >= MAXB) return;
    e.set(tilt, yaw, roll, 'YXZ'); q.setFromEuler(e); const lenK = 0.85 + 0.35 * rnd(); s.set(sc * lenK, sc * (0.85 + 0.3 * rnd()), sc * (0.9 + 0.2 * rnd()));
    const gy = groundAt(x, z); v.set(x, gy + 0.115 * s.y + lift, z); m4.compose(v, q, s); bags.setMatrixAt(n, m4);
    const f = 0.8 + 0.3 * rnd(), dirt = rnd() < 0.3 ? 0.75 : 1; bags.setColorAt(n, col.setRGB(1.25 * f * dirt, 1.2 * f * dirt, 1.0 * f * dirt)); n++;
    if (rnd() < 0.45) {   // a split or worn seam: sand has run out in a heap at the foot of the bag, with a trickle beside it
      const sgn = rnd() < 0.5 ? -1 : 1, off = 0.22 * s.x * sgn, cx = x + Math.cos(yaw) * off, cz = z - Math.sin(yaw) * off, big = 0.7 + rnd() * 0.8;
      heap(cx, cz, 0.13 * big, 0.07 * big, 0.11 * big); heap(cx + jit(0.1), cz + jit(0.1), 0.08 * big, 0.04, 0.07 * big);
      for (let k = 0, m = 3 + Math.floor(rnd() * 5); k < m; k++) heap(cx + jit(0.3), cz + jit(0.3), 0.025 + rnd() * 0.04, 0.012, 0.025 + rnd() * 0.04);   // spilled grains
    }
  };
  for (let row = 0; row < 3; row++) for (let k = 0; k < 14; k++) {
    if (rnd() < (row === 0 ? 0.08 : row === 1 ? 0.2 : 0.4)) continue;   // gaps: the upper courses are patchy and the odd bag is missing below
    const a = Math.PI * (0.12 + 0.76 * k / 13) + jit(0.05), r = 4.6 + 0.12 * row + jit(0.22) + (k > 9 ? (k - 9) * 0.06 : 0);
    const x = Math.cos(a) * r, z = tr.z + Math.sin(a) * r * 0.7 + 0.6 + jit(0.08), slump = row ? rnd() * 0.05 : 0;
    bag(x, z, -a + Math.PI / 2 + jit(0.3), (row === 2 ? 0.2 : row ? 0.01 : 0) - slump, jit(0.12), jit(0.14));
    if (row === 0 && rnd() < 0.6) group.add(contactBlob(0.9, 0.55, x, groundAt(x, z), z, 0, 0.4));
  }
  // strays, a few knocked on their sides
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + 0.9 * rnd()), r = 3.2 + rnd() * 4.5;
    bag(Math.cos(a) * r, tr.z + Math.sin(a) * r * 0.7 + 0.6, rnd() * 6.28, 0, jit(0.1), rnd() < 0.3 ? 1.4 : jit(0.1));
  }
  for (let i = 0; i < 4; i++) { const x = 4.1 + jit(0.4), z = tr.z + 1.6 + i * 0.5 + jit(0.3); bag(x, z, 0.4 + jit(0.5), i % 2 ? 0.2 : 0, jit(0.1), jit(0.1)); }   // a lopsided little stack
  bags.count = n; bags.instanceMatrix.needsUpdate = true; bags.instanceColor.needsUpdate = true;
  sand.count = ns; sand.instanceMatrix.needsUpdate = true; sand.castShadow = false; sand.receiveShadow = true; group.add(sand);
  bags.castShadow = bags.receiveShadow = true; group.add(bags);

  const crates = [];   // the ammunition boxes and whether each is open, for the modelled ones (range/pit-model.js)
  const box = new THREE.Mesh(geo(rbox(0.9, 0.45, 0.4, 0.02)), mat({ color: new THREE.Color(0.22, 0.26, 0.16), roughness: 0.75, metalness: 0.1 }));
  box.position.set(2.2, groundAt(2.2, tr.z + 1.5) + 0.225, tr.z + 1.5); box.rotation.y = 0.35; box.castShadow = box.receiveShadow = true; group.add(box);

  // gun position detail: a scuffed, oil-darkened pad, ammunition crates with rounds, spent cases, a rammer staff, a jerrycan, a tarpaulin
  {
    const gx = 0, gz = tr.z, gy = (x, z) => groundAt(x, z);
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126); gr.addColorStop(0, 'rgba(30,26,20,0.55)'); gr.addColorStop(0.6, 'rgba(60,50,38,0.3)'); gr.addColorStop(1, 'rgba(60,50,38,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      let seed = 11; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      for (let i = 0; i < 160; i++) {
        g.fillStyle = `rgba(${40 + rnd() * 40},${34 + rnd() * 30},26,${0.05 + rnd() * 0.12})`;
        g.beginPath();
        g.ellipse(128 + (rnd() - 0.5) * 220, 128 + (rnd() - 0.5) * 220, 3 + rnd() * 14, 2 + rnd() * 6, rnd() * 3, 0, 7);
        g.fill();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t);
      const pad = new THREE.Mesh(geo(new THREE.PlaneGeometry(6.5, 6.5)), mat({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2,
        polygonOffsetUnits: -2 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(gx, gy(gx, gz + 1.5) + 0.012, gz + 1.5); pad.receiveShadow = true; group.add(pad);
    }
    const brassM = mat({ color: new THREE.Color(0.62, 0.45, 0.18), roughness: 0.4, metalness: 0.85 });
    const steelM = mat({ color: new THREE.Color(0.36, 0.36, 0.37), roughness: 0.4, metalness: 0.85 });
    // the shot is painted like the one that is fired
    const caseG = geo(new THREE.CylinderGeometry(0.031, 0.026, 0.3, 14)), shotG = geo(staticShot('ap')).translate(0, 0.04, 0), shotM = mat(
      { color: new THREE.Color(1, 1, 1), vertexColors: true, roughness: 0.5, metalness: 0.4 });
    const woodM = mat({ color: new THREE.Color(0.32, 0.25, 0.15), roughness: 0.9 }), olive = mat({ color: new THREE.Color(0.22, 0.26, 0.16), roughness: 0.75, metalness: 0.1 });
    const place = (o, x, z, ry = 0, lift = 0) => { o.position.set(x, gy(x, z) + lift, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    const round = (live) => { const r = new THREE.Group(); const c = new THREE.Mesh(caseG, brassM); r.add(c); if (live) r.add(new THREE.Mesh(shotG, shotM)); return r; };
    // open ready-use crate with four rounds standing in it, a closed one stacked beside it
    const crate = (x, z, ry, open) => {
      const g = new THREE.Group(); const b = new THREE.Mesh(geo(rbox(0.9, 0.3, 0.4, 0.015)), olive); b.position.y = 0.15; g.add(b);
      if (open) { const lid = new THREE.Mesh(geo(rbox(0.9, 0.02, 0.4, 0.005)), olive); lid.position.set(0, 0.5, -0.28); lid.rotation.x = -1.2; g.add(lid);
        for (let i = 0; i < 4; i++) { const r = round(true); r.position.set(-0.3 + i * 0.2, 0.45, 0); g.add(r); } }
      else { const lid = new THREE.Mesh(geo(rbox(0.92, 0.03, 0.42, 0.008)), olive); lid.position.y = 0.315; g.add(lid); }
      for (const hx of [-0.43, 0.43]) { const h = new THREE.Mesh(geo(new THREE.TorusGeometry(0.04, 0.005, 5, 10)), steelM); h.position.set(hx, 0.2, 0); h.rotation.y = Math.PI / 2; g.add(h); }
      g.traverse((o) => {
        o.castShadow = o.receiveShadow = true;
      });
      const cb = contactBlob(1.3, 0.8, 0, 0, 0, 0, 0.5);
      if (!ry && !open) cb.visible = true;
      cb.userData.contact = true;
      g.add(cb);
      crates.push({ group: g, open: !!open });
      return place(g, x, z, ry);
    };
    crate(2.2, gz + 1.5, 0.35, true); crate(2.6, gz + 2.5, 0.1, false); { const c = crate(2.5, gz + 2.35, 0.42, false); c.position.y += 0.31; c.rotation.z = 0.05; }
    crate(-2.4, gz + 2.0, -0.4, false); { const c = crate(-3.4, gz + 0.9, 1.1, true); c.rotation.x = 0.12; c.rotation.z = -0.1; c.position.y -= 0.03; }
    { const c = crate(-1.6, gz + 3.1, 2.2, false); c.rotation.z = Math.PI / 2; c.position.y += 0.2; }   // one knocked on its end
    // spent cases on the ground beside the breech, lying at random angles
    let sd = 5; const rr = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 14; i++) {
      const c = round(false);
      const x = -2.2 + rr() * 2.6, z = gz + 0.4 + rr() * 2.2;
      c.rotation.set(Math.PI / 2, 0, rr() * 6.28);
      c.position.set(x, gy(x, z) + 0.03, z);
      c.castShadow = true;
      group.add(c);
    }
    // rammer / cleaning staff and a jerrycan
    const staff = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.014, 0.014, 2.2, 8)), woodM);
    staff.rotation.set(Math.PI / 2, 0, 0.2);
    staff.position.set(-2.0, gy(-2.0, gz + 1.4) + 0.03, gz + 1.4);
    staff.castShadow = true;
    group.add(staff);
    const can = new THREE.Mesh(geo(rbox(0.34, 0.45, 0.16, 0.02)), olive);
    place(can, -2.9, gz + 1.2, 0.6, 0.225);
    can.rotation.z = 0.15;
    {
      const c2 = can.clone();
      c2.position.set(-3.3, gy(-3.3, gz + 1.7) + 0.08, gz + 1.7);
      c2.rotation.set(Math.PI / 2 - 0.1, 0.3, 1.2);
      group.add(c2);
    }
    // a tarpaulin folded over the rear sandbags
    const tarp = new THREE.Mesh(geo(new THREE.BoxGeometry(1.4, 0.04, 1.0)), mat({ color: new THREE.Color(0.20, 0.23, 0.16), roughness: 1 }));
    place(tarp, 3.1, gz + 3.2, 0.5, 0.02);
    tarp.rotation.x = 0.06;
    tarp.rotation.z = -0.08;
    tarp.scale.set(1.1, 1.8, 0.9);
  }

  scene.add(group);
  /** Knock down boards within r metres of (x, z) on the ground. Returns [{x, y, z, colour}] for the debris. */
  function destroyNear(x, z, r) {
    const out = [];
    for (const b of breakables) {
      if (b.gone || Math.hypot(b.x - x, b.z - z) > r + b.r) continue;
      b.gone = true;
      b.nodes.forEach((n) => { n.visible = false; });
      out.push({ x: b.x, y: groundAt(b.x, b.z) + b.h * 0.4, z: b.z, colour: b.colour });
    }
    return out;
  }
  return { boards, group, destroyNear, pit: { group, bags, crates, plain: [box] }, dispose() { scene.remove(group); disposables.forEach((d) => d.dispose()); } };
}
