import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderReport, renderTail, renderImpact, IMPACTS, SPACES, overDistance, roundTheMuzzle, friedlander } from './shots.js';
import { renderBed, renderEngine, ENGINES, windLevel } from './ambience.js';

const SR = 24000, peak = (a) => { let m = 0; for (const x of a) { if (!Number.isFinite(x)) throw new Error('not finite'); m = Math.max(m, Math.abs(x)); } return m; };
const above = (a, f) => { let lp = 0, e = 0, t = 0; const k = 1 - Math.exp(-2 * Math.PI * f / SR); for (const x of a) { lp += (x - lp) * k; e += (x - lp) ** 2; t += x * x; } return e / t; };   // share of the energy above about f

test('a blast wave jumps, falls through zero and pulls back', () => { assert.equal(friedlander(-1, 0.004), 0); assert.equal(friedlander(0, 0.004), 1); assert.ok(friedlander(0.006, 0.004) < 0); });
test('the report has an instant front, varies from shot to shot and carries overtones a phone can play', () => {
  const a = renderReport(SR, { seed: 1 }), b = renderReport(SR, { seed: 2 }); assert.ok(Math.abs(peak(a) - 0.95) < 1e-6);
  assert.ok(a.findIndex((x) => Math.abs(x) > 0.6) < SR * 0.001, 'the front is under a millisecond');
  assert.deepEqual(a, renderReport(SR, { seed: 1 })); assert.notDeepEqual(a, b); assert.ok(above(a, 300) > 0.12, 'share above 300 Hz ' + above(a, 300));
  assert.ok(Math.abs(a[a.length - 1]) < 1e-6);
});
test('each country answers in its own way, in stereo', () => {
  const len = {}; for (const s of Object.keys(SPACES)) { const [l, r] = renderTail(SR, s); assert.ok(peak(l) > 0.3 && peak(r) > 0.3); assert.notDeepEqual(l, r); len[s] = l.length; }
  assert.ok(len.sicily > len.normandy);
});
test('every arrival renders, near and far; from the gun armour has no bright clank', () => {
  for (const k of IMPACTS) for (const near of [true, false]) assert.ok(Math.abs(peak(renderImpact(k, SR, { near })) - 0.95) < 1e-6, k);
  assert.ok(above(renderImpact('armour', SR, { near: true }), 2000) > 2 * above(renderImpact('armour', SR, { near: false }), 2000));
  assert.notDeepEqual(renderImpact('armour', SR, { near: true, mm: 20 }), renderImpact('armour', SR, { near: true, mm: 100 }));
});
test('distance quietens and dulls; in front of the muzzle is louder and sharper than behind', () => {
  assert.ok(overDistance(900).gain < overDistance(100).gain && overDistance(900).cutoff < overDistance(100).cutoff); assert.equal(overDistance(0).gain, 1); assert.ok(overDistance(NaN).gain === 1);
  assert.ok(roundTheMuzzle(1).gain > roundTheMuzzle(-1).gain && roundTheMuzzle(1).cutoff > roundTheMuzzle(-1).cutoff);
});
test('the beds and engines loop without a seam', () => {
  const smooth = (a) => {
    let d = 0;
    for (let i = 1; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - a[i - 1]));
    assert.ok(Math.abs(a[0] - a[a.length - 1]) <= d * 1.01);
    assert.ok(peak(a) > 0.89);
  };
  for (const k of ['wind', 'sea']) smooth(renderBed(k, 12000, { seconds: 3 }));
  for (const k of Object.keys(ENGINES)) smooth(renderEngine(k, 12000));
  assert.ok(windLevel(20) > windLevel(0) && windLevel(undefined) > 0);
});
