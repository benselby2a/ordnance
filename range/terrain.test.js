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
