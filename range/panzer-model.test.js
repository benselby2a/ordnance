import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { trackPath } from './panzer-model.js';
import { makeBaker } from './bake.js';

test('the track path wraps its circles, closes on itself and has evenly spaced links', () => {
  const { points, length } = trackPath([[2, 0.7, 0.37], [-2.25, 0.8, 0.41], [1.25, 0.33, 0.3], [-1.55, 0.33, 0.3]], 0.105);
  assert.ok(length > 10 && length < 14, `perimeter ${length}`);
  assert.ok(Math.abs(points.length - length / 0.105) < 1);
  let worst = 0;
  for (let i = 0; i < points.length; i++) { const a = points[i], b = points[(i + 1) % points.length]; worst = Math.max(worst, Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - length / points.length)); }
  assert.ok(worst < 0.02, 'links are evenly spaced, including the one that closes the loop: ' + worst);
  const ys = points.map((p) => p.y), xs = points.map((p) => p.x);
  assert.ok(Math.min(...ys) < 0.05 && Math.min(...ys) > -0.02, 'the lower run is at the ground');
  assert.ok(Math.max(...xs) > 2.3 && Math.min(...xs) < -2.5, 'it reaches round the sprocket and the idler');
});

test('the baker merges everything of one material into one mesh and keeps the triangles', () => {
  const parent = new THREE.Group(), bk = makeBaker(parent, 'x'), m1 = new THREE.MeshBasicMaterial(), m2 = new THREE.MeshBasicMaterial();
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  for (let i = 0; i < 50; i++) bk.put(m1, box, i, 0, 0, 0, 0, 0.1 * i);
  for (let i = 0; i < 20; i++) bk.put(m2, cyl, 0, i, 0);
  const r = bk.flush();
  assert.equal(parent.children.length, 2); assert.equal(r.meshes.length, 2);
  assert.equal(r.triangles, 50 * 12 + 20 * (8 * 4));
  const first = parent.children[0], bb = new THREE.Box3().setFromObject(first);
  assert.ok(bb.max.x > 48 && bb.min.x < 0.1, 'the positions were applied');
});
