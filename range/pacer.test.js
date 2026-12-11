import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePacer } from './pacer.js';

test('the whole flight takes the target time, whatever the real flight time', () => {
  for (const tof of [0.12, 0.5, 1.5, 4]) {
    const p = makePacer(tof, 6); let e = 0, t = 0;
    while (e < tof && t < 100) { e += p.k(e) * 0.001; t += 0.001; }
    assert.ok(Math.abs(t - 6) < 0.25, `tof ${tof}: ${t.toFixed(2)} s`);
  }
});

test('slow at the gun, fast in the middle, slow at the target', () => {
  const p = makePacer(1.5, 6);
  assert.ok(p.k(0) < p.k(0.6) * 0.1 && p.k(1.499) < p.k(0.6) * 0.3);
});

test('left() counts the real seconds to go: about the whole time at the start, nothing at the end', () => {
  const p = makePacer(1.2, 6);
  assert.ok(Math.abs(p.left(0) - 6) < 0.3 && p.left(1.2) < 0.01 && p.left(0.6) < p.left(0.3));
});
