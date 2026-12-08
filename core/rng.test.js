import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stream } from './rng.js';

const TODO = { todo: 'task 1.B2' };
const draw = (s, n) => Array.from({ length: n }, s);

test('same seed and name give the same sequence', TODO, () => {
  assert.deepEqual(draw(stream(42, 'misfire'), 5), draw(stream(42, 'misfire'), 5));
});
test('different names are independent sequences', TODO, () => {
  assert.notDeepEqual(draw(stream(42, 'misfire'), 5), draw(stream(42, 'jump'), 5));
});
test('draws lie in [0, 1)', TODO, () => {
  for (const x of draw(stream(7, 'x'), 1000)) assert.ok(x >= 0 && x < 1);
});
test('the first five draws of seed 42 / "misfire" match the recorded values', TODO, () => {
  // The implementing task records these from mulberry32 (Tommy Ettinger's
  // reference implementation) and writes them in rng.golden.js; never from this code.
  assert.fail('golden values not recorded yet');
});
