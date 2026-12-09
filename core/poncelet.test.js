import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ponceletDepth, ponceletResidual, ponceletLimit } from './poncelet.js';

const T = { rho: 1800, rt: 25e6, k: 1 }, m = 2.86, A = Math.PI * 0.0285 ** 2 / 1;

test('depth grows with speed and shrinks with a stronger target', () => {
  assert.ok(ponceletDepth(m, A, 800, T) > ponceletDepth(m, A, 400, T));
  assert.ok(ponceletDepth(m, A, 800, { ...T, rt: 100e6 }) < ponceletDepth(m, A, 800, T));
});

test('the limit speed for the depth it reaches is the impact speed, and residual speed is zero just below it', () => {
  const x = ponceletDepth(m, A, 600, T);
  assert.ok(Math.abs(ponceletLimit(m, A, x, T) - 600) < 1e-6);
  assert.equal(ponceletResidual(m, A, 600, x * 1.01, T), 0);
  assert.ok(ponceletResidual(m, A, 600, x * 0.5, T) > 0);
  assert.ok(ponceletResidual(m, A, 600, 0, T) > 599.999);
});
