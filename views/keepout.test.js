import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestAllowed, gunOutline, nearClear } from './keepout.js';

const C = [0, 0.85, 0.3];
const dirTo = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];

test('the eye stays clear of every point of the gun from every side, at any aim, and the limit changes smoothly', () => {
  for (const swing of [0, 0.7, -0.7]) for (const e of [-0.08, 0.26]) {
    const L = 2, m = { x: L * Math.cos(e) * Math.sin(-swing), y: 0.9 + L * Math.sin(e), z: -L * Math.cos(e) * Math.cos(swing) }, P = gunOutline(0, 0, m, swing);
    const line = Array.from({ length: 21 }, (_, i) => [m.x * i / 20, 0.9 + (m.y - 0.9) * i / 20, m.z * i / 20]);   // along the barrel
    for (const el of [-0.1, 0.1, 0.4, 0.8, 1.4]) {
      let prev = null;
      for (let a = 0; a <= 360; a += 2) {
        const d = dirTo(a * Math.PI / 180, el), r = nearestAllowed(C, d, P, 0.6), eye = C.map((c, i) => c + d[i] * r);
        for (const p of [...P, ...line]) assert.ok(Math.hypot(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]) >= 0.55, `too close at ${a} deg, el ${el}`);
        assert.ok(r < 4.6, 'the limit is not needlessly far: ' + r);
        if (prev !== null) assert.ok(Math.abs(r - prev) < 0.35, `jump at ${a}: ${prev} to ${r}`); prev = r;
      }
    }
  }
});
test('from above and behind you can still get a close look at the breech', () => { assert.ok(nearestAllowed(C, dirTo(0, 0.7), gunOutline(0, 0, { x: 0, y: 0.9, z: -2 }), 0.6) < 2.2); });

test('the clipping distance shortens when the camera is low, so the picture never shows under the ground', () => {
  const eye = (y, tan, aspect = 0.5) => ({ pos: [0, y, 0], right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1], tan, aspect }), flat = () => 0, tan = Math.tan(35 * Math.PI / 180);
  assert.equal(nearClear(eye(2, tan), flat, 1, 0.3), 1, 'high up: as far as it may be');
  const n = nearClear(eye(0.45, tan), flat, 1, 0.3); assert.ok(n < 1 && n >= 0.3 && 0.45 - n * tan > 0, `low, on a tall screen: ${n}`);
  assert.ok(nearClear(eye(0.8, tan), (x, z) => -z * 0.4, 1, 0.3) < 1, 'ground that rises ahead counts');
});
