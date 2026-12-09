import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePlate, firstPlateHit, resolveHit } from './plates.js';
import { load } from '../data/load.js';
import armour from '../data/armour.js';

const a = load(armour, 'armour');
const model = { K: a.K, a: a.thicknessExponent, n: a.obliquityExponent, plugDensity: a.plugDensity, critAngleAp: a.criticalAngleAp, critAngleCapped: a.criticalAngleCapped, shatterSpeed: a.shatterSpeed, shatterFactor: a.shatterFactor };
const ap = { d: 0.057, m: 2.86, capped: false };
const flightLine = (v, y = 0.5, z = 0) => ({ t: Float64Array.from([0, 1]), r: Float64Array.from([0, y, z, v, y, z]), v: Float64Array.from([v, 0, 0, v, 0, 0]) });

test('a level shot meets a vertical plate square on', () => {
  const p = makePlate({ id: 'a', range: 100, width: 2, height: 2, e: 0.05 });
  const h = firstPlateHit(flightLine(700), [p]);
  assert.ok(h && Math.abs(h.pos[0] - 100) < 1e-9 && h.theta < 1e-9);
  assert.ok(Math.abs(h.t - 100 / 700) < 1e-12 && Math.abs(h.w - (0.5 - 1)) < 1e-9);
});

test('a sloped plate gives that obliquity; missing the plate gives no hit', () => {
  const p = makePlate({ id: 'a', range: 100, width: 2, height: 2, e: 0.05, slope: 30 });
  assert.ok(Math.abs(firstPlateHit(flightLine(700), [p]).theta - 30 * Math.PI / 180) < 1e-9);
  assert.equal(firstPlateHit(flightLine(700, 0.5, 5), [p]), null);
  assert.equal(firstPlateHit(flightLine(700, 3.5), [p]), null);
});

test('thin plate perforates, thick stops, steep angle ricochets and leaves reflected', () => {
  const mk = (e, slope) => makePlate({ id: 'a', range: 100, width: 2, height: 2, e, slope });
  const go = (e, slope) => resolveHit(model, ap, firstPlateHit(flightLine(700), [mk(e, slope)]));
  const thin = go(0.03, 0), thick = go(0.2, 0), steep = go(0.03, 72);
  assert.equal(thin.outcome, 'perforated'); assert.ok(thin.out[0] > 0 && thin.out[0] < 700);
  assert.equal(thick.outcome, 'stopped'); assert.equal(thick.out, null);
  assert.equal(steep.outcome, 'ricochet'); assert.ok(steep.out[1] > 0, 'reflected upward from a plate leaning back');
});

import { createSim } from './sim.js';
import range from '../data/range.js';
import { PLACEHOLDER_ROUND, standardConditions } from './defaults.js';

test('through the sim: a plate in the way changes the flight and is reported in the result', () => {
  const sim = createSim({ range }), results = [];
  sim.bus.on('shotResult', (r) => results.push(r));
  const plate = makePlate({ id: 'p1', range: 300, width: 3, height: 3, e: 0.2 }, -0.9);
  const spec = { round: PLACEHOLDER_ROUND, elevation: 0.0025, traverse: 0, conditions: standardConditions(), seed: 1 };
  const free = sim.fire(spec), plated = sim.fire({ ...spec, plates: [plate], armourModel: model });
  assert.equal(results[0].armour, null);
  assert.equal(results[1].armour.outcome, 'stopped');
  assert.ok(plated.result.rangeFlat < 301 && free.result.rangeFlat > 400, `${plated.result.rangeFlat} vs ${free.result.rangeFlat}`);
});
