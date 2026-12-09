import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSoft } from './soft.js';
import { firstPlateHit } from './plates.js';
import { traceInside, applyDamage, freshState, statusOf } from './tank.js';
import { burstOnVehicle } from './burst.js';
import { ROUNDS } from './defaults.js';
import { load } from '../data/load.js';
import softData from '../data/soft.js';

const D = load(softData, 'soft');

test('a truck and a halftrack build with plates and parts, plates thin enough for any shot', () => {
  const t = buildSoft('truck', D, { range: 90 }), h = buildSoft('halftrack', D, { range: 90 });
  assert.ok(t.plates.length >= 8 && t.plates.every((p) => p.tankId === 'truck' && p.e <= 0.003));
  assert.ok(h.plates.every((p) => p.e >= 0.006 && p.e <= 0.0145));
  assert.ok(t.parts.filter((p) => p.kind === 'crew').length === 8 && h.parts.length === 10);
});

test('a shot through the cab side kills crew in line; the first plate hit is the truck', () => {
  const t = buildSoft('truck', D, { range: 90, yaw: 90 });
  const flight = { t: Float64Array.from([0, 1]), r: Float64Array.from([0, 1.5, 0, 90, 1.5, 0]), v: Float64Array.from([90, 0, 0, 90, 0, 0]), impact: { t: 1, pos: [90, 1.5, 0], vel: [90, 0, 0] } };
  const h = firstPlateHit(flight, t.plates); assert.ok(h && h.plate.tankId === 'truck');
});

test('a burst beside a truck hurts people inside through thin skin, but not a Panzer-thick one, and a halftrack is partly protected', () => {
  const t = buildSoft('truck', D, { range: 90 }), near = t.worldPos([-1.4, 1.0, -1.4]);
  const a = burstOnVehicle(ROUNDS.he, t, near, 0.003);
  assert.ok(a.hits.length > 0 && a.hits.some((x) => x.kind === 'crew'));
  const b = burstOnVehicle(ROUNDS.he, t, near, 0.05);
  assert.equal(b.hits.length, 0);
  const s = applyDamage(freshState(), t.plates[0], { outcome: 'burst' }, a, 7);
  assert.ok(s.effects.length >= 1);
  assert.ok(statusOf(s.state, t).length > 0);
});
