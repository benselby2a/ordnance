import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLurch } from './lurch.js';

const blow = (l, p = 1) => l.kick(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -50), p), where = (l) => -50 - new THREE.Vector3(0, 0, -50).applyMatrix4(l.matrix).z;
test('a hit knocks the vehicle back along the shot and it stays there: it never comes forward again and never rocks past level', () => {
  for (const p of [0.3, 1, 2.5]) {
    const l = createLurch(); blow(l, p);
    let t = 0, last = 0, rock = 0; while (l.update(0.016) && t < 10) { t += 0.016; assert.ok(l.state.x >= last, 'it came forward again'); last = l.state.x; rock = Math.max(rock, l.state.th); assert.ok(l.state.th > -0.0005 && l.state.q > -0.0005, 'it bounced'); }
    assert.ok(t < 3, `settles in ${t}`); assert.ok(rock > 0.01 && rock < 0.15, `rocks ${rock}`);
    assert.ok(where(l) > 0.1 * p && where(l) < 0.2 * p, `ends ${where(l)} m back`); assert.equal(l.state.th, 0);
  }
});
test('each blow starts from where the last one left it, never more than a short way in all, and a reset puts it back', () => {
  const l = createLurch(); let was = 0;
  for (let i = 0; i < 12; i++) { blow(l, 1); for (let k = 0; k < (i % 2 ? 4 : 200); k++) l.update(0.016); assert.ok(where(l) >= was - 0.02, 'it jumped'); was = where(l); }
  assert.ok(was > 0.3 && was < 0.75, `after twelve blows ${was}`); l.reset(); assert.ok(l.matrix.equals(new THREE.Matrix4()));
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
