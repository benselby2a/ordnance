import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGNS, allMissions, missionScenarios, missionOpen, campaignOpen, nextMission, doneCount, missionStars } from './campaigns.js';

test('three campaigns of five missions with unique ids', () => {
  assert.equal(CAMPAIGNS.length, 3);
  for (const c of CAMPAIGNS) assert.equal(c.missions.length, 5);
  const ids = allMissions().map((m) => m.id);
  assert.equal(new Set(ids).size, 15);
});

test('every mission is sane', () => {
  for (const m of allMissions()) {
    assert.ok(m.par >= 1 && m.shots >= m.par, m.id);
    assert.ok(['destroy', 'named', 'hold'].includes(m.objective), m.id);
    assert.ok(!m.hard || m.ammo, m.id + ' hard needs a round');
  }
  assert.ok(allMissions().filter((m) => m.hard).length <= 6);
});

test('unlock rules', () => {
  const c = CAMPAIGNS[0];
  assert.equal(missionOpen(c, 0, {}), true);
  assert.equal(missionOpen(c, 1, {}), false);
  assert.equal(missionOpen(c, 1, { na1: 1 }), true);
  assert.equal(campaignOpen(0, {}), true);
  assert.equal(campaignOpen(1, { na1: 1, na2: 2 }), false);
  assert.equal(campaignOpen(1, { na1: 1, na2: 2, na3: 3 }), true);
  assert.equal(doneCount(c, { na1: 1, na3: 2 }), 2);
  assert.equal(nextMission(c, {}).id, 'na1');
  assert.equal(nextMission(c, { na1: 1 }).id, 'na2');
  assert.equal(nextMission(c, { na1: 1, na2: 1, na3: 1, na4: 1, na5: 1 }), null);
});

test('stars follow the shot budget', () => {
  const m = { par: 2 };
  assert.deepEqual([1, 2, 3, 4].map((u) => missionStars(m, u)), [3, 3, 2, 1]);
});

test('mission scenarios are challenge-scored and locked to the gun year', () => {
  const s = missionScenarios();
  assert.equal(s.length, 15);
  for (const x of s) { assert.ok(x.challenge && x.target && x.years.length === 1); }
  assert.equal(s.find((x) => x.id === 'no4').years[0], 1944);
});

test('every mission look is a defined preset', async () => {
  const { LOOKS } = await import('./looks.js');
  for (const m of allMissions()) assert.ok(!m.look || LOOKS[m.look], m.id);
  assert.ok(allMissions().some((m) => m.look === 'sandstorm'));
});

test('no mission is marked hard: the simulation shows no round is the only way through (AP perforates walls and Panzer IVs, APDS has no edge over AP)', () => {
  assert.equal(allMissions().filter((m) => m.hard).length, 0);
});
