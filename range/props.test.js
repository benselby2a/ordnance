import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import range from '../data/range.js';
import { trunnionRender } from '../sim/frames.js';
import { buildProps } from './props.js';
import { wearPit } from './pit-model.js';

const ground = () => 0;
test('each board stands at its exact distance from the trunnion, to one side of the firing lane', () => {
  const scene = new THREE.Scene(), tr = trunnionRender(range);
  const p = buildProps(scene, { range, groundAt: ground });
  assert.equal(p.boards.length, range.boardsYd.length);
  p.boards.forEach((b, i) => {
    assert.ok(Math.abs((tr.z - b.position.z) - range.boardsYd[i] * 0.9144) < 1e-9, `${b.yd} yd`);
    assert.ok(Math.abs(b.position.x) >= 6, 'off the centre line');
  });
  p.dispose();
});

test('boards sit on the ground they are given', () => {
  const p = buildProps(new THREE.Scene(), { range, groundAt: (x, z) => 2 + 0.001 * -z });
  for (const b of p.boards) assert.ok(Math.abs(b.position.y - (2 + 0.001 * -b.position.z)) < 1e-12);
});


test('the modelled sandbags and boxes take the places of the code-drawn ones, none lost', () => {
  const p = buildProps(new THREE.Scene(), { range, groundAt: ground }), scene = new THREE.Group(), n = p.pit.bags.count;
  for (const name of ['bag0', 'bag1', 'bag2', 'crate', 'crateOpen']) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3)); m.name = name; scene.add(m); }
  wearPit(p.pit, { scene });
  const bags = p.group.children.filter((o) => o.name.startsWith('model_bag'));
  assert.equal(bags.length, 3); assert.equal(bags.reduce((s, b) => s + b.count, 0), n);
  assert.ok(!p.group.children.includes(p.pit.bags), 'the plain bags are gone');
  for (const c of p.pit.crates) assert.ok(c.group.children.some((o) => o.name === (c.open ? 'model_crateOpen' : 'model_crate')));
  p.dispose();
});
