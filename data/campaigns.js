// The three campaigns and their missions, as plain data, plus the pure rules for unlocks and stars. Tested in Node (data/campaigns.test.js).
// Until the new vehicle models exist, a mission stands in on the Panzer III and the existing brick wall; `objective`, `ammo` and `hard` record
// what the finished mission will ask of the player (docs/campaigns-plan-v2.md section 8). The gun is not named here, only its year, so another gun could be added.
// Each mission becomes a scenario (ui/scenarios.js) scored by the challenge rules: `shots` is the budget, `par` the number that earns three stars.

// an attack on the gun: driving at it, straight (`once`) or weaving (`advance`; `sway` is the side it swings to first)
const adv = (speedMph, sway = 1) => ({ speedMph, dir: -1, course: 'along', route: 'advance', sway });
const straight = (speedMph) => ({ speedMph, dir: -1, course: 'along', route: 'once' });
// a vehicle in a column crossing below the gun: it drives the road one way (`dir` 1 = to the right), entering `startM` metres short of the middle and lost to the gun once it is `exitM` past it.
// `place` in the column: 40 m behind the one ahead, and in the other wheel tracks, so it can pass one that has been stopped.
const EXIT_M = 210;
const column = (speedMph, dir, place = 0) => ({ speedMph, dir, course: 'across', route: 'once', zM: -dir * (170 + 40 * place), exitM: EXIT_M, yawDeg: -90 * dir });
const lane = (roadYd, place) => roadYd + (place % 2 ? 6 : 0);
const soft = (kind, rangeYd, yawDeg, extra = {}) => ({ kind, rangeYd, yawDeg, ...extra });
const pz = (version, rangeYd, yawDeg, extra = {}) => ({ kind: 'panzer', version, rangeYd, yawDeg, turretDeg: 0, ...extra });

