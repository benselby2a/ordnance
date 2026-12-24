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

test('about half the missions are attacks on the gun: each attacker starts well out, drives at it, and the mission is lost if one arrives', () => {
  const attackers = (m) => (m.targets ?? [m.target]).filter((t) => t.course === 'along' && t.dir === -1), attacks = allMissions().filter((m) => attackers(m).length);
  assert.ok(attacks.length >= 8, `${attacks.length}`);
  for (const m of attacks) {
    assert.equal(m.objective, 'hold', m.id);
    for (const t of attackers(m)) assert.ok(['once', 'advance'].includes(t.route) && t.speedMph > 0 && (t.rangeYd - 100) * 0.9144 / (t.speedMph * 0.44704) > 70, `${m.id}: ${t.rangeYd} yd at ${t.speedMph} mph leaves too little time`);
  }
  assert.ok(attacks.filter((m) => attackers(m).some((t) => t.route === 'advance')).length >= 8);
});

test('nothing drives up and down for the sake of it: a moving vehicle attacks the gun, or crosses below it on a road, one way, with time to stop it', () => {
  const all = allMissions(); assert.ok(all.filter((m) => m.perch).length >= 5);
  for (const m of all) for (const t of m.targets ?? [m.target]) {
    if (!t.speedMph) continue;
    if (t.course === 'along') { assert.equal(t.dir, -1, m.id); assert.ok(!m.perch, m.id + ': an attack is on the level'); continue; }
    assert.ok(t.route === 'once' && t.exitM > 0 && m.perch?.roadYd, m.id);
    assert.ok(Math.abs(t.rangeYd - m.perch.roadYd) < 8, m.id + ': on the road');
    assert.ok((t.exitM - t.zM * t.dir) / (t.speedMph * 0.44704) > 70, `${m.id}: too little time`);
  }
});
