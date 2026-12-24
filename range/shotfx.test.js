import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createShotFx } from './shotfx.js';

const flight = (dx) => {
  const n = 60, t = new Float64Array(n), pos = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) { t[i] = i * 0.05; pos[3 * i] = dx; pos[3 * i + 1] = 1 + 0.1 * i; pos[3 * i + 2] = -20 * i; }
  return { t, pos };
};
const ribbons = (fx) => fx.group.children.filter((c) => c.isMesh && c.geometry.getAttribute('off')).length;

test('switching trace on shows the last five shots even if it was off when they were fired', () => {
  const fx = createShotFx(new THREE.Scene(), () => 0);
  for (let i = 0; i < 7; i++) { fx.launch(flight(i), new THREE.Vector3()); fx.clear(); }
  assert.equal(ribbons(fx), 0);
  fx.setTrace(true); assert.equal(ribbons(fx), 5);
  fx.setTrace(false); assert.equal(ribbons(fx), 0);
  fx.setTrace(true); assert.equal(ribbons(fx), 5);
});
