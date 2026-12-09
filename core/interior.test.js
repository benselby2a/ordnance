import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fireInterior } from './interior.js';
import { load } from '../data/load.js';
import gunData from '../data/guns/qf6pdr.js';
import { interiorOf, muzzleVelocity } from '../sim/muzzle.js';

const gun = load(gunData, 'gun'), g = interiorOf(gun), M = 2.86;
const fire = (o, m = M, ch = g.charge, br = g.barrel) => fireInterior(m, ch, br, { kT: g.kT, tRefC: g.tRef, ...o });

test('the data-sheet values reproduce 853 m/s and 46,000 psi', () => {
  const r = fire({});
  assert.ok(Math.abs(r.mv / 853 - 1) < 0.005, `mv ${r.mv}`);
  assert.ok(Math.abs(r.pMax / (46000 * 6894.757) - 1) < 0.01, `p ${r.pMax}`);
  assert.ok(r.burnt > 0.99 && r.tBarrel > 0.004 && r.tBarrel < 0.015, `burnt ${r.burnt} t ${r.tBarrel}`);
});

test('closed vessel: the shot held fixed, the whole charge burnt, gives F C / (Vc - eta C)', () => {
  const r = fireInterior(M, { ...g.charge, startP: 1e15 }, g.barrel, { sample: 1000000 });
  const want = g.charge.F * g.charge.C / (g.barrel.Vc - g.charge.eta * g.charge.C);
  assert.ok(Math.abs(r.pMax / want - 1) < 1e-6, `${r.pMax} vs ${want}`);
});

test('work on the shot equals its kinetic energy (no losses)', () => {
  const r = fireInterior(M, g.charge, { ...g.barrel, Eloss: 0 }, { sample: 1 });
  const { x, p } = r.curve, f = 1 + g.charge.C / (3 * M);
  let w = 0; for (let i = 1; i < x.length; i++) w += g.barrel.A * 0.5 * (p[i] + p[i - 1]) / f * (x[i] - x[i - 1]);
  assert.ok(Math.abs(w / (0.5 * M * r.mv * r.mv) - 1) < 2e-3, `${w} vs ${0.5 * M * r.mv * r.mv}`);
});

test('a heavier shot is slower, a cold charge is slower, a worn chamber is slower, all by plausible amounts', () => {
  const base = fire({}).mv;
  assert.ok(fire({}, 3.23).mv < base);
  const cold = fire({ chargeTempC: -20 }).mv, hot = fire({ chargeTempC: 40 }).mv;
  assert.ok(cold < base && hot > base);
  assert.ok((hot - cold) / 60 > 0.3 && (hot - cold) / 60 < 2, `${(hot - cold) / 60} m/s per degree`);
  assert.ok(fire({ extraVc: 5e-5 }).mv < base);
});

test('the sim correction is exactly 1 at the reference state and follows the temperature', () => {
  assert.equal(muzzleVelocity(gun, M, 853), 853);
  assert.equal(muzzleVelocity(gun, M, 853, { chargeTempC: gun.interior.referenceTemperature }), 853);
  assert.ok(muzzleVelocity(gun, M, 853, { chargeTempC: -10 }) < 853);
  assert.ok(muzzleVelocity(gun, M, 853, { chargeTempC: 35 }) > 853);
});

test('same inputs, same result', () => {
  const a = fire({ chargeTempC: 3 }), b = fire({ chargeTempC: 3 });
  assert.equal(a.mv, b.mv); assert.equal(a.pMax, b.pMax);
});
