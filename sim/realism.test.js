import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBore } from './realism.js';

test('shots heat the barrel, which cools with time; wear counts full charges', () => {
  const b = createBore();
  b.shot(0); b.shot(10); b.shot(20);
  assert.ok(b.heat > 20 && b.heat < 27);
  const h = b.heat; b.advance(320);
  assert.ok(b.heat < h * 0.4 && b.heat > h * 0.3, `${b.heat}`);
  assert.equal(b.efc, 3);
  assert.ok(Math.abs(b.extraVc() - 6e-8) < 1e-15);
  assert.equal(createBore().chargeExcess(), 0);
});
