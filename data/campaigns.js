// The three campaigns and their missions, as plain data, plus the pure rules for unlocks and stars. Tested in Node (data/campaigns.test.js).
// Until the new vehicle models exist, a mission stands in on the Panzer III and the existing brick wall; `objective`, `ammo` and `hard` record
// what the finished mission will ask of the player (docs/campaigns-plan-v2.md section 8). The gun is not named here, only its year, so another gun could be added.
// Each mission becomes a scenario (ui/scenarios.js) scored by the challenge rules: `shots` is the budget, `par` the number that earns three stars.

// an attack on the gun: driving at it, straight (`once`) or weaving (`advance`; `sway` is the side it swings to first)
const adv = (speedMph, sway = 1) => ({ speedMph, dir: -1, course: 'along', route: 'advance', sway });
const straight = (speedMph) => ({ speedMph, dir: -1, course: 'along', route: 'once' });
const soft = (kind, rangeYd, yawDeg, extra = {}) => ({ kind, rangeYd, yawDeg, ...extra });
const pz = (version, rangeYd, yawDeg, extra = {}) => ({ kind: 'panzer', version, rangeYd, yawDeg, turretDeg: 0, ...extra });

export const CAMPAIGNS = [
  { id: 'na', title: 'North Africa 1942–43', year: 1942, blurb: 'Gazala to Mareth: the 6-pounder meets the Panzer III and the Italian tanks.', new: 'AP and APCBC rounds.', news: 'The gun fires two armour-piercing rounds. AP is the plain solid shot; APCBC has a soft cap and a windscreen, so it keeps its speed better at long range. Pick the round from the ammunition menu before you load.',
    missions: [
      { id: 'na1', title: 'First Contact', place: 'Gazala, May 1942', brief: 'Two Italian M13/40s have halted on the stony ground in front of your gun. Their armour is thin: lay carefully and knock out each: a hole through the armour is not enough unless it takes the crew or the gun or drive with it.',
        env: 'hammada', objective: 'destroy', ammo: null, shots: 6, par: 3, tod: 'morning', target: pz('M', 300, 30), weather: {}, targets: [pz('M', 300, 30), pz('M', 400, 60)] },
      { id: 'na2', title: 'Knightsbridge', place: 'Gazala, June 1942', brief: 'A mixed column has turned on your position, weaving as it comes, with a crosswind. Allow for the drift, and stop each before it reaches 100 yd from the gun.',
        env: 'hammada', objective: 'hold', ammo: null, shots: 10, par: 6, tod: 'midday', target: pz('M', 800, 0, adv(12)), weather: { windMph: 12, windDeg: 90 }, targets: [pz('M', 800, 0, adv(12)), pz('III', 900, 0, adv(12, -1)), pz('M', 1000, 0, adv(12))] },
      { id: 'na3', title: 'Snipe', place: 'Kidney Ridge, October 1942', brief: 'They are coming straight at you out of the low sun, and the leader is weaving. Stop each before it reaches 100 yd from the gun.',
        look: 'glare', objective: 'hold', ammo: null, shots: 9, par: 5, tod: 'evening', sunAz: 6, target: pz('III', 700, 0, adv(16)), weather: {},
        targets: [pz('III', 700, 0, adv(16)), pz('M', 800, 0, straight(16)), pz('III', 800, 0, straight(16))] },
      { id: 'na4', title: 'Medenine', place: 'Medenine, March 1943', brief: 'Three Panzers come weaving out of the ground haze, with a limited number of rounds. Pick AP or APCBC for each, and stop them before they reach 100 yd from the gun.',
        look: 'groundhaze', objective: 'hold', ammo: null, shots: 9, par: 5, tod: 'morning', target: pz('III', 700, 0, adv(10)), weather: { windMph: 10, windDeg: 90 },
        targets: [pz('III', 700, 0, adv(10)), pz('III', 900, 0, adv(12, -1)), pz('III', 1000, 0, adv(12))] },
      { id: 'na5', title: 'Mareth', place: 'Mareth Line, March–April 1943', brief: 'A sandstorm. An Italian tank first, then the Panzer III that leads them, at long range. The APCBC round keeps its speed best.',
        look: 'sandstorm', objective: 'named', ammo: 'apcbc', shots: 6, par: 3, tod: 'evening', target: pz('M', 900, 40), weather: { windMph: 14, windDeg: 170 }, targets: [pz('M', 900, 40), pz('III', 1000, 20)] },
    ] },
  { id: 'sicily', title: 'Sicily 1943', year: 1943, blurb: 'Terraced fields, olive groves and stone walls. High explosive joins the gun\'s rounds, and the Panzer IV is the enemy.', new: 'High explosive (HE).', news: 'The gun now has a high-explosive round. It bursts on impact and sets trucks and halftracks alight, but it will not get through tank armour. Pick it from the ammunition menu, where it is marked NEW until you fire it.',
    missions: [
      // None of these is a "hard" round mission: the simulation (checked in the build) shows AP also kills the crew of a truck or halftrack most of the time, and
      // goes through a brick wall; HE just sets soft vehicles alight every time. So HE is advised, never required.
      { id: 'si1', title: 'Ponte Grande', place: '9–10 July 1943', brief: 'A truck and a halftrack are racing for the bridge. HE sets a soft vehicle alight at once; AP usually kills the crew on the way through, but not always.', env: 'sicily', look: 'groundhaze',
        objective: 'destroy', ammo: 'he', shots: 3, par: 2, tod: 'morning', target: { kind: 'truck', rangeYd: 250, yawDeg: 45 }, weather: {}, targets: [{ kind: 'truck', rangeYd: 250, yawDeg: 45 }, { kind: 'halftrack', rangeYd: 320, yawDeg: 60 }] },
      { id: 'si2', title: 'Gela plain', place: '10–11 July 1943', brief: 'Two Panzer IVs are coming across the plain, weaving, with a crosswind. Allow for the drift, and stop both before they reach 100 yd from the gun.', env: 'sicily',
        objective: 'hold', ammo: null, shots: 8, par: 5, tod: 'midday', target: pz('IV', 900, 0, adv(12)), weather: { windMph: 12, windDeg: 100 }, targets: [pz('IV', 900, 0, adv(12)), pz('IV', 1000, 0, adv(12, -1))] },
      { id: 'si3', title: 'Primosole Bridge', place: '14–16 July 1943', brief: 'A Panzer IV is crossing the bridge road. Lead it.', env: 'sicily',
        objective: 'named', ammo: null, shots: 4, par: 3, tod: 'midday', target: pz('IV', 700, 90, { speedMph: 14, dir: -1 }), weather: {} },
      { id: 'si4', title: 'Catania plain', place: 'Late July 1943', brief: 'Three halftracks come up the road at you in the evening light, the last two weaving. Stop them all before they reach 100 yd from the gun.', env: 'sicily', look: 'glare',
        objective: 'hold', ammo: 'he', shots: 7, par: 4, tod: 'evening', target: soft('halftrack', 550, 0, straight(10)), weather: { windMph: 8, windDeg: 80 }, targets: [soft('halftrack', 550, 0, straight(10)), soft('halftrack', 700, 0, adv(12)), soft('halftrack', 900, 0, adv(14, -1))] },
      { id: 'si5', title: 'Centuripe ridge', place: '1–3 August 1943', brief: 'They keep coming at dusk, weaving up the slope. Hold the position: stop each before it reaches 100 yd from the gun.', env: 'sicily',
        objective: 'hold', ammo: null, shots: 9, par: 5, tod: 'evening', target: pz('IV', 1000, 0, adv(14)), weather: {}, targets: [pz('IV', 1000, 0, adv(14)), pz('IV', 1000, 0, adv(14)), pz('IV', 1100, 0, adv(14, -1))] },
    ] },
  { id: 'normandy', title: 'Normandy 1944', year: 1944, blurb: 'Hedgerows, a stone village and the Panther. Its front shrugs off the gun; its sides do not.', new: 'The APDS round.', news: 'The gun now has the APDS round: a light tungsten dart in a discarding sabot, the fastest the gun fires. It is marked NEW in the ammunition menu until you fire it. Its figures are still provisional, so do not count on it over AP.',
    missions: [
      // None of these is a "hard" round mission either. The simulation (checked in the build) shows that a brick wall is perforated by AP and never beaten by HE,
      // and that the APDS round, whose figures are still placeholders, has no edge over AP against the Panther, so no mission can honestly demand one.
      // What is true is that the Panther's hull front is never perforated and its turret front only inside about 700 yd, so those missions ask for its side.
      { id: 'no1', title: 'Beach exit', place: 'Sword, 6 June 1944', brief: 'A halftrack, a truck and a Panzer IV cover the road off the beach. HE for the soft vehicles; the Panzer IV needs a round through its armour that puts it out of action.', env: 'beach',
        objective: 'destroy', ammo: 'he', shots: 6, par: 4, tod: 'morning', target: { kind: 'halftrack', rangeYd: 300, yawDeg: 30 }, weather: {}, targets: [{ kind: 'halftrack', rangeYd: 300, yawDeg: 30 }, { kind: 'truck', rangeYd: 400, yawDeg: 50 }, pz('IV', 500, 25)] },
      { id: 'no2', title: 'Villers-Bocage', place: '13 June 1944', brief: 'Close in the village street: the side of a Panzer IV, at about 300 yd. A round or two, well aimed.', env: 'normandy',
        objective: 'named', ammo: null, shots: 3, par: 2, tod: 'midday', target: pz('IV', 300, 78), weather: {} },
      { id: 'no3', title: 'Hedgerow', place: 'Late June 1944', brief: 'A Panzer IV is coming at you through the mist, weaving. Find it, and stop it before it reaches 100 yd from the gun.', env: 'normandy',
        look: 'mist', objective: 'hold', ammo: null, shots: 5, par: 3, tod: 'morning', target: pz('IV', 450, 0, adv(8)), weather: {} },
      { id: 'no4', title: 'Hill 112', place: 'July 1944', brief: 'A Panther, under a grey sky. Its front will not go; wait for it to show its side and allow for the wind.', env: 'normandy',
        look: 'overcast', objective: 'named', ammo: null, shots: 4, par: 3, tod: 'midday', target: pz('P', 800, 65), weather: { windMph: 12, windDeg: 120 } },
      { id: 'no5', title: 'Falaise', place: 'August 1944', brief: 'They are crossing the gap at sunset: a Panther and a Panzer IV. Take them from the side. A halftrack has turned on the gun: stop it before it reaches 100 yd.', env: 'normandy',
        objective: 'hold', ammo: null, shots: 9, par: 5, tod: 'evening', target: pz('P', 1000, 90, { speedMph: 14, dir: -1 }), weather: {},
        targets: [pz('P', 1000, 90, { speedMph: 14, dir: -1 }), pz('IV', 1100, 85, { speedMph: 14, dir: 1 }), soft('halftrack', 800, 0, adv(12))] },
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
    challenge: { goal: 'perforate', shots: m.shots, par: m.par }, target: m.targets ? m.targets[0] : m.target, targets: m.targets ?? null, named: m.named ?? null, hold: m.objective === 'hold', look: m.look ?? null, env: m.env ?? null, objective: m.objective, weather: m.weather,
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
