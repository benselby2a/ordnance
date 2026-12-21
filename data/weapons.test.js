import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, anyCampaignFinished, weaponState } from './weapons.js';
import { CAMPAIGNS } from './campaigns.js';

const [six, field] = WEAPONS;
const finished = Object.fromEntries(CAMPAIGNS[0].missions.map((m) => [m.id, 1]));
const fourOfFive = Object.fromEntries(CAMPAIGNS[0].missions.slice(0, 4).map((m) => [m.id, 1]));

test('the 6-pounder is always open', () => assert.equal(weaponState(six, CAMPAIGNS, {}).open, true));

test('the 25-pounder is not built, and says what will unlock it', () => {
  assert.equal(weaponState(field, CAMPAIGNS, {}).open, false);
  assert.match(weaponState(field, CAMPAIGNS, {}).note, /Finish a 6-pounder campaign/);
  assert.equal(weaponState(field, CAMPAIGNS, finished).note, 'Coming soon.');
});

test('a built 25-pounder opens only once a campaign is finished', () => {
  const built = { ...field, built: true };
  assert.equal(weaponState(built, CAMPAIGNS, {}).open, false);
  assert.equal(weaponState(built, CAMPAIGNS, finished).open, true);
});

test('four of five missions is not a finished campaign', () => assert.equal(anyCampaignFinished(CAMPAIGNS, fourOfFive), false));
