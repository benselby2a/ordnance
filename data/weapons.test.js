import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, anyCampaignFinished, weaponState } from './weapons.js';
import { CAMPAIGNS } from './campaigns.js';

const [six, field] = WEAPONS;
const finished = Object.fromEntries(CAMPAIGNS[0].missions.map((m) => [m.id, 1]));
const fourOfFive = Object.fromEntries(CAMPAIGNS[0].missions.slice(0, 4).map((m) => [m.id, 1]));

test('the 6-pounder is always open', () => assert.equal(weaponState(six, CAMPAIGNS, {}).open, true));

test('the unfinished 25-pounder offers its early build, or else says what will unlock it', () => {
  const st = weaponState(field, CAMPAIGNS, {});
  assert.equal(st.open, true); assert.equal(st.href, 'field.html'); assert.match(st.note, /testing/);
  const none = { ...field, preview: null };
  assert.equal(weaponState(none, CAMPAIGNS, {}).open, false);
  assert.match(weaponState(none, CAMPAIGNS, {}).note, /Finish a 6-pounder campaign/);
  assert.equal(weaponState(none, CAMPAIGNS, finished).note, 'Coming soon.');
});

test('a built 25-pounder opens only once a campaign is finished', () => {
  const built = { ...field, built: true, preview: null };
  assert.equal(weaponState(built, CAMPAIGNS, {}).open, false);
  assert.equal(weaponState(built, CAMPAIGNS, finished).open, true);
});

test('four of five missions is not a finished campaign', () => assert.equal(anyCampaignFinished(CAMPAIGNS, fourOfFive), false));
