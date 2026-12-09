import { test } from 'node:test';
import assert from 'node:assert/strict';
import { burstReport } from './burst.js';
import { ROUNDS } from './defaults.js';

test('an HE burst reports fragment speed, blast, lethal radius and a crater in soil but none on a plate', () => {
  const g = burstReport(ROUNDS.he, [900, 0, 0], [0, -100, 0], null), p = burstReport(ROUNDS.he, [900, 1, 0], [0, 0, 0], 'pz3-hullSide');
  assert.ok(g.fragmentSpeed > 800 && g.fragmentSpeed < 1200, 'v0 ' + g.fragmentSpeed);
  assert.ok(g.blastRadius > 1 && g.craterRadius > 0.2 && g.lethalRadius >= 5);
  assert.equal(p.craterRadius, 0); assert.equal(p.onPlate, 'pz3-hullSide');
});
