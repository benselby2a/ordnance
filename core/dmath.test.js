import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from './dmath.js';

const TODO = { todo: 'task 1.L3' };
const near = (a, b, rel = 1e-15) => Math.abs(a - b) <= rel * Math.max(1, Math.abs(b));

test('agree with the engine to within 1e-15 on a grid', TODO, () => {
  for (let x = -6; x <= 6; x += 0.37) {
    assert.ok(near(d.sin(x), Math.sin(x)), `sin ${x}`);
    assert.ok(near(d.cos(x), Math.cos(x)), `cos ${x}`);
    assert.ok(near(d.exp(x), Math.exp(x)), `exp ${x}`);
    assert.ok(near(d.atan(x), Math.atan(x)), `atan ${x}`);
  }
  for (let x = 0.01; x < 50; x *= 1.7) {
    assert.ok(near(d.log(x), Math.log(x)), `log ${x}`);
    assert.ok(near(d.pow(x, 0.75), Math.pow(x, 0.75)), `pow ${x}`);
  }
});
test('bit patterns match the recorded fdlibm results', TODO, () => {
  // Task 1.L3 records, in dmath.golden.js, the bit patterns of fdlibm's results
  // for a fixed list of inputs, so the same test passes in Chrome and Safari.
  assert.fail('bit patterns not recorded yet');
});
