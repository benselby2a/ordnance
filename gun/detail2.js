// Second detail pass on the 6-pounder (roughly doubles the modelled detail): wheel lightening holes, rim bolts and brake drums, pivot and
// cheek-plate bolt rows, trunnion caps, shield edge folds, rear stiffeners, stay rods, hinges and a framed barrel slot, trough flanges,
// recoil-cylinder end caps, a ribbed breech ring with ears and a firing-gear housing, block guides, sight scales and a knurled focus ring,
// handwheel spokes and crank knobs, grease nipples.
//
// Everything is baked: each part is added with put(parent, material, geometry, position, rotation) and, at the end, merged into ONE mesh
// per parent and material, so this adds triangles but only a handful of draw calls. Nothing here changes a dimension the tests or the sim
// read. Shield items sit in their own group at the shield's z, because the sight view hides everything fixed to the shield.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rbox } from './rbox.js';

/** Barrel outer radius (m) at distance s from the breech face, for a barrel of length L: a jacketed breech section, a shoulder, a taper, a muzzle swell. */
export function barrelRadius(s, L) {
  if (s < 0.02) return 0.095;
  if (s < 0.9) return 0.095 - 0.027 * ((s - 0.02) / 0.88) ** 0.9;
  if (s < 0.93) return 0.068 - ((s - 0.9) / 0.03) * 0.008;
  const end = 0.85 * L;
  if (s < end) { const f = (s - 0.93) / (end - 0.93); return 0.06 - 0.02 * (1 - (1 - f) ** 1.6); }
  return 0.04 + 0.006 * ((s - end) / (0.15 * L)) ** 1.5;
}

