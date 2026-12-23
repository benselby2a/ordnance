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

test('drift is measured across the aim line, not along z', () => {
  const tr = 40 * Math.PI / 180, R = 1000;
  const at = (side) => ({ rangeFlat: R, timeOfFlight: 1, speed: 300, angle: 0.05, pos: { x: R * Math.cos(tr) + side * -Math.sin(tr), y: 0, z: R * Math.sin(tr) + side * Math.cos(tr) } });
  assert.equal(rows(at(0), { elevation: 0, traverse: tr }, true)[5][1], 'R 0.00 m');
  assert.equal(rows(at(100), { elevation: 0, traverse: tr }, true)[5][1], 'R 100.00 m');
});

test('the dead are a number, not a list of names', () => {
  const effect = (effects) => rows(impact, { elevation: 0, traverse: 0, armour: { outcome: 'burst', tank: { area: 'hull side', effects, status: 'Burning' } } }, false).find(([k]) => k === 'Effect')[1];
  assert.equal(effect(['driver killed', 'co-driver killed', 'engine disabled', 'passenger 1 killed', 'blown apart']), '3 crew killed, engine disabled, blown apart');
  assert.equal(effect(['man 1 killed', 'man 3 killed']), '2 men killed');
  assert.equal(effect(['track broken']), 'track broken');
});
