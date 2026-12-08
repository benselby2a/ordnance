import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firetable, shoot, solveElevation } from './firetable.mjs';
import { PLACEHOLDER_ROUND } from '../sim/defaults.js';

test('the solved elevation lands within a metre of the range, and rises with range', () => {
  const rows = firetable(PLACEHOLDER_ROUND, [450, 900]);
  rows.forEach((r) => assert.ok(Math.abs(shoot(PLACEHOLDER_ROUND, r.elevMin * Math.PI / 10800).range - r.rangeM) < 1));
  assert.ok(rows[1].elevMin > rows[0].elevMin && rows[1].time > rows[0].time && rows[1].speed < rows[0].speed);
});
test('a range beyond the gun limit gives NaN', () => { assert.ok(Number.isNaN(solveElevation(PLACEHOLDER_ROUND, 1e6))); });
