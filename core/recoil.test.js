import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recoil, freeRecoilVelocity } from './recoil.js';
import { load } from '../data/load.js';
import gunData from '../data/guns/qf6pdr.js';
import { recoilSystemOf } from '../sim/recoilsys.js';

const gun = load(gunData, 'gun'), sys = recoilSystemOf(gun), shot = { m: 2.86, v0: 853, C: 2.25 * 0.45359237 };

test('free recoil momentum: M V = (m + kg C) v0', () => {
  const V = freeRecoilVelocity(sys, shot.m, shot.v0, shot.C);
  assert.ok(Math.abs(V * sys.M - (shot.m + sys.kg * shot.C) * shot.v0) < 1e-9);
});

test('level recoil is the normal length and the gun is back in battery at the run-out time', () => {
  const r = recoil(sys, shot);
  assert.ok(Math.abs(r.maxRecoil / gun.recoil.normalLength - 1) < 0.005, `${r.maxRecoil / 0.0254} in`);
  assert.ok(r.inBattery && Math.abs(r.tReturn / gun.recoil.runOutTime - 1) < 0.03, `${r.tReturn} s`);
  assert.equal(r.x[r.x.length - 1], 0);
});

test('raised barrel recoils further (but inside the maximum), and the gun still returns', () => {
  const lvl = recoil(sys, shot).maxRecoil, up = recoil(sys, { ...shot, elev: 15 * Math.PI / 180 });
  assert.ok(up.maxRecoil > lvl && up.maxRecoil < gun.recoil.maxLength, `${up.maxRecoil / 0.0254} in`);
  assert.ok(up.inBattery);
});

test('a weaker round recoils less; the history is monotonic out to the maximum', () => {
  assert.ok(recoil(sys, { ...shot, v0: 600 }).maxRecoil < recoil(sys, shot).maxRecoil);
  const r = recoil(sys, shot); let i = 1; while (i < r.x.length && r.x[i] >= r.x[i - 1]) i++;
  assert.ok(r.x[i - 1] === Math.max(...r.x));
});
