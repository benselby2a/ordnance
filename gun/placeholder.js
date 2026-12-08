// Placeholder gun (task 1.C5): boxes and cylinders in the right places, so aiming and firing can be
// tried before the real model (Phase 2). Render frame: the barrel points down -z. The trunnion is at
// the group origin; setAim pitches the barrel about it and turns the whole piece for traverse.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';

const BARREL_LEN = 2.6;   // m, trunnion to muzzle (placeholder)

/** @returns {{group: THREE.Group, setAim:(elevRad:number, travRad:number)=>void, muzzle:(out?:THREE.Vector3)=>THREE.Vector3, dispose:()=>void}} */
export function buildGun(scene, trunnion, groundAt) {
  const root = new THREE.Group();
  root.position.set(trunnion.x, 0, trunnion.z);
  const yaw = new THREE.Group(); root.add(yaw);
  const carriage = new THREE.Group(); yaw.add(carriage);           // y = ground
  const cradle = new THREE.Group(); cradle.position.y = trunnion.y; yaw.add(cradle);   // pitches

  const own = [];
  const mat = (c, p = {}) => { const m = makeLitMaterial({ color: c, roughness: 0.65, metalness: 0.25, ...p }); own.push(m); return m; };
  const geo = (g) => { own.push(g); return g; };
  const green = mat(new THREE.Color(0.20, 0.24, 0.15)), dark = mat(new THREE.Color(0.08, 0.08, 0.07));
  const add = (parent, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // barrel and breech along -z
  const barrel = add(cradle, geo(new THREE.CylinderGeometry(0.045, 0.06, BARREL_LEN, 16)), dark, 0, 0, -BARREL_LEN / 2 + 0.2);
  barrel.rotation.x = Math.PI / 2;
  const breech = add(cradle, geo(new THREE.BoxGeometry(0.2, 0.22, 0.4)), dark, 0, 0, 0.3);
  add(cradle, geo(new THREE.BoxGeometry(0.34, 0.18, 0.3)), green, 0, -0.18, -0.1);   // recoil cylinder housing
  // shield: a flat plate in front of the gun, above the trunnion
  add(yaw, geo(new THREE.BoxGeometry(1.3, 0.6, 0.025)), green, 0, trunnion.y + 0.25, -0.38);
  // axle, wheels, trail legs
  const axle = add(carriage, geo(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8)), dark, 0, 0.38, 0.1); axle.rotation.z = Math.PI / 2;
  for (const sx of [-0.8, 0.8]) {
    const w = add(carriage, geo(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20)), dark, sx, 0.38, 0.1); w.rotation.z = Math.PI / 2;
  }
  for (const sx of [-0.45, 0.45]) {
    const leg = add(carriage, geo(new THREE.BoxGeometry(0.08, 0.1, 2.6)), green, sx, 0.2, 1.5);
    leg.rotation.y = sx > 0 ? -0.18 : 0.18;
  }
  scene.add(root);

  const tmp = new THREE.Vector3();
  return {
    group: root,
    setAim(elev, trav) { cradle.rotation.x = elev; yaw.rotation.y = -trav; },
    /** Muzzle position in the render frame (the tracer starts here). */
    muzzle(out = new THREE.Vector3()) {
      out.set(0, 0, -(BARREL_LEN - 0.2)); cradle.localToWorld(out); return out;
    },
    dispose() { scene.remove(root); own.forEach((o) => o.dispose()); },
  };
}
