// The look of a Panzer III, drawn from a scale drawing (side, plan, front and rear views) and a photograph of an Ausf. J/L: a stepped hull (nose
// box, superstructure, engine deck) with its hatches and fittings, fenders with spare wheels, tools, tow cable and spare track, six dual-tyred
// road wheels, three return rollers, a drilled sprocket and a spoked idler on each side, a track loop of real links that wraps them, a
// hexagonal turret with a rounded rear bustle, mantlet, gun, cupola with vision blocks, side doors and ports, and a sand-and-green camouflage
// scheme. Cosmetic only: the plates that stop shots are in sim/tank.js (its hull, turret and track plates sit within a few cm of this).
//
// Built in the tank's local frame (x forward, y up, z right, ground at y = 0, track centre z = +-1.30). Turret parts are given in the same tank
// frame and positioned relative to the turret ring (TC) so the turret can turn. Static detail is baked into one mesh per parent and material
// (range/bake.js); the loose fittings (spare wheels, tools, lamps, mufflers...) are separate groups so an explosion can fling them, the gun is
// a group that droops when it is hit (userData.gun on the turret), and each side's track is one InstancedMesh (so it can be thrown).
import * as THREE from 'three';
import { numberTexture as markTexture, bandFor } from './marks.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedMaterial, disposePaint } from './paint.js';
import { makeBaker } from './bake.js';
import { seg } from '../render/params.js';

const PI = Math.PI, TAU = PI * 2;
const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));

/** Extrude a profile in the (x, y) plane across z, centred on z = 0. */
function extrudeXY(pts, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2); return g;
}
/** Extrude a plan outline (x, z) up in y by h, from y0. Outlines are symmetric about z = 0. */
function extrudePlan(pts, h, y0, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth: h, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.rotateX(-PI / 2); g.translate(0, y0, 0); return g;   // shape y becomes -z
}

/** The skin between two plan outlines (x, z) with the same number of points, `lo` at height y0 and `hi` at y1, and the top closed over: a turret whose sides lean in. Flat-shaded. */
function loftPlan(lo, hi, y0, y1) {
  const n = lo.length, pos = [], uv = [];
  let area = 0; for (let i = 0; i < n; i++) { const [x1, z1] = lo[i], [x2, z2] = lo[(i + 1) % n]; area += x1 * z2 - x2 * z1; }
  const ccw = area > 0; let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = [lo[i][0], y0, lo[i][1]], Bp = [lo[j][0], y0, lo[j][1]], C = [hi[j][0], y1, hi[j][1]], D = [hi[i][0], y1, hi[i][1]];
    const len = Math.hypot(lo[j][0] - lo[i][0], lo[j][1] - lo[i][1]), u0 = run, u1 = run + len; run = u1;
    const UA = [u0, y0], UB = [u1, y0], UC = [u1, y1], UD = [u0, y1];
    for (const t of ccw ? [[A, C, Bp, UA, UC, UB], [A, D, C, UA, UD, UC]] : [[A, Bp, C, UA, UB, UC], [A, C, D, UA, UC, UD]]) { pos.push(...t[0], ...t[1], ...t[2]); uv.push(...t[3], ...t[4], ...t[5]); }
  }
  const tri = THREE.ShapeUtils.triangulateShape(hi.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [a, b, c] of tri) {
    const P = [hi[a], hi[b], hi[c]], cy = (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]) - (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]);   // y component of the normal
    for (const q of cy > 0 ? P : [P[0], P[2], P[1]]) { pos.push(q[0], y1, q[1]); uv.push(q[0], q[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/** Convex hull (counter-clockwise) of 2D points, Andrew's monotone chain. */
function hull2(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}

/** The track's path: the outline that wraps the given circles [x, y, r], as points spaced `pitch` apart along it, each with its tangent angle. */
export function trackPath(circles, pitch) {
  const pts = [];
  for (const [cx, cy, r] of circles) for (let i = 0; i < 180; i++) { const a = i / 180 * TAU; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const h = hull2(pts), seg = [], total = [];
  let len = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); total.push(len); len += d; }
  const n = Math.round(len / pitch), out = [];
  for (let k = 0; k < n; k++) {
    const t = k / n * len; let i = 0; while (i < h.length - 1 && total[i + 1] <= t) i++;
    const a = h[i], b = h[(i + 1) % h.length], f = (t - total[i]) / seg[i];
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: Math.atan2(b[1] - a[1], b[0] - a[0]) });
  }
  return { points: out, length: len };
}

/** A white hull or turret number with a dark outline on a transparent canvas. */
function numberTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.font = 'bold 104px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = 'rgba(25,25,20,0.9)'; g.lineJoin = 'round'; g.strokeText(text, 128, 70); g.fillStyle = '#ece8dc'; g.fillText(text, 128, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

/**
 * @param {THREE.Group} body  the tank's local-frame group
 * @param {THREE.Group} tur   the turret group (positioned at the ring centre, turned by the caller)
 * @param {{turretCentre:number[]}} tank
 * @returns {() => void} dispose the materials and geometries
 */
