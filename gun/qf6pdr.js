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
import { wornPaintTexture, brushedTexture } from './wear.js';
import { makeLitMaterial } from '../render/materials.js';
import { addDetail } from './detail.js';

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
  const wearTex = wornPaintTexture(7), brushTex = brushedTexture(3); own.push(wearTex, brushTex);
  wearTex.repeat.set(2, 2); brushTex.repeat.set(2, 2);
  const paint = mat([0.20, 0.23, 0.14], { roughness: 0.82, metalness: 0.05, map: wearTex });
  const steel = mat([0.42, 0.43, 0.45], { roughness: 0.35, metalness: 0.9, map: brushTex });
  const gunmetal = mat([0.11, 0.115, 0.12], { roughness: 0.45, metalness: 0.8 });
  const rubber = mat([0.035, 0.035, 0.035], { roughness: 0.95, metalness: 0 });
  const brass = mat([0.62, 0.45, 0.18], { roughness: 0.4, metalness: 0.85 });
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
    const o = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, len)), m);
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
      const b = add(w, boltGeo, steel, sx * 0.04, Math.cos(a) * 0.055, Math.sin(a) * 0.055); b.rotation.z = Math.PI / 2;
    }
    for (let i = 0; i < 6; i++) {   // stiffening ribs on the disc
      const a = (i / 6) * Math.PI * 2, r = (wr - 0.1) * 0.55;
      const rib = add(w, geo(new THREE.BoxGeometry(0.02, 0.06, wr - 0.2)), paint, sx * 0.02, Math.cos(a) * r, Math.sin(a) * r); rib.rotation.x = -a;
    }
  }
  // split trails: from the axle back to the spades, with a spade plate on the end
  const trailEnd = (sx) => new THREE.Vector3(sx * gun.carriage.trailSpread / 2, 0.05, axleZ + gun.carriage.trailLength);
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.12, wr - 0.02, axleZ + 0.05), b = trailEnd(sx);
    bar(lower, a, b, 0.07, 0.11, paint, sx < 0 ? 'trailL' : 'trailR');
    const spade = add(lower, geo(new THREE.BoxGeometry(0.2, 0.012, 0.28)), steel, b.x, 0.03, b.z + 0.02, sx < 0 ? 'spadeL' : 'spadeR');
    spade.rotation.x = -0.35;
    add(lower, geo(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8)), steel, b.x, 0.1, b.z - 0.05);
  }
  add(lower, geo(new THREE.CylinderGeometry(0.03, 0.03, gun.carriage.trailSpread * 0.7, 8)), steel, 0, 0.24, axleZ + gun.carriage.trailLength * 0.6).rotation.z = Math.PI / 2;   // trail cross-bar

  // ---------------------------------------------------------------- top carriage: pivot, side plates, shield
  const top = group(root, 'top');
  add(top, geo(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 28)), paint, 0, wr + 0.08, axleZ - 0.05, 'pivot');
  for (const sx of [-1, 1]) add(top, geo(new THREE.BoxGeometry(0.03, H - wr - 0.04, 0.5)), paint, sx * 0.25, (H + wr) / 2 + 0.02, 0, sx < 0 ? 'sideL' : 'sideR');
  // shield: a plate with a slot for the barrel, rivets along its edge
  const sw = gun.shield.width, sh = gun.shield.height, sb = gun.shield.bottomHeight, st = gun.shield.thickness;
  const shape = new THREE.Shape(); shape.moveTo(-sw / 2, 0); shape.lineTo(sw / 2, 0); shape.lineTo(sw / 2, sh); shape.lineTo(-sw / 2, sh); shape.closePath();
  const slot = new THREE.Path(), sc = H - sb - 0.03; slot.moveTo(-0.11, sc - 0.18); slot.lineTo(0.11, sc - 0.18); slot.lineTo(0.11, sc + 0.18); slot.lineTo(-0.11, sc + 0.18); slot.closePath(); shape.holes.push(slot);
  // a sight window to the left of the barrel slot, tall enough for the telescope's line at any elevation
  const wx = -0.2, wy = H + 0.13 - sb, win = new THREE.Path();
  win.moveTo(wx - 0.08, wy - 0.1); win.lineTo(wx + 0.08, wy - 0.1); win.lineTo(wx + 0.08, wy + 0.24); win.lineTo(wx - 0.08, wy + 0.24); win.closePath(); shape.holes.push(win);
  const shieldGeo = geo(new THREE.ExtrudeGeometry(shape, { depth: st, bevelEnabled: false }));
  add(top, shieldGeo, paint, 0, sb, -0.5, 'shield');
  const rivets = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(0.01, 8, 6)), steel, 36); rivets.name = 'rivets'; rivets.castShadow = true;
  const m4 = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < 12; i++) {
    const x = -sw / 2 + 0.04 + (i / 11) * (sw - 0.08);
    for (const y of [sb + 0.035, sb + sh - 0.035]) { m4.makeTranslation(x, y, -0.5 - 0.002); rivets.setMatrixAt(n++, m4); }
  }
  for (let i = 0; i < 6; i++) for (const x of [-sw / 2 + 0.035, sw / 2 - 0.035]) { m4.makeTranslation(x, sb + 0.1 + (i / 5) * (sh - 0.2), -0.5 - 0.002); rivets.setMatrixAt(n++, m4); }
  rivets.count = n; top.add(rivets); parts.rivets = rivets;

  // ---------------------------------------------------------------- cradle: trough, trunnions, recoil cylinders, sight
  const cradle = group(top, 'cradle', 0, H, 0);
  const cl = gun.cradle.length, cw = gun.cradle.width;
  add(cradle, geo(new THREE.BoxGeometry(cw, 0.09, cl)), paint, 0, -0.1, -0.1 + 0.05, 'trough');
  for (const sx of [-1, 1]) {
    const pin = add(cradle, geo(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14)), steel, sx * 0.2, 0, 0); pin.rotation.z = Math.PI / 2;
    const cyl = add(cradle, geo(new THREE.CylinderGeometry(0.036, 0.036, cl * 0.8, 16)), steel, sx * 0.11, -0.065, -0.1 + 0.05, sx < 0 ? 'recoilL' : 'recoilR'); cyl.rotation.x = Math.PI / 2;
    add(cradle, geo(new THREE.CylinderGeometry(0.047, 0.047, 0.2, 16)), gunmetal, sx * 0.11, -0.065, 0.28).rotation.x = Math.PI / 2;
  }
  add(cradle, geo(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 24, 1, false, 0, Math.PI)), paint, 0, -0.2, 0.34).rotation.z = Math.PI / 2;   // elevating arc

  // ---------------------------------------------------------------- recoiling parts: barrel, breech ring, block, lever
  const rec = group(cradle, 'recoiling');
  const prof = [[0.095, 0], [0.095, 0.02], [0.08, 0.35], [0.062, 0.7], [0.047, 1.4], [0.04, Lbarrel * 0.85], [0.043, Lbarrel * 0.95], [0.046, Lbarrel]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const barrel = add(rec, geo(new THREE.LatheGeometry(prof, 36)), gunmetal, 0, 0, BREECH_BACK, 'barrel'); barrel.rotation.x = -Math.PI / 2;
  const muzzleZ = BREECH_BACK - Lbarrel;
  add(rec, geo(new THREE.RingGeometry(cal / 2, 0.046, 32)), steel, 0, 0, muzzleZ - 0.001, 'muzzleRing').rotation.y = Math.PI;
  add(rec, geo(new THREE.CircleGeometry(cal / 2, 24)), mat([0.01, 0.01, 0.01], { roughness: 1 }), 0, 0, muzzleZ + 0.02).rotation.y = Math.PI;
  if (gun.marks[mark].muzzleBrake) {
    add(rec, geo(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 20)), gunmetal, 0, 0, muzzleZ + 0.11, 'brake').rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) add(rec, geo(new THREE.BoxGeometry(0.03, 0.045, 0.14)), mat([0.01, 0.01, 0.01], { roughness: 1 }), sx * 0.066, 0, muzzleZ + 0.11);
  }
  // breech ring and the vertical sliding block
  const rl = gun.breech.ringLength, rw = gun.breech.ringWidth;
  add(rec, geo(new THREE.BoxGeometry(rw, rw * 1.15, rl)), gunmetal, 0, 0, BREECH_BACK - rl / 2 + 0.06, 'ring');
  const blockG = group(rec, 'block', 0, 0, BREECH_BACK + 0.03);
  add(blockG, geo(new THREE.BoxGeometry(rw * 0.82, rw * 1.1, 0.07)), steel, 0, 0, 0, 'blockSlab');
  const lever = group(blockG, 'lever', rw * 0.5, 0.0, 0.0);
  const arm = add(lever, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8)), steel, 0, -0.15, 0.02); arm.name = 'leverArm';
  add(lever, geo(new THREE.SphereGeometry(0.03, 12, 8)), rubber, 0, -0.31, 0.02);
  // firing lever on the right, a brass cartridge stop on the left
  add(rec, geo(new THREE.BoxGeometry(0.02, 0.1, 0.03)), steel, -rw * 0.5 - 0.01, -0.02, BREECH_BACK - 0.1, 'firingLever');
  add(rec, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8)), brass, rw * 0.5 + 0.01, 0.07, BREECH_BACK - 0.2).rotation.z = Math.PI / 2;

  // the cartridge, seen sticking out of the open breech: brass case, with the shot's nose on a live round
  const cart = group(rec, 'cartridge', 0, 0, BREECH_BACK);
  const caseM = add(cart, geo(new THREE.CylinderGeometry(0.031, 0.026, 0.3, 16)), brass, 0, 0, 0.15, 'cartridgeCase'); caseM.rotation.x = Math.PI / 2;
  const noseM = add(cart, geo(new THREE.ConeGeometry(0.0285, 0.14, 16)), steel, 0, 0, 0.3 + 0.07, 'cartridgeNose'); noseM.rotation.x = Math.PI / 2;
  cart.visible = false;

  // sight: bracket and telescope on the left of the cradle (it elevates with the barrel but does not recoil)
  const sightG = group(cradle, 'sight', -0.2, 0.13, 0.12);
  add(sightG, geo(new THREE.BoxGeometry(0.04, 0.1, 0.08)), paint, 0, -0.06, 0);
  const tube = add(sightG, geo(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 16)), gunmetal, 0, 0, 0, 'telescope'); tube.rotation.x = Math.PI / 2;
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
    add(w, geo(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8)), steel, sx(x) * -0.06, 0, 0).rotation.z = Math.PI / 2;   // shaft to the carriage
    return spin;
  }
  const sx = (x) => (x < 0 ? -1 : 1);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false }); own.push(hitMat);
  const hit = (parent, r, name, kind, x = 0, y = 0, z = 0) => { const h = add(parent, geo(new THREE.SphereGeometry(r, 8, 6)), hitMat, x, y, z, name); h.userData.hit = kind; h.castShadow = h.receiveShadow = false; return h; };
  const elevWheel = handwheel('elevHandwheel', -0.34, H - 0.2, 0.18, gun.handwheels.elevation.diameter);
  const travWheel = handwheel('travHandwheel', 0.34, H - 0.3, 0.1, gun.handwheels.traverse.diameter);

  hit(elevWheel.parent, 0.2, 'elevHit', 'elev'); hit(travWheel.parent, 0.2, 'travHit', 'trav');
  hit(lever, 0.14, 'leverHit', 'lever', 0, -0.25, 0.02);
  addDetail({ add, geo, group, bar, lower, top, cradle, rec, blockG, parts, gun, H, wr, axleZ, Lbarrel, BREECH_BACK, trailEnd, M: { paint, steel, gunmetal, rubber, brass } });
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
      cart.visible = !!chamber && open;
      if (chamber) { cart.position.z = BREECH_BACK + (chamber.home ? -0.05 : 0.12); noseM.visible = chamber.kind === 'live'; }
    },
    /** Muzzle centre in world (render) coordinates. */
    breechFace(out = new THREE.Vector3()) { out.set(0, 0, BREECH_BACK); rec.updateWorldMatrix(true, false); return rec.localToWorld(out); },
    muzzle(out = new THREE.Vector3()) { out.set(0, 0, muzzleZ); rec.updateWorldMatrix(true, false); return rec.localToWorld(out); },
    /** The sight's eye position and aim direction, world frame. */
    sightPose(pos = new THREE.Vector3(), dir = new THREE.Vector3()) {
      const eye = parts.eyepiece; eye.updateWorldMatrix(true, false); eye.getWorldPosition(pos);
      dir.set(0, 0, -1).transformDirection(cradle.matrixWorld); return { pos, dir };
    },
    dispose() { scene.remove(root); own.forEach((o) => o.dispose()); },
  };
  api.setElevation(0); api.setTraverse(0); api.setRecoil(0); api.setBreech(0);
  return api;
}
