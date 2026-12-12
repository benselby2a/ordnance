import { test } from 'node:test';
import assert from 'node:assert/strict';
import { num, smooth, halton, mulberry32 } from './params.js';

test('num returns the default when there is no query parameter', () => {
  assert.equal(num('definitely-not-set', 7.5), 7.5);
});
test('smooth is 0 below, 1 above and 0.5 in the middle', () => {
  assert.equal(smooth(0, 1, -1), 0);
  assert.equal(smooth(0, 1, 2), 1);
  assert.equal(smooth(0, 1, 0.5), 0.5);
});
test('halton base 2 gives 1/2, 1/4, 3/4, 1/8', () => {
  assert.deepEqual([1, 2, 3, 4].map((i) => halton(i, 2)), [0.5, 0.25, 0.75, 0.125]);
});
test('mulberry32 is repeatable and in [0, 1)', () => {
  const a = mulberry32(5), b = mulberry32(5);
  for (let i = 0; i < 100; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

import { QUALITY, qualityName } from './params.js';
test('quality presets: high is the engine default, lower ones turn costly effects down, and Node (no localStorage) gets high', () => {
  assert.ok(QUALITY.low.accum < QUALITY.medium.accum && QUALITY.low.ao === 0 && QUALITY.high.dprMax === 2);
  assert.equal(qualityName(), 'high');
  assert.ok(QUALITY.saver.accum <= QUALITY.low.accum && QUALITY.saver.ambientfps < 12 && QUALITY.saver.dprMax === 1, 'battery saver draws least');
});
