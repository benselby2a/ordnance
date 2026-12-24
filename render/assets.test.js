import test from 'node:test';
import assert from 'node:assert/strict';
import { summarise } from './assets.js';

const part = (got, size) => ({ got, size });
test('nothing to download is finished', () => { assert.deepEqual([summarise([]).share, summarise([]).busy], [1, false]); });
test('the share follows the bytes, and only what is still coming is named', () => {
  const s = summarise([{ label: 'the gun', over: true, files: [part(1e6, 1e6)] }, { label: 'the Panther', over: false, files: [part(5e5, 1e6), part(0, 2e6)] }]);
  assert.equal(s.share, 0.375); assert.equal(s.what, 'the Panther'); assert.equal(s.count, '1.5 of 4.0 MB'); assert.equal(s.busy, true);
});
test('all bytes in but still unpacking is not called finished', () => {
  const s = summarise([{ label: 'x', over: false, files: [part(10, 10)] }]);
  assert.equal(s.share, 0.99);
  assert.equal(s.busy, true);
});
test('a download that was given up counts as over', () => { assert.equal(summarise([{ label: 'x', over: true, files: [part(3, 10)] }]).share, 1); });
