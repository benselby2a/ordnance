import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, speed, arc, height, seconds } from './format.js';

test('period and metric forms', () => {
  assert.equal(distance(914.4, false), '1,000 yd');
  assert.equal(distance(914.4, true), '914 m');
  assert.equal(speed(304.8, false), '1,000 ft/s');
  assert.equal(arc(41), '0° 41′');
  assert.equal(arc(125), '2° 05′');
  assert.equal(arc(-30), '-0° 30′');
  assert.equal(height(0.3048 * 3 + 0.0254 * 2, false), '3 ft 2 in');
  assert.equal(height(-1.234, true), '-1.23 m');
  assert.equal(seconds(2.4), '2.40 s');
});

test('a tiny negative height never prints a minus zero', () => {
  assert.equal(height(-0.001, true), '0.00 m');
  assert.equal(height(-0.001, false), '0 ft 0 in');
});
