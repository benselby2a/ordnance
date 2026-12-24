import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shellIcon } from './shellicons.js';

test('every round has its own silhouette', () => {
  const seen = new Set();
  for (const id of ['ap', 'apcbc', 'he', 'apds']) {
    const s = shellIcon(id);
    assert.match(s, /^<svg [^>]*viewBox="0 0 48 16"/);
    assert.ok(!seen.has(s));
    seen.add(s);
    assert.ok(!/NaN|undefined/.test(s));
  }
  assert.equal(shellIcon('nope'), '');
});
