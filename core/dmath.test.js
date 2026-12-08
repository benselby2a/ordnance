import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from './dmath.js';
import { BITS } from './dmath.golden.js';

const bits = (x) => new BigUint64Array(new Float64Array([x]).buffer)[0].toString(16).padStart(16, '0');
const ulps = (a, b) => {
  const u = new BigInt64Array(new Float64Array([a, b]).buffer);
  return Number(u[0] > u[1] ? u[0] - u[1] : u[1] - u[0]);
};

test('sin, cos, atan, exp and log are within 2 ulp of the engine', () => {
  for (let x = -300; x <= 300; x += 0.0731) {
    assert.ok(ulps(d.sin(x), Math.sin(x)) <= 2, `sin ${x}`);
    assert.ok(ulps(d.cos(x), Math.cos(x)) <= 2, `cos ${x}`);
    assert.ok(ulps(d.atan(x / 7), Math.atan(x / 7)) <= 2, `atan ${x}`);
  }
  for (let x = -700; x <= 700; x += 0.31) assert.ok(ulps(d.exp(x), Math.exp(x)) <= 2, `exp ${x}`);
  for (let x = 1e-300; x < 1e300; x *= 1.37) assert.ok(ulps(d.log(x), Math.log(x)) <= 2, `log ${x}`);
});

test('pow agrees with the engine to 1e-14 relative for the exponents the sim uses', () => {
  for (let x = 0.01; x < 60; x *= 1.07) {
    for (const y of [0.75, 0.7, -1.5, 2.5, 5.25593]) {
      assert.ok(Math.abs(d.pow(x, y) / Math.pow(x, y) - 1) < 1e-14, `pow ${x} ${y}`);
    }
  }
  assert.equal(d.pow(-2, 3), -8);
  assert.equal(d.pow(5, 0), 1);
});

test('atan2 handles every quadrant and signed zeros', () => {
  for (const [y, x] of [[1, 1], [1, -1], [-1, -1], [-1, 1], [0, -1], [-0, -1], [3, 0], [-3, 0], [0, 0], [-0, -0]]) {
    assert.equal(Object.is(d.atan2(y, x), Math.atan2(y, x)) || ulps(d.atan2(y, x), Math.atan2(y, x)) <= 1, true, `${y},${x}`);
  }
});

test('results match the recorded bit patterns exactly (same on every browser)', () => {
  for (const [k, rows] of Object.entries(BITS)) {
    for (const row of rows) {
      const args = row.slice(0, -1);
      assert.equal(bits(d[k](...args)), row.at(-1), `${k}(${args})`);
    }
  }
});

test('arguments beyond the reduction range throw instead of losing accuracy', () => {
  assert.throws(() => d.sin(1e6), RangeError);
});
