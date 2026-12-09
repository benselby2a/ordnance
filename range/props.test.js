import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import range from '../data/range.js';
import { trunnionRender } from '../sim/frames.js';
import { buildProps } from './props.js';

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

