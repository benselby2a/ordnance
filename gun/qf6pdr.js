// The detailed 6-pounder (task 2.L5), built from the gun's data file. Everything is procedural; every
// dimension comes from `gun` (loaded, SI), so research that replaces an estimate changes the model.
//
// Render frame: x right, y up, -z downrange; origin on the ground under the trunnion axis. Parts:
//   root
//   |- lower: axle, wheels, trails and spades (fixed on the ground)
//   `- top (traverses about the vertical axis): shield, side plates, handwheels
//      `- cradle (elevates about the trunnion axis): trough, recoil cylinders, sight
//         `- recoiling (slides back along the bore axis): barrel, breech ring, block, lever
import * as THREE from 'three';
import { wornPaintTexture, brushedTexture, metalMaps, scuffTexture } from './wear.js';
import { makeLitMaterial } from '../render/materials.js';
import { addDetail } from './detail.js';
import { addDetail2, barrelRadius } from './detail2.js';
import { rbox } from './rbox.js';
import { staticShot } from '../range/shell3d.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { contactBlob } from '../render/contact.js';

const CART_BEHIND = 0.86, CASE_OUT = 0.65, CART_TURN = 0.45;   // m on the bore line, in the recoiling frame: a round lined up clear behind the breech's back (0.62), and a spent case just clear of it; the share of the loading time spent bringing it there
const BREECH_BACK = 0.45;   // m, trunnion axis to the breech face (placeholder until measured)

/**
 * @param {THREE.Scene} scene
 * @param {object} gun        loaded gun data (SI)
 * @param {{trunnion:{x:number,y:number,z:number}, mark?: 'II'|'IV'}} opt
 */
