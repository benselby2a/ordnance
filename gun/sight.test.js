import { test } from 'node:test';
import assert from 'node:assert/strict';
import gunData from '../data/guns/qf6pdr.js';
import { load } from '../data/load.js';
import { PLACEHOLDER_ROUND as R } from '../sim/defaults.js';
import { shoot } from '../sim/solve.js';
import { graticule, markPixels } from './sight.js';

const gun = load(gunData, 'gun');
const g = graticule(gun, R);

test('each range mark, fired at its own elevation, lands at that range within one minute of arc', () => {
  const MIN = Math.PI / 10800;
  for (const m of g.range) {
    const landed = shoot(R, m.elev).range;
    const slope = (shoot(R, m.elev + MIN).range - landed);   // metres of range per minute of arc here
    assert.ok(Math.abs(landed - m.yd * 0.9144) <= slope, `${m.yd} yd landed at ${landed / 0.9144} yd`);
  }
});

test('marks rise with range, and lead marks widen with speed', () => {
  assert.ok(g.range.every((m, i) => i === 0 || m.elev > g.range[i - 1].elev));
  assert.ok(g.lead.every((m, i) => i === 0 || m.angle > g.lead[i - 1].angle));
});

test('pixel positions scale with the field of view', () => {
  const wide = markPixels(g, 0.2, 400), narrow = markPixels(g, 0.1, 400);
  assert.ok(Math.abs(narrow.range[3].y) > Math.abs(wide.range[3].y) * 1.9);
  assert.ok(wide.range.every((m, i) => i === 0 || m.y > wide.range[i - 1].y), 'longer ranges sit lower on the reticle');
});
