// Range props (task 1.C4): distance boards at exact distances from the trunnion, wind flags,
// the firing point, sandbags and an ammunition box. Render frame (docs/conventions.md).
// A board stands on the range centre line at distance d from the trunnion measured along -z,
// so "1,000 yd" is the same number here as in the sim (the origin comes from data/range.js).
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';
import { contactBlob } from '../render/contact.js';
import { rbox } from '../gun/rbox.js';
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * @param {THREE.Scene} scene
 * @param {{range: typeof import('../data/range.js').default, groundAt: (x:number,z:number)=>number}} opts
 * @returns {{ boards: {yd:number, d:number, position: THREE.Vector3, object: THREE.Object3D}[], group: THREE.Group, dispose: () => void }}
 */
export function buildProps(scene, { range, groundAt }) {
  const tr = trunnionRender(range);
  const group = new THREE.Group(), disposables = [];
  const mat = (p) => { const m = makeLitMaterial(p); disposables.push(m); return m; };
  const geo = (g) => { disposables.push(g); return g; };
  const wood = mat({ color: new THREE.Color(0.30, 0.22, 0.14), roughness: 0.9 });
  const postGeo = geo(new THREE.BoxGeometry(0.12, POST_H, 0.12));
  const boardGeo = geo(new THREE.BoxGeometry(BOARD_W, BOARD_H, 0.06));

  const breakables = [];   // boards and flags: what a stray shell can knock down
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
    group.add(obj); breakables.push({ nodes: [obj], x, z, r: 1.6, h: 3, colour: 0xe8e2d0 });
    return { yd, d, position: obj.position, object: obj };
  });

  // wind flags beside every second board, a pole with a cloth that hangs off the wind axis
  const poleGeo = geo(new THREE.CylinderGeometry(0.03, 0.04, 6, 6)), clothGeo = geo(new THREE.PlaneGeometry(1.4, 0.8));
  const pole = mat({ color: 0x8a8a8a, roughness: 0.6, metalness: 0.4 });
  const cloth = mat({ color: 0xc8372d, roughness: 0.9, side: THREE.DoubleSide });
  boards.forEach((b, i) => {
    if (i % 2) return;
    const x = i % 4 ? -14 : 14, z = b.position.z, y0 = groundAt(x, z);
    const p = new THREE.Mesh(poleGeo, pole); p.position.set(x, y0 + 3, z); p.castShadow = true; group.add(p);
    const c = new THREE.Mesh(clothGeo, cloth); c.position.set(x + 0.7, y0 + 5.5, z); c.castShadow = true; group.add(c); breakables.push({ nodes: [p, c], x, z, r: 0.3, h: 6, colour: 0x8a8a8a });
  });

  // firing point: a rough, half-finished ring of sandbags: uneven courses, gaps, slumped and fallen bags, a few left lying about
  const bagGeo = geo(rbox(0.5, 0.22, 0.28, 0.07)), bagMat = mat({ color: new THREE.Color(1, 1, 1), roughness: 1 });
  const MAXB = 90, bags = new THREE.InstancedMesh(bagGeo, bagMat, MAXB);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), col = new THREE.Color();
  let rs = 91; const rnd = () => (rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296, jit = (k) => (rnd() - 0.5) * 2 * k;
  let n = 0;
  const bag = (x, z, yaw, lift, tilt = 0, roll = 0, sc = 1) => {
    if (n >= MAXB) return;
    e.set(tilt, yaw, roll, 'YXZ'); q.setFromEuler(e); s.set(sc * (0.92 + 0.16 * rnd()), sc * (0.85 + 0.25 * rnd()), sc * (0.92 + 0.16 * rnd()));
    v.set(x, groundAt(x, z) + 0.1 * s.y + lift, z); m4.compose(v, q, s); bags.setMatrixAt(n, m4);
    const f = 0.8 + 0.3 * rnd(), dirt = rnd() < 0.3 ? 0.78 : 1; bags.setColorAt(n, col.setRGB(0.55 * f * dirt, 0.47 * f * dirt, 0.33 * f * dirt)); n++;
  };
  for (let row = 0; row < 3; row++) for (let k = 0; k < 14; k++) {
    if (rnd() < (row === 0 ? 0.08 : row === 1 ? 0.2 : 0.4)) continue;   // gaps: the upper courses are patchy and the odd bag is missing below
    const a = Math.PI * (0.12 + 0.76 * k / 13) + jit(0.05), r = 4.6 + 0.12 * row + jit(0.22) + (k > 9 ? (k - 9) * 0.06 : 0);
    const x = Math.cos(a) * r, z = tr.z + Math.sin(a) * r * 0.7 + 0.6 + jit(0.08), slump = row ? rnd() * 0.05 : 0;
    bag(x, z, -a + Math.PI / 2 + jit(0.3), (row === 2 ? 0.2 : row ? 0.01 : 0) - slump, jit(0.12), jit(0.14));
    if (row === 0 && rnd() < 0.6) group.add(contactBlob(0.9, 0.55, x, groundAt(x, z), z, 0, 0.4));
  }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.05 + 0.9 * rnd()), r = 3.2 + rnd() * 4.5; bag(Math.cos(a) * r, tr.z + Math.sin(a) * r * 0.7 + 0.6, rnd() * 6.28, 0, jit(0.1), rnd() < 0.3 ? 1.4 : jit(0.1)); }   // strays, a few knocked on their sides
  for (let i = 0; i < 4; i++) { const x = 4.1 + jit(0.4), z = tr.z + 1.6 + i * 0.5 + jit(0.3); bag(x, z, 0.4 + jit(0.5), i % 2 ? 0.2 : 0, jit(0.1), jit(0.1)); }   // a lopsided little stack
  bags.count = n; bags.instanceMatrix.needsUpdate = true; bags.instanceColor.needsUpdate = true;
  bags.castShadow = bags.receiveShadow = true; group.add(bags);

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
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${40 + rnd() * 40},${34 + rnd() * 30},26,${0.05 + rnd() * 0.12})`; g.beginPath(); g.ellipse(128 + (rnd() - 0.5) * 220, 128 + (rnd() - 0.5) * 220, 3 + rnd() * 14, 2 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t);
      const pad = new THREE.Mesh(geo(new THREE.PlaneGeometry(6.5, 6.5)), mat({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(gx, gy(gx, gz + 1.5) + 0.012, gz + 1.5); pad.receiveShadow = true; group.add(pad);
    }
    const brassM = mat({ color: new THREE.Color(0.62, 0.45, 0.18), roughness: 0.4, metalness: 0.85 });
    const steelM = mat({ color: new THREE.Color(0.36, 0.36, 0.37), roughness: 0.4, metalness: 0.85 });
    const caseG = geo(new THREE.CylinderGeometry(0.031, 0.026, 0.3, 14)), noseG = geo(new THREE.ConeGeometry(0.0285, 0.12, 14)).translate(0, 0.21, 0);
    const woodM = mat({ color: new THREE.Color(0.32, 0.25, 0.15), roughness: 0.9 }), olive = mat({ color: new THREE.Color(0.22, 0.26, 0.16), roughness: 0.75, metalness: 0.1 });
    const place = (o, x, z, ry = 0, lift = 0) => { o.position.set(x, gy(x, z) + lift, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    const round = (live) => { const r = new THREE.Group(); const c = new THREE.Mesh(caseG, brassM); r.add(c); if (live) r.add(new THREE.Mesh(noseG, steelM)); return r; };
    // open ready-use crate with four rounds standing in it, a closed one stacked beside it
    const crate = (x, z, ry, open) => {
      const g = new THREE.Group(); const b = new THREE.Mesh(geo(rbox(0.9, 0.3, 0.4, 0.015)), olive); b.position.y = 0.15; g.add(b);
      if (open) { const lid = new THREE.Mesh(geo(rbox(0.9, 0.02, 0.4, 0.005)), olive); lid.position.set(0, 0.5, -0.28); lid.rotation.x = -1.2; g.add(lid);
        for (let i = 0; i < 4; i++) { const r = round(true); r.position.set(-0.3 + i * 0.2, 0.45, 0); g.add(r); } }
      else { const lid = new THREE.Mesh(geo(rbox(0.92, 0.03, 0.42, 0.008)), olive); lid.position.y = 0.315; g.add(lid); }
      for (const hx of [-0.43, 0.43]) { const h = new THREE.Mesh(geo(new THREE.TorusGeometry(0.04, 0.005, 5, 10)), steelM); h.position.set(hx, 0.2, 0); h.rotation.y = Math.PI / 2; g.add(h); }
      g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); const cb = contactBlob(1.3, 0.8, 0, 0, 0, 0, 0.5); if (!ry && !open) cb.visible = true; g.add(cb); return place(g, x, z, ry);
    };
    crate(2.2, gz + 1.5, 0.35, true); crate(2.6, gz + 2.5, 0.1, false); { const c = crate(2.5, gz + 2.35, 0.42, false); c.position.y += 0.31; c.rotation.z = 0.05; }
    crate(-2.4, gz + 2.0, -0.4, false); { const c = crate(-3.4, gz + 0.9, 1.1, true); c.rotation.x = 0.12; c.rotation.z = -0.1; c.position.y -= 0.03; }
    { const c = crate(-1.6, gz + 3.1, 2.2, false); c.rotation.z = Math.PI / 2; c.position.y += 0.2; }   // one knocked on its end
    // spent cases on the ground beside the breech, lying at random angles
    let sd = 5; const rr = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 14; i++) { const c = round(false); const x = -2.2 + rr() * 2.6, z = gz + 0.4 + rr() * 2.2; c.rotation.set(Math.PI / 2, 0, rr() * 6.28); c.position.set(x, gy(x, z) + 0.03, z); c.castShadow = true; group.add(c); }
    // rammer / cleaning staff and a jerrycan
    const staff = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.014, 0.014, 2.2, 8)), woodM); staff.rotation.set(Math.PI / 2, 0, 0.2); staff.position.set(-2.0, gy(-2.0, gz + 1.4) + 0.03, gz + 1.4); staff.castShadow = true; group.add(staff);
    const can = new THREE.Mesh(geo(rbox(0.34, 0.45, 0.16, 0.02)), olive); place(can, -2.9, gz + 1.2, 0.6, 0.225); can.rotation.z = 0.15; { const c2 = can.clone(); c2.position.set(-3.3, gy(-3.3, gz + 1.7) + 0.08, gz + 1.7); c2.rotation.set(Math.PI / 2 - 0.1, 0.3, 1.2); group.add(c2); }
    // a tarpaulin folded over the rear sandbags
    const tarp = new THREE.Mesh(geo(new THREE.BoxGeometry(1.4, 0.04, 1.0)), mat({ color: new THREE.Color(0.20, 0.23, 0.16), roughness: 1 })); place(tarp, 3.1, gz + 3.2, 0.5, 0.02); tarp.rotation.x = 0.06; tarp.rotation.z = -0.08; tarp.scale.set(1.1, 1.8, 0.9);
  }

  scene.add(group);
  /** Knock down boards and flags within r metres of (x, z) on the ground. Returns [{x, y, z, colour}] for the debris. */
  function destroyNear(x, z, r) {
    const out = [];
    for (const b of breakables) { if (b.gone || Math.hypot(b.x - x, b.z - z) > r + b.r) continue; b.gone = true; b.nodes.forEach((n) => { n.visible = false; }); out.push({ x: b.x, y: groundAt(b.x, b.z) + b.h * 0.4, z: b.z, colour: b.colour }); }
    return out;
  }
  return { boards, group, destroyNear, dispose() { scene.remove(group); disposables.forEach((d) => d.dispose()); } };
}