export function buildQF6(scene, gun, { trunnion, mark = 'II' } = {}) {
  const own = [];
  const geo = (g) => { own.push(g); return g; };
  const mat = (c, p = {}) => { const m = makeLitMaterial({ color: new THREE.Color(...c), roughness: 0.7, metalness: 0.2, ...p }); own.push(m); return m; };
  const wearTex = wornPaintTexture(7, 128, { camo: true }), brushTex = brushedTexture(3), mm = metalMaps(5), mm2 = metalMaps(9); own.push(wearTex, brushTex, mm.bump, mm.rough, mm2.bump, mm2.rough);
  mm.bump.repeat.set(3, 3); mm.rough.repeat.set(3, 3); mm2.bump.repeat.set(4, 4); mm2.rough.repeat.set(4, 4);
  wearTex.repeat.set(1, 1); brushTex.repeat.set(2, 2);
  const paint = mat([0.5, 0.4, 0.23], { roughness: 0.7, metalness: 0.05, map: wearTex, env: 0.22, bumpMap: mm.bump, bumpScale: 0.2 });   // desert sand (Light Stone) with a disruptive mud-brown pattern, matt like the surviving guns
  const sandMetal = mat([0.46, 0.37, 0.21], { roughness: 0.62, metalness: 0.15, map: wearTex, env: 0.25, bumpMap: mm2.bump, bumpScale: 0.25 });   // barrel, breech ring and sleeve: painted the same sand
  const steel = mat([0.5, 0.52, 0.55], { roughness: 0.3, metalness: 1, env: 0.7, map: brushTex, bumpMap: mm2.bump, bumpScale: 0.5, roughnessMap: mm2.rough });
  // bolt and rivet heads are a few millimetres across: glossy metal on them flickers as the camera moves, so they get a matte, map-free finish
  const boltSteel = mat([0.42, 0.43, 0.45], { roughness: 0.62, metalness: 0.6, env: 0.25 }), boltDark = mat([0.17, 0.18, 0.19], { roughness: 0.65, metalness: 0.6, env: 0.25 });
  const gunmetal = mat([0.2, 0.21, 0.23], { roughness: 0.34, metalness: 1, env: 0.8, bumpMap: mm2.bump, bumpScale: 0.4, roughnessMap: mm2.rough });
  // the sight is handled more than anything else on the gun: its housing and tube carry hairline scratches, paint chips and rubbed patches
  const scP = scuffTexture(21, 256, { paint: true }), scM = scuffTexture(33, 256, { paint: false }); own.push(scP.map, scP.bump, scM.map, scM.bump);
  const sightPaint = mat([0.5, 0.4, 0.23], { roughness: 0.7, metalness: 0.05, map: scP.map, env: 0.22, bumpMap: scP.bump, bumpScale: 0.6 });
  const sightMetal = mat([0.2, 0.21, 0.23], { roughness: 0.34, metalness: 1, env: 0.8, map: scM.map, bumpMap: scM.bump, bumpScale: 0.5 });
  const rubber = mat([0.035, 0.035, 0.035], { roughness: 0.95, metalness: 0 });
  const brass = mat([0.72, 0.52, 0.2], { roughness: 0.28, metalness: 1, env: 0.8 });
  const lens = mat([0.05, 0.08, 0.12], { roughness: 0.1, metalness: 0.2 });

  const H = trunnion.y, cal = gun.calibre;
  const Lbarrel = gun.marks[mark].barrelCalibres * cal;
  const parts = {};
  const root = new THREE.Group(); root.position.set(trunnion.x, 0, trunnion.z); root.name = 'qf6pdr';
  const add = (parent, g, m, x = 0, y = 0, z = 0, name) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    if (name) { o.name = name; parts[name] = o; } parent.add(o); return o;
  };
  const group = (parent, name, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); parts[name] = g; return g; };
  // a rectangular bar between two points (trail legs)
  const bar = (parent, a, b, w, h, m, name) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const o = new THREE.Mesh(geo(rbox(w, h, len)), m);
    o.position.copy(a).addScaledVector(d, 0.5); o.lookAt(b); o.castShadow = o.receiveShadow = true; if (name) { o.name = name; parts[name] = o; } parent.add(o); return o;
  };

  // ---------------------------------------------------------------- lower carriage: axle, wheels, trails
  const lower = group(root, 'lower');
  const wr = gun.carriage.wheelDiameter / 2, track = gun.carriage.track, axleZ = 0.1;
  const axle = add(lower, geo(new THREE.CylinderGeometry(0.045, 0.045, track, 12)), steel, 0, wr, axleZ, 'axle'); axle.rotation.z = Math.PI / 2;
  const boltGeo = geo(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6));
  for (const sx of [-1, 1]) {
    const w = group(lower, sx < 0 ? 'wheelL' : 'wheelR', sx * track / 2, wr, axleZ);
    const ww = gun.carriage.wheelWidth;
    const tyre = add(w, geo(new THREE.TorusGeometry(wr - 0.06, 0.06, 14, 40)), rubber, 0, 0, 0, sx < 0 ? 'tyreL' : 'tyreR'); tyre.rotation.y = Math.PI / 2;
    tyre.scale.set(1, 1, Math.max(0.5, ww / 0.12));
    const disc = add(w, geo(new THREE.CylinderGeometry(wr - 0.1, wr - 0.1, 0.035, 36)), paint); disc.rotation.z = Math.PI / 2;
    const hub = add(w, geo(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 20)), steel); hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const b = add(w, boltGeo, boltSteel, sx * 0.04, Math.cos(a) * 0.055, Math.sin(a) * 0.055); b.rotation.z = Math.PI / 2;
    }
    for (let i = 0; i < 6; i++) {   // stiffening ribs on the disc
      const a = (i / 6) * Math.PI * 2, r = (wr - 0.1) * 0.55;
      const rib = add(w, geo(rbox(0.02, 0.06, wr - 0.2)), paint, sx * 0.02, Math.cos(a) * r, Math.sin(a) * r); rib.rotation.x = a - Math.PI / 2;   // radial
    }
  }
  // split trails: from the axle back to the spades, with a spade plate on the end
  const trailEnd = (sx) => new THREE.Vector3(sx * gun.carriage.trailSpread / 2, 0.05, axleZ + gun.carriage.trailLength);
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.2, wr + 0.045, axleZ + 0.12), b = trailEnd(sx);   // the legs hinge on the carriage body under the pivot platform, just behind the axle
    add(lower, geo(rbox(0.14, 0.1, 0.2)), steel, a.x, wr + 0.03, axleZ + 0.08);   // the hinge block where each leg meets the body
    const len = a.distanceTo(b), beamGeo = geo(new THREE.CylinderGeometry(0.035, 0.065, len, 4, 1)); beamGeo.rotateY(Math.PI / 4); beamGeo.scale(1.7, 1, 0.9); beamGeo.rotateX(Math.PI / 2);   // a flat box beam, wider than it is deep
    const beam = add(lower, beamGeo, paint, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, sx < 0 ? 'trailL' : 'trailR'); beam.lookAt(b);   // a box beam deeper at the axle than at the spade
    const spade = add(lower, geo(rbox(0.3, 0.014, 0.3)), steel, b.x, 0.03, b.z + 0.02, sx < 0 ? 'spadeL' : 'spadeR');
    spade.rotation.x = -0.35;
    add(lower, geo(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8)), steel, b.x, 0.1, b.z - 0.05);
  }
  add(lower, geo(new THREE.CylinderGeometry(0.03, 0.03, gun.carriage.trailSpread * 0.7, 8)), steel, 0, 0.24, axleZ + gun.carriage.trailLength * 0.6).rotation.z = Math.PI / 2;   // trail cross-bar

  // ---------------------------------------------------------------- top carriage: pivot, side plates, shield
  const top = group(root, 'top');
  add(top, geo(new THREE.CylinderGeometry(0.4, 0.43, 0.05, 36)), paint, 0, wr + 0.08, axleZ - 0.05, 'pivot');   // the broad pivot platform
  add(top, geo(new THREE.TorusGeometry(0.42, 0.014, 6, 36)), steel, 0, wr + 0.105, axleZ - 0.05).rotation.x = Math.PI / 2;
  add(top, geo(new THREE.TorusGeometry(0.03, 0.007, 6, 12)), steel, 0.2, wr + 0.115, axleZ + 0.2).rotation.x = Math.PI / 2;   // lifting ring
  // the cheeks the cradle swings between: shaped plates, tall at the back and rounded over the trunnion, with a bearing hole
  { const y0 = wr + 0.1, sh2 = new THREE.Shape();
    sh2.moveTo(-0.3, y0);
    sh2.lineTo(0.3, y0);
    sh2.lineTo(0.3, H - 0.1);
    sh2.quadraticCurveTo(0.28, H + 0.14, 0.1, H + 0.14);
    sh2.lineTo(-0.1, H + 0.14);
    sh2.quadraticCurveTo(-0.27, H + 0.12, -0.3, H - 0.1);
    sh2.closePath();
    const hole = new THREE.Path(); hole.absarc(0, H, 0.045, 0, Math.PI * 2, true); sh2.holes.push(hole);
    for (const sx of [-1, 1]) {
      const g = geo(new THREE.ExtrudeGeometry(sh2, { depth: 0.03, bevelEnabled: true, bevelSize: 0.004, bevelOffset: -0.004, bevelThickness: 0.003, bevelSegments: 1 }));
      g.rotateY(Math.PI / 2);
      g.translate(sx * 0.25 - 0.015, 0, 0);
      add(top, g, paint, 0, 0, 0, sx < 0 ? 'sideL' : 'sideR');
      add(top, geo(new THREE.TorusGeometry(0.06, 0.012, 8, 20)), steel, sx * 0.265, H, 0).rotation.y = Math.PI / 2;   // bearing ring around the trunnion
    } }
  // shield: a plate with a slot for the barrel, rivets along its edge
  const sw = gun.shield.width, sh = gun.shield.height, sb = gun.shield.bottomHeight, st = gun.shield.thickness;
  // the real shield is not a rectangle (wartime drawings and photographs): stepped top edge, a closed slot for the barrel, and wings that
  // sweep back. Its bounding box still equals the data's width and height.
  const sc = H - sb - 0.03;   // barrel axis height within the shield
  const shape = new THREE.Shape();
  // outline from the drawings of the Mk I carriage: a tall leaf on the left, a lower step on the right, and a closed slot for the barrel
  shape.moveTo(-sw / 2, 0); shape.lineTo(sw / 2, 0); shape.lineTo(sw / 2 - 0.05, sh * 0.84); shape.lineTo(0.12, sh * 0.84); shape.lineTo(0.0, sh);
  shape.lineTo(-sw / 2 + 0.14, sh); shape.lineTo(-sw / 2 + 0.02, sh * 0.8); shape.closePath();
  { const slot = new THREE.Path(); slot.moveTo(-0.11, sc - 0.17); slot.lineTo(0.11, sc - 0.17); slot.lineTo(0.11, sc + 0.2); slot.lineTo(-0.11, sc + 0.2); slot.closePath(); shape.holes.push(slot); }
  // a sight window to the left of the notch, tall enough for the telescope's line at any elevation
  const wx = -0.235, wy = H + 0.13 - sb, win = new THREE.Path();
  win.moveTo(wx - 0.065, wy - 0.1); win.lineTo(wx + 0.065, wy - 0.1); win.lineTo(wx + 0.065, wy + 0.2); win.lineTo(wx - 0.065, wy + 0.2); win.closePath(); shape.holes.push(win);
  const sweep = (x) => 0.5 * Math.max(0, Math.abs(x) - 0.4);   // how far a point at x is swept back
  const shieldGeo = geo(new THREE.ExtrudeGeometry(shape, { depth: st, bevelEnabled: true, bevelSize: 0.004, bevelOffset: -0.004, bevelThickness: 0.002, bevelSegments: 1 }));
  { const P = shieldGeo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + sweep(P.getX(i))); shieldGeo.computeVertexNormals(); }
  add(top, shieldGeo, paint, 0, sb, -0.5, 'shield');
  const rivets = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(0.01, 8, 6)), boltSteel, 48); rivets.name = 'rivets'; rivets.castShadow = true;
  const m4 = new THREE.Matrix4(); let n = 0;
  const rivet = (x, y) => { m4.makeTranslation(x, y, -0.5 - 0.002 + sweep(x)); rivets.setMatrixAt(n++, m4); };
  for (let i = 0; i < 12; i++) {
    const x = -sw / 2 + 0.04 + (i / 11) * (sw - 0.08);
    rivet(x, sb + 0.035);
  }
  for (let i = 0; i < 6; i++) { rivet(sw / 2 - 0.035, sb + 0.1 + (i / 5) * (sh * 0.65)); rivet(-sw / 2 + 0.035, sb + 0.1 + (i / 5) * (sh * 0.7)); }
  rivets.count = n; top.add(rivets); parts.rivets = rivets;

  // ---------------------------------------------------------------- cradle: trough, trunnions, recoil cylinders, sight
  const cradle = group(top, 'cradle', 0, H, 0);
  const cl = gun.cradle.length, cw = gun.cradle.width;
  add(cradle, geo(rbox(cw, 0.09, cl)), paint, 0, -0.1, -0.1 + 0.05, 'trough');
  for (const sx of [-1, 1]) {
    const pin = add(cradle, geo(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14)), steel, sx * 0.2, 0, 0); pin.rotation.z = Math.PI / 2;
    const cyl = add(cradle, geo(new THREE.CylinderGeometry(0.036, 0.036, cl * 0.8, 16)), steel, sx * 0.11, -0.065, -0.1 + 0.05, sx < 0 ? 'recoilL' : 'recoilR'); cyl.rotation.x = Math.PI / 2;
    add(cradle, geo(new THREE.CylinderGeometry(0.047, 0.047, 0.2, 16)), gunmetal, sx * 0.11, -0.065, 0.28).rotation.x = Math.PI / 2;
  }
  add(cradle, geo(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 24, 1, false, 0, Math.PI)), paint, 0, -0.2, 0.34).rotation.z = Math.PI / 2;   // elevating arc
  for (const sx of [-1, 1]) add(cradle, geo(rbox(0.02, 0.16, cl * 0.9)), paint, sx * (cw / 2 - 0.01), -0.03, -0.1 + 0.05, sx < 0 ? 'cradleSideL' : 'cradleSideR');
  const sleeve = add(cradle, geo(new THREE.CylinderGeometry(0.074, 0.074, 0.5, 24, 1, true)), sandMetal, 0, 0, -0.3, 'sleeve'); sleeve.rotation.x = Math.PI / 2;
  add(cradle, geo(new THREE.TorusGeometry(0.076, 0.009, 8, 24)), steel, 0, 0, -0.55);

  // ---------------------------------------------------------------- recoiling parts: barrel, breech ring, block, lever
  const rec = group(cradle, 'recoiling');
  const stations = [0, 0.02, 0.9, 0.93, 0.85 * Lbarrel, Lbarrel]; for (let i = 1; i < 56; i++) stations.push(i / 56 * Lbarrel);
  const prof = [...new Set(stations)].sort((u, v) => u - v).map((y) => new THREE.Vector2(barrelRadius(y, Lbarrel), y));   // jacket, shoulder, taper, muzzle swell
  const barrel = add(rec, geo(new THREE.LatheGeometry(prof, 48)), sandMetal, 0, 0, BREECH_BACK, 'barrel'); barrel.rotation.x = -Math.PI / 2;
  const muzzleZ = BREECH_BACK - Lbarrel;
  add(rec, geo(new THREE.RingGeometry(cal / 2, 0.046, 32)), steel, 0, 0, muzzleZ - 0.001, 'muzzleRing').rotation.y = Math.PI;
  add(rec, geo(new THREE.CircleGeometry(cal / 2, 24)), mat([0.01, 0.01, 0.01], { roughness: 1 }), 0, 0, muzzleZ + 0.02).rotation.y = Math.PI;
  if (gun.marks[mark].muzzleBrake) {
    add(rec, geo(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 20)), gunmetal, 0, 0, muzzleZ + 0.11, 'brake').rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) add(rec, geo(rbox(0.03, 0.045, 0.14)), mat([0.01, 0.01, 0.01], { roughness: 1 }), sx * 0.066, 0, muzzleZ + 0.11);
  }
  // breech ring and the vertical sliding block
  const rl = gun.breech.ringLength, rw = gun.breech.ringWidth;
  { // the breech ring: a rounded block with the chamber bored right through it from the back, so an open breech is a hollow tunnel
    const w = rw, h = rw * 1.15, r = 0.02, sh = new THREE.Shape();
    sh.moveTo(-w / 2 + r, -h / 2);
    sh.lineTo(w / 2 - r, -h / 2);
    sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    sh.lineTo(w / 2, h / 2 - r);
    sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.0346, 0, Math.PI * 2, true); sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: rl, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 20 }); g.translate(0, 0, -rl / 2);
    add(rec, geo(g), sandMetal, 0, 0, BREECH_BACK - rl / 2 + 0.06, 'ring');
    // the bore inside: the chamber for the brass case, a shoulder, then the rifled bore running away dark down the barrel
    const boreMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });   // unlit, so the tunnel goes properly dark with depth
    const bp = [[0.0338, -0.062], [0.0338, 0.28], [0.0285, 0.33], [0.0285, 1.4], [0, 1.4]].map(([rr, y]) => new THREE.Vector2(rr, y));
    const bg = geo(new THREE.LatheGeometry(bp, 32)), bpos = bg.attributes.position, bcol = new Float32Array(bpos.count * 3);
    for (let i = 0; i < bpos.count; i++) {
      const t = Math.max(0, 1 - Math.max(0, bpos.getY(i) + 0.06) / 0.45), c = 0.003 + 0.035 * t * t;
      bcol[3 * i] = c * 1.1;
      bcol[3 * i + 1] = c;
      bcol[3 * i + 2] = c * 0.85;
    }
    bg.setAttribute('color', new THREE.BufferAttribute(bcol, 3));
    add(rec, bg, boreMat, 0, 0, BREECH_BACK, 'bore').rotation.x = -Math.PI / 2;
    const lip = add(rec, geo(new THREE.RingGeometry(0.0335, 0.041, 32)), gunmetal, 0, 0, BREECH_BACK + 0.0605, 'chamberLip');   // the bright bevelled mouth of the chamber
  }
  const blockG = group(rec, 'block', 0, 0, BREECH_BACK + 0.03);
  add(blockG, geo(rbox(rw * 0.82, 0.1, 0.07)), steel, 0, 0.005, 0, 'blockSlab');   // it covers the chamber mouth when closed and drops clear of it when open
  const lever = group(blockG, 'lever', rw * 0.5, 0.0, 0.0);
  const arm = add(lever, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8)), steel, 0, -0.15, 0.02); arm.name = 'leverArm';
  add(lever, geo(new THREE.SphereGeometry(0.03, 12, 8)), rubber, 0, -0.31, 0.02);
  // firing lever on the right, a brass cartridge stop on the left
  add(rec, geo(rbox(0.02, 0.1, 0.03)), steel, -rw * 0.5 - 0.01, -0.02, BREECH_BACK - 0.1, 'firingLever');
  add(rec, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8)), brass, rw * 0.5 + 0.01, 0.07, BREECH_BACK - 0.2).rotation.z = Math.PI / 2;

  // the cartridge, seen sticking out of the open breech: brass case, with the shot's nose on a live round
  const cart = group(rec, 'cartridge', 0, 0, BREECH_BACK);
  const caseM = add(cart, geo(new THREE.CylinderGeometry(0.031, 0.026, 0.3, 16)), brass, 0, 0, 0.15, 'cartridgeCase'); caseM.rotation.x = Math.PI / 2;
  add(cart, geo(new THREE.CircleGeometry(0.0255, 16)), mat([0.55, 0.36, 0.12], { roughness: 0.5, metalness: 0.3 }), 0, 0, 0.3005, 'cartridgeBase');   // the base of the case, seen down the open breech
  add(cart, geo(new THREE.CircleGeometry(0.009, 12)), gunmetal, 0, 0, 0.3012, 'cartridgePrimer');
  const noseM = add(cart, geo(staticShot('ap')), mat([1, 1, 1], { roughness: 0.5, metalness: 0.4, vertexColors: true }), 0, 0, 0.11, 'cartridgeNose'); noseM.rotation.x = -Math.PI / 2;   // the shot's nose points down the bore, painted like the shot that is fired
  cart.visible = false;

  // sight: bracket and telescope on the left of the cradle (it elevates with the barrel but does not recoil)
  const sightG = group(cradle, 'sight', -0.2, 0.13, 0.12);
  add(sightG, geo(rbox(0.04, 0.1, 0.08)), paint, 0, -0.06, 0);
  add(sightG, geo(rbox(0.075, 0.07, 0.2)), sightPaint, 0, 0.0, -0.02, 'sightBox');   // the telescope sits in a square housing
  const tube = add(sightG, geo(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 16)), sightMetal, 0, 0, 0, 'telescope'); tube.rotation.x = Math.PI / 2;
  add(sightG, geo(new THREE.CylinderGeometry(0.032, 0.026, 0.05, 16)), gunmetal, 0, 0, 0.2).rotation.x = Math.PI / 2;
  add(sightG, geo(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16)), rubber, 0, 0, 0.24, 'eyepiece').rotation.x = Math.PI / 2;
  add(sightG, geo(new THREE.CircleGeometry(0.022, 16)), lens, 0, 0, -0.19).rotation.y = Math.PI;

  // ---------------------------------------------------------------- handwheels
  function handwheel(name, x, y, z, d) {
    const w = group(top, name, x, y, z);
    const spin = group(w, name + 'Spin');
    const tor = add(spin, geo(new THREE.TorusGeometry(d / 2, 0.012, 8, 28)), gunmetal); tor.rotation.y = Math.PI / 2;
    add(spin, geo(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14)), steel).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, s = add(spin, geo(new THREE.CylinderGeometry(0.008, 0.008, d, 6)), gunmetal); s.rotation.x = a; }
    add(spin, geo(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 8)), rubber, 0.04, d / 2, 0);   // grip
    add(w, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8)), steel, sx(x) * -0.07, 0, 0).rotation.z = Math.PI / 2;   // shaft to the carriage
    return spin;
  }
  const sx = (x) => (x < 0 ? -1 : 1);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false }); own.push(hitMat);
  const hit = (parent, r, name, kind, x = 0, y = 0, z = 0) => {
    const h = add(parent, geo(new THREE.SphereGeometry(r, 8, 6)), hitMat, x, y, z, name);
    h.userData.hit = kind;
    h.castShadow = h.receiveShadow = false;
    return h;
  };
  const elevWheel = handwheel('elevHandwheel', -0.42, H - 0.2, 0.2, gun.handwheels.elevation.diameter);
  const travWheel = handwheel('travHandwheel', 0.42, H - 0.2, 0.1, gun.handwheels.traverse.diameter);

  hit(elevWheel.parent, 0.2, 'elevHit', 'elev'); hit(travWheel.parent, 0.2, 'travHit', 'trav');
  hit(lever, 0.14, 'leverHit', 'lever', 0, -0.25, 0.02);
  const ctx = { add, geo, group, bar, lower, top, cradle, rec, blockG, parts, gun, H, wr, axleZ, Lbarrel, BREECH_BACK, trailEnd,
    M: { paint, sandMetal, steel, gunmetal, rubber, brass, boltSteel, boltDark } };
  addDetail(ctx); addDetail2(ctx);
  mergeStatic(root, parts, own);
  // contact shadows under the tyres and spades, so the gun sits on the ground
  for (const sx of [-1, 1]) {
    root.add(contactBlob(0.5, 0.9, sx * gun.carriage.track / 2, 0, axleZ, 0, 0.6));
    const e = trailEnd(sx); root.add(contactBlob(0.5, 0.5, e.x, 0, e.z + 0.02, 0, 0.55));
  }
  scene.add(root);
  const limits = gun.limits;
  const recoilNormal = gun.recoil.normalLength;
  const api = {
    recoiling: rec, group: root, parts, mark, barrelLength: Lbarrel, breechBack: BREECH_BACK,
    /** Elevation in rad above the line of fire, clamped to the limits; turns the handwheel by the data's ratio. */
    setElevation(e) {
      const c = Math.max(limits.elevationMin, Math.min(limits.elevationMax, e)); cradle.rotation.x = c;
      elevWheel.rotation.x = -(c * 180 / Math.PI) * gun.handwheels.elevation.turnsPerDegree * Math.PI * 2; return c;
    },
    /** Traverse in rad (right positive), clamped; turns the handwheel by the data's ratio. */
    setTraverse(t) {
      const c = Math.max(-limits.traverseHalf, Math.min(limits.traverseHalf, t)); top.rotation.y = -c;
      travWheel.rotation.x = (c * 180 / Math.PI) * gun.handwheels.traverse.turnsPerDegree * Math.PI * 2; return c;
    },
    /** Recoil: 0 = in battery, 1 = the normal recoil length, up to maxLength/normal. */
    setRecoil(k) { rec.position.z = k * recoilNormal; },
    /** Breech: 0 closed, 1 fully open. The block drops by its travel and the lever swings by its arc. */
    setBreech(k) { blockG.position.y = -k * gun.breech.blockTravel; lever.rotation.z = k * gun.breech.leverArc; },
    /** Show the chambered round or case at the open breech: null, or {kind:'live'|'case', home:boolean}; open: breech state. */
    setCartridge(chamber, open) {
      cart.visible = !!chamber && open; cart.rotation.set(0, 0, 0); cart.position.x = 0; cart.position.y = 0;
      if (chamber) { cart.position.z = BREECH_BACK + (chamber.home ? -0.24 : -0.12); noseM.visible = chamber.kind === 'live'; }
    },
    /**
     * Play the round going in, coming out or a case being thrown out. kind: 'load' (from the loader's hand into the chamber),
     * 'ram' (pushed from part way home to home), 'unload' (back out to the hand), 'eject' (a spent case sliding out of the back);
     * k 0..1 through the move; opts {live, home}. Hands control back with setCartridge(...) when k reaches 1.
     */
    animateCartridge(kind, k, { live = true, home = true } = {}) {
      const S = (x) => x * x * (3 - 2 * x), ease = S(k), end = BREECH_BACK + (home ? -0.24 : -0.12);
      cart.visible = true; noseM.visible = live; cart.rotation.set(0, 0, 0);
      if (kind === 'load' || kind === 'unload') {   // from the hand to a point straight behind the breech (the nose clear of its back), then in along the bore: never through its side
        const t = kind === 'load' ? k : 1 - k, u = t < CART_TURN ? 1 - S(t / CART_TURN) : 0, v = t < CART_TURN ? 0 : S((t - CART_TURN) / (1 - CART_TURN));   // u 1 = in the hand, 0 = lined up; v 0 = lined up, 1 = in the chamber
        cart.position.set(0.3 * u, 0.2 * u + 0.04 * Math.sin(Math.PI * u), CART_BEHIND + 0.45 * u + (end - CART_BEHIND) * v);
        cart.rotation.set(0.45 * u, -0.5 * u, 0);
      } else if (kind === 'ram') cart.position.set(0, 0, BREECH_BACK - 0.12 * (1 + ease));
      else cart.position.set(0, 0, end + (CASE_OUT - end) * k);   // eject: the spent case slides straight out of the back; from there it is thrown (casePose)
    },
    /** The spent case in the breech as a thing to throw: its centre and orientation in the world, and the gun's back and left directions. */
    casePose() {
      cart.updateWorldMatrix(true, false);
      const pos = new THREE.Vector3(0, 0, 0.15).applyMatrix4(cart.matrixWorld), quat = cart.getWorldQuaternion(new THREE.Quaternion());
      const back = new THREE.Vector3(0, 0, 1).transformDirection(cart.matrixWorld), left = new THREE.Vector3(-1, 0, 0).transformDirection(cart.matrixWorld);
      cart.visible = false; return { pos, quat, back, left };
    },
    /** Muzzle centre in world (render) coordinates. */
    breechFace(out = new THREE.Vector3()) { out.set(0, 0, BREECH_BACK); rec.updateWorldMatrix(true, false); return rec.localToWorld(out); },
    muzzle(out = new THREE.Vector3()) { out.set(0, 0, muzzleZ); rec.updateWorldMatrix(true, false); return rec.localToWorld(out); },
    /** The sight's eye position and aim direction, world frame. */
    /** Looking through the telescope: its own tube, rings and drum must not block the view. */
    setSightView(on) { parts.sight.visible = parts.sideL.visible = !on; for (const o of top.children) if (o.position.z <= -0.45) o.visible = !on; },   // the shield and what is fixed to it, all in front of the eyepiece
    sightPose(pos = new THREE.Vector3(), dir = new THREE.Vector3()) {
      const eye = parts.eyepiece; eye.updateWorldMatrix(true, false); eye.getWorldPosition(pos);
      dir.set(0, 0, -1).transformDirection(cradle.matrixWorld); return { pos, dir };
    },
    dispose() { scene.remove(root); own.forEach((o) => o.dispose()); },
  };
  api.setElevation(0); api.setTraverse(0); api.setRecoil(0); api.setBreech(0);
  return api;
}

