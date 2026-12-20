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

/**
 * The 3-ton truck, after the Opel Blitz (photographs and a side drawing supplied): a short sloping bonnet with louvred side panels and an upright
 * radiator grille, round headlamps standing on the tops of the front wings, deep arched wings with a running board between them, a small
 * rounded cab with a raked windscreen, a long drop-sided wooden body with its planks and iron straps and a canvas tilt on bows that rises
 * above the cab roof, a long wheelbase with dual rear wheels, the fuel tank and spare wheel slung under the body. Front is +x, the ground y = 0.
 * The hit plates in sim/soft.js follow the same outline (body sides to y 2.2, tilt sides and roof to 2.9, cab roof 2.3).
 */
export function buildTruckModel(body, parts, mark) {
  const m = shared(), add = (g, mat, x, y, z, rot) => put(body, g, mat, x, y, z, rot);
  m.sand = paintedMaterial({ base: 0xa39469, seed: 28, dust: 0.45, rust: 0.1, chips: 0.35, streaks: 0.55, panels: true });
  m.tilt = paintedMaterial({ base: 0x6f6c47, seed: 29, dust: 0.5, rust: 0, chips: 0, streaks: 0.6 }, { metalness: 0, roughness: 1 });
  m.chrome = new THREE.MeshStandardMaterial({ color: 0x8c8c86, roughness: 0.35, metalness: 0.85 });
  m.plate = new THREE.MeshStandardMaterial({ color: 0xd8d4c0, roughness: 0.6 });
  const FA = 2.25, RA = -1.55, WR = 0.5;   // front axle, rear axle, wheel radius
  // chassis: two rails, cross members, axles, the front bumper, the radiator mounting
  for (const sz of [-1, 1]) add(B(6.2, 0.2, 0.12), m.dark, 0, 0.68, sz * 0.5);
  for (const x of [2.7, 1.2, -0.3, -1.9, -2.9]) add(B(0.1, 0.14, 1.1), m.dark, x, 0.66, 0);
  add(Cy(0.07, 0.07, 2.0, 8), m.dark, FA, WR, 0, [Math.PI / 2, 0, 0]); add(Cy(0.09, 0.09, 2.2, 8), m.dark, RA, WR, 0, [Math.PI / 2, 0, 0]);
  add(B(0.18, 0.16, 2.05), m.dark, 3.12, 0.56, 0);   // bumper
  add(B(0.12, 0.2, 0.1), m.dark, 3.18, 0.5, -0.35); add(B(0.12, 0.2, 0.1), m.dark, 3.18, 0.5, 0.35);   // tow hooks
  // the bonnet: sloping hood, with louvred side panels, standing between the front wings
  put(body, extrudeXY([[1.95, 1.0], [3.0, 1.0], [3.02, 1.45], [2.7, 1.6], [2.0, 1.55], [1.95, 1.5]], 1.0, 0.02), m.sand, 0, 0, 0);
  for (const sz of [-1, 1]) { add(B(0.78, 0.3, 0.02), m.dark, 2.35, 1.3, sz * 0.51); for (let i = 0; i < 7; i++) add(B(0.7, 0.012, 0.025), m.sand, 2.35, 1.2 + i * 0.035, sz * 0.52); }
  add(B(0.8, 0.02, 0.1), m.dark, 2.4, 1.61, 0);   // the hood's centre hinge
  // the radiator grille: upright, framed, with vertical bars; the lamps stand on the wing tops either side
  add(B(0.06, 0.92, 0.9), m.chrome, 3.06, 1.0, 0); add(B(0.065, 0.84, 0.8), m.dark, 3.065, 1.0, 0);
  for (let i = 0; i < 9; i++) add(B(0.07, 0.8, 0.018), m.chrome, 3.1, 1.0, -0.36 + i * 0.09);
  add(B(0.03, 0.2, 0.12), m.chrome, 3.12, 1.0, 0, [0, 0, 0]);   // the badge
  add(B(0.02, 0.12, 0.5), m.plate, 3.2, 0.62, 0.0);             // the number plate low on the bumper
  for (const sz of [-1, 1]) {
    add(new THREE.SphereGeometry(0.12, 14, 10), m.lamp, 2.88, 1.38, sz * 0.78); add(Cy(0.05, 0.06, 0.18, 8), m.dark, 2.88, 1.25, sz * 0.78);
    // the front wings: an arch over the wheel, flaring into a skirt, and a running board down to the cab
    { const g = new THREE.CylinderGeometry(WR + 0.14, WR + 0.14, 0.44, 22, 1, true, 0, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); const t = put(body, g, m.sand, FA, WR, sz * 1.0); t.material.side = THREE.DoubleSide; t.rotation.set(0, 0, 0); t.rotation.y = 0; t.position.y = WR; }
    add(B(1.3, 0.04, 0.46), m.sand, FA, WR + 0.64 + 0.0, sz * 1.0);
    add(B(0.25, 0.7, 0.04), m.sand, FA + 0.64, 0.82, sz * 1.0, [0, 0, 0.35]); add(B(0.25, 0.7, 0.04), m.sand, FA - 0.64, 0.82, sz * 1.0, [0, 0, -0.35]);
    add(B(1.5, 0.06, 0.3), m.dark, 1.0, 0.68, sz * 1.16);   // the running board
  }
  // the cab: a small, rounded box with a raked windscreen and a slightly domed roof
  put(body, extrudeXY([[0.35, 0.95], [1.95, 0.95], [1.95, 1.6], [1.86, 1.72], [1.76, 2.2], [1.5, 2.34], [0.55, 2.34], [0.35, 2.2]], 2.1, 0.03), m.sand, 0, 0, 0);
  add(B(0.05, 0.5, 0.95), m.glass, 1.835, 1.95, -0.5, [0, 0, -0.16]); add(B(0.05, 0.5, 0.95), m.glass, 1.835, 1.95, 0.5, [0, 0, -0.16]); add(B(0.06, 0.55, 0.06), m.dark, 1.84, 1.95, 0, [0, 0, -0.16]);   // two panes and the centre post
  add(B(0.08, 0.05, 2.0), m.dark, 1.78, 2.24, 0, [0, 0, -0.16]);   // the screen's top rail
  for (const sz of [-1, 1]) {
    add(B(0.8, 0.5, 0.03), m.glass, 1.15, 1.9, sz * 1.1); add(B(0.04, 1.2, 0.03), m.dark, 0.7, 1.55, sz * 1.1); add(B(0.04, 1.2, 0.03), m.dark, 1.62, 1.55, sz * 1.1);   // set proud of the cab side (its face is at 1.08), or the glass z-fights with it
    add(B(0.86, 0.04, 0.04), m.dark, 1.15, 2.17, sz * 1.1); add(B(0.86, 0.04, 0.04), m.dark, 1.15, 1.63, sz * 1.1);   // the door window and the door's edges
    add(B(0.12, 0.03, 0.05), m.chrome, 0.8, 1.5, sz * 1.13); add(B(0.04, 0.3, 0.3), m.dark, 1.88, 2.05, sz * 1.16); add(B(0.04, 0.3, 0.04), m.dark, 1.88, 1.9, sz * 1.1);   // handle and mirror
  }
  // the wooden body: floor, drop sides in planks with iron straps and stakes, a front board, a tailboard, rear wings
  add(B(3.3, 0.1, 2.2), m.dark, -1.4, 1.0, 0);
  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) add(B(3.3, 0.21, 0.05), m.sand, -1.4, 1.14 + i * 0.22, sz * 1.1);   // the side planks
  for (let i = 0; i < 4; i++) { add(B(0.05, 0.21, 2.2), m.sand, 0.22, 1.14 + i * 0.22, 0); add(B(0.05, 0.21, 2.2), m.sand, -3.05, 1.14 + i * 0.22, 0); }
  for (const x of [0.2, -0.85, -1.9, -3.0]) for (const sz of [-1, 1]) { add(B(0.1, 0.95, 0.07), m.dark, x, 1.5, sz * 1.12); add(B(0.1, 0.06, 0.12), m.dark, x, 1.98, sz * 1.12); }
  for (const sz of [-1, 1]) add(B(3.3, 0.04, 0.09), m.dark, -1.4, 1.97, sz * 1.12);   // the top rails
  for (const sz of [-1, 1]) { const g = new THREE.CylinderGeometry(WR + 0.12, WR + 0.12, 0.5, 20, 1, true, 0, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); const t = put(body, g, m.sand, RA, WR, sz * 1.1); t.material.side = THREE.DoubleSide; add(B(1.4, 0.04, 0.5), m.sand, RA, WR + 0.62, sz * 1.15); }   // the rear wings under the body
  // the canvas tilt: bows and a cover, higher than the cab roof, rounded at the top corners, open to the back
  { const sh = new THREE.Shape(), w = 1.06, y0 = 1.97, y1 = 2.9, r = 0.4; sh.moveTo(-w, y0); sh.lineTo(-w, y1 - r); sh.quadraticCurveTo(-w, y1, -w + r, y1); sh.lineTo(w - r, y1); sh.quadraticCurveTo(w, y1, w, y1 - r); sh.lineTo(w, y0); sh.lineTo(w - 0.05, y0); sh.lineTo(w - 0.05, y1 - r); sh.quadraticCurveTo(w - 0.05, y1 - 0.05, w - r, y1 - 0.05); sh.lineTo(-w + r, y1 - 0.05); sh.quadraticCurveTo(-w + 0.05, y1 - 0.05, -w + 0.05, y1 - r); sh.lineTo(-w + 0.05, y0); sh.lineTo(-w, y0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3.3, bevelEnabled: false }); g.translate(0, 0, -1.65); g.rotateY(-Math.PI / 2); const t = new THREE.Mesh(g, m.tilt); t.material.side = THREE.DoubleSide; t.position.set(-1.4, 0, 0); t.castShadow = t.receiveShadow = true; body.add(t);   // a shell of canvas, in section like an arch
    const front = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w, y0), new THREE.Vector2(-w, y1 - r), new THREE.Vector2(-w + r, y1), new THREE.Vector2(w - r, y1), new THREE.Vector2(w, y1 - r), new THREE.Vector2(w, y0)])), m.tilt); front.material.side = THREE.DoubleSide; front.rotation.y = Math.PI / 2; front.position.set(0.17, 0, 0); body.add(front);   // the cloth across the front, above the cab
    for (let i = 0; i < 5; i++) add(B(0.025, 0.04, 2.16), m.dark, -2.9 + i * 0.78, 2.0, 0);   // lashings along the bottom edge are drawn as short bars at each bow
    for (const x of [0.15, -0.9, -1.95, -3.0]) for (const sz of [-1, 1]) add(B(0.02, 0.9, 0.04), m.dark, x, 2.45, sz * 1.08);   // the straps down the canvas sides
  }
  // the wheels: single in front, dual at the back, big tyres with a pressed-steel disc and a hub
  for (const sz of [-1, 1]) { wheel(body, m, FA, WR, sz * 1.0, WR, 0.3); wheel(body, m, RA, WR, sz * 1.0, WR, 0.3); wheel(body, m, RA, WR, sz * 1.36, WR, 0.3); }
  // under the body: the fuel tank on the right, the spare wheel slung on the left, a tool box
  add(B(0.9, 0.34, 0.34), m.dark, -0.3, 0.76, -0.82); add(Cy(0.42, 0.42, 0.18, 16), m.rubber, -0.3, 0.76, 0.86, [Math.PI / 2, 0, 0]); add(Cy(0.26, 0.26, 0.2, 10), m.dark, -0.3, 0.76, 0.86, [Math.PI / 2, 0, 0]);
  add(B(0.4, 0.2, 0.3), m.dark, -2.4, 0.78, 0.8);
  // the driver and mate in the cab, heads and shoulders
  for (const p of parts) if (p.id === 'driver' || p.id === 'co-driver') addMan(body, m, (p.box[0] + p.box[1]) / 2 - 0.1, 1.05, (p.box[4] + p.box[5]) / 2, { sit: true, rifle: false });
  const dispose = disposeAll(m);
  return withMark(() => { dispose(); for (const k of ['sand', 'tilt']) { /* painted: disposed with the rest */ } m.chrome.dispose(); m.plate.dispose(); }, body, mark, [[1.1, 1.3, 1.075], [1.1, 1.3, -1.075]]);
}

