// The desert range ground. STUB (flat) until task 1.L2 replaces it; the interface stays.
// Render frame (docs/conventions.md): x right, y up, -z downrange, origin on the ground at the firing point.
import * as THREE from 'three';
import { makeLitMaterial } from '../render/materials.js';

/**
 * @param {THREE.Scene} scene
 * @param {{seed?: number}} [opts]
 * @returns {{ groundAt: (x:number, z:number) => number, mesh: THREE.Object3D, dispose: () => void }}
 *   groundAt: ground height (m) at render-frame x, z, for any point, flat beyond the generated edge.
 */
export function buildTerrain(scene, opts = {}) {
  const mat = makeLitMaterial({ color: 0xc9a77a, roughness: 0.95 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { groundAt: () => 0, mesh, dispose() { mesh.geometry.dispose(); mat.dispose(); scene.remove(mesh); } };
}