export const CAMPAIGNS = [
  { id: 'na', title: 'North Africa 1942–43', year: 1942, blurb: 'Gazala to Mareth: the 6-pounder meets the Panzer III and the Italian tanks.', new: 'AP and APCBC rounds.', news: 'The gun fires two armour-piercing rounds. AP is the plain solid shot; APCBC has a soft cap and a windscreen, so it keeps its speed better at long range. Pick the round from the ammunition menu before you load.',
    missions: [
      { id: 'na1', title: 'First Contact', place: 'Gazala, May 1942', brief: 'Two Italian M13/40s have halted on the stony ground in front of your gun. Their armour is thin: lay carefully and knock out each: a hole through the armour is not enough unless it takes the crew or the gun or drive with it.',
        env: 'hammada', objective: 'destroy', ammo: null, shots: 6, par: 3, tod: 'morning', target: pz('M', 300, 30), weather: {}, targets: [pz('M', 300, 30), pz('M', 400, 60)] },
      { id: 'na2', title: 'Knightsbridge', place: 'Gazala, June 1942', brief: 'An Italian M13/40 comes straight at your position and a Panzer III weaves up behind it, in a light crosswind. Stop each before it reaches 100 yd from the gun.',
        env: 'hammada', objective: 'hold', ammo: null, shots: 8, par: 4, tod: 'midday', target: pz('M', 600, 0, straight(8)), weather: { windMph: 5, windDeg: 90 },
        targets: [pz('M', 600, 0, straight(8)), pz('III', 750, 0, adv(8, -1))] },
      { id: 'na3', title: 'Snipe', place: 'Kidney Ridge, October 1942', brief: 'Two tanks are coming at you out of the low sun: a Panzer III, weaving, and an M13/40 driving straight. Stop each before it reaches 100 yd from the gun.',
        look: 'glare', objective: 'hold', ammo: null, shots: 8, par: 4, tod: 'evening', sunAz: 6, target: pz('III', 700, 0, adv(12)), weather: {},
        targets: [pz('III', 700, 0, adv(12)), pz('M', 800, 0, straight(10))] },
      { id: 'na4', title: 'Medenine', place: 'Medenine, March 1943', brief: 'A Panzer III, weaving, leads an M13/40 and a second Panzer III straight at you out of the ground haze, with a crosswind. Pick AP or APCBC for each, and stop them before they reach 100 yd from the gun.',
        look: 'groundhaze', objective: 'hold', ammo: null, shots: 10, par: 6, tod: 'morning', target: pz('III', 700, 0, adv(10)), weather: { windMph: 6, windDeg: 90 },
        targets: [pz('III', 700, 0, adv(10)), pz('M', 850, 0, straight(10)), pz('III', 1000, 0, straight(12))] },
      { id: 'na5', title: 'Mareth', place: 'Mareth Line, March–April 1943', brief: 'You are on the heights above the plain in a sandstorm. An Italian M13/40 and a Panzer III have halted far below: knock out both. The APCBC round keeps its speed best.',
        perch: { dropM: 28 }, look: 'sandstorm', objective: 'destroy', ammo: 'apcbc', shots: 7, par: 4, tod: 'evening', target: pz('M', 900, 40), weather: { windMph: 14, windDeg: 170 }, targets: [pz('M', 900, 40), pz('III', 1000, 20)] },
    ] },
  { id: 'sicily', title: 'Sicily 1943', year: 1943, blurb: 'Terraced fields, olive groves and stone walls. High explosive joins the gun\'s rounds, and the Panzer IV is the enemy.', new: 'High explosive (HE).', news: 'The gun now has a high-explosive round. It bursts on impact and sets trucks and halftracks alight, but it will not get through tank armour. Pick it from the ammunition menu, where it is marked NEW until you fire it.',
    missions: [
      // None of these is a "hard" round mission: the simulation (checked in the build) shows AP also kills the crew of a truck or halftrack most of the time, and
      // goes through a brick wall; HE just sets soft vehicles alight every time. So HE is advised, never required.
      { id: 'si1', title: 'Ponte Grande', place: '9–10 July 1943', brief: 'From the high ground you look down on the bridge. A truck and a halftrack are driving over it from left to right: lead them, and stop both before they get away. HE sets a soft vehicle alight at once; AP usually kills the crew on the way through, but not always.', env: 'sicily', look: 'groundhaze',
        perch: { dropM: 22, roadYd: 460 }, objective: 'destroy', ammo: 'he', shots: 6, par: 3, tod: 'morning', target: soft('truck', lane(460, 0), 0, column(9, 1, 0)), weather: {},
        targets: [soft('truck', lane(460, 0), 0, column(9, 1, 0)), soft('halftrack', lane(460, 1), 0, column(9, 1, 1))] },
      { id: 'si2', title: 'Gela plain', place: '10–11 July 1943', brief: 'Two Panzer IVs are coming across the plain, the first driving straight and the second weaving, with a crosswind. Allow for the drift, and stop both before they reach 100 yd from the gun.', env: 'sicily',
        objective: 'hold', ammo: null, shots: 8, par: 5, tod: 'midday', target: pz('IV', 900, 0, straight(12)), weather: { windMph: 8, windDeg: 100 },
        targets: [pz('IV', 900, 0, straight(12)), pz('IV', 1000, 0, adv(10, -1))] },
      { id: 'si3', title: 'Primosole Bridge', place: '14–16 July 1943', brief: 'You are on the hills south of the bridge. A Panzer IV is hurrying along the road below, from right to left. Lead it, and stop it before it gets away.', env: 'sicily',
        perch: { dropM: 26, roadYd: 700 }, objective: 'named', ammo: null, shots: 4, par: 3, tod: 'midday', target: pz('IV', 700, 0, column(11, -1)), weather: {} },
      { id: 'si4', title: 'Catania plain', place: 'Late July 1943', brief: 'Three halftracks come at you in the evening light, fast. The first two drive straight; the last weaves. Stop them all before they reach 100 yd from the gun.', env: 'sicily', look: 'glare',
        objective: 'hold', ammo: 'he', shots: 7, par: 4, tod: 'evening', target: soft('halftrack', 600, 0, straight(12)), weather: { windMph: 8, windDeg: 80 },
        targets: [soft('halftrack', 600, 0, straight(12)), soft('halftrack', 750, 0, straight(15)), soft('halftrack', 900, 0, adv(16, -1))] },
      { id: 'si5', title: 'Centuripe ridge', place: '1–3 August 1943', brief: 'They keep coming at dusk: three Panzer IVs, fast, one of them weaving. Hold the position: stop each before it reaches 100 yd from the gun.', env: 'sicily',
        objective: 'hold', ammo: null, shots: 8, par: 5, tod: 'evening', target: pz('IV', 1000, 0, straight(14)), weather: {}, targets: [pz('IV', 1000, 0, straight(14)), pz('IV', 1000, 0, adv(14)), pz('IV', 1100, 0, straight(15))] },
    ] },
  { id: 'normandy', title: 'Normandy 1944', year: 1944, blurb: 'Hedgerows, a stone village and the Panther. Its front shrugs off the gun; its sides do not.', new: 'The APDS round.', news: 'The gun now has the APDS round: a light tungsten dart in a discarding sabot, the fastest the gun fires. It is marked NEW in the ammunition menu until you fire it. Its figures are still provisional, so do not count on it over AP.',
    missions: [
      // None of these is a "hard" round mission either. The simulation (checked in the build) shows that a brick wall is perforated by AP and never beaten by HE,
      // and that the APDS round, whose figures are still placeholders, has no edge over AP against the Panther, so no mission can honestly demand one.
      // What is true is that the Panther's hull front is never perforated and its turret front only inside about 700 yd, so those missions ask for its side.
      { id: 'no1', title: 'Beach exit', place: 'Sword, 6 June 1944', brief: 'A counter-attack is coming down the beach at you: two halftracks and a Panzer IV, which weaves. HE for the halftracks; the Panzer IV needs a round through its armour that puts it out of action. Stop each before it reaches 100 yd from the gun.', env: 'beach',
        objective: 'hold', ammo: 'he', shots: 7, par: 5, tod: 'morning', target: soft('halftrack', 600, 0, straight(12)), weather: {},
        targets: [soft('halftrack', 600, 0, straight(12)), pz('IV', 700, 0, adv(10)), soft('halftrack', 750, 0, straight(12))] },
      { id: 'no2', title: 'Villers-Bocage', place: '13 June 1944', brief: 'From the high ground you look down on the road out of the village. A Panzer IV and a Panther are driving along it from left to right, showing you their sides. Lead them, and stop both before they get away: the Panther\'s side will go, but not its front.', env: 'normandy',
        perch: { dropM: 24, roadYd: 450 }, objective: 'destroy', ammo: null, shots: 5, par: 3, tod: 'midday', target: pz('IV', lane(450, 0), 0, column(10, 1, 0)), weather: {},
        targets: [pz('IV', lane(450, 0), 0, column(10, 1, 0)), pz('P', lane(450, 1), 0, column(10, 1, 1))] },
      { id: 'no3', title: 'Hedgerow', place: 'Late June 1944', brief: 'Two Panzer IVs are coming at you through the mist: the nearer drives straight, the other weaves. Find them, and stop both before they reach 100 yd from the gun.', env: 'normandy',
        look: 'mist', objective: 'hold', ammo: null, shots: 6, par: 4, tod: 'morning', target: pz('IV', 500, 0, straight(10)), weather: {},
        targets: [pz('IV', 500, 0, straight(10)), pz('IV', 650, 0, adv(10, -1))] },
      { id: 'no4', title: 'Hill 112', place: 'July 1944', brief: 'You hold the hill, under a grey sky. A Panther is crossing the low ground from right to left. Its front will not go: fire while it shows you its side, lead it, allow for the wind, and stop it before it gets away.', env: 'normandy',
        perch: { dropM: 30, roadYd: 800 }, look: 'overcast', objective: 'named', ammo: null, shots: 4, par: 3, tod: 'midday', target: pz('P', 800, 0, column(11, -1)), weather: { windMph: 12, windDeg: 120 } },
      { id: 'no5', title: 'Falaise', place: 'Mont Ormel, August 1944', brief: 'From the ridge you look down on the last road out of the gap at sunset. A halftrack, a Panther and a Panzer IV are getting out along it from left to right. Take the tanks in the side, and let nothing through.', env: 'normandy',
        perch: { dropM: 32, roadYd: 1000 }, objective: 'destroy', ammo: null, shots: 8, par: 5, tod: 'evening', target: soft('halftrack', lane(1000, 0), 0, column(9, 1, 0)), weather: { windMph: 8, windDeg: 80 },
        targets: [soft('halftrack', lane(1000, 0), 0, column(9, 1, 0)), pz('P', lane(1000, 1), 0, column(9, 1, 1)), pz('IV', lane(1000, 2), 0, column(9, 1, 2))] },
    ] },
];

