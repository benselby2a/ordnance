import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, DEFAULT_SCENARIO, scenarioById, menuChoices, GUNS } from './scenarios.js';
import { FORM_LIMITS } from './conditions.js';

test('scenario ids are unique, the default exists and unknown ids fall back to it', () => {
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, SCENARIOS.length);
  assert.equal(scenarioById(DEFAULT_SCENARIO).id, DEFAULT_SCENARIO);
  assert.equal(scenarioById('nonsense').id, DEFAULT_SCENARIO); assert.equal(scenarioById(undefined).id, DEFAULT_SCENARIO);
});
test('every scenario has a known target kind, a sane range and weather inside the form limits', () => {
  const kinds = ['plate', 'panzer', 'truck', 'halftrack', 'brick', 'sandbags'];
  for (const s of SCENARIOS) {
    assert.ok(kinds.includes(s.target.kind), s.id); assert.ok(s.target.rangeYd >= 50 && s.target.rangeYd <= 2000, s.id);
    assert.ok(s.title && s.note, s.id);
    for (const [k, v] of Object.entries(s.weather)) { const [lo, hi] = FORM_LIMITS[k]; assert.ok(v >= lo && v <= hi, `${s.id} ${k}`); }
  }
});
test('menu choices are read defensively', () => {
  const levels = { recruit: 1, gunner: 1, expert: 1 };
  assert.deepEqual(menuChoices(null, levels), { scenario: DEFAULT_SCENARIO, level: 'gunner', year: 1944 });
  assert.deepEqual(menuChoices({ scenario: 'long', level: 'expert', year: 1942 }, levels), { scenario: 'long', level: 'expert', year: 1942 });
  assert.deepEqual(menuChoices({ scenario: 'x', level: 'x', year: 1999 }, levels), { scenario: DEFAULT_SCENARIO, level: 'gunner', year: 1944 });
  assert.equal(GUNS.length, 2);
});
