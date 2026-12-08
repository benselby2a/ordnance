import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rows } from './numbers.js';

const impact = { rangeFlat: 914.4, timeOfFlight: 1.5, speed: 304.8, angle: 0.05, pos: { x: 914.4, y: -0.9, z: 0 } };
test('rows are placeholders before a shot', () => { assert.ok(rows(null, null, false).every(([, v]) => v === '--')); });
test('period and metric rows from an impact', () => {
  const p = rows(impact, null, false), m = rows(impact, null, true);
  assert.deepEqual(p[0], ['Range', '1,000 yd']);
  assert.deepEqual(m[0], ['Range', '914 m']);
  assert.deepEqual(p[3], ['Remaining velocity', '1,000 ft/s']);
});
test('drop is measured from the line of departure', () => {
  const r = rows(impact, { elevation: 0.01 }, true);
  assert.equal(r[2][1], `${(914.4 * Math.tan(0.01) + 0.9).toFixed(2)} m`);
});