export function buildPanzerModel(body, tur, tank) {
  const TC = tank.turretCentre.map((q) => q / (tank.scale || 1));   // the model is drawn full size; the body group scales it
  // paint by tank and theatre: the Italian tank a duller sand with a grey-green mottle; the Panzer IV in Sicily the German sand-yellow with a green camouflage; the later
  // Panzer IV and the Panther the 1944 dark yellow with a green and brown ambush pattern, dirtier (mud, not desert dust)
  const V4 = tank.version === '4F' ? 1 : /^4[GH]$/.test(tank.version) ? 2 : tank.version === 'P' ? 3 : 0;
  const sand = tank.version === 'M' ? { base: 0xa39465, camo: { colour: 0x6e6a44 } }
    : V4 === 1 ? { base: 0xb09658, camo: { colour: 0x5e6636, bands: 9 } }
    : V4 === 2 ? { base: 0x948a4c, camo: { colour: 0x3a4a26, bands: 13, blobs: 14 }, dustColour: 0x6a5a3a }
    : V4 === 3 ? { base: 0x8c844c, camo: { colour: 0x33441f, bands: 15, blobs: 16 }, dustColour: 0x54442c }
    : { base: 0xb8995a, camo: { colour: 0x646a38 } };
  const hull = paintedMaterial({ ...sand, seed: 11, dust: 0.3, rust: 0.1, chips: 0.3, streaks: 0.6, panels: true }), turretMat = paintedMaterial({ ...sand, seed: 12, dust: 0.25, rust: 0.08, chips: 0.35, streaks: 0.5 });
  const fenderMat = paintedMaterial({ ...sand, seed: 18, dust: 0.45, rust: 0.12, chips: 0.4, streaks: 0.4 });
  const dark = paintedMaterial({ base: 0x2e2d29, seed: 13, dust: 0.2, rust: 0.2, chips: 0.5, streaks: 0.2 }, { metalness: 0.75, roughness: 0.38 });
  const steel = paintedMaterial({ base: 0x5a5953, seed: 19, dust: 0.25, rust: 0.2, chips: 0.6, streaks: 0.2 }, { metalness: 0.85, roughness: 0.32 });
  const track = paintedMaterial({ base: 0x3a342c, seed: 14, dust: 0.45, dustColour: 0x8a7a5a, rust: 0.35, chips: 0.6, streaks: 0.1 }, { metalness: 0.55, roughness: 0.65 });
  const rubber = paintedMaterial({ base: 0x23211e, seed: 15, dust: 0.5, dustColour: 0x8a7a5a, rust: 0, chips: 0.1, streaks: 0.1 }, { metalness: 0.05, roughness: 0.95 });
  const canvas = paintedMaterial({ base: 0x7a6b4a, seed: 16, dust: 0.4, rust: 0, chips: 0, streaks: 0.4 }, { metalness: 0, roughness: 1 });
  const wood = paintedMaterial({ base: 0x6b4d30, seed: 17, dust: 0.2, rust: 0, chips: 0.1, streaks: 0.8 }, { metalness: 0, roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x10161a, roughness: 0.15, metalness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x090908, roughness: 0.9, metalness: 0.2 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.6, metalness: 0.3 });
  const mats = [hull, turretMat, fenderMat, dark, steel, track, rubber, canvas, wood];
  for (const m of mats) for (const t of m.userData.textures) t.repeat.set(0.45, 0.45);
  const own = [glass, black, red], geos = [];

  // primitives, cached by size so thousands of small parts share a few geometries before they are merged
  const cache = new Map();
  const memo = (k, f) => { let g = cache.get(k); if (!g) { g = f(); cache.set(k, g); geos.push(g); } return g; };
  const B = (w, h, d) => memo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  const C = (r, h, n = 14, r2 = r) => memo(`c${r},${h},${n},${r2}`, () => new THREE.CylinderGeometry(r2, r, h, seg(n)));
  const TOR = (R, r, rs = 6, ts = 20, arc = TAU) => memo(`t${R},${r},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(R, r, seg(rs), seg(ts), arc));
  const DOME = (r) => memo(`d${r}`, () => new THREE.SphereGeometry(r, seg(10), seg(5), 0, TAU, 0, PI / 2));

  const HB = makeBaker(body, 'hullDetail'), TB = makeBaker(tur, 'turretDetail'), bakers = [HB, TB];
  const hput = (mat, g, x, y, z, ...r) => HB.put(mat, g, x, y, z, ...r);                 // hull: tank-frame coordinates
  const tput = (mat, g, x, y, z, ...r) => TB.put(mat, g, x - TC[0], y, z - TC[1], ...r);   // turret: tank-frame coordinates, made relative to the ring
  /** A loose fitting: its own group in the body (so an explosion can fling it), baked into a few meshes. */
  const fitting = (name, x, y, z, ry = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); g.rotation.y = ry; body.add(g); const b = makeBaker(g, name); bakers.push(b); return b; };
  /** A hex bolt head on a face whose outward normal is `dir` along `axis`. */
  const bolt = (bk, mat, x, y, z, axis, dir = 1, r = 0.01, h = 0.008, n = 6) => bk.put(mat, C(r, h, n), x, y, z, ...(axis === 'x' ? [0, 0, -dir * PI / 2] : axis === 'z' ? [dir * PI / 2, 0, 0] : [dir > 0 ? 0 : PI, 0, 0]));

  // ================================================================ hull
  const PA = tank.version === 'P';   // the Panther: a long sloped glacis running up into a full-width superstructure, big interleaved road wheels, a very long gun
  const Zs = PA ? 1.16 : 0.96, ZL = PA ? 1.16 : 1.12;   // half widths: superstructure and nose box; lower hull behind the tracks
  if (PA) HB.raw(hull, extrudeXY([[-2.7, 0.48], [2.3, 0.48], [2.55, 0.8], [1.43, 1.58], [-0.76, 1.58], [-1.62, 1.55], [-2.5, 1.30], [-2.7, 1.25]], ZL * 2, 0.012));   // one hull: the sloped glacis rises straight into the roof
  else {
  HB.raw(hull, extrudeXY([[-2.7, 0.48], [2.3, 0.48], [2.47, 0.98], [2.47, 1.25], [-2.7, 1.25]], ZL * 2, 0.012));   // the lower hull and the sloped nose plate
  HB.raw(hull, extrudeXY([[1.43, 0.98], [2.53, 0.98], [2.53, 1.38], [1.43, 1.38]], Zs * 2, 0.012));                  // the nose box: the vertical front plate and the front deck
  HB.raw(hull, extrudeXY([[1.43, 1.2], [1.40, 1.58], [-0.76, 1.58], [-0.76, 1.55], [-1.62, 1.55], [-2.5, 1.30], [-2.58, 1.30], [-2.58, 1.2]], Zs * 2, 0.01));   // superstructure and engine deck
  }
  for (const sz of [-1, 1]) hput(hull, B(3.9, 0.05, 0.08), -0.22, 1.585, sz * (Zs - 0.03));
  // fenders and their edge angles, stays, front mudguards and rear skirts
  const stayX = [2.0, 1.35, 0.48, -0.29, -1.21, -1.88];
  for (const sz of [-1, 1]) {
    const zc = sz * 1.21;
    HB.put(fenderMat, B(4.75, 0.03, 0.5), -0.15, 1.27, zc);
    HB.put(fenderMat, B(4.75, 0.06, 0.025), -0.15, 1.235, sz * 1.455);               // the edge angle
    HB.put(fenderMat, B(0.5, 0.03, 0.5), 2.42, 1.12, zc, 0, 0, -0.75);              // the front mudguard sweeps down
    HB.put(fenderMat, B(0.025, 0.06, 0.5), 2.58, 0.98, zc);
    HB.put(fenderMat, B(0.3, 0.03, 0.5), -2.62, 1.2, zc, 0, 0, 0.35);                // the rear end drops
    for (const x of stayX) { HB.put(dark, B(0.04, 0.2, 0.04), x, 1.14, sz * 1.41); HB.put(dark, B(0.03, 0.03, 0.4), x, 1.1, sz * 1.22); }   // post and brace under the fender
    for (let i = 0; i < 12; i++) bolt(HB, steel, -2.0 + i * 0.38, 1.29, sz * 1.44, 'y', 1, 0.008, 0.008);   // rivets along the edge
  }
  // front deck: transmission and brake inspection hatches with their handles; the superstructure's side panels
  for (const [x, z] of [[2.1, -0.62], [1.7, -0.62], [2.1, 0.62], [1.7, 0.62]]) {
    hput(hull, B(0.24, 0.025, 0.3), x, 1.395, z); hput(dark, B(0.1, 0.02, 0.03), x, 1.42, z);
    for (const dx of [-0.09, 0.09]) for (const dz of [-0.12, 0.12]) bolt(HB, steel, x + dx, 1.41, z + dz, 'y', 1, 0.01, 0.01);
  }
  hput(dark, B(0.5, 0.02, 0.02), 2.0, 1.392, 0);
  for (const sz of [-1, 1]) {
    for (const [x, w] of [[1.1, 0.34], [-0.35, 0.5]]) {   // side inspection hatches on the superstructure
      hput(hull, B(w, 0.18, 0.025), x, 1.42, sz * (Zs + 0.012)); hput(dark, B(w * 0.5, 0.025, 0.02), x, 1.42, sz * (Zs + 0.03));
      for (const dx of [-w / 2 + 0.02, w / 2 - 0.02]) for (const dy of [-0.07, 0.07]) bolt(HB, steel, x + dx, 1.42 + dy, sz * (Zs + 0.026), 'z', sz, 0.008, 0.01);
    }
    hput(hull, B(0.08, 0.28, 0.05), 1.42 - 0.02, 1.38, sz * (Zs - 0.05));   // the front corner post
    for (let i = 0; i < 7; i++) bolt(HB, steel, 0.9 - i * 0.55, 1.5, sz * (Zs + 0.01), 'z', sz, 0.009, 0.008);   // the rivets along the shoulder
  }
  hput(dark, TOR(0.62, 0.025, 6, 40), TC[0], 1.595, TC[1], PI / 2);   // the ring seat: a collar round the turret ring on the roof
  hput(hull, C(0.64, 0.03, 40), TC[0], 1.585, TC[1]);
  // engine deck: three pairs of hatches (the plan view), louvres on the middle pair, handles
  for (const [x, w, d, nb] of PA ? [[-0.95, 0.34, 0.5, 4], [-1.3, 0.3, 0.5, 4]] : [[-1.12, 0.3, 0.52, 4], [-1.58, 0.36, 0.62, 6], [-2.3, 0.3, 0.55, 4]]) {
    const flat = x > -1.7, yy = flat ? 1.57 : 1.37, tilt = flat ? 0 : 0.35;
    for (const sz of [-1, 1]) {
      HB.put(hull, B(w, 0.03, d), x, yy, sz * 0.5, 0, 0, tilt); HB.put(dark, B(w * 0.8, 0.012, d * 0.82), x, yy + 0.018, sz * 0.5, 0, 0, tilt);
      if (x === -1.58) for (let i = 0; i < 8; i++) HB.put(dark, B(w * 0.72, 0.01, 0.02), x, yy + 0.026, sz * 0.5 - d * 0.4 + i * 0.07);
      for (const dz of [-d / 2 + 0.03, d / 2 - 0.03]) for (let b = 0; b < nb / 2; b++) bolt(HB, steel, x - w / 2 + 0.03 + b * (w - 0.06) / Math.max(1, nb / 2 - 1), yy + 0.02, sz * 0.5 + dz, 'y', 1, 0.009, 0.01);
      HB.put(dark, B(0.07, 0.04, 0.025), x + w / 2 + 0.02, yy + 0.02, sz * 0.5);
    }
  }
  if (PA) for (const sz of [-1, 1]) {   // the Panther's engine deck: two big louvred grilles on the sloping tail, each with a round armoured fan cover, a long main hatch between them
    const gx = -2.05, gy = 1.55 + (gx + 1.62) * 0.284 + 0.012, tilt = 0.277, gz = sz * 0.52;
    HB.put(dark, B(0.78, 0.02, 0.62), gx, gy, gz, 0, 0, tilt);
    for (let i = 0; i < 9; i++) HB.put(steel, B(0.74, 0.012, 0.02), gx, gy + 0.014, gz - 0.27 + i * 0.0675, 0, 0, tilt);
    HB.put(hull, C(0.21, 0.05, 28), gx, gy + 0.04, gz, 0, 0, tilt); HB.put(dark, C(0.17, 0.02, 24), gx, gy + 0.072, gz, 0, 0, tilt);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI; HB.put(steel, B(0.34, 0.012, 0.02), gx, gy + 0.085, gz, 0, a, tilt); }
    HB.put(hull, B(0.9, 0.03, 0.1), -1.62, 1.58, sz * 0.52);   // the bar across the deck in front of the grille
  }
  if (PA) { HB.put(hull, B(0.8, 0.028, 0.34), -1.1, 1.585, 0); HB.put(dark, B(0.09, 0.02, 0.03), -0.7, 1.605, 0); }   // the main hatch on the centre line
  // rear plate: the pintle plate with its three bolts, the muffler brackets and lamp pads
  hput(dark, C(0.12, 0.03, 18), -2.74, 0.78, 0, 0, 0, PI / 2); for (let i = 0; i < 3; i++) bolt(HB, steel, -2.76, 0.78 + Math.sin(i * 2.09) * 0.07, Math.cos(i * 2.09) * 0.07, 'x', -1, 0.012, 0.012);
  for (const sz of [-1, 1]) { hput(dark, B(0.12, 0.2, 0.2), -2.76, 1.05, sz * 0.75); hput(dark, B(0.03, 0.07, 0.07), -2.79, 1.2, sz * 0.5); }
  hput(dark, B(5.0, 0.03, 1.6), -0.15, 0.46, 0);   // a skid plate under the belly
  hput(dark, B(0.04, 0.12, 2.2), 2.34, 0.55, 0);   // the lower front bumper bar
  if (PA) {   // the Panther's front: the driver's visor and the hull machine gun ball on the glacis (tilted to its slope), the bow towing eyes
    hput(hull, B(0.34, 0.2, 0.05), 1.95, 1.22, -0.5, 0, 0, -0.61); hput(glass, B(0.2, 0.04, 0.02), 1.97, 1.245, -0.5, 0, 0, -0.61);
    hput(dark, C(0.08, 0.07, 16), 1.9, 1.15, 0.5, 0, 0, PI / 2 - 0.61); hput(dark, C(0.02, 0.4, 8), 2.08, 1.07, 0.5, 0, 0, PI / 2 - 0.61);
    for (const sz of [-1, 1]) hput(dark, TOR(0.05, 0.012, 6, 14), 2.62, 0.7, sz * 0.7, 0, PI / 2, 0);
  } else {
  // front: the driver's visor, the hull machine gun and its ball mount, the ventilator hood, tow shackles, eyes
  hput(hull, B(0.36, 0.26, 0.06), 2.55, 1.2, -0.5); hput(glass, B(0.2, 0.05, 0.02), 2.585, 1.24, -0.5); hput(dark, B(0.3, 0.02, 0.06), 2.56, 1.31, -0.5);
  for (const dx of [-0.14, 0.14]) for (const dy of [-0.09, 0.09]) bolt(HB, steel, 2.585, 1.2 + dy, -0.5 + dx, 'x', 1, 0.011, 0.01);
  hput(dark, B(0.4, 0.18, 0.25), 2.46, 1.31, 0.45); hput(dark, B(0.4, 0.02, 0.25), 2.46, 1.405, 0.45);   // the ventilator hood
  hput(hull, B(0.1, 0.4, 0.05), 1.45, 1.38, 0.31); hput(dark, C(0.085, 0.07, 16), 1.5, 1.4, 0.31, 0, 0, PI / 2); hput(dark, C(0.02, 0.5, 8), 1.78, 1.4, 0.31, 0, 0, PI / 2);   // the MG ball and barrel
  hput(dark, C(0.035, 0.12, 8, 0.028), 2.04, 1.4, 0.31, 0, 0, PI / 2);
  for (const sz of [-1, 1]) { hput(dark, B(0.1, 0.1, 0.14), 2.5, 0.67, sz * 0.62); hput(dark, TOR(0.045, 0.012, 6, 14), 2.56, 0.67, sz * 0.62, 0, PI / 2, 0); hput(dark, C(0.04, 0.02, 12), 2.5, 1.0, sz * 0.9, 0, 0, PI / 2); }
  }

  // ================================================================ running gear: each side
  const M13 = tank.version === 'M', IV = /^4/.test(tank.version) || PA || M13;   // the M13/40 shares the eight small wheels and four rollers   // the Panzer IV: eight small road wheels, four return rollers, a longer gun, and skirts on the later marks
  const ZT = 1.30, wheelX = PA ? [1.9, 1.32, 0.74, 0.16, -0.42, -1.0, -1.58, -2.16] : IV ? [1.30, 0.84, 0.38, -0.08, -0.54, -1.0, -1.46, -1.92] : [1.255, 0.702, 0.143, -0.432, -0.991, -1.55], wheelY = PA ? 0.37 : IV ? 0.30 : 0.333, wheelR = PA ? 0.37 : IV ? 0.235 : 0.275, dk = wheelR / 0.275;
  const sprocket = PA ? [2.5, 0.78, 0.33] : [2.007, 0.713, 0.33], idler = PA ? [-2.5, 0.72, 0.35] : [-2.25, 0.808, 0.37], rollers = PA ? [] : IV ? [[1.2, 0.99], [0.3, 0.99], [-0.6, 0.99], [-1.5, 0.99]] : [[1.146, 0.99], [-0.12, 0.99], [-1.13, 0.99]];
  const circles = [[sprocket[0], sprocket[1], sprocket[2] + 0.045], [idler[0], idler[1], idler[2] + 0.045], [wheelX[0], wheelY, wheelR + 0.025], [wheelX[wheelX.length - 1], wheelY, wheelR + 0.025]];
  for (const r of rollers) circles.push([r[0], r[1], 0.12 + 0.015]);
  const path = trackPath(circles, 0.105);
  // one link: the plate, two cleats on the outside, a centre guide horn inside, the end pins and two wear plates; long axis along x, +y inward
  const linkGeo = (() => {
    const parts = [], add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g.index ? g.toNonIndexed() : g); };
    add(new THREE.BoxGeometry(0.098, 0.016, 0.36), 0, 0, 0);
    add(new THREE.BoxGeometry(0.014, 0.022, 0.36), -0.03, -0.018, 0); add(new THREE.BoxGeometry(0.014, 0.022, 0.36), 0.03, -0.018, 0);
    add(new THREE.BoxGeometry(0.03, 0.055, 0.03), 0, 0.034, 0);
    add(new THREE.BoxGeometry(0.02, 0.012, 0.05), 0.04, 0.012, 0.14); add(new THREE.BoxGeometry(0.02, 0.012, 0.05), 0.04, 0.012, -0.14);
    for (const x of [0.049, -0.049]) { const c1 = new THREE.CylinderGeometry(0.012, 0.012, 0.37, 6); c1.rotateX(PI / 2); add(c1, x, 0.004, 0); }
    const g = mergeGeometries(parts, false); geos.push(g); return g;
  })();
  const m4 = new THREE.Matrix4(), qz = new THREE.Quaternion(), pp = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zAxis = new THREE.Vector3(0, 0, 1);
  for (const sz of [-1, 1]) {
    const zc = sz * ZT, out = sz;   // out: the outboard direction
    const links = new THREE.InstancedMesh(linkGeo, track, path.points.length); links.castShadow = links.receiveShadow = true; links.name = 'track';
    path.points.forEach((p, i) => { qz.setFromAxisAngle(zAxis, p.a); m4.compose(pp.set(p.x, p.y, zc), qz, one); links.setMatrixAt(i, m4); });
    links.instanceMatrix.needsUpdate = true; body.add(links);
    // road wheels: rubber tyres, a drilled steel disc on each face, hub cap with bolts
    wheelX.forEach((x, wi) => {
      const zcw = zc + (PA ? (wi & 1 ? 1 : -1) * 0.085 * out : 0);   // the Panther's wheels overlap: every other one sits further out
      HB.put(rubber, C(wheelR, 0.1, 30), x, wheelY, zcw, PI / 2, 0, 0);
      HB.put(rubber, TOR(wheelR - 0.02, 0.022, 6, 30), x, wheelY, zcw + out * 0.05);
      HB.put(steel, C(0.205 * dk, 0.108, 28), x, wheelY, zcw, PI / 2, 0, 0);
      for (const f of [-1, 1]) {
        HB.put(dark, C(0.17 * dk, 0.004, 24), x, wheelY, zcw + f * 0.056, PI / 2, 0, 0);
        HB.put(steel, TOR(0.19 * dk, 0.01, 5, 28), x, wheelY, zcw + f * 0.054);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; HB.put(black, C(0.03, 0.006, 10), x + Math.cos(a) * 0.125 * dk, wheelY + Math.sin(a) * 0.125 * dk, zcw + f * 0.057, PI / 2, 0, 0); }
        HB.put(steel, C(0.07, 0.022, 16), x, wheelY, zcw + f * 0.066, PI / 2, 0, 0);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bolt(HB, dark, x + Math.cos(a) * 0.048, wheelY + Math.sin(a) * 0.048, zcw + f * 0.079, 'z', f, 0.009, 0.007); }
      }
      HB.put(dark, C(0.02, 0.026, 8), x, wheelY, zcw + out * 0.09, PI / 2, 0, 0);
      HB.put(dark, B(0.07, 0.12, 0.05), x + 0.02, 0.69, sz * 1.18); HB.put(dark, B(0.04, 0.05, 0.05), x + 0.02, 0.76, sz * 1.15);   // swing-arm bracket and bump stop
      HB.put(dark, B(0.045, 0.2, 0.025), x + 0.01, 0.5, sz * 1.19, 0, 0, 0.35);   // the arm
    });
    for (const [x, y] of rollers) {   // return rollers
      HB.put(rubber, C(0.12, 0.09, 20), x, y, zc, PI / 2, 0, 0); HB.put(steel, C(0.075, 0.1, 14), x, y, zc, PI / 2, 0, 0); HB.put(dark, C(0.035, 0.115, 10), x, y, zc, PI / 2, 0, 0);
      HB.put(dark, B(0.1, 0.1, 0.06), x, y + 0.02, sz * 1.15); HB.put(dark, B(0.04, 0.2, 0.05), x - 0.03, y + 0.15, sz * 1.15);
    }
    // front sprocket: a disc with nine holes, teeth round the rim, a domed hub with bolts
    const [sx0, sy0, sr] = sprocket;
    HB.put(steel, C(sr, 0.05, 36), sx0, sy0, zc, PI / 2, 0, 0); HB.put(dark, C(sr - 0.04, 0.062, 36), sx0, sy0, zc, PI / 2, 0, 0);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; HB.put(black, C(0.052, 0.064, 14), sx0 + Math.cos(a) * 0.22, sy0 + Math.sin(a) * 0.22, zc, PI / 2, 0, 0); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; HB.put(steel, B(0.075, 0.07, 0.05), sx0 + Math.cos(a) * (sr + 0.005), sy0 + Math.sin(a) * (sr + 0.005), zc, 0, 0, a); }
    HB.put(steel, DOME(0.1), sx0, sy0, zc + out * 0.03, out * PI / 2, 0, 0); HB.put(steel, TOR(0.12, 0.01, 6, 24), sx0, sy0, zc + out * 0.03);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bolt(HB, dark, sx0 + Math.cos(a) * 0.17, sy0 + Math.sin(a) * 0.17, zc + out * 0.032, 'z', out, 0.01, 0.01); }
    HB.put(dark, B(0.14, 0.14, 0.12), sx0 - 0.2, sy0 + 0.2, sz * 1.16);   // the final drive housing behind it
    // rear idler: twelve spokes between a hub and a rim
    const [ix, iy, ir] = idler;
    HB.put(steel, TOR(ir - 0.03, 0.03, 6, 36), ix, iy, zc); HB.put(steel, TOR(ir - 0.17, 0.014, 5, 30), ix, iy, zc);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; HB.put(dark, B(0.3, 0.05, 0.035), ix + Math.cos(a) * 0.2, iy + Math.sin(a) * 0.2, zc, 0, 0, a); }
    HB.put(steel, C(0.14, 0.07, 24), ix, iy, zc, PI / 2, 0, 0); HB.put(dark, C(0.1, 0.09, 20), ix, iy, zc, PI / 2, 0, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; bolt(HB, steel, ix + Math.cos(a) * 0.06, iy + Math.sin(a) * 0.06, zc + out * 0.05, 'z', out, 0.01, 0.01); }
    HB.put(dark, B(0.55, 0.05, 0.05), ix + 0.3, iy + 0.1, sz * 1.16); HB.put(dark, B(0.18, 0.18, 0.2), ix + 0.58, iy + 0.1, sz * 1.15);   // the tension arm and its box
    for (const x of IV ? [] : [1.43, -1.35]) {   // coil-spring shock absorbers over the first and last road wheel stations
      HB.put(steel, C(0.045, 0.45, 12), x, 0.78, sz * 1.2);
      for (let i = 0; i < 9; i++) HB.put(dark, TOR(0.048, 0.007, 5, 14), x, 0.6 + i * 0.044, sz * 1.2, PI / 2, 0, 0);
      HB.put(dark, B(0.08, 0.06, 0.08), x, 1.03, sz * 1.2);
    }
    HB.put(dark, B(0.42, 0.26, 0.015), 0.85, 0.85, sz * 1.125); HB.put(hull, B(0.38, 0.22, 0.015), 0.85, 0.85, sz * 1.134);   // the inspection plate on the hull side between the wheels
    for (const dx of [-0.16, 0.16]) for (const dy of [-0.08, 0.08]) bolt(HB, steel, 0.85 + dx, 0.85 + dy, sz * 1.145, 'z', sz, 0.009, 0.01);
  }

  // ================================================================ loose fittings on the fenders and hull
  for (const x of [0.236, -2.23]) {   // spare road wheels laid flat on the port fender, in stacks of two on a bracket
    const f = fitting('spareWheels', x, 1.285, -1.19);
    f.put(dark, B(0.5, 0.04, 0.12), 0, 0.02, 0); f.put(dark, B(0.04, 0.14, 0.04), 0.21, 0.07, 0.17); f.put(dark, B(0.04, 0.14, 0.04), -0.21, 0.07, -0.17);
    for (const k of [0, 1]) {
      const y = 0.1 + k * 0.125;
      f.put(rubber, C(0.275, 0.1, 28), 0, y, 0); f.put(steel, C(0.2, 0.108, 24), 0, y, 0); f.put(dark, C(0.17, 0.114, 24), 0, y, 0); f.put(steel, C(0.07, 0.12, 14), 0, y, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; f.put(black, C(0.03, 0.116, 10), Math.cos(a) * 0.125, y, Math.sin(a) * 0.125); }
    }
    f.put(dark, C(0.02, 0.1, 8), 0, 0.3, 0);
  }
  { const f = fitting('towCable', -1.0, 1.33, 1.33); f.put(steel, C(0.012, 3.2, 8), 0, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 8; i++) f.put(dark, B(0.04, 0.035, 0.05), -1.4 + i * 0.4, -0.005, 0); f.put(dark, TOR(0.05, 0.012, 6, 14), 1.65, 0, 0, PI / 2, 0, 0); }
  { const f = fitting('towBar', -1.73, 1.31, 1.2); f.put(steel, C(0.025, 1.9, 8), 0, 0, 0, 0, 0, PI / 2); f.put(dark, B(0.08, 0.06, 0.1), 0.95, 0, 0); f.put(dark, B(0.08, 0.06, 0.1), -0.95, 0, 0); for (const x of [-0.7, 0, 0.7]) f.put(dark, B(0.05, 0.05, 0.1), x, -0.03, 0); }
  { const f = fitting('toolBox', 1.3, 1.37, 1.2); f.put(hull, B(0.45, 0.16, 0.28), 0, 0.08, 0); f.put(dark, B(0.47, 0.02, 0.3), 0, 0.17, 0); f.put(dark, B(0.1, 0.03, 0.03), 0, 0.1, 0.15); for (const sx of [-1, 1]) f.put(dark, B(0.03, 0.04, 0.03), sx * 0.22, 0.14, 0.15); }
  { const f = fitting('jack', -0.45, 1.33, 1.22); f.put(wood, B(0.28, 0.14, 0.14), 0, 0.07, 0); f.put(dark, B(0.3, 0.02, 0.16), 0, 0.15, 0); f.put(steel, C(0.012, 0.3, 8), -0.02, 0.28, 0); f.put(dark, B(0.2, 0.025, 0.025), -0.02, 0.43, 0); }
  { const f = fitting('extinguisher', 0.7, 1.34, 1.33); f.put(red, C(0.045, 0.32, 14), 0, 0.045, 0, 0, 0, PI / 2); f.put(dark, C(0.015, 0.06, 8), 0.17, 0.045, 0, 0, 0, PI / 2); f.put(dark, B(0.03, 0.02, 0.1), 0.05, 0, 0); f.put(dark, B(0.03, 0.02, 0.1), -0.05, 0, 0); }
  { const f = fitting('shovel', 0.85, 1.4, -1.35, -0.05); f.put(steel, B(0.25, 0.01, 0.2), 0.35, 0, 0); f.put(wood, C(0.016, 0.5, 8), 0, 0, 0, 0, 0, PI / 2); f.put(dark, B(0.03, 0.03, 0.04), 0.12, 0.014, 0); f.put(dark, B(0.03, 0.03, 0.04), -0.2, 0.014, 0); }
  { const f = fitting('axe', 0.4, 1.4, -0.98); f.put(wood, C(0.014, 0.5, 8), 0, 0, 0, 0, 0, PI / 2); f.put(steel, B(0.1, 0.012, 0.15), 0.22, 0, 0.06); }
  { const f = fitting('wireCutters', -0.9, 1.32, -1.3); f.put(steel, B(0.4, 0.02, 0.03), 0, 0, 0.06, 0, 0.1, 0); f.put(steel, B(0.4, 0.02, 0.03), 0, 0, -0.06, 0, -0.1, 0); f.put(dark, TOR(0.05, 0.01, 6, 14), 0.22, 0, 0, PI / 2, 0, 0); }
  for (const sz of [-1, 1]) {
    const f = fitting('headlamp', 1.9, 1.3, sz * 1.18);
    f.put(dark, C(0.06, 0.09, 14, 0.075), 0.04, 0.12, 0, 0, 0, PI / 2); f.put(glass, C(0.056, 0.012, 14), 0.095, 0.12, 0, 0, 0, PI / 2); f.put(dark, B(0.1, 0.1, 0.06), -0.02, 0.05, 0); f.put(steel, B(0.1, 0.01, 0.1), -0.02, 0, 0);
    const m = fitting('muffler', -2.88, 0.7, sz * 0.4);
    m.put(dark, B(0.3, 0.2, 0.6), 0, 0, 0); m.put(steel, B(0.31, 0.02, 0.62), 0, 0.11, 0); m.put(dark, C(0.04, 0.35, 12), 0.1, 0.18, sz * 0.16, 0, 0, PI / 2);
    for (const dz of [-0.24, 0.24]) bolt(m, steel, -0.155, 0, dz, 'x', -1, 0.012, 0.012);
    const t = fitting('tailLamp', -2.78, 1.22, sz * 0.9); t.put(dark, B(0.04, 0.06, 0.08), 0, 0, 0); t.put(red, B(0.01, 0.035, 0.05), -0.025, 0, 0);
  }
  { const f = fitting('spareTrack', 2.4, 0.74, 0);   // a bundle of spare track links hung on the sloped lower nose plate
    for (let i = 0; i < 11; i++) { const z = -0.62 + i * 0.124; f.put(track, B(0.1, 0.02, 0.1), 0, 0, z, 0, 0, -0.36); f.put(track, B(0.03, 0.05, 0.03), 0.04, 0.03, z, 0, 0, -0.36); f.put(dark, B(0.02, 0.02, 0.04), 0.07, 0, z); }
    f.put(dark, B(0.03, 0.04, 1.4), -0.02, 0.2, 0); f.put(dark, B(0.03, 0.04, 1.4), 0.03, -0.18, 0); }

  // ================================================================ turret
  tur.position.set(TC[0], 0, TC[1]);
  const half = [[1.06, 0.64], [0.86, 0.92], [-0.02, 0.92], [-0.66, 0.72], [-0.78, 0.5], [-0.95, 0.5], [-1.2, 0.44], [-1.4, 0.28], [-1.46, 0]];
  const outline = half.concat(half.slice(0, -1).reverse().map(([x, z]) => [x, -z]));   // round the whole plan: front right to rear to front left
  const plan = (k, ox = 0) => outline.map(([x, z]) => [x * k + ox - TC[0], -z * k]);
  // the Panther's turret: its sides lean in (a loft from the base outline to a smaller roof), a pointed front hidden behind the rounded mantlet, a flat rear plate
  const PT = [[1.08, 0.46], [0.62, 0.92], [-0.1, 0.95], [-0.95, 0.9], [-1.22, 0.66], [-1.3, 0.4], [-1.3, 0]];
  const ptLo = PT.concat(PT.slice(0, -1).reverse().map(([x, z]) => [x, -z])).map(([x, z]) => [x - TC[0], z]);
  const ptHi = ptLo.map(([x, z]) => [(x + TC[0] + 0.1) * 0.93 - 0.1 - TC[0], z * 0.8]);
  if (PA) {
    TB.raw(turretMat, loftPlan(ptLo, ptHi, 1.58, 2.12));
    TB.raw(turretMat, extrudePlan(ptHi.map(([x, z]) => [x * 1.0, -z]), 0.03, 2.12, 0.008));   // the roof plate, a little thicker than the sides
    // the cast mantlet, the 'saukopf': a wide curved shield across the front, rounded in front and thick at the bottom, with the gun's aperture, the coaxial MG and the sight openings
    tput(turretMat, C(0.3, 0.98, 32), 1.13, 1.88, 0, PI / 2, 0, 0); tput(turretMat, C(0.23, 0.86, 28), 1.12, 2.07, 0, PI / 2, 0, 0);
    tput(turretMat, B(0.1, 0.6, 1.0), 1.02, 1.88, 0, 0, 0, 0.2);
    tput(dark, C(0.115, 0.06, 24), 1.43, 1.88, 0, 0, 0, PI / 2);                    // the gun collar
    tput(dark, C(0.032, 0.06, 12), 1.43, 1.9, 0.19, 0, 0, PI / 2); tput(dark, B(0.04, 0.05, 0.1), 1.4, 2.08, -0.25);   // the coaxial MG port, the sight opening
    for (const sz of [-1, 1]) tput(steel, B(0.05, 0.16, 0.025), 1.0, 1.92, sz * 0.5, 0, 0, 0);   // hinge plates where the shield meets the front
  } else {
  TB.raw(turretMat, extrudePlan(plan(1), 0.55, 1.58, 0.014));
  TB.raw(turretMat, extrudePlan(plan(0.98, -0.01), 0.04, 2.13, 0.01));   // the roof plate overhangs a little
  tput(turretMat, B(0.05, 0.56, 1.3), 1.07, 1.86, 0);   // front plate
  // the mantlet: a box round the gun, its cheeks and the gun's collar
  tput(dark, B(0.34, 0.34, 0.5), 1.2, 1.88, 0); tput(turretMat, B(0.16, 0.38, 0.44), 1.12, 1.87, 0);
  for (const sz of [-1, 1]) { tput(dark, B(0.28, 0.3, 0.05), 1.18, 1.88, sz * 0.26); for (const dy of [-0.1, 0.1]) bolt(TB, steel, 1.15 - TC[0], 1.88 + dy, sz * 0.29, 'z', sz, 0.01, 0.01); }
  tput(steel, C(0.12, 0.05, 20), 1.4, 1.88, 0, 0, 0, PI / 2);
  }
  if (IV && !M13 && tank.version !== '4F') {   // the spaced side skirts (Schürzen) of the later marks: drawn, not counted as armour
    for (const sz of [-1, 1]) {
      hput(hull, B(4.1, 0.62, 0.012), -0.2, 0.9, sz * 1.56); hput(dark, B(4.1, 0.03, 0.05), -0.2, 1.22, sz * 1.54);
      for (let i = 0; i < 8; i++) hput(dark, B(0.03, 0.62, 0.014), -2.1 + i * 0.55, 0.9, sz * 1.568);
      tput(turretMat, B(1.5, 0.42, 0.012), 0.1, 1.9, sz * 1.0); tput(dark, B(1.5, 0.03, 0.05), 0.1, 2.11, sz * 0.98);
    }
  }
  // the gun group pivots about the mantlet so a hit can bend it down
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.set(1.25 - TC[0], 1.88, 0); tur.add(gun); tur.userData.gun = gun;
  const GB = makeBaker(gun, 'gunDetail'); bakers.push(GB);
  const barrel = new THREE.LatheGeometry(V2(PA ? [[0.1, 0.0], [0.105, 0.04], [0.098, 0.2], [0.075, 0.42], [0.052, 0.46], [0.05, 0.8], [0.047, 2.5], [0.044, 4.0], [0.044, 4.1], [0.075, 4.14], [0.075, 4.2], [0.055, 4.24], [0.075, 4.28], [0.075, 4.34], [0.05, 4.38], [0.04, 4.4]] : M13 ? [[0.1, 0.0], [0.105, 0.04], [0.098, 0.2], [0.07, 0.42], [0.045, 0.46], [0.042, 0.8], [0.04, 1.3], [0.038, 1.55]] : IV ? [[0.1, 0.0], [0.105, 0.04], [0.098, 0.2], [0.075, 0.42], [0.05, 0.46], [0.047, 0.8], [0.045, 2.0], [0.043, 3.0], [0.062, 3.04], [0.062, 3.12], [0.05, 3.16], [0.062, 3.2], [0.062, 3.28], [0.04, 3.3]] : [[0.1, 0.0], [0.105, 0.04], [0.098, 0.2], [0.075, 0.42], [0.05, 0.46], [0.046, 0.8], [0.044, 1.6], [0.042, 2.0], [0.05, 2.04], [0.05, 2.12], [0.038, 2.14]]), 32); barrel.rotateZ(-PI / 2);
  geos.push(barrel); GB.put(dark, barrel, 0.15, 0, 0);
  GB.put(steel, TOR(0.052, 0.008, 6, 24), PA ? 4.0 : M13 ? 1.2 : IV ? 3.0 : 2.17, 0, 0, 0, PI / 2, 0); GB.put(steel, TOR(0.05, 0.006, 6, 24), 1.25, 0, 0, 0, PI / 2, 0);
  GB.put(dark, C(0.0155, 0.45, 8), 0.45, 0.02, 0.17, 0, 0, PI / 2); GB.put(dark, C(0.02, 0.06, 8), 0.2, 0.02, 0.17, 0, 0, PI / 2);   // the co-axial machine gun
  GB.put(dark, B(0.3, 0.1, 0.12), -0.12, -0.14, 0);   // the recoil guard under the gun
  if (PA) {
    // the commander's cupola at the left rear: a low drum with seven vision slits, a ring, and a hatch ring with a ring-mounted MG post; a thin armoured rim
    const CX = -0.62, CZ = -0.4;
    tput(turretMat, C(0.3, 0.05, 28), CX, 2.15, CZ); tput(turretMat, C(0.275, 0.14, 28), CX, 2.24, CZ); tput(dark, TOR(0.275, 0.012, 6, 28), CX, 2.31, CZ, PI / 2); tput(turretMat, C(0.25, 0.04, 28), CX, 2.33, CZ);
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4 + PI;
      tput(dark, B(0.1, 0.05, 0.03), CX + Math.cos(a) * 0.28, 2.255, CZ + Math.sin(a) * 0.28, 0, -a + PI / 2, 0); tput(glass, B(0.07, 0.02, 0.012), CX + Math.cos(a) * 0.296, 2.258, CZ + Math.sin(a) * 0.296, 0, -a + PI / 2, 0);
    }
    tput(steel, C(0.2, 0.025, 24), CX, 2.365, CZ); tput(dark, B(0.4, 0.02, 0.012), CX, 2.38, CZ); tput(dark, B(0.04, 0.02, 0.4), CX, 2.38, CZ);
    tput(dark, TOR(0.2, 0.01, 5, 24), CX, 2.325, CZ, PI / 2); tput(dark, C(0.014, 0.18, 8), CX - 0.18, 2.43, CZ + 0.05); tput(dark, B(0.1, 0.03, 0.03), CX - 0.18, 2.52, CZ + 0.05);   // the MG post
    // the loader's round hatch at the right with its periscope and a lifting handle, the gunner's periscope blocks on the roof, the fan cover at the rear
    const LX = -0.25, LZ = 0.5;
    tput(turretMat, C(0.19, 0.035, 24), LX, 2.14, LZ); tput(dark, C(0.165, 0.025, 22), LX, 2.16, LZ); tput(steel, B(0.08, 0.02, 0.02), LX, 2.18, LZ); tput(dark, TOR(0.18, 0.009, 5, 24), LX, 2.155, LZ, PI / 2);
    tput(dark, B(0.1, 0.07, 0.06), LX + 0.3, 2.16, LZ - 0.06); tput(glass, B(0.07, 0.025, 0.01), LX + 0.33, 2.165, LZ - 0.06);
    tput(dark, B(0.1, 0.06, 0.07), 0.3, 2.15, 0.18); tput(glass, B(0.07, 0.02, 0.012), 0.35, 2.155, 0.18);
    tput(dark, C(0.12, 0.05, 18), -0.95, 2.14, 0.38); tput(steel, C(0.14, 0.015, 18), -0.95, 2.18, 0.38);
    for (const [x, z] of [[0.7, 0.5], [0.7, -0.5], [-1.15, 0.52], [-1.15, -0.52]]) { tput(steel, TOR(0.025, 0.007, 5, 10), x, 2.15, z, PI / 2); tput(dark, C(0.016, 0.03, 8), x, 2.14, z); }   // the lifting eyes
    // the sides lean in at about 20 degrees: ports and bolts follow the slope
    for (const sz of [-1, 1]) {
      const zAt = (y) => 0.93 * (1 - 0.2 * (y - 1.58) / 0.54), lean = -sz * 0.34;
      tput(dark, C(0.05, 0.03, 14), -0.75, 1.85, sz * (zAt(1.85) + 0.005), PI / 2 + lean, 0, 0); tput(steel, C(0.035, 0.02, 12), -0.75, 1.85, sz * (zAt(1.85) + 0.016), PI / 2 + lean, 0, 0);   // the round pistol port with its plug
      tput(dark, B(0.18, 0.1, 0.02), 0.62, 1.93, sz * (zAt(1.93) + 0.004), lean, 0, 0); tput(glass, B(0.12, 0.04, 0.012), 0.62, 1.94, sz * (zAt(1.94) + 0.012), lean, 0, 0);   // a vision slit near the front corner
      for (const x of [0.4, 0.0, -0.4, -0.8]) bolt(TB, steel, x - TC[0], 2.04, sz * (zAt(2.04) + 0.005), 'z', sz, 0.009, 0.008);
      tput(dark, B(0.4, 0.03, 0.03), 0.1, 1.75, sz * (zAt(1.75) + 0.02), lean, 0, 0);   // a grab rail
    }
    // the flat rear plate, with the round escape hatch and its hinge
    tput(dark, C(0.17, 0.03, 24), -1.32, 1.86, 0.0, 0, 0, PI / 2); tput(turretMat, C(0.15, 0.03, 24), -1.335, 1.86, 0.0, 0, 0, PI / 2); tput(steel, B(0.02, 0.06, 0.12), -1.35, 1.86, 0.0);
    tput(dark, B(0.03, 0.4, 0.04), -1.31, 1.86, 0.22); tput(dark, B(0.03, 0.4, 0.04), -1.31, 1.86, -0.22);
  } else {
  // the cupola on the centre line at the rear: a stepped base, a drum with five vision blocks, a hatch ring and a two-leaf cover
  const CX = -0.43;
  tput(turretMat, C(0.4, 0.05, 28), CX, 2.19, 0); tput(turretMat, C(0.35, 0.1, 28), CX, 2.26, 0);
  tput(turretMat, C(0.32, 0.2, 28), CX, 2.38, 0); tput(dark, TOR(0.32, 0.012, 6, 28), CX, 2.48, 0, PI / 2); tput(turretMat, C(0.3, 0.04, 28), CX, 2.5, 0);
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45 + PI;   // five blocks round the front and sides
    tput(dark, B(0.14, 0.09, 0.03), CX + Math.cos(a) * 0.325, 2.4, Math.sin(a) * 0.325, 0, -a + PI / 2, 0); tput(glass, B(0.1, 0.035, 0.012), CX + Math.cos(a) * 0.342, 2.405, Math.sin(a) * 0.342, 0, -a + PI / 2, 0);
  }
  tput(steel, C(0.265, 0.03, 24), CX, 2.535, 0); tput(dark, B(0.5, 0.025, 0.012), CX, 2.555, 0); tput(dark, B(0.05, 0.03, 0.5), CX, 2.555, 0);
  for (const sz of [-1, 1]) { tput(dark, B(0.12, 0.03, 0.06), CX, 2.57, sz * 0.2); tput(steel, B(0.18, 0.02, 0.03), CX - 0.25, 2.5, sz * 0.1); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tput(steel, C(0.011, 0.01, 6), CX + Math.cos(a) * 0.37, 2.22, Math.sin(a) * 0.37); }
  // roof: two round hatches, the ventilator cap and a fitting
  for (const [x, z] of [[0.04, 0.42], [0.04, -0.42]]) { tput(turretMat, C(0.14, 0.03, 20), x, 2.165, z); tput(dark, C(0.12, 0.02, 20), x, 2.185, z); tput(steel, B(0.06, 0.02, 0.02), x, 2.2, z); tput(dark, B(0.04, 0.05, 0.02), x - 0.14, 2.17, z); }
  tput(dark, C(0.13, 0.08, 18), 0.3, 2.17, 0.25); tput(steel, C(0.15, 0.02, 18), 0.3, 2.22, 0.25);
  tput(dark, B(0.05, 0.05, 0.05), -0.8, 2.17, -0.45); tput(steel, C(0.03, 0.015, 10), -0.8, 2.2, -0.45);
  // side detail: the front vision ports, the big side doors with hinges and ports, handles and rivet rows
  for (const sz of [-1, 1]) {
    tput(dark, B(0.3, 0.18, 0.025), 0.55, 1.93, sz * 0.9); tput(turretMat, B(0.24, 0.12, 0.02), 0.55, 1.93, sz * 0.915);
    for (const dx of [-0.12, 0.12]) for (const dy of [-0.07, 0.07]) bolt(TB, steel, 0.55 + dx - TC[0], 1.93 + dy, sz * 0.93, 'z', sz, 0.007, 0.009);
    const ang = -sz * 0.3, cx = -0.33, cz = sz * 0.83;   // the door sits on the angled rear side plate
    tput(dark, B(0.5, 0.46, 0.03), cx, 1.85, cz, 0, ang, 0); tput(turretMat, B(0.46, 0.42, 0.02), cx, 1.85, cz + sz * 0.015, 0, ang, 0);
    tput(glass, B(0.1, 0.045, 0.012), cx - 0.04, 1.97, cz + sz * 0.035, 0, ang, 0); tput(dark, B(0.1, 0.02, 0.03), cx + 0.1, 1.82, cz + sz * 0.035, 0, ang, 0);
    for (const dy of [-0.12, 0.12]) tput(dark, C(0.014, 0.1, 8), cx - 0.26, 1.85 + dy, cz, 0, ang, 0);
    for (const x of [-0.12, 0.12, 0.34, 0.62, 0.8]) bolt(TB, steel, x - TC[0], 2.1, sz * 0.925, 'z', sz, 0.009, 0.008);
    for (const x of [0.1, 0.5, 0.85]) bolt(TB, steel, x - TC[0], 1.65, sz * 0.925, 'z', sz, 0.009, 0.008);
    tput(dark, B(0.4, 0.03, 0.03), 0.1, 1.74, sz * 0.93);   // a grab rail
    tput(glass, B(0.07, 0.04, 0.02), 0.82, 1.98, sz * 0.745, 0, sz * 0.7, 0);   // a vision slit near the front corner
  }
  // the stowage bin on the turret's rear: a framed box and a rolled tarpaulin on its lid
  tput(canvas, B(0.5, 0.36, 1.0), -1.62, 1.87, 0); tput(dark, B(0.04, 0.4, 1.02), -1.88, 1.87, 0); tput(dark, B(0.52, 0.03, 1.02), -1.62, 2.07, 0);
  for (const sz of [-1, 1]) for (const dy of [-0.1, 0.1]) tput(wood, B(0.52, 0.03, 0.03), -1.62, 1.87 + dy, sz * 0.5);
  tput(canvas, C(0.07, 0.9, 10), -1.62, 2.16, 0, PI / 2, 0, 0);
  }
  tput(steel, C(0.012, 1.7, 6, 0.007), -1.2, 2.95, 0.6);   // the aerial

  // the 133 on each side of the turret and on its bin
  const numTex = tank.mark ? markTexture(tank.mark, bandFor(tank.mark)) : numberTexture('133'); own.push(numTex);
  const numMat = new THREE.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); own.push(numMat);   // pulled well forward in depth, or the number flickers out against the turret side at some angles and distances
  const plane = tank.mark ? new THREE.PlaneGeometry(0.85, 0.42) : new THREE.PlaneGeometry(0.42, 0.21); geos.push(plane);   // a numbered target's marking is larger
  const decal = (x, y, z, ry) => { const m = new THREE.Mesh(plane, numMat); m.position.set(x - TC[0], y, z); m.rotation.y = ry; tur.add(m); };
  if (PA) { const lean = 0.34; for (const sz of [-1, 1]) { const m = new THREE.Mesh(plane, numMat); m.position.set(0.15 - TC[0], 1.86, sz * 0.865); m.rotation.set(-sz * lean, sz > 0 ? 0 : PI, 0); tur.add(m); } decal(-1.345, 1.86, 0, -PI / 2); }
  else { decal(0.3, 2.0, 0.94, 0); decal(0.3, 2.0, -0.94, PI); decal(-1.9, 1.87, 0, -PI / 2); }

  for (const b of bakers) { const r = b.flush(); for (const g of r.geometries) geos.push(g); }
  return () => { for (const m of mats) disposePaint(m); for (const o of own) o.dispose(); for (const g of geos) g.dispose(); };
}
