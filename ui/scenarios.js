// The scenarios on the start menu: a target, how far off, and the weather. Pure data and two helpers, so they can be tested in Node.
// A scenario only sets where things start; the target and weather are set on the start menu (ui/setup.js).
// target keys are the panel's (kind, rangeYd, version, yawDeg, thicknessMm, set, layers ...); weather keys are the conditions form's.

import { missionScenarios } from '../data/campaigns.js';

export const SCENARIOS = [
  { id: 'tutorial', title: 'Tutorial: your first shot', note: 'A guided first shot at a Panzer III 100 yd away: open, load, lay, fire.', tutorial: true,
    target: { kind: 'panzer', version: 'J', rangeYd: 100, yawDeg: 30, turretDeg: 0, zM: 9 }, weather: {} },   // zM: 9 m to the right of the line of fire, so the player has to traverse onto it
  { id: 'proving', tod: 'midday', title: 'Proving ground', note: 'Free practice: a Panzer III J at 100 yd on a standard day.',
    target: { kind: 'panzer', version: 'J', rangeYd: 100, yawDeg: 30, turretDeg: 0 }, weather: {} },
  { id: 'armour', tod: 'midday', title: 'Armour test', note: 'Three 50 mm plates at 500 yd, tilted to different angles. See how slope changes what gets through.',
    target: { kind: 'plate', set: 'slopes', rangeYd: 500, thicknessMm: 50 }, weather: {} },
  { id: 'duel', tod: 'morning', title: 'Panzer at 500 yd', note: 'A Panzer III H at long range, side on, with a crosswind to allow for.',
    target: { kind: 'panzer', version: 'H', rangeYd: 500, yawDeg: 60, turretDeg: 0 }, weather: { windMph: 8, windDeg: 90 } },
  { id: 'long', tod: 'evening', title: 'Long shot', note: 'A Panzer III L at 1,000 yd in a head wind. Bring your range tables.',
    target: { kind: 'panzer', version: 'L', rangeYd: 1000, yawDeg: 20, turretDeg: 0 }, weather: { windMph: 10, windDeg: 170, tempC: 28 } },
  { id: 'moving', title: 'Crossing target', note: 'A Panzer III J driving across at 10 mph, 400 yd away. The shell takes time to arrive: lead it.',
    target: { kind: 'panzer', version: 'J', rangeYd: 400, yawDeg: 90, speedMph: 10, dir: 1 }, weather: {} },
  { id: 'closing', tod: 'morning', title: 'Closing target', note: 'A Panzer III L coming straight at you from 700 yd at 12 mph: the range shrinks while the shell flies.',
    target: { kind: 'panzer', version: 'L', rangeYd: 700, yawDeg: 0, speedMph: 12, dir: -1, course: 'along', route: 'once' }, weather: {} },
  { id: 'soft', tod: 'midday', years: [1944], title: 'Soft targets', note: 'A 3-ton truck at 300 yd. Armour-piercing goes straight through: HE (1944 gun) does the damage.',
    target: { kind: 'truck', rangeYd: 300, yawDeg: 45 }, weather: {} },
  { id: 'wall', title: 'Behind the wall', note: 'A double brick wall at 200 yd with three men behind it.',
    target: { kind: 'brick', rangeYd: 200, layers: 2, yawDeg: 0 }, weather: {} },
  // challenges: a goal in a limited number of shots; `par` is the number that earns three stars
  { id: 'c-first', title: 'Challenge: first blood', note: 'Challenge: get a round through a Panzer III at 300 yd in 3 shots.', challenge: { goal: 'perforate', shots: 3, par: 1 },
    target: { kind: 'panzer', version: 'J', rangeYd: 300, yawDeg: 30, turretDeg: 0 }, weather: {} },
  { id: 'c-cross', title: 'Challenge: crosswind', note: 'Challenge: perforate a Panzer III H at 500 yd in 3 shots, with an 8 mph crosswind.', challenge: { goal: 'perforate', shots: 3, par: 2 },
    target: { kind: 'panzer', version: 'H', rangeYd: 500, yawDeg: 60, turretDeg: 0 }, weather: { windMph: 8, windDeg: 90 } },
  { id: 'c-knock', title: 'Challenge: knock it out', note: 'Challenge: set a Panzer III J at 600 yd on fire or kill two of its crew in 4 shots.', challenge: { goal: 'knockout', shots: 4, par: 2 },
    target: { kind: 'panzer', version: 'J', rangeYd: 600, yawDeg: 90, turretDeg: 0 }, weather: {} },
  { id: 'c-long', title: 'Challenge: the long shot', note: 'Challenge: perforate a Panzer III L at 1,000 yd in 4 shots, into a head wind.', challenge: { goal: 'perforate', shots: 4, par: 2 },
    target: { kind: 'panzer', version: 'L', rangeYd: 1000, yawDeg: 20, turretDeg: 0 }, weather: { windMph: 10, windDeg: 170, tempC: 28 } },
  { id: 'c-lead', title: 'Challenge: lead the target', note: 'Challenge: perforate a Panzer III driving across at 8 mph, 500 yd away, in 4 shots.', challenge: { goal: 'perforate', shots: 4, par: 2 },
    target: { kind: 'panzer', version: 'J', rangeYd: 500, yawDeg: 90, speedMph: 8, dir: -1 }, weather: {} },
  { id: 'c-wall', title: 'Challenge: through the wall', note: 'Challenge: put a round through a double brick wall at 200 yd in 2 shots.', challenge: { goal: 'perforate', shots: 2, par: 1 },
    target: { kind: 'brick', rangeYd: 200, layers: 2, yawDeg: 0 }, weather: {} },
  ...missionScenarios(),   // the campaign missions (data/campaigns.js); the menu lists them under their campaign, not under Free Range
];

export const DEFAULT_SCENARIO = 'proving';
export const GUNS = [
  { year: 1942, label: 'QF 6-pounder Mk II, 1942', note: 'AP and APCBC rounds.' },
  { year: 1944, label: 'QF 6-pounder Mk II, 1944', note: 'AP, APCBC, HE and the APDS round.' },
];

/** The scenario with this id, or the default one if the id is missing or unknown. */
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) || SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO);

/** What the menu remembers, read defensively from an ord-ui preferences object. */
export function menuChoices(prefs, levels) {
  const p = prefs || {};
  return { scenario: scenarioById(p.scenario).id, level: levels && levels[p.level] ? p.level : 'gunner', year: p.year === 1942 ? 1942 : 1944 };
}
