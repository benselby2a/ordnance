import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupFrame, EL } from './groupframe.js';

/** Where a point falls in the picture: -1..1 across and upright. */
function seen(p, { at, fit }, tan) {
  const c = Math.cos(EL), s = Math.sin(EL), d = p.map((v, i) => v - at[i]);   // the camera is on the +z side
  const depth = fit - (d[2] * c + d[1] * s); return [d[0] / depth / tan.h, (d[1] * c - d[2] * s) / depth / tan.v, depth];
}
const v = Math.tan(20 * Math.PI / 180), shapes = { phone: { h: v * 0.5, v }, wide: { h: v * 2.1, v } };
const groups = { abreast: [[-30, 1, -400], [30, 1, -400]], 'one behind the other': [[-7, 1, -300], [7, 1, -390]], three: [[-20, 1, -300], [5, 3, -350], [60, 1, -420]], alone: [[4, 1, -200]] };

test('every target is in the picture, clear of the edges and the controls, on any screen', () => {
  for (const [who, tan] of Object.entries(shapes)) for (const [name, pts] of Object.entries(groups)) {
    const F = groupFrame(pts, [0, 0, 1], tan);
    for (const p of pts) { const [x, y, depth] = seen(p, F, tan); assert.ok(depth > 5 && Math.abs(x) < 0.95 && y < 0.8 && y > (who === 'wide' ? -0.15 : -0.5), `${name} on a ${who}: ${x.toFixed(2)}, ${y.toFixed(2)}`); }
  }
});
test('it stands no further off than it must', () => {
  assert.ok(groupFrame(groups.alone, [0, 0, 1], shapes.phone).fit < 30); assert.ok(groupFrame(groups['one behind the other'], [0, 0, 1], shapes.phone).fit < 130);
});
