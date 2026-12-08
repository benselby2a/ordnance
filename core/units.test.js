import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSI, fromSI, deg, toDeg } from './units.js';
import { EXACT } from './units.golden.js';

const TODO = { todo: 'task 1.B1' };

test('every exact factor converts to SI', TODO, () => {
  for (const { unit, factor } of EXACT) assert.equal(toSI(1, unit), factor, unit);
});
test('every conversion round-trips', TODO, () => {
  for (const { unit } of EXACT) assert.ok(Math.abs(fromSI(toSI(123.456, unit), unit) - 123.456) < 1e-12, unit);
});
test('an unknown unit throws', TODO, () => {
  assert.throws(() => toSI(1, 'furlong-ish'));
});
test('degrees and radians', TODO, () => {
  assert.ok(Math.abs(deg(180) - Math.PI) < 1e-15);
  assert.ok(Math.abs(toDeg(Math.PI / 2) - 90) < 1e-13);
});
