import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newAim, stepAim, toRad, toMinutes, LIMITS } from './aim.js';

test('steps are whole minutes and clamp at the limits', () => {
  let a = newAim();
  a = stepAim(a, 'elev', 10); a = stepAim(a, 'elev', 1);
  assert.equal(a.elev, 11);
  assert.equal(stepAim(a, 'elev', 1e6).elev, LIMITS.elevMax);
  assert.equal(stepAim(a, 'trav', -1e6).trav, LIMITS.travMin);
  assert.throws(() => stepAim(a, 'roll', 1));
});
test('sixty minutes is one degree', () => {
  assert.ok(Math.abs(toRad(60) - Math.PI / 180) < 1e-15);
  assert.ok(Math.abs(toMinutes(toRad(37)) - 37) < 1e-12);
});
