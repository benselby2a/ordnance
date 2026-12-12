import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENVIRONMENTS, environmentById } from './index.js';

test('every environment has the fields the scene needs', () => {
  for (const [id, e] of Object.entries(ENVIRONMENTS)) {
    assert.equal(e.id, id);
    assert.ok(Number.isInteger(e.seed) && e.scatter.length >= 1 && e.backdrop && e.trees && e.clouds && e.ground.base.length === 3, id);
  }
});

test('an unknown id falls back to the desert', () => { assert.equal(environmentById('nope').id, 'desert'); assert.equal(environmentById().id, 'desert'); });
