import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from './field.js';
import { MISSIONS, heightAt, targetBoxes, missionPoint } from '../field/ground.js';

const gunPos = { e: 0, n: 0 };
const miss = (a, b) => Math.hypot(a.e - b.e, a.n - b.n);

test('charge super reaches the published maximum range and the charges rise in order', () => {
  assert.ok(Math.abs(F.maxRange('S') - 12253) < 150, String(F.maxRange('S')));
  const r = F.CHARGES.map(F.maxRange);
  assert.deepEqual(r, [...r].sort((a, b) => a - b));
  assert.ok(r[0] > 2000 && r[0] < 4500, String(r[0]));
});

test('the dials for a point put a clean round on it, wind allowed for', () => {
  for (const m of MISSIONS) {
    const aim = missionPoint(m);
    const data = F.firingData(gunPos, aim, { heightAt, met: m.met });
    const r = F.fireRound(data, { heightAt, met: m.met });
    assert.ok(miss(r.impact, aim) < 30, `${m.id}: ${miss(r.impact, aim)}`);
    assert.ok(r.time > 10 && r.time < 45, String(r.time));
  }
});

test('the wind moves a round when it is not allowed for', () => {
  const data = F.firingData(gunPos, { e: 0, n: 5000 });
  const still = F.fireRound(data), blown = F.fireRound(data, { met: { speed: 10, from: 270 } });
  assert.ok(blown.impact.e - still.impact.e > 40, 'a west wind carries the shell east');
});

test('bearings are clockwise from north and a round goes where the dial says', () => {
  const r = F.fireRound({ charge: '2', bearingMin: 90 * 60, rangeYd: 4000 });
  assert.ok(r.impact.e > 3500 && Math.abs(r.impact.n) < 5);
});

test('dispersion is small and repeatable', () => {
  const data = F.firingData(gunPos, { e: 0, n: 5000 });
  const hits = Array.from({ length: 12 }, (_, i) => F.fireRound(data, { disperse: { seed: 5, n: i } }).impact);
  assert.deepEqual(F.fireRound(data, { disperse: { seed: 5, n: 0 } }).impact, hits[0]);
  const spread = Math.max(...hits.map((h) => miss(h, { e: 0, n: 5000 })));
  assert.ok(spread > 3 && spread < 120, String(spread));
});

test("the observer's correction brings a short, left burst onto the target", () => {
  const op = { e: -600, n: 3300 }, target = { e: 300, n: 4300 }, seen = { e: 150, n: 4150 };
  const c = F.correctionFor(op, target, seen);
  assert.ok(c.add > 0);
  assert.ok(miss(F.applyCorrection(seen, op, target, c), target) < 20);
  assert.equal(F.correctionText({ add: -100, right: 50 }), 'Right 50, Drop 100');
});

test('each observation post can see its target, and a ridge hides ground', () => {
  for (const m of MISSIONS) assert.ok(F.lineOfSight(m.op, missionPoint(m), heightAt), m.id);
  const hill = (e, n) => (Math.abs(n - 500) < 20 ? 30 : 0);
  assert.equal(F.lineOfSight({ e: 0, n: 0 }, { e: 0, n: 1000 }, hill), false);
});

test('fragments hurt what is close and spare what is far', () => {
  const boxes = targetBoxes(MISSIONS[1]), t = boxes[0];
  const close = F.fragmentHits({ e: t.e + 6, n: t.n, h: t.h }, [0, -0.7, 0.7], boxes, 1);
  assert.ok(close[t.id] >= t.need, String(close[t.id]));
  const far = F.fragmentHits({ e: t.e + 200, n: t.n, h: t.h }, [0, -0.7, 0.7], boxes, 1);
  assert.equal(far[t.id], 0);
  assert.ok(F.fragmentHits({ e: t.e, n: t.n, h: t.h + 0.5 }, [0, -1, 0], boxes, 1)[t.id] >= 100);
});

test('every point of the fire plan and every target can be seen and reached', () => {
  for (const m of MISSIONS) {
    for (const t of [...(m.timed || []), ...m.targets]) assert.ok(F.firingData(gunPos, t, { heightAt }), `${m.id} out of range`);
    for (const t of m.timed || []) assert.ok(F.lineOfSight(m.op, t, heightAt), `${m.id} ${t.name} is in dead ground`);
  }
});

test('the column reaches the crossroads at the time the mission says', () => {
  const m = MISSIONS.find((x) => x.id === 'f3'), lead = targetBoxes(m, m.arrive)[0];
  assert.ok(Math.hypot(lead.e - m.point.e, lead.n - m.point.n) < 1);
});