/**
 * The halftrack, after the Sd.Kfz. 251 Ausf. C (photographs and a cutaway supplied): a long, low, angular hull. The nose is one sloped plate
 * over a bonnet whose top slopes up to a closed, flat-roofed driver's compartment with vision flaps on its sides and an MG shield; behind it the
 * open fighting compartment, its sides sloping in and its rear plate raked, a bench along each side, stowage lockers on the sills, jerricans at the
 * rear corners. Steered rubber-tyred wheels under deep wings with round headlamps; behind them a toothed drive sprocket at the front of the track,
 * four large overlapping dished road wheels, a rear idler, the track itself with its returning top run. Front is +x, the ground y = 0.
 */
export function buildHalftrackModel(body, parts, mark) {
  const m = shared(), add = (g, mat, x, y, z, rot) => put(body, g, mat, x, y, z, rot);
  m.sand = paintedMaterial({ base: 0xa39469, seed: 31, dust: 0.45, rust: 0.1, chips: 0.35, streaks: 0.55, panels: true });
  m.can = paintedMaterial({ base: 0x4f5238, seed: 32, dust: 0.4, rust: 0.3, chips: 0.5, streaks: 0.4 }, { metalness: 0.5, roughness: 0.6 });
  m.tarp = paintedMaterial({ base: 0x6c6a49, seed: 33, dust: 0.5, rust: 0, chips: 0, streaks: 0.5 }, { metalness: 0, roughness: 1 });
  m.chrome = new THREE.MeshStandardMaterial({ color: 0x8c8c86, roughness: 0.35, metalness: 0.8 });
  const sill = 0.62;
  // the bonnet and nose: one sloped nose plate, a deck rising to the driver's compartment
  put(body, extrudeXY([[0.5, sill], [2.55, sill], [2.95, 0.95], [2.6, 1.38], [0.55, 1.5]], 1.9, 0.015), m.sand, 0, 0, 0);
  add(B(1.0, 0.03, 1.0), m.dark, 1.7, 1.47, 0); add(B(0.1, 0.02, 0.06), m.dark, 1.2, 1.5, 0.52); add(B(0.1, 0.02, 0.06), m.dark, 2.2, 1.45, -0.52);   // the engine hatch and its catches
  add(B(0.2, 0.04, 2.0), m.sand, 3.05, 0.85, 0, [0, 0, 0.0]);   // the front lip of the nose
  // the driver's compartment: a closed box, flat roof, sloping sides, vision flaps, the MG shield on top
  put(body, extrudeXY([[-0.45, sill], [0.55, sill], [0.55, 1.78], [-0.45, 1.78]], 1.9, 0.015), m.sand, 0, 0, 0);
  for (const sz of [-1, 1]) { add(B(0.5, 0.78, 0.06), m.sand, 0.05, 1.37, sz * 0.94, [sz * 0.2, 0, 0]); for (const x of [-0.2, 0.3]) { add(B(0.22, 0.12, 0.05), m.dark, x, 1.62, sz * 0.96, [sz * 0.2, 0, 0]); add(B(0.26, 0.03, 0.09), m.sand, x, 1.7, sz * 0.97); } }   // the sloped side plates and their vision flaps
  add(B(0.06, 0.55, 0.75), m.sand, 0.45, 2.08, 0, [0, 0, -0.15]);   // the MG shield
  add(B(0.8, 0.07, 0.07), m.dark, 0.7, 2.0, 0.0); add(Cy(0.02, 0.02, 0.5, 6), m.dark, 0.3, 1.9, 0.0, [0, 0, Math.PI / 2]);   // the machine-gun
  // the fighting compartment: a floor, sides that slope inwards, a raked rear plate, a bench along each side
  add(B(2.4, 0.06, 1.8), m.dark, -1.65, 0.66, 0);
  for (const sz of [-1, 1]) {
    add(B(2.45, 0.9, 0.06), m.sand, -1.7, 1.26, sz * 0.97, [sz * 0.14, 0, 0]);   // the side plates, leaning in
    add(B(2.2, 0.05, 0.36), m.wood, -1.7, 0.9, sz * 0.66);                         // the benches
    add(B(0.9, 0.24, 0.2), m.sand, -0.5 - 0.0, 0.98, sz * 1.14); add(B(0.9, 0.24, 0.2), m.sand, -1.45, 0.98, sz * 1.14); add(B(0.9, 0.24, 0.2), m.sand, -2.4, 0.98, sz * 1.14);   // lockers on the sills
    add(B(0.45, 0.5, 0.16), m.can, -2.55, 1.78, sz * 0.78);                          // a jerrican at each rear corner
    // the sill over the tracks, and the wing over each front wheel with its lamp
    add(B(3.9, 0.05, 0.42), m.sand, -1.0, 0.83, sz * 1.13);
    add(B(1.5, 0.05, 0.5), m.sand, 2.1, 0.99, sz * 1.1); { const g = new THREE.CylinderGeometry(0.58, 0.58, 0.48, 20, 1, true, 0, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); const t = add(g, m.sand, 2.05, 0.46, sz * 1.1); t.material.side = THREE.DoubleSide; }
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14), m.lamp, 2.8, 1.12, sz * 0.88, [Math.PI / 2, 0, Math.PI / 2]); add(B(0.05, 0.01, 0.1), m.dark, 2.86, 1.12, sz * 0.88);   // a blackout lamp: a round lamp with a slit
    add(Cy(0.012, 0.012, 0.45, 6), m.dark, 2.7, 1.3, sz * 1.0);                      // the wing's marker rod
  }
  add(B(0.07, 0.9, 1.9), m.sand, -2.95, 1.2, 0, [0, 0, 0.12]);                       // the raked rear plate
  add(Cy(0.012, 0.012, 1.4, 6), m.dark, -0.5, 2.5, -0.8);                            // the radio aerial
  add(Cy(0.3, 0.3, 0.9, 10), m.tarp, -1.3, 1.78, 0.35, [0, 0, Math.PI / 2]);        // a rolled tarpaulin
  // the front wheels (rubber-tyred, steered) and the tracked running gear
  for (const sz of [-1, 1]) {
    wheel(body, m, 2.05, 0.46, sz * 1.1, 0.46, 0.26);
    // the drive sprocket (toothed) at the front of the track, four large overlapping road wheels, the idler at the back
    wheel(body, m, 0.45, 0.4, sz * 1.0, 0.36, 0.12);
    for (let i = 0; i < 4; i++) { const x = -0.3 - i * 0.62, dz = (i % 2 ? 1 : -1) * 0.05; wheel(body, m, x, 0.4, sz * 1.0 + dz, 0.4, 0.07); wheel(body, m, x - 0.31, 0.4, sz * 1.0 - dz, 0.4, 0.07); }
    wheel(body, m, -2.8, 0.42, sz * 1.0, 0.3, 0.12);
    const links = new THREE.InstancedMesh(B(0.07, 0.025, 0.28), m.dark, 160), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), p = new THREE.Vector3();
    let k = 0; for (let i = 0; i < 40; i++) { const x = -2.8 + (i / 39) * 3.25; for (const y of [0.8, 0.015]) { p.set(x, y + (y > 0.5 ? 0 : 0.015), sz * 1.0); q.identity(); m4.compose(p, q, sc); links.setMatrixAt(k++, m4); } }
    for (let i = 0; i < 20; i++) { const a = (i / 19) * Math.PI; for (const [cx, dir] of [[0.45, -1], [-2.8, 1]]) { if (k >= 160) break; const aa = a * dir - Math.PI / 2 * dir + (dir > 0 ? Math.PI : 0); p.set(cx + Math.cos(aa) * (dir < 0 ? 0.4 : 0.34), 0.42 + Math.sin(aa) * (dir < 0 ? 0.4 : 0.34), sz * 1.0); q.setFromEuler(new THREE.Euler(0, 0, aa + Math.PI / 2)); m4.compose(p, q, sc); links.setMatrixAt(k++, m4); } }
    links.instanceMatrix.needsUpdate = true; links.castShadow = true; body.add(links);
  }
  // no crew figures: the open compartment is left empty
  const dispose = disposeAll(m);
  return withMark(() => { dispose(); m.chrome.dispose(); }, body, mark, [[-1.0, 1.1, 1.08], [-1.0, 1.1, -1.08]]);
}

export function buildWallMen(body, parts) {
  const m = shared();
  for (const p of parts) addMan(body, m, (p.box[0] + p.box[1]) / 2, 0, (p.box[4] + p.box[5]) / 2, { face: 0 });
  return disposeAll(m);
}
