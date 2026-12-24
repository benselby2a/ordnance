import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTerrain } from './terrain.js';

test('the ground mesh faces up, and a ray from above hits it at groundAt', () => {
  const t = buildTerrain(new THREE.Scene()), mesh = t.mesh.children[0]; mesh.material.side = THREE.FrontSide;
  const n = mesh.geometry.attributes.normal;
  for (let i = 0; i < n.count; i += 97) assert.ok(n.getY(i) > 0, 'normal ' + i);
  for (const [x, z] of [[10, -1000], [-120, -400], [30, -2600]]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh);
    assert.equal(hit.length, 1, `hit at ${x},${z}`);
    assert.ok(Math.abs(hit[0].point.y - t.groundAt(x, z)) < 0.05);
  }
});
test('the plain beyond the range never lies over the range, and leaves no gap at its edge', () => {
  for (const style of ['dunes', 'terraces', 'bocage', 'shore']) {
    const t = buildTerrain(new THREE.Scene(), { style }), plain = t.mesh.children[1];
    const on = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0)).intersectObject(plain).length > 0;
    for (let x = -471; x <= 480; x += 95) for (let z = -3301; z <= 300; z += 211) assert.ok(!on(x, z), `${style}: the plain lies over the range at ${x},${z}`);
    for (const [x, z] of [[-495, -900], [495.5, -900], [3, 345], [3, -3390], [-520, -900], [700, 40], [3, 900], [-6000, -15000]]) assert.ok(on(x, z), `${style}: a gap at ${x},${z}`);
    const { xs, zs, h } = t.grid, W = xs.length;   // where the two overlap, the range is level, just above the plain
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < W; i++) if (Math.abs(xs[i]) > 485 || zs[j] > 325 || zs[j] < -3345) assert.ok(Math.abs(h[j * W + i]) < 1e-6, `${style}: not level at ${xs[i]},${zs[j]}`);
  }
});
