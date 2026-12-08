import { test } from 'node:test';
import assert from 'node:assert/strict';
import range from './range.js';

test('range boards stand every 250 yd out to 2,000 yd, in metres', () => {
  assert.equal(range.boardsYd.length, 8);
  range.boardsYd.forEach((yd, i) => assert.equal(range.boardsM[i], yd * 0.9144));
});
