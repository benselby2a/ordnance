// The scenarios on the start menu: a target, how far off, and the weather. Pure data and two helpers, so they can be tested in Node.
// A scenario only sets where things start; everything stays changeable in the Target and Weather tabs.
// target keys are the panel's (kind, rangeYd, version, yawDeg, thicknessMm, set, layers ...); weather keys are the conditions form's.

export const SCENARIOS = [
  { id: 'proving', title: 'Proving ground', note: 'Free practice: a Panzer III J at 100 yd on a standard day.',
    target: { kind: 'panzer', version: 'J', rangeYd: 100, yawDeg: 30, turretDeg: 0 }, weather: {} },
  { id: 'armour', title: 'Armour test', note: 'Three 50 mm plates at 500 yd, tilted to different angles. See how slope changes what gets through.',
    target: { kind: 'plate', set: 'slopes', rangeYd: 500, thicknessMm: 50 }, weather: {} },
  { id: 'duel', title: 'Panzer at 500 yd', note: 'A Panzer III H at long range, side on, with a crosswind to allow for.',
    target: { kind: 'panzer', version: 'H', rangeYd: 500, yawDeg: 60, turretDeg: 0 }, weather: { windMph: 8, windDeg: 90 } },
  { id: 'long', title: 'Long shot', note: 'A Panzer III L at 1,000 yd in a head wind. Bring your range tables.',
    target: { kind: 'panzer', version: 'L', rangeYd: 1000, yawDeg: 20, turretDeg: 0 }, weather: { windMph: 10, windDeg: 170, tempC: 28 } },
  { id: 'soft', title: 'Soft targets', note: 'A 3-ton truck at 300 yd. Armour-piercing goes straight through: HE (1944 gun) does the damage.',
    target: { kind: 'truck', rangeYd: 300, yawDeg: 45 }, weather: {} },
  { id: 'wall', title: 'Behind the wall', note: 'A double brick wall at 200 yd with three men behind it.',
    target: { kind: 'brick', rangeYd: 200, layers: 2, yawDeg: 0 }, weather: {} },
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
