import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const ok = { mass: { v: 6.28, u: 'lb', src: 'S4', conf: 'B' } };

test('converts { v, u } to SI', () => {
  assert.ok(Math.abs(load(ok, 'test').mass - 6.28 * 0.45359237) < 1e-12);
});
test('throws on an unknown unit', () => {
  assert.throws(() => load({ mass: { v: 1, u: 'stone', src: 'S4', conf: 'B' } }, 'test'));
});
test('throws on a null value', () => {
  assert.throws(() => load({ mass: { v: null, u: 'lb', src: 'S4', conf: 'B' } }, 'test'));
});
test('throws on a source ID that is not in data/sources.js', () => {
  assert.throws(() => load({ mass: { v: 1, u: 'lb', src: 'S99', conf: 'B' } }, 'test'));
});
test('throws on an estimate in a required field', () => {
  assert.throws(() => load({ mass: { v: 1, u: 'lb', src: 'S4', conf: 'E' } }, 'test-required'));
});
