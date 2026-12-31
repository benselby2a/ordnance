import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shellPath, viewsOfHit, REACH } from './hitpath.js';

const near = (a, b, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${why}: ${a} not ${b}`));
const hit = [0, 1, -100], dir = [0, 0, -2];

test('a shell that stops has only its way in, ending at the hit', () => {
  const p = shellPath({ hit, dir, normal: [0, 0, 1], outcome: 'embedded' });
  assert.equal(p.length, 1); near(p[0].from, [0, 1, -100 + REACH], 'from the gun'); near(p[0].to, hit, 'to the hit');
});
test('a ricochet leaves along the mirror of its path', () => {
  const s = Math.SQRT1_2, p = shellPath({ hit, dir, normal: [0, s, s], outcome: 'ricochet' });
  assert.equal(p[1].kind, 'off'); near(p[1].from, hit, 'from the hit'); near(p[1].to, [0, 1 + REACH, -100], 'straight up off a 45 degree plate');
});
test('a perforation goes on inside, no further than the shell did', () => {
  const p = shellPath({ hit, dir, normal: [0, 0, 1], outcome: 'perforated', inside: [0.6, 0, -0.8], depth: 2 });
  assert.equal(p[1].kind, 'inside'); near(p[1].to, [1.2, 1, -101.6], 'two metres on, the way it turned');
  near(shellPath({ hit, dir, outcome: 'perforated', depth: 9 })[1].to, [0, 1, -103], 'capped at three metres');
});
test('the hit is looked at from outside the plate, and never from below or straight above', () => {
  for (const n of [[0, 0, 1], [0.6, 0, 0.8], [0, 0.8, 0.6], [0, 1, 0.05], null]) for (const v of viewsOfHit(dir, n)) {
    assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9); assert.ok(v[1] > 0 && v[1] < 0.995, `${n}: ${v}`);
    const m = n ?? [0, 0, 1]; assert.ok(v[0] * m[0] + v[1] * m[1] + v[2] * m[2] > 0.1, `in front of the plate ${n}: ${v}`);
  }
});
