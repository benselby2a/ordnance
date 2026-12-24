import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLurch } from './lurch.js';

test('a hit shoves the vehicle away along the shot, then it settles back and stops', () => {
  const l = createLurch(); l.kick(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -50), 1);
  let peak = 0, t = 0; while (l.update(0.016) && t < 10) { t += 0.016; peak = Math.max(peak, l.state.x); }
  assert.ok(peak > 0.15 && peak < 1, `peak shove ${peak}`); assert.ok(t < 5, `settles in ${t}`);
  assert.ok(Math.abs(l.state.x) < 0.01); assert.ok(l.matrix.equals(new THREE.Matrix4()));
});
test('the shove is along the shot direction, and a bigger blow moves it more', () => {
  const run = (p) => {
    const l = createLurch();
    l.kick(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -50), p);
    l.update(0.1);
    const v = new THREE.Vector3(0, 0, -50).applyMatrix4(l.matrix);
    return v.z + 50;
  };
  assert.ok(run(1) < -0.05, 'moves downrange (-z)'); assert.ok(Math.abs(run(2)) > Math.abs(run(0.5)));
});
