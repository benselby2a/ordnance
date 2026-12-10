import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResults, addResult, summarise, CAP } from './results.js';

test('parseResults ignores junk and keeps good rows', () => {
  assert.deepEqual(parseResults('nope'), []);
  assert.deepEqual(parseResults('{"a":1}'), []);
  const r = parseResults(JSON.stringify([{ scn: 'lead', shots: 3, hits: 2, stars: 9, t: 5 }, { scn: 7 }, null]));
  assert.equal(r.length, 1); assert.equal(r[0].stars, 0); assert.equal(r[0].title, 'lead');
});
test('addResult caps the list', () => {
  let l = []; for (let i = 0; i < CAP + 5; i++) l = addResult(l, { scn: 'x', shots: i });
  assert.equal(l.length, CAP); assert.equal(l.at(-1).shots, CAP + 4);
});
test('summarise', () => {
  const s = summarise({ shots: 4, hits: 3 }, true, 2);
  assert.deepEqual(s[1], ['Hits on target', '3 (75%)']); assert.equal(s[2][1], '★★☆');
  assert.equal(summarise({ shots: 0, hits: 0 }, false, 0)[2][1], 'Target destroyed');
});
