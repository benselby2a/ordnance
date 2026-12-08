import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airAt, windAt } from './atmosphere.js';
import { ISA, ISA_TOLERANCE } from './atmosphere.golden.js';

const TODO = { todo: 'task 1.B4' };
const std = { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };

test('matches the ICAO table within 0.05%', TODO, () => {
  for (const row of ISA) {
    const air = airAt(row.h, std);
    for (const k of ['T', 'p', 'rho', 'a']) assert.ok(Math.abs(air[k] / row[k] - 1) < ISA_TOLERANCE, `${k} at ${row.h} m`);
  }
});
test('wind equals the input at the reference height, grows with height, is zero for zero wind', TODO, () => {
  const c = { ...std, wind: { speed: 5, direction: 0 } };
  const at = (h) => Math.hypot(...windAt(h, c));
  assert.ok(Math.abs(at(2) - 5) < 1e-12);
  assert.ok(at(20) > at(2));
  assert.equal(Math.hypot(...windAt(10, std)), 0);
});
