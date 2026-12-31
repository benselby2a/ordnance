import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offSight } from './sightarrow.js';

const eye = { fov: 10 * Math.PI / 180, W: 400, H: 800 };   // on a tall phone the circle takes in 4.6 of the 10 degrees upright
const at = (deg, up = 0, d = 500) => [d * Math.sin(deg * Math.PI / 180), up, d * Math.cos(deg * Math.PI / 180)];

test('no arrow while any target is in the picture', () => {
  assert.equal(offSight([], eye), null); assert.equal(offSight([at(0)], eye), null); assert.equal(offSight([at(30), at(2)], eye), null);
});
test('the arrow points the way to turn, to the target that is the nearest turn', () => {
  assert.ok(Math.abs(offSight([at(4)], eye) - Math.PI / 2) < 1e-9, 'right'); assert.ok(Math.abs(offSight([at(-4), at(20)], eye) + Math.PI / 2) < 1e-9, 'left');
  assert.ok(Math.abs(Math.abs(offSight([at(0, -60)], eye)) - Math.PI) < 1e-9, 'down'); const w = offSight([at(6, 50)], eye); assert.ok(w > 0 && w < Math.PI / 2, 'up and right');
  assert.equal(offSight([at(-170)], eye), -Math.PI / 2, 'behind: the shorter way round');
});
