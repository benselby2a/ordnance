// The look of a Panzer III (graphics step 1): hull and turret as extruded profiles, tracks with links, wheels, a gun with a
// muzzle, a cupola with vision slits, stowage, tools and fittings, in weathered procedural paint. Cosmetic only: the plates that
// stop shots are in sim/tank.js. Built in the tank's local frame (x forward, y up, z right, ground at y = 0); the turret parts
// are positioned relative to the turret ring centre so the turret can turn.
import * as THREE from 'three';
import { paintedMaterial, disposePaint } from './paint.js';

const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));

/** Extrude a profile in the (x, y) plane across z, centred on z = 0. */
function extrudeXY(pts, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2); return g;
}
/** Extrude a plan outline (x, z) up in y by h, from y0. */
function extrudePlan(pts, h, y0, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth: h, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;   // shape y becomes -z: outlines are symmetric
}

/**
 * @param {THREE.Group} body  the tank's local-frame group
 * @param {THREE.Group} tur   the turret group (positioned at the ring centre, turned by the caller)
 * @param {{turretCentre:number[]}} tank
 * @returns {() => void} dispose the materials
 */
export function buildPanzerModel(body, tur, tank) {
  const TC = tank.turretCentre;
  const hull = paintedMaterial({ base: 0x6a6a5c, seed: 11, dust: 0.3, rust: 0.12, chips: 0.3, streaks: 0.6, panels: true }), turretMat = paintedMaterial({ base: 0x686a5a, seed: 12, dust: 0.25, rust: 0.1, chips: 0.35, streaks: 0.5 });
  const dark = paintedMaterial({ base: 0x2e2d29, seed: 13, dust: 0.2, rust: 0.2, chips: 0.5, streaks: 0.2 }, { metalness: 0.5, roughness: 0.55 });
  const track = paintedMaterial({ base: 0x3a342c, seed: 14, dust: 0.45, dustColour: 0x8a7a5a, rust: 0.35, chips: 0.6, streaks: 0.1 }, { metalness: 0.55, roughness: 0.65 });
  const rubber = paintedMaterial({ base: 0x23211e, seed: 15, dust: 0.5, dustColour: 0x8a7a5a, rust: 0, chips: 0.1, streaks: 0.1 }, { metalness: 0.05, roughness: 0.95 });
  const canvas = paintedMaterial({ base: 0x7a6b4a, seed: 16, dust: 0.4, rust: 0, chips: 0, streaks: 0.4 }, { metalness: 0, roughness: 1 });
  const wood = paintedMaterial({ base: 0x6b4d30, seed: 17, dust: 0.2, rust: 0, chips: 0.1, streaks: 0.8 }, { metalness: 0, roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x10161a, roughness: 0.15, metalness: 0.6 });
  const mats = [hull, turretMat, dark, track, rubber, canvas, wood];
  for (const m of mats) for (const t of m.userData.textures) t.repeat.set(0.45, 0.45);
  const put = (parent, geo, mat, x, y, z, rot) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
  const addB = (g, m, x, y, z, rot) => put(body, g, m, x, y, z, rot);
  const addT = (g, m, x, y, z, rot) => put(tur, g, m, x - TC[0], y, z - TC[1], rot);   // turret parts: tank-frame coordinates

  // ---- hull: a side profile with the sloped nose and the flat deck
  put(body, extrudeXY([[-2.7, 0.45], [2.35, 0.45], [2.58, 0.95], [2.58, 1.3], [1.75, 1.5], [-2.7, 1.5]], 2.4, 0.01), hull, 0, 0, 0);
  addB(B(1.7, 0.26, 2.0), hull, 1.65, 1.63, 0);                                   // the raised front superstructure
  addB(B(0.18, 0.2, 0.5), glass, 2.5, 1.7, -0.45); addB(B(0.34, 0.3, 0.6), dark, 2.52, 1.7, -0.45);   // the driver's visor and its frame
  addT && addB(Cy(0.07, 0.07, 0.28, 10), dark, 2.55, 1.62, 0.5, [0, 0, Math.PI / 2]); addB(B(0.1, 0.24, 0.24), dark, 2.52, 1.62, 0.5);   // the hull machine gun and its ball mount
  // engine deck: louvres and the air intake
  for (let i = 0; i < 6; i++) addB(B(0.85, 0.035, 0.07), dark, -1.85, 1.53, -0.62 + i * 0.25 - 0.0);
  addB(B(1.3, 0.05, 1.4), dark, -1.6, 1.525, 0);
  addB(B(0.5, 0.32, 0.5), dark, -2.45, 1.64, 0.7); addB(Cy(0.09, 0.09, 0.55, 12), dark, -2.62, 1.45, 0.7, [0, 0, Math.PI / 2]);   // the muffler and tail pipe
  // headlamp, towing eyes and the front tow cable
  addB(Cy(0.08, 0.1, 0.1, 10), dark, 2.3, 1.62, 0.95, [0, 0, Math.PI / 2]); addB(B(0.12, 0.12, 0.12), dark, 2.6, 0.7, -0.8); addB(B(0.12, 0.12, 0.12), dark, 2.6, 0.7, 0.8);
  addB(Cy(0.028, 0.028, 2.0, 8), dark, 2.6, 1.0, 0, [Math.PI / 2, 0, 0]);
  // rear: the rear plate stowage, the spare wheel, shovels
  addB(B(0.1, 0.5, 0.9), dark, -2.76, 0.95, 0.0); addB(B(1.3, 0.04, 0.2), dark, -0.4, 1.55, -0.95, [0, 0, 0]); addB(B(0.8, 0.05, 0.12), dark, 0.2, 1.56, 0.97);

  // ---- running gear on each side: fenders, road wheels with tyres and hubs, sprocket, idler, return rollers, track runs with links
  const linkGeo = B(0.07, 0.025, 0.34), linkN = 62;
  for (const sz of [-1, 1]) {
    const zc = sz * 1.38;
    addB(B(5.2, 0.05, 0.62), hull, -0.05, 0.86, sz * 1.38);                                   // the fender
    addB(B(5.2, 0.025, 0.04), dark, -0.05, 0.835, sz * 1.69); addB(B(0.42, 0.14, 0.3), dark, -0.9, 0.95, sz * 1.38);   // its edge and a toolbox
    for (let i = 0; i < 8; i++) {                                                             // eight road wheels in a row
      const x = -1.9 + i * 0.55;
      addB(Cy(0.31, 0.31, 0.1, 18), rubber, x, 0.38, zc - sz * 0.0, [Math.PI / 2, 0, 0]); addB(Cy(0.2, 0.2, 0.12, 14), dark, x, 0.38, zc + sz * 0.01, [Math.PI / 2, 0, 0]);
      addB(Cy(0.05, 0.05, 0.14, 8), hull, x, 0.38, zc + sz * 0.02, [Math.PI / 2, 0, 0]);
    }
    for (const x of [2.4, -2.5]) { addB(Cy(0.3, 0.3, 0.2, 16), dark, x, 0.4, zc, [Math.PI / 2, 0, 0]); addB(Cy(0.14, 0.14, 0.24, 10), hull, x, 0.4, zc, [Math.PI / 2, 0, 0]); }   // sprocket and idler
    for (const x of [-1.2, 0.0, 1.0]) addB(Cy(0.09, 0.09, 0.16, 10), rubber, x, 0.68, zc, [Math.PI / 2, 0, 0]);   // return rollers
    // the track: the top and bottom runs are rows of links, with the leading and trailing arcs
    const links = new THREE.InstancedMesh(linkGeo, track, linkN * 2 + 32); links.castShadow = links.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
    let k = 0;
    for (let i = 0; i < linkN; i++) { const x = -2.5 + (i / (linkN - 1)) * 5.0; for (const y of [0.74, 0.075]) { p.set(x, y, zc); q.identity(); m4.compose(p, q, s); links.setMatrixAt(k++, m4); } }
    for (let i = 0; i < 16; i++) for (const [cx, sgn] of [[2.4, 1], [-2.5, -1]]) {   // the arcs round sprocket and idler
      const a = -Math.PI / 2 + (i / 15) * Math.PI * (sgn > 0 ? 1 : -1) * -1 + (sgn > 0 ? Math.PI : 0), r = 0.34;
      if (k >= links.count) break; p.set(cx + Math.cos(a) * r * sgn, 0.4 + Math.sin(a) * r, zc); e.set(0, 0, a + Math.PI / 2); q.setFromEuler(e); m4.compose(p, q, s); links.setMatrixAt(k++, m4);
    }
    links.instanceMatrix.needsUpdate = true; body.add(links);
  }

  // ---- turret: an extruded plan with chamfered corners, a roof, a rear bin, the gun and the cupola
  tur.position.set(TC[0], 0, TC[1]);
  put(tur, extrudePlan([[1.1, -0.5], [1.1, 0.5], [0.8, 0.9], [-0.85, 0.9], [-0.95, 0.55], [-0.95, -0.55], [-0.85, -0.9], [0.8, -0.9]].map(([x, z]) => [x - TC[0], z - TC[1]]), 0.64, 1.5, 0.012), turretMat, 0, 0, 0);
  addT(B(1.6, 0.04, 1.6), dark, 0.0, 2.16, 0);                                             // the roof plate line
  addT(B(0.6, 0.3, 0.9), turretMat, -1.1, 1.86, 0);                                        // the rear bulge
  addT(B(0.5, 0.42, 1.55), canvas, -1.32, 1.95, 0); addT(B(0.04, 0.4, 1.5), dark, -1.56, 1.95, 0);   // the stowage bin and its strap
  // the gun: a mantlet block, the barrel and its collar, the recoil sleeve and the co-axial machine gun
  addT(Cy(0.3, 0.3, 0.95, 18), dark, 1.2, 1.92, 0, [Math.PI / 2, 0, 0]); addT(B(0.2, 0.5, 0.95), dark, 1.15, 1.92, 0);
  addT(Cy(0.05, 0.05, 2.1, 12), dark, 2.3, 1.92, 0, [0, 0, Math.PI / 2]); addT(Cy(0.075, 0.075, 0.18, 12), dark, 3.35, 1.92, 0, [0, 0, Math.PI / 2]);
  addT(Cy(0.09, 0.09, 0.5, 12), dark, 1.5, 1.92, 0, [0, 0, Math.PI / 2]); addT(Cy(0.02, 0.02, 0.5, 8), dark, 1.45, 1.92, 0.2, [0, 0, Math.PI / 2]);
  // the cupola: a drum with five vision slits and a hatch cover
  addT(Cy(0.3, 0.32, 0.26, 16), turretMat, -0.35, 2.31, -0.35);
  for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4 + 3.1; addT(B(0.11, 0.05, 0.02), glass, -0.35 + Math.cos(a) * 0.315, 2.34, -0.35 + Math.sin(a) * 0.315, [0, -a + Math.PI / 2, 0]); }
  addT(Cy(0.27, 0.27, 0.035, 16), dark, -0.35, 2.46, -0.35); addT(B(0.04, 0.04, 0.4), dark, -0.35, 2.5, -0.35);
  addT(B(0.5, 0.05, 0.5), dark, 0.05, 2.18, 0.45); addT(B(0.04, 0.04, 0.5), dark, 0.05, 2.22, 0.45);   // the loader's hatch and its hinge
  for (const sz of [-1, 1]) { addT(B(0.2, 0.14, 0.04), dark, 0.0, 1.95, sz * 0.93); addT(B(0.08, 0.06, 0.02), glass, 0.45, 1.9, sz * 0.92); addT(B(0.04, 0.1, 0.02), glass, -0.4, 1.9, sz * 0.93); }   // side hatch and vision slits
  addT(Cy(0.012, 0.012, 1.6, 6), dark, -0.8, 2.9, 0.7);                                  // the aerial
  addT(B(0.4, 0.1, 0.4), dark, -0.5, 2.2, 0.4);                                            // the ventilator

  return () => { for (const m of mats) disposePaint(m); glass.dispose(); };
}
