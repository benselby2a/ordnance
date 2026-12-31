import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepAll } from './keepmodels.js';

const models = { 'models/a.glb': '1', 'models/b.glb': '2', 'models/c.glb': '3' }, wait = async () => {}, list = async () => models;

test('it downloads only what is not kept, or has changed', async () => {
  const got = [], said = [];
  assert.equal(await keepAll({ list, wait, kept: async () => new Set(['models/a.glb?h=1', 'models/b.glb?h=old']), get: async (f) => { got.push(f); }, onState: (n, all) => said.push(n + '/' + all) }), true);
  assert.deepEqual(got, ['models/b.glb', 'models/c.glb']); assert.deepEqual(said, ['1/3', '2/3', '3/3']);
});
test('a lost connection stops it, to be tried again', async () => {
  const got = [];
  assert.equal(await keepAll({ list, wait, kept: async () => new Set(), get: async (f) => { if (got.length) throw new Error('offline'); got.push(f); } }), false);
  assert.deepEqual(got, ['models/a.glb']);
});