/** Fold the loose, unnamed meshes of each group that share a material into one, so the gun costs far fewer draw calls.
 *  Named parts (anything that animates or is looked up) stay as they are. Meshes ahead of the shield (z <= -0.45) are
 *  kept in their own batch, because the sight view hides them by position. */
function mergeStatic(node, parts, own) {
  for (const c of node.children) if (c.isGroup) mergeStatic(c, parts, own);
  const named = new Set(Object.values(parts));
  const batches = new Map();
  for (const c of node.children) {
    if (!c.isMesh || c.isInstancedMesh || c.name || named.has(c) || c.children.length) continue;
    if (Array.isArray(c.material) || !c.visible) continue;
    const front = node.name === 'top' && c.position.z <= -0.45;
    const key = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '') + (front ? 'f' : '');
    if (!batches.has(key)) batches.set(key, { m: c.material, front, list: [] });
    batches.get(key).list.push(c);
  }
  for (const b of batches.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    for (const c of b.list) {
      c.updateMatrix();
      const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(c.matrix);
      if (b.front) g.translate(0, 0, 0.5);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.m);
    m.castShadow = b.list[0].castShadow; m.receiveShadow = b.list[0].receiveShadow;
    if (b.front) m.position.set(0, 0, -0.5);
    for (const c of b.list) node.remove(c);
    node.add(m); own.push(merged);
  }
}
