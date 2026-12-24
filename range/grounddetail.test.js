import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shelter, blockDust, GROUND } from './grounddetail.js';

test('blowing dust stops behind a vehicle and only there', () => {
  const tank = { x: 10, z: -50, fx: 1, fz: 0, l: 2.75, w: 1.45, h: 2.2 }, at = (x, z, wx = 0, wz = -1) => shelter(tank, x, z, wx, wz);   // side on to a wind blowing downrange (-z)
  assert.equal(at(10, -52), 1, 'right behind it: calm'); assert.equal(at(12, -53), 1, 'and along its whole length');
  assert.equal(at(10, -47), 0, 'the windward side still blows'); assert.equal(at(15, -52), 0, 'beside it the dust runs past');
  assert.ok(at(10, -58) > at(10, -62) && at(10, -70) === 0, 'and closes in again downwind');
  assert.equal(at(10, -52, 0, 1), 0, 'the wind turns and so does the shelter'); assert.ok(at(12.4, -60) < 0.2, 'the calm narrows');
});
test('empty places in the list shelter nothing', () => {
  blockDust([{ x: 1, z: 2, fx: 1, fz: 0, l: 3, w: 1, h: 2 }]);
  assert.equal(GROUND.block.value[0].z, 3);
  assert.equal(GROUND.block.value[1].z, 0);
});
