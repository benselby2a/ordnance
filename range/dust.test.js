import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { windVector, strength, stepGrains, createDust } from './dust.js';

test('wind vector agrees with the muzzle smoke: a north wind blows toward -z... (z = -w cos a)', () => {
  const w = windVector(10, 0); assert.ok(Math.abs(w.x) < 1e-9 && Math.abs(w.z + 4.4704) < 1e-6);
  const e = windVector(10, 90); assert.ok(Math.abs(e.x - 4.4704) < 1e-6 && Math.abs(e.z) < 1e-6);
});
test('strength grows with the wind and is bounded', () => { assert.ok(strength(0) >= 0.35 && strength(100) <= 1.25 && strength(10) > strength(2)); });
test('grains drift with the wind and wrap inside the box', () => {
  const pos = new Float32Array([44, 1, 0, 0, 1, 0]), k = new Float32Array([1, 1]);
  const w = stepGrains(pos, k, 1, { x: 5, z: 0 }, 1, 0, 0, 45);
  assert.deepEqual(w, [0]); assert.ok(pos[0] < -35 && pos[0] > -46, 'wrapped to the far side'); assert.ok(Math.abs(pos[3] - 5) < 1e-6);
});
test('the dust always reports motion and stays near the camera', () => {
  const d = createDust(new THREE.Scene(), { groundAt: () => 0 }), cam = new THREE.Vector3(100, 2, -300);
  for (let i = 0; i < 30; i++) assert.equal(d.update(0.1, cam, { x: 3, z: -1 }, 0.8), true);
  const p = d.group.children[0].geometry.attributes.position; let far = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - cam.x) > 46 || Math.abs(p.getZ(i) - cam.z) > 46) far++;
  assert.ok(far < p.count * 0.5, 'most grains are inside the box round the camera, far=' + far);
  d.dispose();
});
