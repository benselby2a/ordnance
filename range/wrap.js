// Marks that lie on a vehicle's own skin: the model's triangles round a hit are cut to the outline of the mark, so it bends round corners,
// stops at the edge of the armour and never hangs in the air beside it. Each piece belongs to the part it lies on and goes where that part goes.
import * as THREE from 'three';

const FACING = 0.2;   // skin turned further than this (cosine) from the line of the mark takes none of it: it would only be smeared along it

/**
 * The skin round a point, in the mark's own frame (x, y across it, z out of the armour).
 * @param {THREE.Object3D} body  @param {THREE.Vector3} P where (world)  @param {THREE.Vector3} N out of the armour (world, unit)
 * @param {number} reach  how far from P to gather (m)
 * @returns {{frame: THREE.Matrix4, parts: {obj: THREE.Object3D, tris: number[]}[]}} tris: nine numbers a triangle
 */
export function gatherSkin(body, P, N, reach) {
  body.updateWorldMatrix(true, true);
  const frame = new THREE.Matrix4().compose(P, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N), new THREE.Vector3(1, 1, 1));
  const into = frame.clone().invert(), m = new THREE.Matrix4(), one = new THREE.Matrix4(), home = new THREE.Matrix4(), ball = new THREE.Sphere();
  const v = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), parts = [];
  // true if all three corners are beyond the same side of the slab h ± far
  const apart = (a, b, c, h, far) => (a > h + far && b > h + far && c > h + far) || (a < h - far && b < h - far && c < h - far);
  const shown = (o) => { for (let q = o; q && q !== body.parent; q = q.parent) if (!q.visible) return false; return true; };
  body.traverse((o) => {
    if (!o.isMesh || o.userData.decal || !o.geometry?.attributes.position || !shown(o)) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, tris = [];
    if (!g.boundingSphere) g.computeBoundingSphere();
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      m.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(k, one);
        if (Math.abs(one.determinant()) < 1e-12) continue;
        m.multiply(one);
      }
      m.premultiply(into); ball.copy(g.boundingSphere).applyMatrix4(m);
      if (ball.center.length() > ball.radius + reach) continue;
      // the point of the hit and the reach of the mark, in the part's own frame
      const flip = m.determinant() < 0 ? -1 : 1, near = home.copy(m).invert(), hx = near.elements[12], hy = near.elements[13], hz = near.elements[14], far = reach * 1.75 * near.getMaxScaleOnAxis();
      const A = pos.isInterleavedBufferAttribute || pos.normalized ? null : pos.array;
      for (let i = 0; i + 2 < n; i += 3) {
        if (A) {   // most of a vehicle is nowhere near: passed over on its raw numbers, so a hit does not hold up the frame
          const a = 3 * (idx ? idx.array[i] : i), b = 3 * (idx ? idx.array[i + 1] : i + 1), c = 3 * (idx ? idx.array[i + 2] : i + 2);
          if (apart(A[a], A[b], A[c], hx, far) || apart(A[a + 1], A[b + 1], A[c + 1], hy, far) || apart(A[a + 2], A[b + 2], A[c + 2], hz, far)) continue;
        }
        for (let c = 0; c < 3; c++) v[c].fromBufferAttribute(pos, idx ? idx.getX(i + c) : i + c).applyMatrix4(m);
        if (apart(v[0].x, v[1].x, v[2].x, 0, reach) || apart(v[0].y, v[1].y, v[2].y, 0, reach) || apart(v[0].z, v[1].z, v[2].z, 0, reach)) continue;
        e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0]));
        const l = e1.length();
        if (!(l > 0) || e1.z * flip / l < FACING) continue;
        for (const q of v) tris.push(q.x, q.y, q.z);
      }
    }
    if (tris.length) parts.push({ obj: o, tris });
  });
  return { frame, parts };
}

/** Keep the part of a polygon (points [x, y, z]) where axis `a` times `s` is at most `lim`. */
function clip(poly, a, s, lim) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = p[a] * s - lim, dq = q[a] * s - lim;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t)); }
  }
  return out;
}

/** Cut one part's skin to a w by h mark turned by `roll`, `depth` deep each way: {position, uv} in the part's own frame, or null if none of it is there. `lift`: how far off the skin. */
export function cutMark(skin, part, { w, h, roll = 0, depth = Math.min(0.5, Math.max(w, h) / 2), lift = 0.004 }) {
  const c = Math.cos(roll), s = Math.sin(roll), T = part.tris, V = new Float64Array(9), P = [], U = [], p = new THREE.Vector3(), home = part.obj.matrixWorld.clone().invert().multiply(skin.frame);
  for (let i = 0; i < T.length; i += 9) {
    let out = 0, inside = true;   // most triangles are wholly out or wholly in: only the ones across the outline are cut
    for (let k = 0; k < 3; k++) {
      const j = i + 3 * k, x = V[j - i] = T[j] * c + T[j + 1] * s, y = V[j - i + 1] = -T[j] * s + T[j + 1] * c, z = V[j - i + 2] = T[j + 2];
      const side = (x > w / 2 ? 1 : x < -w / 2 ? 2 : 0) | (y > h / 2 ? 4 : y < -h / 2 ? 8 : 0) | (z > depth ? 16 : z < -depth ? 32 : 0);
      out = k ? out & side : side; if (side) inside = false;
    }
    if (out) continue;
    let poly = [[V[0], V[1], V[2]], [V[3], V[4], V[5]], [V[6], V[7], V[8]]];
    if (!inside) for (const [a, lim] of [[0, w / 2], [1, h / 2], [2, depth]]) for (const sg of [1, -1]) if (poly.length) poly = clip(poly, a, sg, lim);
    for (let k = 1; k + 1 < poly.length; k++) for (const [x, y, z] of [poly[0], poly[k], poly[k + 1]]) {
      p.set(x * c - y * s, x * s + y * c, z + lift).applyMatrix4(home); P.push(p.x, p.y, p.z); U.push(x / w + 0.5, y / h + 0.5);
    }
  }
  return P.length ? { position: P, uv: U } : null;
}
