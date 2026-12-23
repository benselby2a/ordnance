import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIGS, modelFor, variant } from './tank-model.js';
import { trackPath } from './trackpath.js';

test('each version of the armour data uses the right model and parts', () => {
  assert.equal(modelFor('J'), 'pz3'); assert.equal(modelFor('L'), 'pz3'); assert.equal(modelFor('M'), 'm13');
  for (const v of ['4F', '4G', '4H', 'P']) assert.equal(modelFor(v), null, v);   // still drawn in code
  assert.equal(variant('L').gun, 'gunLong'); assert.equal(variant('J').gun, 'gunShort'); assert.deepEqual(variant('H').extra, ['boltedFront']);
});
test('the tracks lie on the ground, wrap the wheels and stay under the fenders', () => {
  for (const [name, R] of Object.entries(RIGS)) {
    const W = R.wheels, L = W[W.length - 1], { points } = trackPath([[R.sprocket[0], R.sprocket[1], R.sprocket[2] + 0.018], [R.idler[0], R.idler[1], R.idler[2] + 0.012], [W[0][0], W[0][1], R.wheelR + 0.012], [L[0], L[1], R.wheelR + 0.012], ...R.rollers.map(([x, y]) => [x, y, R.rollerR + 0.008])], R.pitch);
    const ys = points.map((p) => p.y), lowest = Math.min(...ys), highest = Math.max(...ys);
    assert.ok(lowest > 0.0 && lowest < 0.06, `${name}: the track rests at ${lowest}`); assert.ok(highest < 1.24, `${name}: the track reaches ${highest}`);
    for (const [x] of W) assert.ok(x < R.sprocket[0] && x > R.idler[0]);
  }
});