/** @param {object} c  the builder's context (see buildQF6) */
export function addDetail2(c) {
  const { geo, parts, gun, H, wr, axleZ, Lbarrel, BREECH_BACK, M, trailEnd, lower, top, cradle, rec, blockG } = c;
  const { paint, steel, gunmetal, rubber, brass } = M, sandMetal = M.sandMetal || gunmetal;
  const T = THREE, PI = Math.PI, TAU = PI * 2;
  const lists = new Map(), cache = new Map();
  const e = new T.Euler(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), m4 = new T.Matrix4();
  const cached = (key, make) => { let g = cache.get(key); if (!g) { g = make(); cache.set(key, g); } return g; };
  const cyl = (r, h, n = 10, r2 = r) => cached(`c${r},${h},${n},${r2}`, () => new T.CylinderGeometry(r2, r, h, n));
  const box = (w, h, d, r = 0.004) => cached(`b${w},${h},${d},${r}`, () => rbox(w, h, d, r));
  const tor = (R, r, rs = 6, ts = 16, arc = TAU) => cached(`t${R},${r},${rs},${ts},${arc}`, () => new T.TorusGeometry(R, r, rs, ts, arc));
  const dome = (r) => cached(`d${r}`, () => new T.SphereGeometry(r, 8, 4, 0, TAU, 0, PI / 2));
  /** Bake one primitive into parent's merged mesh for this material. Rotation is Euler XYZ in radians. */
  const put = (parent, mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const k = parent.uuid + mat.uuid; let L = lists.get(k); if (!L) { L = { parent, mat, gs: [] }; lists.set(k, L); }
    q.setFromEuler(e.set(rx, ry, rz)); m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
    const g2 = g.index ? g.toNonIndexed() : g.clone(); g2.applyMatrix4(m4); L.gs.push(g2);
  };
  /** A hex bolt head with its axis along 'x', 'y' or 'z' (pointing out of the face by `dir`), r the head radius. */
  const bolt = (parent, mat, x, y, z, axis, dir = 1, r = 0.009, h = 0.007) => {
    const rot = axis === 'x' ? [0, 0, -dir * PI / 2] : axis === 'z' ? [dir * PI / 2, 0, 0] : [dir > 0 ? 0 : PI, 0, 0];
    put(parent, mat === steel ? (M.boltSteel || steel) : mat === gunmetal ? (M.boltDark || gunmetal) : mat, cyl(r, h, 6), x, y, z, ...rot);
  };
  /** A grease nipple: a short stem and a ball. */
  const nipple = (parent, x, y, z, axis, dir = 1) => {
    const o = axis === 'x' ? [dir, 0, 0] : axis === 'y' ? [0, dir, 0] : [0, 0, dir];
    bolt(parent, steel, x, y, z, axis, dir, 0.006, 0.01);
    put(parent, brass, new T.SphereGeometry(0.0055, 6, 4), x + o[0] * 0.012, y + o[1] * 0.012, z + o[2] * 0.012);
  };
  /** A bar between two points in a parent's frame. */
  const rod = (parent, mat, a, b, r, n = 8) => {
    const d = new T.Vector3().subVectors(b, a), len = d.length(), mid = a.clone().addScaledVector(d, 0.5);
    const qq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), eu = new T.Euler().setFromQuaternion(qq);
    put(parent, mat, cyl(r, len, n), mid.x, mid.y, mid.z, eu.x, eu.y, eu.z);
  };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const track = gun.carriage.track;

  // ---------------------------------------------------------------- wheels: lightening holes, rim lip and bolts, brake drum, grease nipple
  for (const sx of [-1, 1]) {
    const X = sx * track / 2;
    for (let i = 0; i < 6; i++) {   // six pressed holes between the stiffening ribs, each with a rolled flange
      const a = (i + 0.5) / 6 * TAU, y = wr + Math.cos(a) * 0.19, z = axleZ + Math.sin(a) * 0.19;
      for (const f of [-1, 1]) {
        put(lower, rubber, cyl(0.034, 0.003, 14), X + f * 0.0178, y, z, 0, 0, PI / 2);
        put(lower, steel, tor(0.04, 0.006, 5, 14), X + f * 0.0178, y, z, 0, PI / 2, 0);
      }
    }
    for (const f of [-1, 1]) {
      put(lower, steel, tor(0.292, 0.011, 5, 40), X + f * 0.021, wr, axleZ, 0, PI / 2, 0);   // the rim lip where the tyre seats
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.13; bolt(lower, gunmetal, X + f * 0.02, wr + Math.cos(a) * 0.255, axleZ + Math.sin(a) * 0.255, 'x', f, 0.01, 0.008); }
      put(lower, steel, tor(0.078, 0.008, 5, 18), X + f * 0.045, wr, axleZ, 0, PI / 2, 0);   // hub shoulder
    }
    put(lower, gunmetal, cyl(0.11, 0.05, 20), X - sx * 0.065, wr, axleZ, 0, 0, PI / 2);   // brake drum behind the disc
    put(lower, steel, tor(0.11, 0.006, 5, 20), X - sx * 0.09, wr, axleZ, 0, PI / 2, 0);
    nipple(lower, X + sx * 0.14, wr + 0.03, axleZ, 'x', sx);
    put(lower, steel, cyl(0.038, 0.012, 12), X + sx * 0.1, wr, axleZ, 0, 0, PI / 2);   // axle nut washer
  }
  put(lower, steel, cyl(0.075, 0.2, 16), 0, wr, axleZ, 0, 0, PI / 2);   // the axle's centre boss
  for (const dx of [-0.06, 0.06]) put(lower, steel, tor(0.055, 0.007, 5, 14, PI), dx, wr + 0.0, axleZ, 0, PI / 2, 0);   // U-bolt straps over it

  // ---------------------------------------------------------------- trails: hinge pins, spade ribs and edges, clamp, towing-eye gusset
  for (const sx of [-1, 1]) {
    const e1 = trailEnd(sx), hx = sx * 0.2, hz = axleZ + 0.12;
    put(lower, steel, cyl(0.016, 0.16, 10), hx, wr + 0.06, hz);   // the vertical hinge pin
    put(lower, steel, cyl(0.026, 0.01, 6), hx, wr + 0.145, hz);
    put(lower, steel, cyl(0.026, 0.01, 6), hx, wr - 0.02, hz);
    for (let i = -2; i <= 2; i++) put(lower, steel, box(0.012, 0.03, 0.27, 0.003), e1.x + i * 0.065, 0.045, e1.z - 0.02, -0.35);   // ribs on top of the spade plate
    put(lower, gunmetal, box(0.3, 0.02, 0.02, 0.004), e1.x, 0.012, e1.z + 0.17, -0.35);   // the digging edge
    put(lower, steel, box(0.3, 0.016, 0.04, 0.004), e1.x, 0.07, e1.z - 0.155);   // the plate that ties the leg to the spade
    for (let i = 0; i < 4; i++) bolt(lower, gunmetal, e1.x - 0.105 + i * 0.07, 0.081, e1.z - 0.155, 'y', 1, 0.008, 0.007);
    put(lower, gunmetal, box(0.035, 0.05, 0.05), sx * 0.12, 0.1, axleZ + gun.carriage.trailLength * 0.92, 0, 0.3 * sx);   // a stowage clamp lug on the inside
  }
  put(lower, steel, box(0.04, 0.06, 0.16), 0, 0.075, axleZ + gun.carriage.trailLength - 0.1);   // lunette gusset
  nipple(lower, 0, 0.115, axleZ + gun.carriage.trailLength - 0.08, 'y');

  // ---------------------------------------------------------------- top carriage: pivot bolts, cheek-plate rivets, trunnion caps, gear-box bolts
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; bolt(top, steel, Math.cos(a) * 0.37, wr + 0.108, axleZ - 0.05 + Math.sin(a) * 0.37, 'y', 1, 0.01, 0.007); }
  put(top, gunmetal, tor(0.2, 0.012, 6, 32), 0, wr + 0.112, axleZ - 0.05, PI / 2);   // the ball-race cover ring
  for (const sx of [-1, 1]) {
    const xo = sx * 0.2655, y0 = wr + 0.1;
    for (let i = 0; i < 10; i++) { const z = -0.27 + i * 0.06; bolt(top, steel, xo, y0 + 0.02, z, 'x', sx, 0.007, 0.005); }
    for (let i = 1; i < 8; i++) { const y = y0 + 0.02 + i * 0.065; if (y < H - 0.05) { bolt(top, steel, xo, y, 0.27, 'x', sx, 0.007, 0.005); bolt(top, steel, xo, y, -0.27, 'x', sx, 0.007, 0.005); } }
    put(top, steel, cyl(0.085, 0.014, 24), sx * 0.282, H, 0, 0, 0, PI / 2);   // trunnion bearing cap
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; bolt(top, gunmetal, sx * 0.289, H + Math.cos(a) * 0.065, Math.sin(a) * 0.065, 'x', sx, 0.01, 0.008); }
    nipple(top, sx * 0.29, H + 0.03, 0, 'x', sx);
    put(top, steel, box(0.012, 0.012, 0.5, 0.003), xo, wr + 0.115, 0);   // flange along the cheek's lower edge
    for (let i = 0; i < 3; i++) put(top, paint, box(0.018, 0.2, 0.025, 0.004), xo + sx * 0.005, wr + 0.23, -0.24 + i * 0.24);   // vertical stiffeners on the cheek's outer face
  }
  for (const [x, y, z] of [[-0.29, H - 0.2, 0.16], [0.29, H - 0.3, 0.1]]) {   // gear boxes: cover plate with its bolts, and a vent
    const sx = Math.sign(x);
    put(top, steel, box(0.012, 0.1, 0.12, 0.003), x + sx * 0.052, y, z);
    for (const dy of [-0.04, 0.04]) for (const dz of [-0.05, 0.05]) bolt(top, gunmetal, x + sx * 0.06, y + dy, z + dz, 'x', sx, 0.007, 0.006);
    put(top, steel, cyl(0.008, 0.02, 8), x + sx * 0.06, y, z);
  }
  // stay rods from the shield to the cheek plates (below the line of sight)
  for (const sx of [-1, 1]) {
    rod(top, steel, V(sx * 0.47, c.gun.shield.bottomHeight + 0.14, -0.28), V(sx * 0.27, H - 0.12, -0.05), 0.011);
    put(top, steel, cyl(0.02, 0.01, 8), sx * 0.27, H - 0.12, -0.05, 0, 0, PI / 2);
  }

  // ---------------------------------------------------------------- shield: edge fold, riveted frames, hinges (in a group at the shield's z)
  const sw = gun.shield.width, sh = gun.shield.height, sb = gun.shield.bottomHeight, st = gun.shield.thickness;
  const sg = new T.Group(); sg.position.set(0, sb, -0.5); sg.name = 'shieldDetail'; top.add(sg); parts.shieldDetail = sg;
  const sweep = (x) => 0.5 * Math.max(0, Math.abs(x) - 0.4);
  const lipRun = (x0, x1, y, w = 0.012) => {   // the folded lip along an edge, in segments that follow the swept wings
    const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 0.1));
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, za = sweep(xa), zb = sweep(xb), len = Math.hypot(xb - xa, zb - za) + 0.002;
      put(sg, paint, box(len, 0.012, 0.03, 0.003), (xa + xb) / 2, y - 0.004, (za + zb) / 2 + st + 0.012, 0, -Math.atan2(zb - za, xb - xa), 0);
    }
  };
  lipRun(-sw / 2 + 0.14, 0, sh); lipRun(0.12, sw / 2 - 0.05, sh * 0.84);
  lipRun(-sw / 2, sw / 2, 0.006);   // the bottom edge
  const rivetG = dome(0.0085), rv = (x, y, rear) => put(sg, M.boltSteel || steel, rivetG, x, y, sweep(x) + (rear ? st : 0), rear ? PI / 2 : -PI / 2, 0, 0, 1, 1, 0.65);
  for (let i = 0; i < 12; i++) { const x = -sw / 2 + 0.075 + i / 11 * (sw - 0.15); rv(x, 0.075, false); rv(x, 0.075, true); }
  for (let i = 0; i < 9; i++) { const y = 0.14 + i / 8 * (sh * 0.62); rv(-sw / 2 + 0.07, y, true); rv(sw / 2 - 0.07, y, true); rv(-sw / 2 + 0.07, y, false); rv(sw / 2 - 0.07, y, false); }
  const sc = H - sb - 0.03;   // the barrel's height in the shield, the slot's frame
  for (const [x0, y0, w, h] of [[-0.14, sc, 0.03, 0.4], [0.14, sc, 0.03, 0.4], [0, sc + 0.2 + 0.015, 0.31, 0.03], [0, sc - 0.17 - 0.015, 0.31, 0.03]]) put(sg, steel, box(w, h, 0.012, 0.003), x0, y0 + (h > w ? 0.015 : 0), st + 0.006);   // frame around the barrel slot
  for (let i = 0; i < 5; i++) { rv(-0.14, sc - 0.16 + i * 0.085, true); rv(0.14, sc - 0.16 + i * 0.085, true); }
  const wx = -0.235, wy = H + 0.13 - sb;   // the sight window: frame, and a cover flap hinged at the top and propped open
  for (const [x0, y0, w, h] of [[wx - 0.075, wy + 0.05, 0.016, 0.34], [wx + 0.075, wy + 0.05, 0.016, 0.34], [wx, wy - 0.108, 0.17, 0.016]]) put(sg, steel, box(w, h, 0.01, 0.003), x0, y0, -0.004);
  put(sg, gunmetal, cyl(0.007, 0.16, 8), wx, wy + 0.215, -0.008, 0, 0, PI / 2);   // the flap's hinge pin
  put(sg, paint, box(0.15, 0.012, 0.1, 0.003), wx, wy + 0.245, -0.045, -0.5);   // the flap lifted forward off the window
  for (const x of [-0.4, 0, 0.4]) { put(sg, gunmetal, cyl(0.011, 0.07, 8), x, -0.002, sweep(x) + st + 0.01, 0, 0, PI / 2); put(sg, steel, box(0.07, 0.04, 0.008, 0.003), x, 0.02, sweep(x) + st + 0.012); }   // hinge knuckles for the lower flap
  put(sg, steel, box(sw * 0.7, 0.03, 0.03, 0.004), 0, sh * 0.5, 0.034);   // a horizontal rear rail between the vertical stiffeners
  put(sg, steel, box(0.04, 0.04, 0.06, 0.004), -0.4, sh * 0.5, 0.045);
  put(sg, steel, box(0.04, 0.04, 0.06, 0.004), 0.4, sh * 0.5, 0.045);

  // ---------------------------------------------------------------- cradle: trough flanges, recoil-cylinder caps and filler plugs, clamp bands
  const cl = gun.cradle.length, cw = gun.cradle.width;
  for (const sx of [-1, 1]) {
    put(cradle, paint, box(0.025, 0.012, cl * 0.92, 0.003), sx * (cw / 2 - 0.0125), -0.054, -0.05);   // top flange of the cradle side
    put(cradle, steel, cyl(0.05, 0.03, 16), sx * 0.11, -0.065, -0.05 - cl * 0.4 - 0.01, PI / 2);   // front end cap of the recoil cylinder
    put(cradle, steel, cyl(0.02, 0.025, 6), sx * 0.11, -0.016 + 0.01, -0.05 - cl * 0.2);   // the filler plug on top
    put(cradle, steel, cyl(0.026, 0.012, 6), sx * 0.11, -0.011 + 0.011, -0.05 - cl * 0.2);
    for (const z of [-0.2, 0.05, 0.22]) put(cradle, gunmetal, tor(0.039, 0.007, 5, 16), sx * 0.11, -0.065, z, 0, PI / 2, 0);   // the cylinder's clamp bands
    nipple(cradle, sx * 0.11, -0.025, 0.1, 'y');
    for (let i = 0; i < 6; i++) bolt(cradle, steel, sx * (cw / 2 + 0.0), -0.03, -0.45 + i * 0.16, 'x', sx, 0.007, 0.005);
  }
  put(cradle, steel, box(cw - 0.02, 0.012, 0.03, 0.003), 0, -0.052, -0.55);   // the front cross-tie
  put(cradle, steel, box(cw - 0.02, 0.012, 0.03, 0.003), 0, -0.052, 0.42);

  // ---------------------------------------------------------------- recoiling parts: breech ring ribs and ears, firing gear, block guides, extractor
  const rw = gun.breech.ringWidth, rl = gun.breech.ringLength, zc = BREECH_BACK - rl / 2 + 0.06;
  put(rec, sandMetal, cyl(rw * 0.5, rl * 0.9, 20), 0, rw * 0.575 - 0.01, zc, PI / 2, 0, 0, 1, 1, 0.45);   // a rounded cap over the top of the ring
  for (const sx of [-1, 1]) {
    put(rec, sandMetal, cyl(0.038, 0.09, 14), sx * (rw / 2 + 0.03), -0.065, BREECH_BACK - 0.19, PI / 2);   // ear that takes the recoil piston rod
    put(rec, steel, cyl(0.022, 0.1, 10), sx * (rw / 2 + 0.03), -0.065, BREECH_BACK - 0.27, PI / 2);   // the piston rod running forward
    put(rec, steel, cyl(0.03, 0.012, 10), sx * (rw / 2 + 0.03), -0.065, BREECH_BACK - 0.22, PI / 2);
    put(rec, steel, box(0.01, rw * 1.0, rl * 0.7, 0.003), sx * (rw / 2 + 0.005), 0, zc - 0.03);   // side guide strip for the block
    for (let i = 0; i < 4; i++) bolt(rec, steel, sx * (rw / 2 + 0.012), 0.04 - (i % 2) * 0.08, zc - 0.12 + Math.floor(i / 2) * 0.12, 'x', sx, 0.007, 0.005);
  }
  put(rec, sandMetal, box(0.09, 0.07, 0.11), rw * 0.5 + 0.045, 0.0, BREECH_BACK - 0.12);   // the firing-gear housing on the right
  put(rec, steel, cyl(0.016, 0.05, 10), rw * 0.5 + 0.09, 0.0, BREECH_BACK - 0.12, 0, 0, PI / 2);
  put(rec, brass, cyl(0.011, 0.012, 8), rw * 0.5 + 0.12, 0.0, BREECH_BACK - 0.12, 0, 0, PI / 2);   // the striker nut
  put(rec, steel, box(0.014, 0.014, 0.1, 0.003), -rw * 0.5 - 0.03, 0.06, BREECH_BACK - 0.15);   // extractor shaft on the left
  put(rec, steel, cyl(0.014, 0.04, 8), -rw * 0.5 - 0.03, 0.06, BREECH_BACK - 0.08, PI / 2);
  put(rec, steel, box(rw * 0.84, 0.012, 0.075, 0.003), 0, rw * 0.6 - 0.02, BREECH_BACK + 0.03);   // the block's top cap, so the slot reads when it drops
  // sleeve and barrel: the collar where the barrel enters the cradle, and a muzzle chamfer ring
  put(cradle, steel, tor(0.08, 0.007, 6, 28), 0, 0, -0.3 + 0.25);
  put(rec, steel, tor(0.046, 0.003, 5, 28), 0, 0, BREECH_BACK - Lbarrel - 0.004);

  // ---------------------------------------------------------------- sight: scale ring, knurled focus collar, eyeguard, bands, dovetail
  const sight = parts.sight;
  put(sight, steel, tor(0.029, 0.004, 5, 18), 0, 0, 0.1, 0, 0, 0);
  put(sight, steel, tor(0.029, 0.004, 5, 18), 0, 0, -0.1);
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; put(sight, gunmetal, box(0.005, 0.005, 0.03, 0.001), Math.cos(a) * 0.0305, Math.sin(a) * 0.0305, 0.16, 0, 0, a); }   // the knurling
  put(sight, rubber, cyl(0.04, 0.025, 16, 0.032), 0, 0, 0.268, PI / 2);   // the eyeguard
  put(sight, brass, cyl(0.0275, 0.006, 18), 0, 0.0, 0.205, PI / 2);   // an engraved scale band
  put(sight, steel, box(0.01, 0.02, 0.16, 0.002), 0.0, -0.045, 0.0);   // the dovetail the telescope slides in
  for (const z of [-0.06, 0.06]) bolt(sight, gunmetal, 0, -0.058, z, 'y', -1, 0.008, 0.006);
  nipple(sight, -0.05, 0.04, 0.02, 'y');

  // ---------------------------------------------------------------- handwheels: three more spokes, a hub boss and nut, a crank knob
  for (const name of ['elevHandwheelSpin', 'travHandwheelSpin']) {
    const w = parts[name], d = gun.handwheels[name.startsWith('elev') ? 'elevation' : 'traverse'].diameter;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + PI / 3; put(w, gunmetal, cyl(0.008, d, 6), 0, 0, 0, a, 0, 0); }
    put(w, steel, cyl(0.045, 0.02, 16), 0, 0, 0, 0, 0, PI / 2);
    bolt(w, gunmetal, sgn(name) * 0.03, 0, 0, 'x', sgn(name), 0.016, 0.012);
    put(w, steel, tor(d / 2, 0.004, 5, 36), 0, 0, 0, 0, PI / 2, 0);
    put(w, rubber, cyl(0.02, 0.05, 10), 0.044, d / 2, 0, 0, 0, PI / 2);   // a fatter crank knob
  }
  function sgn(name) { return name.startsWith('elev') ? -1 : 1; }

  // ---------------------------------------------------------------- merge: one mesh per parent and material
  let n = 0, tris = 0;
  for (const L of lists.values()) {
    const g = mergeGeometries(L.gs, false); L.gs.forEach((x) => x.dispose()); geo(g);
    const mesh = new T.Mesh(g, L.mat); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'd2_' + (L.parent.name || 'part');
    L.parent.add(mesh); n++; tris += g.attributes.position.count / 3;
  }
  return { meshes: n, triangles: tris };
}
