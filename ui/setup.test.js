import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutOf, targetFor, weatherFor, DEFAULT_TARGET } from './setup.js';
import { SCENARIOS } from './scenarios.js';

test('layout names', () => {
  assert.equal(layoutOf({ kind: 'plate', set: 'slopes' }), 'slopes'); assert.equal(layoutOf({ kind: 'truck' }), 'truck'); assert.equal(layoutOf({ kind: 'none' }), 'none');
  assert.equal(layoutOf({ kind: 'sandbags' }), 'sandbags');
});
test('scenario defaults sit over the standard target and day, and edits sit over them', () => {
  const soft = SCENARIOS.find((s) => s.id === 'soft');
  assert.equal(targetFor(soft).kind, 'truck'); assert.equal(targetFor(soft).rangeYd, 300); assert.equal(targetFor(soft).version, DEFAULT_TARGET.version);
  assert.equal(targetFor(soft, { rangeYd: 500 }).rangeYd, 500);
  assert.equal(weatherFor(SCENARIOS.find((s) => s.id === 'long')).windMph, 10); assert.equal(weatherFor(soft).windMph, 0);
});
