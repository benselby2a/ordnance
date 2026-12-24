// Small parts that make the 6-pounder read as a real piece of ordnance up close (graphics pass): tyre tread, wheel nuts, hub caps,
// trail handles and the lunette, shield folds and brackets, barrel bands, recoil-cylinder rings, sight drum, data plate, gunner's seat,
// gear boxes, lanyard. Nothing here changes a dimension the tests or the sim read: the wheel, shield, barrel and spade keep their
// own bounding boxes, and every extra part is its own mesh.
import * as THREE from 'three';
import { rbox } from './rbox.js';
import { barrelRadius } from './detail2.js';

/** @param {object} c  the builder's context: helpers and materials from buildQF6 */
export function addDetail(c) {
  const { add, geo, group, bar, lower, top, cradle, rec, blockG, parts, gun, H, wr, axleZ, Lbarrel, BREECH_BACK, M, trailEnd } = c;
  const { paint, steel, gunmetal, rubber, brass } = M;
  const sweep = (x) => 0.5 * Math.max(0, Math.abs(x) - 0.4);
  const T = THREE;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), v = new T.Vector3();

  // ---- wheels: tread blocks around the tyre, hub cap, wheel nuts, valve
  const tread = geo(new T.BoxGeometry(0.09, 0.016, 0.03));
  for (const sx of [-1, 1]) {
    const w = parts[sx < 0 ? 'wheelL' : 'wheelR'];
    const N = 34, blocks = new T.InstancedMesh(tread, rubber, N * 2); blocks.castShadow = true;
    const r = wr - 0.03;   // lugs end at the tyre's own outer radius, so the wheel keeps the data's diameter
    for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
      const a = ((i + (side > 0 ? 0.5 : 0)) / N) * Math.PI * 2;
      q.setFromEuler(new T.Euler(-a, 0, 0)); const qy = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), side * 0.35); q.multiply(qy);
      v.set(side * 0.05, Math.cos(a) * r, Math.sin(a) * r); m4.compose(v, q, one); blocks.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
    }
    w.add(blocks);
    const cap = new T.Mesh(geo(new T.SphereGeometry(0.085, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), steel);
    cap.position.set(sx * (gun.carriage.track / 2 + 0.05), wr, axleZ); cap.rotation.z = -sx * Math.PI / 2; cap.castShadow = true; lower.add(cap);   // outside the wheel group, which must stay symmetric
    const nut = geo(new T.CylinderGeometry(0.014, 0.014, 0.014, 6));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, n = new T.Mesh(nut, gunmetal);
      n.position.set(sx * (gun.carriage.track / 2 + 0.03), wr + Math.cos(a) * 0.14, axleZ + Math.sin(a) * 0.14); n.rotation.z = Math.PI / 2; lower.add(n);
    }
    const valve = new T.Mesh(geo(new T.CylinderGeometry(0.006, 0.006, 0.05, 6)), brass);
    valve.position.set(sx * (gun.carriage.track / 2 + 0.03), wr, axleZ + wr - 0.2); lower.add(valve);
    const stub = add(lower, geo(new T.CylinderGeometry(0.03, 0.03, 0.08, 12)), steel, sx * (gun.carriage.track / 2 - 0.1), wr, axleZ); stub.rotation.z = Math.PI / 2;
  }

  // ---- trails: handles near the spades, a lunette (towing eye), side ribs and spade teeth
  for (const sx of [-1, 1]) {
    const e = trailEnd(sx);
    const h = add(lower, geo(new T.TorusGeometry(0.06, 0.008, 6, 14, Math.PI)), steel, e.x - sx * 0.03, 0.14, e.z - 0.28); h.rotation.set(0, Math.PI / 2, 0);
    for (let i = -2; i <= 2; i++) add(lower, geo(rbox(0.02, 0.03, 0.03)), steel, e.x + i * 0.04, 0.02, e.z + 0.14).rotation.x = -0.35;
    const a = new T.Vector3(sx * 0.2, wr + 0.09, axleZ + 0.12), b = new T.Vector3(e.x * 0.98, 0.12, e.z - 0.05);
    bar(lower, a, b, 0.02, 0.04, steel);   // upper stiffening web along the leg
  }
  const lun = add(lower, geo(new T.TorusGeometry(0.05, 0.012, 8, 20)), steel, 0, 0.08, axleZ + gun.carriage.trailLength + 0.05, 'lunette'); lun.rotation.x = Math.PI / 2;
  add(lower, geo(rbox(0.06, 0.04, 0.1)), steel, 0, 0.08, axleZ + gun.carriage.trailLength - 0.02);

  // ---- shield: folded top lip, vertical angle-iron stiffeners, a lower flap, bolts
  const sw = gun.shield.width, sh = gun.shield.height, sb = gun.shield.bottomHeight;
  for (const x of [-sw * 0.33, sw * 0.33]) add(top, geo(rbox(0.03, sh * 0.6, 0.02)), steel, x, sb + sh * 0.4, -0.5 + 0.015 + sweep(x));
  // the lower apron: the sloping front face of the carriage body under the shield, down toward the axle
  add(top, rbox(sw * 0.78, 0.14, 0.018), paint, 0, sb - 0.07, -0.5 + 0.045, 'apron').rotation.x = -0.3;
  // data plate and a stencilled panel on the shield's left
  add(top, geo(rbox(0.1, 0.06, 0.003)), brass, sw * 0.38, sb + sh * 0.2, -0.5 - 0.003 + sweep(sw * 0.38), 'dataPlate');
  // gunner's seat: a bracket and pad on the left side plate
  add(top, geo(rbox(0.02, 0.02, 0.6)), steel, -0.34, H - 0.32, 0.32);   // the seat stands clear of the elevating handwheel, behind it
  add(top, geo(rbox(0.26, 0.04, 0.2)), rubber, -0.45, H - 0.34, 0.58, 'seat');
  // gear boxes on the carriage: elevating and traversing
  add(top, geo(rbox(0.1, 0.12, 0.14)), paint, -0.29, H - 0.2, 0.16, 'elevBox');
  add(top, geo(rbox(0.1, 0.12, 0.14)), paint, 0.29, H - 0.3, 0.1, 'travBox');

  // ---- cradle: rings on the recoil cylinders, gland nuts, a range drum on the sight
  for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) {
    const ring = add(cradle, geo(new T.TorusGeometry(0.037, 0.005, 6, 16)), steel, sx * 0.11, -0.065, -0.1 + 0.05 - gun.cradle.length * 0.38 + i * gun.cradle.length * 0.1);
    ring.rotation.y = Math.PI / 2;
  }
  const sight = parts.sight;
  const drum = add(sight, geo(new T.CylinderGeometry(0.04, 0.04, 0.045, 20)), gunmetal, -0.05, 0, 0.02, 'rangeDrum'); drum.rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(sight, geo(rbox(0.047, 0.003, 0.006)), brass, -0.05, Math.sin(a) * 0.04, 0.02 + Math.cos(a) * 0.04).rotation.x = -a; }
  add(sight, geo(new T.CylinderGeometry(0.012, 0.012, 0.06, 8)), steel, -0.085, 0, 0.02).rotation.z = Math.PI / 2;
  add(sight, geo(new T.CylinderGeometry(0.036, 0.036, 0.012, 16)), steel, 0, 0, -0.18).rotation.x = Math.PI / 2;   // objective hood ring

  // ---- barrel: bands, a muzzle swell and a second ring at the breech end; all separate meshes sitting on the lathe
  for (const f of [0.18, 0.4, 0.62]) {
    const bz = BREECH_BACK - Lbarrel * f;
    const r = barrelRadius(Lbarrel * f, Lbarrel);
    const b = add(rec, geo(new T.TorusGeometry(r + 0.002, 0.004, 6, 28)), steel, 0, 0, bz); b.name = 'band' + f;
  }
  add(rec, geo(new T.TorusGeometry(0.048, 0.006, 8, 28)), gunmetal, 0, 0, BREECH_BACK - Lbarrel + 0.03, 'muzzleLip');
  { const prof = [[0.05, 0], [0.058, 0.02], [0.062, 0.06], [0.056, 0.088], [0.046, 0.1]].map(([r, y]) => new T.Vector2(r, y));   // the muzzle's rounded bulb seen in the drawings
    add(rec, geo(new T.LatheGeometry(prof, 24)), gunmetal, 0, 0, BREECH_BACK - Lbarrel, 'muzzleCollar').rotation.x = Math.PI / 2; }
  // a dark bore at the muzzle with a rifling hint: a ring of small lands
  const lands = new T.InstancedMesh(geo(rbox(0.003, 0.003, 0.025)), gunmetal, 24);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    q.setFromAxisAngle(new T.Vector3(0, 0, 1), a + 0.3);
    v.set(Math.cos(a) * (gun.calibre / 2 - 0.0015), Math.sin(a) * (gun.calibre / 2 - 0.0015), BREECH_BACK - Lbarrel + 0.0125);
    m4.compose(v, q, one);
    lands.setMatrixAt(i, m4);
  }
  rec.add(lands);
  // breech ring ears and the firing mechanism: a lanyard hanging from the firing lever
  add(rec, geo(rbox(0.03, 0.03, 0.06)), gunmetal, 0.07, 0.08, BREECH_BACK - 0.03);
  add(rec, geo(rbox(0.03, 0.03, 0.06)), gunmetal, -0.07, 0.08, BREECH_BACK - 0.03);
  const cord = add(rec, geo(new T.CylinderGeometry(0.003, 0.003, 0.5, 5)), rubber, -0.08, -0.25, BREECH_BACK - 0.1, 'lanyard'); cord.rotation.x = 0.05;
  add(rec, geo(new T.SphereGeometry(0.012, 8, 6)), brass, -0.08, -0.5, BREECH_BACK - 0.12);
  // block latch and handle details
  add(blockG, geo(rbox(0.04, 0.02, 0.02)), steel, 0, 0.07, 0.04);
  add(blockG, geo(new T.CylinderGeometry(0.01, 0.01, 0.03, 8)), brass, -0.04, 0.0, 0.045).rotation.x = Math.PI / 2;
}
