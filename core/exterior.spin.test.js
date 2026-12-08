import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly, stability, muzzleSpin } from './exterior.js';
import { PLACEHOLDER_ROUND as R, standardConditions } from '../sim/defaults.js';

const cond = standardConditions();
const shot = (round, opts = {}, e = 0.015) => fly(round, { pos: [0, 0, 0], vel: [853.4 * Math.cos(e), 853.4 * Math.sin(e), 0] }, cond, { baseHeight: 0.9, ...opts });
const left = { ...R, spin: { ...R.spin, twist: -R.spin.twist } };

test('the shot is gyroscopically stable at the muzzle (sg > 1)', () => {
  const f = shot(R);
  assert.ok(f.sg > 1, `sg = ${f.sg}`);
  const p0 = muzzleSpin(R, 853.4);
  assert.ok(Math.abs(p0 - 2 * Math.PI * 853.4 / (30 * 0.057)) < 1e-9);
  assert.ok(Math.abs(stability(R, 853.4, 1.225, p0) - 1.3) < 0.2);
});

test('right-hand twist drifts right, left-hand drifts left by the same amount, no spin gives none', () => {
  const r = shot(R).impact.pos[2], l = shot(left).impact.pos[2], none = shot(R, { spin: false }).impact.pos[2];
  assert.ok(r > 0.1 && r < 1.0, `drift ${r}`);
  assert.ok(Math.abs(r + l) < 1e-9 * Math.abs(r) + 1e-12);
  assert.equal(none, 0);
  assert.equal(shot({ ...R, spin: undefined }).impact.pos[2], 0);
});

test('spin leaves range and time of flight almost unchanged', () => {
  const a = shot(R), b = shot(R, { spin: false });
  assert.ok(Math.abs(a.impact.pos[0] - b.impact.pos[0]) / b.impact.pos[0] < 1e-4);
  assert.ok(Math.abs(a.impact.t - b.impact.t) < 1e-4);
});

test('drift is the right size: within 30% of the Litz rule at 1,800 m', () => {
  const f = shot(R), t = f.impact.t, litz = 0.0254 * 1.25 * (f.sg + 1.2) * t ** 1.4;
  assert.ok(Math.abs(f.impact.pos[2] - litz) / litz < 0.3, `${f.impact.pos[2]} against ${litz}`);
});

test('drift grows with flight time', () => {
  const d = (e) => shot(R, {}, e).impact.pos[2];
  assert.ok(d(0.005) < d(0.015) && d(0.015) < d(0.03));
});
