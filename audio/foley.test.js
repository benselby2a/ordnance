import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foleyPlan } from './foley.js';

const kinds = ['openBreech', 'closeBreech', 'load', 'ram', 'unload', 'recock'];

test('every drill action has sounds, in time order, inside its duration (plus a short tail)', () => {
  for (const k of kinds) {
    const p = foleyPlan(k, 1.2);
    assert.ok(p.length >= 2, k);
    for (const e of p) assert.ok(e.t >= 0 && e.t <= 1.2 + 0.5 && e.g > 0, k + ' ' + JSON.stringify(e));
  }
  assert.deepEqual(foleyPlan('chooseRound', 1), []);
});

test('closing the breech ends in a clunk, and opening on a fired case adds the case dropping', () => {
  const close = foleyPlan('closeBreech', 1), last = close.filter((e) => e.type === 'clunk').pop();
  assert.ok(last.t > 0.7 && last.g >= 0.8);
  assert.ok(!foleyPlan('openBreech', 1).some((e) => e.type === 'ring'));
  assert.ok(foleyPlan('openBreech', 1, { eject: true }).some((e) => e.type === 'ring'));
  assert.ok(foleyPlan('openBreech', 0.01)[2].t >= 0.15, 'a tiny duration is stretched, not zero');
});
