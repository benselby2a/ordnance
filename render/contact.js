// Contact shadows: a soft dark blob on the ground where an object touches it. The sun's shadow map is too coarse to ground small
// parts (a tyre, a trail spade, a crate), so they seem to float; a faint blob under each fixes that for almost nothing.
import * as THREE from 'three';

let shared = null;
function blobTexture() {
  if (shared || typeof document === 'undefined') return shared;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); shared = new THREE.CanvasTexture(c); return shared;
}
let mat = null;
/** A blob w by d metres centred at (x, y, z) on the ground, rotated by yaw; add it to any parent. */
export function contactBlob(w, d, x, y, z, yaw = 0, opacity = 0.55) {
  const tex = blobTexture(); if (!tex) return new THREE.Object3D();
  mat = mat || new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat.clone()); m.material.opacity = opacity; m.material.map = tex;
  m.rotation.set(-Math.PI / 2, 0, yaw); m.position.set(x, y + 0.01, z); m.renderOrder = 1; return m;
}