export const missionId = (m) => m.id;
export const allMissions = () => CAMPAIGNS.flatMap((c) => c.missions.map((m) => ({ ...m, campaign: c.id })));
export const missionById = (id) => allMissions().find((m) => m.id === id) || null;
export const campaignById = (id) => CAMPAIGNS.find((c) => c.id === id) || null;

/** The scenarios the app registers for the missions: challenge-scored, fixed target and weather, locked to the campaign's gun year. */
export function missionScenarios() {
  return CAMPAIGNS.flatMap((c) => c.missions.map((m) => ({
    id: m.id, title: m.title, note: m.targets && m.targets.length > 1 ? `${m.brief} ${m.targets.length} targets are on the range at once.` : m.brief, tod: m.tod, sunAz: m.sunAz, years: [c.year], campaign: c.id, mission: true, ammo: m.ammo, hard: !!m.hard,
    challenge: { goal: 'perforate', shots: m.shots, par: m.par }, target: m.targets ? m.targets[0] : m.target, targets: m.targets ?? null, named: m.named ?? null, hold: m.objective === 'hold', perch: m.perch ?? null, look: m.look ?? null, env: m.env ?? null, objective: m.objective, weather: m.weather,
  })));
}

/** Missions done in a campaign, given the best-stars record. */
export const doneCount = (c, best) => c.missions.filter((m) => (best[m.id] || 0) >= 1).length;

/** Is a mission open? The first is, the rest need the one before it done. */
export function missionOpen(c, index, best) { return index === 0 || (best[c.missions[index - 1].id] || 0) >= 1; }

/** A campaign opens when 3 of the 5 missions in the one before are done; the first is always open. */
export function campaignOpen(index, best) { return index === 0 || doneCount(CAMPAIGNS[index - 1], best) >= 3; }

/** The next mission to play in a campaign: the first not done, or null when all are. */
export function nextMission(c, best) { return c.missions.find((m, i) => missionOpen(c, i, best) && !(best[m.id] > 0)) || null; }

/** Stars for a finished mission: 1 for completing it, 2 within one shot of par, 3 at par; a soft round bonus is not needed with the shot rule. */
export function missionStars(m, used) { return used <= m.par ? 3 : used <= m.par + 1 ? 2 : 1; }
