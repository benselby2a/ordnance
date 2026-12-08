import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionsFromForm, DEFAULT_FORM } from './conditions.js';
import { standardConditions } from '../sim/defaults.js';

test('the default form is the standard day', () => {
  const c = conditionsFromForm(DEFAULT_FORM), s = standardConditions();
  assert.ok(Math.abs(c.groundTemp - s.groundTemp) < 1e-9); assert.ok(Math.abs(c.groundPressure - s.groundPressure) < 1e-6);
  assert.equal(c.wind.speed, 0); assert.equal(c.humidity, 0);
});
test('units convert and inputs are clamped', () => {
  const c = conditionsFromForm({ ...DEFAULT_FORM, windMph: 10, windDeg: 90, tempC: 99, humidityPct: 50 });
  assert.ok(Math.abs(c.wind.speed - 4.4704) < 1e-9); assert.ok(Math.abs(c.wind.direction - Math.PI / 2) < 1e-12);
  assert.equal(c.groundTemp, 50 + 273.15); assert.equal(c.humidity, 0.5);
  assert.equal(conditionsFromForm({ ...DEFAULT_FORM, tempC: NaN }).groundTemp, -30 + 273.15);
});
