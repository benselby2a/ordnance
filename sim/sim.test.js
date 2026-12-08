import { test } from 'node:test';
import assert from 'node:assert/strict';
import range from '../data/range.js';
import { toRender, toBallistic, trunnionRender, ballisticGround } from './frames.js';
import { createSim, hashNumbers } from './sim.js';
import { EVENTS } from './events.js';

const origin = trunnionRender(range);

test('frame conversion is a rotation and round-trips', () => {
  const b = { x: 1000, y: 12, z: -3 };
  const r = toRender(b, { x: 0, y: 0, z: 0 });
  assert.deepEqual(r, { x: -3, y: 12, z: -1000 });              // downrange is -z, right is +x
  assert.deepEqual(toBallistic(toRender(b, origin), origin), b);
  const v = { x: 800, y: 5, z: 2 };
  assert.deepEqual(toBallistic(toRender(v, origin, true), origin, true), v);
});

test('the trunnion sits at the height from data/range.js', () => {
  assert.equal(origin.y, range.trunnionHeight.v);
  assert.deepEqual(toRender({ x: 0, y: 0, z: 0 }, origin), origin);
});

test('ballistic ground follows the render ground', () => {
  const g = ballisticGround((x, z) => 0.5 + 0.001 * -z, origin);   // rises downrange
  assert.ok(Math.abs(g(100, 0) - (0.5 + 0.001 * (100 + origin.z) - origin.y)) < 1e-12);
});

const conditions = { groundTemp: 288.15, groundPressure: 101325, humidity: 0, altitude: 0, wind: { speed: 0, direction: 0 }, refHeight: 2, windExponent: 0.14 };
const round = { id: 'test', mass: 2.86, diameter: 0.057, cd: [[0, 0.3], [5, 0.3]], formFactor: 1, muzzleVelocity: 823 };

test('firing emits the events in order and returns a result', () => {
  const sim = createSim({ range });
  const seen = [];
  for (const name of Object.values(EVENTS)) sim.bus.on(name, () => seen.push(name));
  const { result, trajectory } = sim.fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1 });
  assert.deepEqual(seen, ['fired', 'shotExit', 'impact', 'shotResult']);
  assert.ok(result.rangeFlat > 500 && result.timeOfFlight > 0);
  assert.equal(trajectory.pos.length, trajectory.t.length * 3);
  assert.ok(trajectory.pos[2] === origin.z - 0 || Math.abs(trajectory.pos[2] - 0) < 1e-12);  // starts at the muzzle (render z of the trunnion)
});

test('the same shot gives the same hash; a different shot does not', () => {
  const a = createSim({ range }).fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1 }).result.hash;
  const b = createSim({ range }).fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1 }).result.hash;
  const c = createSim({ range }).fire({ round, elevation: 0.021, traverse: 0, conditions, seed: 1 }).result.hash;
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[0-9a-f]{8}$/);
});

test('hash differs when one number differs in the last bit', () => {
  const x = 1.2345;
  const y = x + Number.EPSILON;
  assert.notEqual(hashNumbers([x]), hashNumbers([y]));
});

test('the shot lands on a rising ground sooner than on flat ground', () => {
  const sim = createSim({ range });
  const flat = sim.fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1 }).result.rangeFlat;
  const rising = createSim({ range }).fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1, groundAtRender: (x, z) => Math.max(0, -z - 300) * 0.05 }).result.rangeFlat;
  assert.ok(rising < flat);
});

test('a shot that never lands throws before any event', () => {
  const sim = createSim({ range }), seen = [];
  for (const name of Object.values(EVENTS)) sim.bus.on(name, () => seen.push(name));
  assert.throws(() => sim.fire({ round, elevation: 0.02, traverse: 0, conditions, seed: 1, groundAtRender: () => -1e9 }), /never reached the ground/);
  assert.deepEqual(seen, []);
});
