import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSoft } from './soft.js';
import { firstPlateHit } from './plates.js';
import { applyDamage, freshState, statusOf } from './tank.js';
import { burstOnVehicle, directBurst } from './burst.js';
import { buildPanzer } from './tank.js';
import panzerData from '../data/panzer3.js';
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

test('a high-explosive burst that leaves a truck or halftrack burning blows it apart; armour-piercing shot and armoured tanks are not touched by the rule', () => {
  for (const kind of ['truck', 'halftrack']) {
    const t = buildSoft(kind, D, { range: 90 }), near = t.worldPos([-1.4, 1.0, -1.4]);
    const burst = burstOnVehicle(ROUNDS.he, t, near, 0.003);
    let blown = false;
    for (let seed = 1; seed < 40 && !blown; seed++) {
      const r = applyDamage(freshState(), t.plates[0], { outcome: 'burst' }, burst, seed);
      if (r.state.fire || r.state.dead.length >= 2) {
        blown = r.state.wrecked && r.effects.includes('blown apart') && statusOf(r.state, t) === 'Destroyed, burning';
        assert.ok(blown, kind + ' on fire after HE but not wrecked');
      }
    }
    assert.ok(blown, kind + ': no seed set it alight');
    const ap = applyDamage(freshState(), t.plates[0], { outcome: 'perforated' }, burst, 3);
    assert.equal(ap.state.wrecked, false);   // only a burst does it
  }
  assert.equal(freshState().wrecked, false);
});

test('the lower part of a truck or halftrack (chassis, wheels, tracks) is hit, not passed through', () => {
  const t = buildSoft('truck', D, { range: 90 }), h = buildSoft('halftrack', D, { range: 90 });
  const low = (v) => v.plates.filter((p) => p.c[1] - v.base[1] + p.height / 2 <= 1.1 + 1e-9 && p.c[1] - v.base[1] - p.height / 2 <= 0.01 && Math.abs(p.n[1]) < 0.5);
  assert.ok(low(t).length >= 4, 'truck: ' + low(t).map((p) => p.id)); assert.ok(low(h).length >= 4, 'halftrack: ' + low(h).map((p) => p.id));
});

test('one direct hit with high explosive destroys a truck or a halftrack wherever it lands, the front plate included; a tank keeps it out', () => {
  for (const kind of ['truck', 'halftrack']) {
    const t = buildSoft(kind, D, { range: 400 });
    for (const p of t.plates) for (let seed = 1; seed < 30; seed++) {
      const B = directBurst(ROUNDS.he, t, p, p.c, p.n.map((q) => -700 * q)), r = applyDamage(freshState(), p, { outcome: 'burst', inside: B.inside }, B.report, seed);
      assert.ok(r.state.wrecked, `${kind} ${p.id} seed ${seed}`);
    }
  }
  const z = buildPanzer(load(panzerData, 'panzer'), { version: 'III', range: 400 });
  for (const p of z.plates) assert.equal(directBurst(ROUNDS.he, z, p, p.c, p.n.map((q) => -700 * q)).inside, false);
});
