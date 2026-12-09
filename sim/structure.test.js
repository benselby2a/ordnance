import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStructure, resolveStructure } from './structure.js';
import { ROUNDS } from './defaults.js';
import { load } from '../data/load.js';
import data from '../data/structures.js';

const D = load(data, 'structure');
const hit = (t, v, ang = 0) => ({ plate: t.plates[0], vel: [-v * Math.cos(ang), 0, v * Math.sin(ang)], pos: t.plates[0].c, t: 0, u: 0, w: 0, theta: ang });

test('a wall and a parapet build with one plate and three men behind', () => {
  for (const k of ['brick', 'sandbags']) { const t = buildStructure(k, D, { range: 90 }); assert.equal(t.plates.length, 1); assert.equal(t.parts.length, 3); assert.equal(t.plates[0].tankId, 'wall'); }
});

test('a 6-pdr shot gets through one brick course but a double thickness of sandbags stops a slow one', () => {
  const pen = { d: 0.057, m: 2.86 };
  const b = buildStructure('brick', D, { range: 90, yaw: 0 }), r1 = resolveStructure(b, pen, hit(b, 800));
  assert.equal(r1.outcome, 'perforated'); assert.ok(r1.vResidual > 0 && r1.vResidual < 800 && r1.vLimit < 800);
  const s = buildStructure('sandbags', D, { range: 90, layers: 3 }), r2 = resolveStructure(s, pen, hit(s, 120));
  assert.equal(r2.outcome, 'stopped'); assert.equal(r2.out, null);
  assert.ok(buildStructure('brick', D, { range: 90, layers: 2 }).plates[0].e > b.plates[0].e);
  assert.ok(ROUNDS.ap.mass > 0);
});
