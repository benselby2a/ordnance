import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smokeTexture, fireTexture, flameTexture, flameColour, turbulence } from './firetex.js';

const alpha = (t) => { const d = t.image.data, a = []; for (let i = 3; i < d.length; i += 4) a.push(d[i]); return a; };

test('the textures are lumpy, centred and deterministic', () => {
  for (const make of [smokeTexture, fireTexture, flameTexture]) {
    const a = alpha(make()), b = alpha(make());
    assert.deepEqual(a, b, 'same seed, same texture');
    assert.ok(a.some((v) => v > 150) && a.some((v) => v === 0), 'has a body and clear corners');
    assert.ok(new Set(a).size > 40, 'not a flat gradient: noise makes many levels');
  }
  const s = smokeTexture(), N = s.image.width, d = s.image.data;
  assert.equal(d[3], 0, 'the corner is clear'); assert.ok(d[4 * (N / 2 * N + N / 2) + 3] > 60, 'the middle is dense');
  assert.notDeepEqual(alpha(smokeTexture(7)), alpha(smokeTexture(8)));
});
test('turbulence stays in 0..1', () => { const f = turbulence(3); for (let i = 0; i < 200; i++) { const v = f((i * 0.37) % 1, (i * 0.61) % 1); assert.ok(v >= 0 && v <= 1); } });
test('flames go from yellow to deep red', () => {
  const young = flameColour(0).clone(), old = flameColour(0.95).clone();
  assert.ok(young.g > 0.6 && old.g < 0.2 && young.r > old.r);
});
