// The look of the soft targets (graphics step 1): a 3-ton truck, a halftrack and the men, as procedural meshes in weathered
// paint. Cosmetic only; the thin plates that stop (or do not stop) shots are in sim/soft.js and sim/structure.js. Built in the
// vehicle's local frame (x forward, y up, z right, ground at y = 0).
import * as THREE from 'three';
import { paintedMaterial, disposePaint } from './paint.js';
import { addNumberDecals } from './marks.js';

const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
function extrudeXY(pts, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2); return g;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);
const put = (parent, geo, mat, x, y, z, rot) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

function shared() {
  const m = {
    olive: paintedMaterial({ base: 0x5a6340, seed: 21, dust: 0.4, rust: 0.15, chips: 0.3, streaks: 0.6, panels: true }),
    grey: paintedMaterial({ base: 0x70705f, seed: 22, dust: 0.35, rust: 0.12, chips: 0.35, streaks: 0.5, panels: true }),
    dark: paintedMaterial({ base: 0x2d2c28, seed: 23, dust: 0.25, rust: 0.2, chips: 0.5, streaks: 0.2 }, { metalness: 0.75, roughness: 0.38 }),
    rubber: paintedMaterial({ base: 0x201f1c, seed: 24, dust: 0.5, dustColour: 0x8a7a5a, rust: 0, chips: 0.1, streaks: 0.1 }, { metalness: 0.05, roughness: 0.95 }),
    canvas: paintedMaterial({ base: 0x7f7352, seed: 25, dust: 0.45, rust: 0, chips: 0, streaks: 0.5 }, { metalness: 0, roughness: 1 }),
    wood: paintedMaterial({ base: 0x6e5033, seed: 26, dust: 0.25, rust: 0, chips: 0.1, streaks: 0.9 }, { metalness: 0, roughness: 0.9 }),
    cloth: paintedMaterial({ base: 0x5d5b3d, seed: 27, dust: 0.3, rust: 0, chips: 0, streaks: 0.2 }, { metalness: 0, roughness: 1 }),
    skin: new THREE.MeshStandardMaterial({ color: 0x9a7556, roughness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x141b1f, roughness: 0.12, metalness: 0.6 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xd8d2b0, roughness: 0.3, metalness: 0.4, emissive: 0x403c20 }),
  };
  for (const k in m) if (m[k].userData.textures) for (const t of m[k].userData.textures) t.repeat.set(0.45, 0.45);
  return m;
}
const withMark = (dispose, body, mark, spots) => { const dm = mark ? addNumberDecals(body, mark, spots) : null; return () => { dispose(); dm?.(); }; };   // a unique number on the sides, for targets of one kind that stand together
const disposeAll = (m) => () => { for (const k in m) { if (m[k].userData.textures) disposePaint(m[k]); else m[k].dispose(); } };

