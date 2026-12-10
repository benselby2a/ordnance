// Bakes many small primitives into few meshes: put() records a primitive with its position, rotation and scale; flush() merges everything
// recorded for the same material into ONE mesh under the parent. Thousands of triangles of detail cost a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** @param {THREE.Object3D} parent  @param {string} [name] prefix for the merged meshes */
export function makeBaker(parent, name = 'baked') {
  const lists = new Map(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const slot = (mat) => { let L = lists.get(mat.uuid); if (!L) { L = { mat, gs: [] }; lists.set(mat.uuid, L); } return L; };
  return {
    /** Record primitive g (any geometry, shared or not: it is copied) with Euler XYZ rotation (radians). */
    put(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      q.setFromEuler(e.set(rx, ry, rz)); m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
      const g2 = g.index ? g.toNonIndexed() : g.clone(); g2.applyMatrix4(m4); slot(mat).gs.push(g2);
    },
    /** Record a geometry that is already where it should be (it is copied, not moved). */
    raw(mat, g) { slot(mat).gs.push(g.index ? g.toNonIndexed() : g.clone()); },
    /** Merge and add the meshes; returns {meshes, triangles, geometries} (geometries are the new ones, for disposal). */
    flush({ cast = true } = {}) {
      const out = { meshes: [], triangles: 0, geometries: [] };
      for (const L of lists.values()) {
        for (const g of L.gs) { g.deleteAttribute?.('uv1'); }
        const g = mergeGeometries(L.gs, false); L.gs.forEach((x) => x.dispose());
        if (!g) continue;
        const m = new THREE.Mesh(g, L.mat); m.castShadow = cast; m.receiveShadow = true; m.name = name; parent.add(m);
        out.meshes.push(m); out.geometries.push(g); out.triangles += g.attributes.position.count / 3;
      }
      lists.clear(); return out;
    },
  };
}
