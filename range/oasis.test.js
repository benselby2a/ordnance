import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildOasis } from './oasis.js';
import { makeHeight, OASIS } from './heightfield.js';

const h = makeHeight(1);

test('the oasis is a hollow with a pond, clear of the firing lane', () => {
  assert.ok(h(OASIS.x, OASIS.z) < -0.3, 'the pond sits below the rim');
  assert.ok(Math.abs(h(OASIS.x, OASIS.z - 3)) > 0 && h(OASIS.x + OASIS.hollow * 2, OASIS.z) > h(OASIS.x, OASIS.z));
  assert.ok(Math.abs(OASIS.x) - OASIS.hollow > 45, 'the hollow stays out of the level lane');
});

test('palms stand on the ground, ring the water, and can be knocked down', () => {
  const sc = new THREE.Scene(), o = buildOasis(sc, { groundAt: h });
  assert.ok(o.palms.length >= 20);
  for (const p of o.palms) { assert.ok(Math.hypot(p.x - OASIS.x, p.z - OASIS.z) > OASIS.pond + 1.5, 'not in the water'); assert.ok(Math.abs(p.x) > 45, 'off the lane'); }
  assert.ok(o.triangles > 10000 && o.triangles < 60000, `${o.triangles} triangles`);
  assert.ok(o.waterY < 0 && o.waterY > -OASIS.depth);
  const p0 = o.palms[0], broke = o.destroyNear(p0.x, p0.z, 1);
  assert.ok(broke.length >= 1 && p0.gone);
  assert.equal(o.destroyNear(p0.x, p0.z, 1).length, 0, 'a palm falls once');
  o.dispose();
});
