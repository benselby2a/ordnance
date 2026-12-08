import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleDelta, wheelToDegrees, leverDrag } from './gesturemath.js';

test('angle deltas wrap across the seam', () => {
  assert.ok(Math.abs(angleDelta(3.0, -3.0) - (2 * Math.PI - 6.0)) < 1e-12);
  assert.ok(Math.abs(angleDelta(-3.0, 3.0) + (2 * Math.PI - 6.0)) < 1e-12);
  assert.equal(angleDelta(1, 1.5), 0.5);
});
test('one handwheel turn is 1/turnsPerDegree degrees', () => {
  assert.ok(Math.abs(wheelToDegrees(2 * Math.PI, 1.6) - 1 / 1.6) < 1e-12);
});
test('the lever opens on a long downward drag and closes on an upward one', () => {
  assert.deepEqual(leverDrag(20, false), { pos: 20 / 90, release: null });
  assert.equal(leverDrag(80, false).release, 'openBreech');
  assert.equal(leverDrag(-80, true).release, 'closeBreech');
  assert.equal(leverDrag(-10, true).release, null);
  assert.ok(Math.abs(leverDrag(-30, true).pos - (1 - 30 / 90)) < 1e-12);
  assert.equal(leverDrag(500, false).pos, 1);
});
