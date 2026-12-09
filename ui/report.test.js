import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportRows } from './report.js';

test('empty report shows dashes; a shot shows period units, or metric', () => {
  assert.ok(reportRows(null, false).every((r) => r[1] === '--'));
  const r = { muzzleVelocity: 853, peakPressure: 46000 * 6894.757, barrelTime: 0.0083, recoil: 29.75 * 0.0254, heat: 9, efc: 2 };
  const p = Object.fromEntries(reportRows(r, false)), m = Object.fromEntries(reportRows(r, true));
  assert.equal(p['Time in barrel'], '8.3 ms'); assert.equal(p['Recoil'], '29.8 in'); assert.equal(p['Peak pressure'], '46,000 psi'); assert.equal(p['Barrel heat'], '+16 °F');
  assert.equal(m['Recoil'], '756 mm'); assert.equal(m['Peak pressure'], '317 MPa'); assert.equal(m['Barrel heat'], '+9 °C');
});
