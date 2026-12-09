import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBore, scaledOdds, LEVELS } from './realism.js';

test('levels scale the failure odds', () => {
  const base = { misfire: 0.004, hangfire: 0.002 };
  assert.deepEqual(scaledOdds(base, 'recruit'), { misfire: 0, hangfire: 0 });
  assert.deepEqual(scaledOdds(base, 'gunner'), base);
  assert.equal(scaledOdds(base, 'expert').misfire, 0.012);
  assert.equal(LEVELS.expert.hints, false);
});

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
