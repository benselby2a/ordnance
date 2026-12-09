// A box with its edges rounded by one bevel step: sharp 90 degree edges are the clearest sign of a primitive model, and a bevel
// catches a highlight. Same bounding box as BoxGeometry(w, h, d); the bevel radius r is clamped to a third of the smallest side.
import * as THREE from 'three';

export function rbox(w, h, d, r = 0.008) {
  r = Math.min(r, Math.min(w, h, d) / 3);
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), P = g.attributes.position, N = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2], inner = half.map((x) => x - r), v = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    // the grid stops at 1/4 and 1/2 of each half-extent; pull the quarter stops to the inner edge so the bevel has vertices to bend
    const a = [v.x, v.y, v.z].map((x, k) => { const t = Math.abs(x) / half[k]; return Math.sign(x) * (t > 0.99 ? half[k] : t > 0.49 ? inner[k] : t * 2 * inner[k]); });
    q.set(Math.max(-inner[0], Math.min(inner[0], a[0])), Math.max(-inner[1], Math.min(inner[1], a[1])), Math.max(-inner[2], Math.min(inner[2], a[2])));
    n.set(a[0] - q.x, a[1] - q.y, a[2] - q.z);
    if (n.lengthSq() > 1e-12) { n.normalize(); v.copy(q).addScaledVector(n, r); N.setXYZ(i, n.x, n.y, n.z); } else v.set(a[0], a[1], a[2]);
    P.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
