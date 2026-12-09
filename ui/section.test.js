import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectionGeometry } from './section.js';

test('section geometry: path length grows with angle; a stopped shot goes in less than a perforating one', () => {
  const plate = { e: 0.05 };
  const base = { theta: 0, energyFraction: 0.5, eEff: 0.05, outcome: 'stopped' };
  assert.ok(Math.abs(sectionGeometry(base, plate).along - 0.05) < 1e-12);
  const oblique = sectionGeometry({ ...base, theta: Math.PI / 3 }, plate);
  assert.ok(Math.abs(oblique.along - 0.1) < 1e-9);
  const stopped = sectionGeometry(base, plate), through = sectionGeometry({ ...base, outcome: 'perforated', energyFraction: 1.5 }, plate);
  assert.ok(stopped.depth > 0 && stopped.depth < through.depth);
  assert.equal(sectionGeometry({ ...base, outcome: 'ricochet' }, plate).depth, 0);
});
