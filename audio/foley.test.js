import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foleyPlan, rng, roomImpulse } from './foley.js';
import { PARTS, strikeModes, transientFreq, bounces, BAR } from './modal.js';

const kinds = ['openBreech', 'closeBreech', 'load', 'ram', 'unload', 'recock'];

test('every drill action has sounds, in range, naming real parts', () => {
  for (const k of kinds) {
    const p = foleyPlan(k, 1.2);
    assert.ok(p.length >= 2, k);
    for (const e of p) { assert.ok(e.t >= 0 && e.t <= 1.2 + 0.1, k + ' ' + JSON.stringify(e)); if (e.type === 'strike') assert.ok(PARTS[e.part] && e.v > 0 && e.v <= 1); }
  }
  assert.deepEqual(foleyPlan('chooseRound', 1), []);
});

test('a quicker action strikes harder; a fired case bounces on the ground', () => {
  const slam = (d) => foleyPlan('closeBreech', d).find((e) => e.type === 'strike' && e.part === 'block').v;
  assert.ok(slam(0.3) > slam(1.5));
  const brass = (o) => foleyPlan('openBreech', 1, o).filter((e) => e.part === 'brass');
  assert.equal(brass({}).length, 0);
  const b = brass({ eject: true }); assert.ok(b.length >= 3 && b[0].v > b[b.length - 1].v);
  assert.ok(b[1].t - b[0].t > b[2].t - b[1].t, 'bounces come quicker and quicker');
});

test('modes: inharmonic, brass rings higher than the block, a harder hit is louder and brighter', () => {
  const soft = strikeModes('block', 0.2), hard = strikeModes('block', 1);
  assert.ok(hard[0].g > soft[0].g && hard[3].g / hard[0].g > soft[3].g / soft[0].g);
  assert.ok(Math.abs(hard[1].f / hard[0].f - BAR[1]) < 1e-9 && hard[1].f / hard[0].f !== 2);
  assert.ok(strikeModes('brass', 1)[0].f > hard[0].f * 5);
  assert.ok(strikeModes('plate', 1, { decay: 2 })[0].tau > strikeModes('plate', 1)[0].tau);
  assert.ok(transientFreq('latch', 1) > transientFreq('latch', 0.2));
  assert.throws(() => strikeModes('nothing', 1));
});

test('bounces: speeds fall by the restitution, and the generator and room are deterministic', () => {
  const b = bounces(1, 0.5); assert.ok(Math.abs(b[1].v - 0.5) < 1e-9 && Math.abs(b[2].v - 0.25) < 1e-9);
  assert.equal(rng(3)(), rng(3)()); assert.notEqual(rng(3)(), rng(4)());
  const ir = roomImpulse(8000); assert.ok(ir.length === 3600 && ir.some((x) => x !== 0));
  assert.deepEqual(Array.from(roomImpulse(8000).slice(0, 50)), Array.from(ir.slice(0, 50)));
});
