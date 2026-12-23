import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPanzer, traceInside, applyDamage, freshState, statusOf } from './tank.js';
import { firstPlateHit, resolveHit } from './plates.js';
import { load } from '../data/load.js';
import panzer from '../data/panzer3.js';
import armour from '../data/armour.js';

const pz = load(panzer, 'panzer'), A = load(armour, 'armour');
const model = { K: A.K, a: A.thicknessExponent, n: A.obliquityExponent, plugDensity: A.plugDensity, critAngleAp: A.criticalAngleAp, critAngleCapped: A.criticalAngleCapped, shatterSpeed: A.shatterSpeed, shatterFactor: A.shatterFactor };
const straight = (y, z, v) => ({ t: Float64Array.from([0, 1]), r: Float64Array.from([0, y, z, 400, y, z]), v: Float64Array.from([v, 0, 0, v, 0, 0]) });
const rnd = { diameter: 0.057, mass: 2.86, capped: false };
const pen = { d: rnd.diameter, m: rnd.mass, capped: false };

test('a Panzer III has plates for every area, and the marks the game once had still load as it', () => {
  const j = buildPanzer(pz, { version: 'III', range: 200, yaw: 0 }), e = buildPanzer(pz, { version: 'L', range: 200 });
  assert.ok(j.plates.length >= 14);
  assert.equal(j.plates.find((p) => p.id === 'nose-upper').e, 0.05);
  assert.equal(e.version, 'III'); assert.equal(e.plates.find((p) => p.id === 'nose-upper').e, 0.05);
});

test('head-on, the nose is struck first; side-on, the running gear then the hull side', () => {
  const t0 = buildPanzer(pz, { version: 'III', range: 200, yaw: 0 });
  const h0 = firstPlateHit(straight(1.27, 0, 800), t0.plates); assert.ok(h0); assert.equal(h0.plate.id, 'nose-upper');
  const t90 = buildPanzer(pz, { version: 'III', range: 200, yaw: 90 });
  const h90 = firstPlateHit(straight(1.0, 0, 800), t90.plates); assert.ok(h90); assert.ok(h90.plate.id.startsWith('hull-') || h90.plate.id.startsWith('track-'));
  const low = firstPlateHit(straight(0.4, 0, 800), t90.plates); assert.ok(low.plate.running);
});

test('a hull-side shot on a Panzer III gets in and the inside trace is deterministic', () => {
  const t = buildPanzer(pz, { version: 'III', range: 200, yaw: 90 });
  const h = firstPlateHit(straight(1.0, 0.3, 700), t.plates);
  const a = resolveHit(model, pen, h);
  assert.equal(a.outcome, 'perforated');
  const r1 = traceInside(t, h, a, 7), r2 = traceInside(t, h, a, 7);
  assert.deepEqual(r1, r2);
  assert.ok(r1.hits.length > 0);
  const d = applyDamage(freshState(), h.plate, a, r1, 7);
  assert.ok(d.effects.length > 0);
  assert.ok(typeof statusOf(d.state) === 'string');
});

test('a thick front plate stops a slow shot and no damage follows', () => {
  const t = buildPanzer(pz, { version: 'III', range: 200, yaw: 0 });
  const h = firstPlateHit(straight(1.27, 0, 300), t.plates);
  const a = resolveHit(model, pen, h);
  assert.notEqual(a.outcome, 'perforated');
  const d = applyDamage(freshState(), h.plate, a, null, 1);
  assert.equal(statusOf(d.state), 'Fighting fit');
});

test('a track hit immobilises without perforating the hull', () => {
  const t = buildPanzer(pz, { version: 'III', range: 200, yaw: 90 });
  const h = firstPlateHit(straight(0.4, 0.2, 700), t.plates);
  const a = resolveHit(model, pen, h);
  const d = applyDamage(freshState(), h.plate, a, null, 1);
  assert.match(statusOf(d.state), /mmobilised/);
});

test('turning the turret moves its plates and parts', () => {
  const a = buildPanzer(pz, { version: 'III', range: 200, yaw: 0, turretYaw: 0 }), b = buildPanzer(pz, { version: 'III', range: 200, yaw: 0, turretYaw: 90 });
  const ta = a.plates.find((p) => p.id === 'turret-front'), tb = b.plates.find((p) => p.id === 'turret-front');
  assert.ok(Math.abs(ta.n[0] + 1) < 0.2, 'front faces the gun at 0');
  assert.ok(Math.abs(tb.n[0]) < 0.2, 'turned 90 degrees it no longer faces the gun');
  assert.equal(a.plates.find((p) => p.id === 'hull-roof').n[1], b.plates.find((p) => p.id === 'hull-roof').n[1]);
  // a shot into the turret side still finds turret crew with the turret turned
  const t = buildPanzer(pz, { version: 'III', range: 200, yaw: 90, turretYaw: 90 });
  const fl = { t: Float64Array.from([0, 1]), r: Float64Array.from([0, 1.8, 0.0, 400, 1.8, 0.0]), v: Float64Array.from([700, 0, 0, 700, 0, 0]) };
  const h = firstPlateHit(fl, t.plates); assert.ok(h && h.plate.turret);
});

test('a shell that is stopped by the running gear does not break the track; high on the side the hull is behind it', () => {
  const t = buildPanzer(pz, { version: 'III', range: 200, yaw: 90 });
  const slow = firstPlateHit(straight(0.3, 0.2, 150), t.plates);
  const a = resolveHit(model, pen, slow);
  assert.notEqual(a.outcome, 'perforated');
  assert.equal(applyDamage(freshState(), slow.plate, a, null, 1).state.tracks.length, 0);
  const high = firstPlateHit(straight(0.6, 0.2, 700), t.plates);
  assert.ok(high.plate.overHull);
  assert.ok(high.plate.e > 0.045, 'track plus hull side');
});

test('the Panzer IV builds at 1.07 scale with the sourced thicknesses', () => {
  for (const [v, front] of [['IV', 0.08], ['4F', 0.08]]) {
    const t = buildPanzer(pz, { version: v, range: 500, yaw: 0 });
    assert.equal(t.scale, 1.07);
    assert.ok(Math.abs(t.plates.find((p) => p.id === 'nose-upper').e - front) < 1e-9, v + ' hull front');
    assert.ok(Math.abs(t.plates.find((p) => p.id === 'turret-front').e - 0.05) < 1e-9, v + ' turret front');
    assert.ok(Math.abs(t.plates.find((p) => p.id === 'hull-rear').e - 0.02) < 1e-9, v + ' hull rear');
  }
});

test('the Panther has an 80 mm glacis sloped 55 degrees from the vertical, and slopes are real angles', () => {
  const t = buildPanzer(pz, { version: 'P', range: 500, yaw: 0 });
  const nu = t.plates.find((p) => p.id === 'nose-upper');
  assert.ok(Math.abs(nu.e - 0.08) < 1e-9);
  const lean = Math.asin(nu.n[1]) * 180 / Math.PI;   // the plate's normal tilts up by its angle from the vertical
  assert.ok(Math.abs(lean - 55) < 0.01, 'glacis lean ' + lean);
  assert.ok(Math.abs(t.plates.find((p) => p.id === 'turret-front').e - 0.1) < 1e-9);
  const g = buildPanzer(pz, { version: 'IV', range: 500, yaw: 0 }).plates.find((p) => p.id === 'nose-upper');
  assert.ok(Math.abs(Math.asin(g.n[1]) * 180 / Math.PI - 9) < 0.01, 'the Panzer IV keeps its 9 degrees');
});