/** A man: standing or sitting, in a helmet and tunic. (x, y, z) is where his feet (standing) or seat (sitting) are. */
export function addMan(parent, m, x, y, z, { sit = false, face = 0, rifle = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = face; parent.add(g);
  const leg = sit ? 0.35 : 0.8, torso = 0.55;
  put(g, Cy(0.09, 0.075, leg, 8), m.cloth, 0.1, leg / 2, 0.09); put(g, Cy(0.09, 0.075, leg, 8), m.cloth, 0.1, leg / 2, -0.09);
  if (sit) { put(g, B(0.35, 0.1, 0.18), m.cloth, 0.2, 0.38, 0.09); put(g, B(0.35, 0.1, 0.18), m.cloth, 0.2, 0.38, -0.09); }
  put(g, Cy(0.17, 0.2, torso, 10), m.cloth, 0, leg + torso / 2, 0);
  put(g, new THREE.SphereGeometry(0.115, 12, 10), m.skin, 0, leg + torso + 0.12, 0);
  const helmet = put(g, new THREE.SphereGeometry(0.135, 12, 8, 0, 6.2832, 0, 1.45), m.dark, 0, leg + torso + 0.14, 0);
  put(g, Cy(0.14, 0.14, 0.012, 14), m.dark, 0, leg + torso + 0.14, 0);   // the brim
  put(g, Cy(0.04, 0.04, 0.4, 6), m.cloth, 0.12, leg + torso - 0.05, 0.2, [0.4, 0, 0.15]); put(g, Cy(0.04, 0.04, 0.4, 6), m.cloth, 0.12, leg + torso - 0.05, -0.2, [-0.4, 0, 0.15]);   // arms
  if (rifle) put(g, B(0.9, 0.05, 0.04), m.wood, 0.25, leg + torso - 0.1, 0.12, [0, 0, 0.5]);
  return g;
}

/** Wheels with tyres, a rim and a hub, axis along z. */
function wheel(parent, m, x, y, z, r, w) {
  put(parent, Cy(r, r, w, 20), m.rubber, x, y, z, [Math.PI / 2, 0, 0]);
  put(parent, Cy(r * 0.62, r * 0.62, w + 0.02, 16), m.dark, x, y, z, [Math.PI / 2, 0, 0]);
  put(parent, Cy(r * 0.2, r * 0.2, w + 0.06, 8), m.grey, x, y, z, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 20; i++) { const a = i * 0.31416; put(parent, B(r * 0.07, r * 0.07, w + 0.01), m.rubber, x + Math.cos(a) * r, y + Math.sin(a) * r, z, [0, 0, a]); }   // tread blocks
}

export function buildTruckModel(body, parts, mark) {
  const m = shared(), add = (g, mat, x, y, z, rot) => put(body, g, mat, x, y, z, rot);
  add(B(6.3, 0.2, 1.2), m.dark, 0, 0.62, 0);                                                    // chassis rails
  add(B(0.5, 0.1, 2.0), m.dark, 3.1, 0.5, 0);                                                    // the front bumper
  put(body, extrudeXY([[1.95, 0.8], [3.0, 0.8], [3.02, 1.4], [2.3, 1.55], [1.95, 1.5]], 1.45, 0.02), m.olive, 0, 0, 0);   // the bonnet
  add(B(0.06, 0.62, 1.0), m.dark, 3.04, 1.1, 0); for (let i = 0; i < 6; i++) add(B(0.03, 0.55, 0.03), m.grey, 3.07, 1.1, -0.4 + i * 0.16);   // the radiator and its bars
  for (const sz of [-1, 1]) { add(new THREE.SphereGeometry(0.11, 12, 8), m.lamp, 2.95, 1.35, sz * 0.62); add(B(0.55, 0.06, 0.45), m.olive, 2.3, 0.95, sz * 0.9); }   // headlamps and front wings
  put(body, extrudeXY([[0.3, 0.9], [1.95, 0.9], [1.95, 1.5], [1.75, 2.3], [0.4, 2.3], [0.3, 2.1]], 2.1, 0.02), m.olive, 0, 0, 0);   // the cab
  add(B(0.06, 0.55, 1.7), m.glass, 1.82, 1.9, 0, [0, 0, -0.18]);                                   // the windscreen
  for (const sz of [-1, 1]) { add(B(1.0, 0.5, 0.04), m.glass, 1.1, 1.85, sz * 1.06); add(B(0.04, 1.0, 0.03), m.dark, 0.6, 1.6, sz * 1.06); }   // door windows and door lines
  add(B(1.7, 0.08, 2.2), m.dark, 1.1, 2.33, 0);                                                    // the cab roof
  // the wooden body with its tilt (a canvas cover on hoops)
  add(B(3.2, 0.1, 2.2), m.wood, -1.4, 1.0, 0);
  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) add(B(3.2, 0.25, 0.05), m.wood, -1.4, 1.2 + i * 0.27, sz * 1.1 - sz * 0.0);
  for (let i = 0; i < 4; i++) add(B(0.05, 0.25, 2.2), m.wood, -3.02, 1.2 + i * 0.27, 0);
    // the tilt: a half cylinder along the body (a cylinder's axis is y; turned so it runs along x with the opening down)
  { const g = new THREE.CylinderGeometry(1.1, 1.1, 3.1, 28, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); const t = new THREE.Mesh(g, m.canvas); t.material.side = THREE.DoubleSide; t.position.set(-1.45, 1.4, 0); t.scale.set(1, 1, 1); t.castShadow = t.receiveShadow = true; body.add(t); for (const sx of [-2.8, -1.9, -1.0, -0.2]) { const h = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.02, 6, 24, Math.PI), m.dark); h.rotation.y = Math.PI / 2; h.position.set(sx, 1.4, 0); body.add(h); } }
  for (const [x, sz] of [[2.3, -1], [2.3, 1], [-1.4, -1], [-1.4, 1], [-2.5, -1], [-2.5, 1]]) { wheel(body, m, x, 0.5, sz * 1.0, 0.5, 0.3); if (x < 0) wheel(body, m, x, 0.5, sz * 1.34, 0.5, 0.3); }
  for (const sz of [-1, 1]) for (const x of [2.3, -1.9]) add(B(1.2, 0.05, 0.4), m.olive, x, 1.05, sz * 1.0);   // mudguards
  add(Cy(0.42, 0.42, 0.2, 16), m.rubber, -0.3, 0.75, 1.05, [Math.PI / 2, 0, 0]);                    // the spare wheel
  add(B(0.15, 0.4, 0.3), m.dark, 0.0, 0.9, -1.0);                                                  // a petrol tank on the rail
  // the driver and mate in the cab, heads and shoulders
  for (const p of parts) if (p.id === 'driver' || p.id === 'co-driver') addMan(body, m, (p.box[0] + p.box[1]) / 2 - 0.1, 1.05, (p.box[4] + p.box[5]) / 2, { sit: true, rifle: false });
  return withMark(disposeAll(m), body, mark, [[1.1, 1.25, 1.075], [1.1, 1.25, -1.075]]);
}

