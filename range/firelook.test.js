import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { billowTexture, flickerTexture, look } from './firelook.js';

test('a billow is clear at its rim, solid in the middle, and its slopes face outward on each side', () => {
  const N = 64, d = billowTexture(7, N).image.data, at = (x, y) => [...d.slice(4 * (y * N + x), 4 * (y * N + x) + 4)];
  for (let i = 0; i < N; i++) { assert.equal(at(i, 0)[3], 0); assert.equal(at(0, i)[3], 0); } assert.ok(at(32, 32)[3] > 120);
  let l = 0, r = 0, b = 0, t = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = at(x, y);
    if (p[3] < 40) continue;
    if (x < 16) l += p[0] - 128;
    if (x > 47) r += p[0] - 128;
    if (y < 16) b += p[1] - 128;
    if (y > 47) t += p[1] - 128;
  }
  assert.ok(l < 0 && r > 0 && b < 0 && t > 0, [l, r, b, t].join());
});
test('the flicker noise tiles', () => {
  const N = 64, d = flickerTexture(5, N).image.data; let j = 0; for (let y = 0; y < N; y++) j = Math.max(j, Math.abs(d[4 * y * N] - d[4 * (y * N + N - 1)])); assert.ok(j < 60, `seam ${j}`);
});
test('each look has its own shader and numbers', () => {
  const a = new THREE.SpriteMaterial(), b = new THREE.SpriteMaterial(); look(a, 'smoke'); look(b, 'flame'); assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey());
  assert.ok(a.userData.look.uGlow && b.userData.look.uTime);
  const s = { uniforms: {}, fragmentShader: 'void main(){\n#include <map_fragment>\n}' };
  b.onBeforeCompile(s);
  assert.ok(!s.fragmentShader.includes('map_fragment') && s.uniforms.uTime === b.userData.look.uTime);
});
