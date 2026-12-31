import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achieved, status, starText, parseBest, outOfAction, stopsIn } from './challenges.js';
import { tutorialStep, TUTORIAL_STEPS } from './tutorial.js';
import { SCENARIOS } from './scenarios.js';

test('goals', () => {
  assert.ok(achieved('perforate', 'perforated', null)); assert.ok(!achieved('perforate', 'ricochet', null));
  assert.ok(achieved('knockout', 'x', { fire: true, dead: [] })); assert.ok(achieved('knockout', 'x', { dead: ['a', 'b'] }));
  assert.ok(!achieved('knockout', 'x', { dead: ['a'] })); assert.ok(!achieved('knockout', 'x', null));
});
test('a mission target counts only when out of action', () => {
  assert.ok(!achieved('knockout', 'perforated', { dead: [], hits: 1, perforations: 1 }));   // pierced, nothing vital hit
  assert.ok(!achieved('knockout', 'perforated', { dead: ['driver'], gunOut: false, tracks: [] }));   // one crew dead, everything else works
  assert.ok(!achieved('knockout', 'perforated', { dead: [], gunOut: true, tracks: [] }));   // gun out but it can still move
  assert.ok(achieved('knockout', 'perforated', { dead: [], gunOut: true, tracks: ['left'] }));   // no gun and no drive
  assert.ok(achieved('knockout', 'perforated', { dead: ['gunner'], engineOut: true }));
  assert.ok(achieved('knockout', 'perforated', { dead: ['loader'], gunOut: true }));   // a crew death and the gun out
  assert.ok(achieved('knockout', 'burst', { wrecked: true, dead: [] }));
});
test('every knocked out vehicle rolls to a stop, and never stops dead', () => {
  const t = (o) => ({ dead: [], tracks: [], ...o });
  for (const o of [{ dead: ['gunner', 'loader'] }, { dead: ['loader'], gunOut: true }, { fire: true }, { ammoBlown: true }, { wrecked: true }, { dead: ['driver'], gunOut: true }]) {
    assert.ok(outOfAction(t(o))); assert.ok(stopsIn(t(o)) >= 2, JSON.stringify(o));
  }
  assert.ok(stopsIn(t({ tracks: ['left'] })) >= 2 && stopsIn(t({ engineOut: true })) >= 2);   // still fighting, but going nowhere
  assert.equal(stopsIn(t({ dead: ['loader'] })), 0); assert.equal(stopsIn(t({ gunOut: true })), 0); assert.equal(stopsIn(t({})), 0);
});
test('status and stars', () => {
  const ch = { goal: 'perforate', shots: 3, par: 1 };
  assert.deepEqual(status(ch, 1, true), { state: 'won', stars: 3, left: 2 });
  assert.equal(status(ch, 2, true).stars, 2); assert.equal(status(ch, 3, true).stars, 1);
  assert.equal(status(ch, 2, false).state, 'playing'); assert.equal(status(ch, 3, false).state, 'lost');
  assert.equal(starText(2), '★★☆');
});
test('best scores are read defensively', () => {
  assert.deepEqual(parseBest('{"a":3,"b":9,"c":"x"}'), { a: 3 }); assert.deepEqual(parseBest('nope'), {}); assert.deepEqual(parseBest('null'), {});
});
test('the tutorial follows the drill through a first shot', () => {
  const st = (o) => ({ breech: 'closed', chamber: null, selected: 'ap', cocked: true, pending: false, ...o });
  assert.equal(tutorialStep(st({}), {}).i, 1);
  assert.equal(tutorialStep(st({ breech: 'open' }), {}).i, 2); assert.equal(tutorialStep(st({ breech: 'open' }), {}).tab, 'ammo');
  assert.equal(tutorialStep(st({ breech: 'open' }), { chosen: true }).i, 3);
  assert.equal(tutorialStep(st({ breech: 'open', chamber: { kind: 'round', home: false } }), {}).i, 3);
  assert.match(tutorialStep(st({ breech: 'open', chamber: { kind: 'round', home: true } }), {}).text, /CLOSE/);
  assert.equal(tutorialStep(st({ chamber: { kind: 'round', home: true } }), {}).i, 4);
  assert.match(tutorialStep(st({ chamber: { kind: 'round', home: true } }), { laid: true }).text, /FIRE/);
  assert.ok(tutorialStep(st({ chamber: { kind: 'case' } }), { fired: true }).done);
  assert.equal(tutorialStep(st({}), { fired: true }).of, TUTORIAL_STEPS);
});
test('scenario flags', () => {
  const ch = SCENARIOS.filter((s) => s.challenge); assert.ok(ch.length >= 4);
  for (const s of ch) { assert.ok(s.challenge.par >= 1 && s.challenge.par <= s.challenge.shots, s.id); assert.ok(['perforate', 'knockout'].includes(s.challenge.goal)); }
  assert.equal(SCENARIOS.filter((s) => s.tutorial).length, 1);
});
