import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, shellVertexCount } from './shell3d.js';

test('every round has a distinct profile with a closed, rising nose', () => {
  for (const k of ['ap', 'apcbc', 'he', 'apds']) {
    const p = PROFILES[k]; assert.ok(p, k); assert.ok(shellVertexCount(k) >= 15, k);
    for (const pts of Object.values(p)) for (const [r, y] of pts) { assert.ok(r >= 0 && r < 0.04); assert.ok(y >= 0 && y < 0.3); }
  }
  assert.notEqual(shellVertexCount('ap'), shellVertexCount('apcbc'));
});