export function buildHalftrackModel(body, parts, mark) {
  const m = shared(), add = (g, mat, x, y, z, rot) => put(body, g, mat, x, y, z, rot);
  put(body, extrudeXY([[0.5, 0.55], [2.7, 0.55], [2.95, 1.0], [2.9, 1.3], [1.9, 1.45], [0.5, 1.5]], 2.1, 0.015), m.grey, 0, 0, 0);   // the engine bay and nose, sloped
  add(B(1.5, 0.06, 1.7), m.grey, 1.55, 1.48, 0);                                                    // the bonnet top
  for (let i = 0; i < 5; i++) add(B(0.55, 0.02, 0.05), m.dark, 1.3 + i * 0.0, 1.5 + 0.0, -0.6 + i * 0.3);   // engine louvres
  add(B(0.05, 0.4, 1.5), m.dark, 2.97, 1.0, 0); for (let i = 0; i < 5; i++) add(B(0.03, 0.34, 0.03), m.grey, 3.0, 1.0, -0.5 + i * 0.25);   // the radiator shutter
  for (const sz of [-1, 1]) add(new THREE.SphereGeometry(0.1, 12, 8), m.lamp, 2.7, 1.38, sz * 0.7);
  // the open fighting compartment: floor, thin side and rear walls, a bench along each side
  add(B(3.6, 0.06, 2.0), m.dark, -1.2, 0.6, 0);
  for (const sz of [-1, 1]) { add(B(4.2, 0.95, 0.07), m.grey, -1.0, 1.05, sz * 1.04); add(B(3.2, 0.06, 0.38), m.wood, -1.3, 0.85, sz * 0.8); }
  add(B(0.07, 0.95, 2.1), m.grey, -2.9, 1.05, 0);
  add(B(0.06, 0.4, 1.9), m.glass, 0.45, 1.7, 0, [0, 0, 0.35]); add(B(0.5, 0.06, 1.9), m.dark, 0.2, 1.9, 0);   // the windscreen and its hood
  // the machine-gun shield on a pillar behind the cab
  add(B(0.05, 0.35, 0.6), m.grey, -0.1, 1.85, 0); add(Cy(0.03, 0.03, 0.3, 8), m.dark, -0.1, 1.55, 0);
  // front wheels, the rear tracks with road wheels and links
  for (const sz of [-1, 1]) {
    wheel(body, m, 2.05, 0.46, sz * 1.1, 0.46, 0.26); add(B(0.9, 0.05, 0.4), m.grey, 2.05, 0.98, sz * 1.14);
    for (let i = 0; i < 4; i++) wheel(body, m, -2.0 + i * 0.6, 0.35, sz * 1.0, 0.3, 0.12);
    wheel(body, m, 0.25, 0.4, sz * 1.0, 0.38, 0.2); wheel(body, m, -2.6, 0.4, sz * 1.0, 0.3, 0.2);
    const links = new THREE.InstancedMesh(B(0.07, 0.025, 0.28), m.dark, 160), m4 = new THREE.Matrix4(), s = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Euler();
    let k = 0; for (let i = 0; i < 40; i++) { const x = -2.6 + (i / 39) * 2.85; for (const y of [0.78, 0.015]) { p.set(x, y + (y > 0.5 ? 0 : 0.015), sz * 1.0); q.identity(); m4.compose(p, q, s); links.setMatrixAt(k++, m4); } }
    for (let i = 0; i < 20; i++) { const a = (i / 19) * Math.PI; for (const [cx, dir] of [[0.25, -1], [-2.6, 1]]) { if (k >= 160) break; const aa = a * dir - Math.PI / 2 * dir + (dir > 0 ? Math.PI : 0); p.set(cx + Math.cos(aa) * 0.4, 0.4 + Math.sin(aa) * 0.4, sz * 1.0); e.set(0, 0, aa + Math.PI / 2); q.setFromEuler(e); m4.compose(p, q, s); links.setMatrixAt(k++, m4); } }
    links.instanceMatrix.needsUpdate = true; links.castShadow = true; body.add(links);
  }
  add(Cy(0.3, 0.3, 0.18, 14), m.rubber, -3.0, 1.0, 0.0, [0, 0, Math.PI / 2]);   // the spare wheel on the rear
  for (const p of parts) if (p.kind === 'crew') addMan(body, m, (p.box[0] + p.box[1]) / 2 - 0.1, p.id.startsWith('passenger') ? 0.9 : 0.6, (p.box[4] + p.box[5]) / 2, { sit: true });
  return withMark(disposeAll(m), body, mark, [[-1.0, 1.1, 1.08], [-1.0, 1.1, -1.08]]);
}

export function buildWallMen(body, parts) {
  const m = shared();
  for (const p of parts) addMan(body, m, (p.box[0] + p.box[1]) / 2, 0, (p.box[4] + p.box[5]) / 2, { face: 0 });
  return disposeAll(m);
}
