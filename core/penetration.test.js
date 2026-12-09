import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hit, limitVelocity } from './penetration.js';
import { load } from '../data/load.js';
import armour from '../data/armour.js';

const a = load(armour, 'armour');
const model = { K: a.K, a: a.thicknessExponent, n: a.obliquityExponent, plugDensity: a.plugDensity, critAngleAp: a.criticalAngleAp, critAngleCapped: a.criticalAngleCapped, shatterSpeed: a.shatterSpeed, shatterFactor: a.shatterFactor };
const ap = { d: 0.057, m: 2.86, capped: false }, apcbc = { d: 0.057, m: 3.23, capped: true };
const deg = Math.PI / 180;

test('the fit: 89 mm at normal incidence is just defeated at 695 m/s, and 30 degrees needs about 73 mm', () => {
  assert.ok(Math.abs(limitVelocity(model, ap, { e: 0.089 }, 0) / 695 - 1) < 0.005);
  const v = 695;
  const thick = (th) => { let lo = 0.01, hi = 0.3; for (let i = 0; i < 40; i++) { const e = (lo + hi) / 2; (limitVelocity(model, ap, { e }, th) < v ? (lo = e) : (hi = e)); } return lo; };
  assert.ok(Math.abs(thick(30 * deg) / 0.074 - 1) < 0.04, `${thick(30 * deg)}`);
});

test('a thicker plate, a steeper angle or a slower shot all stop more', () => {
  const plate = { e: 0.05, faceHardened: false };
  const v = 600, base = hit(model, ap, plate, v, 0);
  assert.equal(base.outcome, 'perforated');
  assert.ok(hit(model, ap, { e: 0.09 }, v, 0).vLimit > base.vLimit);
  assert.ok(hit(model, ap, plate, v, 50 * deg).vLimit > base.vLimit);
  assert.equal(hit(model, ap, plate, 200, 0).outcome, 'stopped');
});

test('residual velocity falls as the plate gets thicker, and is zero at the limit', () => {
  const r = (e) => hit(model, ap, { e, faceHardened: false }, 700, 0).vResidual;
  assert.ok(r(0.03) > r(0.05) && r(0.05) > r(0.07));
  const lim = limitVelocity(model, ap, { e: 0.06 }, 0);
  assert.equal(hit(model, ap, { e: 0.06 }, lim * 0.999, 0).outcome, 'stopped');
  assert.ok(hit(model, ap, { e: 0.06 }, lim * 1.001, 0).vResidual < 0.1 * lim);
});

test('ricochet beyond the critical angle; a cap holds on longer; an uncapped shot shatters on hard face', () => {
  const plate = { e: 0.03, faceHardened: false };
  assert.equal(hit(model, ap, plate, 800, 67 * deg).outcome, 'ricochet');
  assert.notEqual(hit(model, apcbc, plate, 800, 67 * deg).outcome, 'ricochet');
  const hard = { e: 0.06, faceHardened: true }, soft = { e: 0.06, faceHardened: false };
  assert.ok(hit(model, ap, hard, 800, 0).shattered);
  assert.ok(hit(model, ap, hard, 800, 0).vLimit > hit(model, ap, soft, 800, 0).vLimit);
  assert.ok(!hit(model, apcbc, hard, 800, 0).shattered);
});

test('the fit reproduces S7\'s 0-degree table at five ranges (speeds from the flight model)', async () => {
  const { fly } = await import('./exterior.js');
  const { PLACEHOLDER_ROUND: R, standardConditions } = await import('../sim/defaults.js');
  const f = fly(R, { pos: [0, 0, 0], vel: [853 * Math.cos(0.03), 853 * Math.sin(0.03), 0] }, standardConditions(), { baseHeight: 0.9 });
  const S7 = { 100: 135, 500: 112, 1000: 89, 1500: 70, 2000: 55 };
  for (const X of Object.keys(S7)) {
    let k = 0; while (f.r[3 * k] < Number(X)) k++;
    const v = Math.hypot(f.v[3 * k], f.v[3 * k + 1], f.v[3 * k + 2]);
    let lo = 0.005, hi = 0.4; for (let i = 0; i < 50; i++) { const e = (lo + hi) / 2; (limitVelocity(model, ap, { e }, 0) < v ? (lo = e) : (hi = e)); }
    assert.ok(Math.abs(lo * 1000 / S7[X] - 1) < 0.02, `${X} m: ${lo * 1000} vs ${S7[X]}`);
  }
});

test('APDS core limits well above AP at the same range, from a stronger scale', async () => {
  const { ROUNDS } = await import('../sim/defaults.js');
  const { limitVelocity } = await import('./penetration.js');
  const model = { K: 30264, a: 0.4555, n: 1.4 };
  const plate = { e: 0.1, faceHardened: false };
  const ap = ROUNDS.ap, ds = ROUNDS.apds;
  const vAp = limitVelocity(model, { d: ap.diameter, m: ap.mass }, plate, 0);
  const vDs = limitVelocity(model, ds.penetrator, plate, 0);
  assert.ok(vDs > vAp, `${vDs} vs ${vAp}`);
});
