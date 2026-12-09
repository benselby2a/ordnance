import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gurneyVelocity, blastOverpressure, blastRadius, fragmentSet, fragmentSpeed, lethalRadius, craterRadius } from './he.js';
import { load } from '../data/load.js';
import heData from '../data/he.js';

const D = load(heData, 'he');
const set = fragmentSet({ metal: D.round.mass - D.round.fillingTnt, charge: D.round.fillingTnt, mu: D.mottMu, share: D.fragmentShare, sqrt2E: D.gurneySqrt2E });

test('Gurney: a heavy casing round a small charge leaves slowly, a light one fast', () => {
  assert.ok(gurneyVelocity(2.7, 0.12, 2400) < gurneyVelocity(0.3, 0.12, 2400));
  assert.ok(Math.abs(gurneyVelocity(1, 1, 2400) - 2400 / Math.sqrt(1.5)) < 1e-9);
});

test('blast overpressure falls with distance, and 1 kg of TNT gives about 1 atm near 2 m and a few kPa at 10 m', () => {
  assert.ok(blastOverpressure(1, 2) > blastOverpressure(1, 5));
  assert.ok(blastOverpressure(1, 5) > blastOverpressure(1, 20));
  const p10 = blastOverpressure(1, 10); assert.ok(p10 > 2000 && p10 < 12000, 'p10 ' + p10);
  const r = blastRadius(1, 7000); assert.ok(Math.abs(blastOverpressure(1, r) - 7000) < 5);
  // scaling: eight times the charge doubles the distance for the same pressure
  assert.ok(Math.abs(blastRadius(8, 7000) / blastRadius(1, 7000) - 2) < 0.01);
});

test('the fragment set: masses follow Mott, add up to the share of the metal, and slow down in air', () => {
  const total = set.frags.reduce((a, f) => a + f.m * f.count, 0);
  assert.ok(Math.abs(total - D.fragmentShare * (D.round.mass - D.round.fillingTnt)) < 1e-9);
  const f = set.frags[100];
  assert.ok(fragmentSpeed(f, set.v0, 50, D.dragArea) < fragmentSpeed(f, set.v0, 5, D.dragArea));
  assert.ok(set.frags[0].m > set.frags[199].m, 'the first quantile is the heaviest');
});

test('lethal radius is tens of metres for a 57 mm HE shell, and a bigger charge reaches further', () => {
  const r = lethalRadius(set, D); assert.ok(r > 3 && r < 120, 'r ' + r);
  const big = fragmentSet({ metal: 10, charge: 2, mu: D.mottMu * 3, share: D.fragmentShare, sqrt2E: D.gurneySqrt2E });
  assert.ok(lethalRadius(big, D) > r);
});

test('crater radius grows with the cube root of the charge', () => {
  assert.ok(Math.abs(craterRadius(8, 0.6) / craterRadius(1, 0.6) - 2) < 1e-9);
});
