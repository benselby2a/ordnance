import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderStrike, renderScrape, renderFlight, renderCrack, renderTick } from './render.js';
import { PARTS } from './modal.js';

const sane = (a) => { let pk = 0; for (const x of a) { assert.ok(Number.isFinite(x)); pk = Math.max(pk, Math.abs(x)); } return pk; };
test('every part renders a finite strike of sensible length and peak', () => {
  for (const p of Object.keys(PARTS)) for (const v of [0.1, 0.6, 1]) {
    const a = renderStrike(p, v, 44100, { seed: 3 });
    assert.ok(a.length > 1000 && a.length < 60000, p + ' length ' + a.length);
    assert.ok(Math.abs(sane(a) - 1) < 1e-6);
  }
});
test('a strike is the same for the same seed and different for another', () => {
  const a = renderStrike('block', 0.7, 44100, { seed: 1 }), b = renderStrike('block', 0.7, 44100, { seed: 1 }), c = renderStrike('block', 0.7, 44100, { seed: 2 });
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
});
test('a harder strike has more high-frequency energy', () => {
  const hf = (a) => { let e = 0; for (let i = 1; i < a.length; i++) { const d = a[i] - a[i - 1]; e += d * d; } let t = 0; for (const x of a) t += x * x; return e / t; };
  assert.ok(hf(renderStrike('block', 1, 44100, { seed: 5 })) > hf(renderStrike('block', 0.15, 44100, { seed: 5 })));
});
test('a scrape lasts its duration, is finite and fades out', () => {
  const a = renderScrape(0.5, 0.3, 44100, { seed: 2 }); assert.ok(Math.abs(a.length - 0.55 * 44100) < 2); assert.ok(sane(a) > 0.29);
  assert.ok(Math.abs(a[a.length - 1]) < 0.05);
});
test('the flight rush loops without a seam and the crack is short', () => {
  const f = renderFlight(22050, 1, { seed: 2 }); sane(f); assert.ok(Math.abs(f[0] - f[f.length - 1]) < 0.35);
  const c = renderCrack(44100); assert.ok(sane(c) > 0.99 && c.length === 22050);
});
test('the menu tick is short, loud at the start and always the same', () => {
  const a = renderTick(44100), b = renderTick(44100); assert.deepEqual(a, b); assert.ok(a.length < 4000 && sane(a) > 0.99);
  let late = 0; for (let i = Math.floor(a.length * 0.8); i < a.length; i++) late = Math.max(late, Math.abs(a[i])); assert.ok(late < 0.1);
});
