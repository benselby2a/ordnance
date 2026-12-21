// The country the 25-pounder shoots over, as one height function (pure: the same ground for the flight, the line of
// sight and the drawing) and the missions that are fought on it. Map frame: e east, n north, metres.

const hash = (x, y) => { let a = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
const fade = (t) => t * t * (3 - 2 * t);
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const MISSIONS = [
  { id: 'f1', n: 1, title: 'Registration', place: 'Alamein line, September 1942',
    brief: 'The troop has just come into action. Put a round within 50 yd of the old cairn so the guns are registered on it.',
    goal: { kind: 'register', within: 46 }, par: 3,
    op: { e: -650, n: 3300 }, datum: { e: 300, n: 4300 }, targets: [], met: { speed: 4, from: 290 } },
  { id: 'f2', n: 2, title: 'Lorry park', place: 'South of Ruweisat Ridge, September 1942',
    brief: 'Lorries are halted beyond the ridge. Bracket them from the observation post, then fire for effect. Knock out two.',
    goal: { kind: 'destroy', need: 2 }, par: 5,
    op: { e: 500, n: 4500 }, datum: null, met: { speed: 6, from: 250 },
    targets: [{ id: 'lorry 1', kind: 'lorry', e: -700, n: 5600, need: 4 }, { id: 'lorry 2', kind: 'lorry', e: -678, n: 5608, need: 4 }, { id: 'lorry 3', kind: 'lorry', e: -712, n: 5622, need: 4 }] },
  // the column drives east along the track: register on the crossroads, then time fire for effect to meet it there
  { id: 'f3', n: 3, title: 'The crossroads', place: 'Deir el Shein track, October 1942',
    brief: 'A column is coming along the track. Register on the crossroads, then time your fire for effect so the shells arrive as the lorries do. Stop two.',
    goal: { kind: 'destroy', need: 2 }, par: 5, deadline: 300, arrive: 180,
    op: { e: 0, n: 4400 }, datum: null, point: { e: 900, n: 5200 }, met: { speed: 3, from: 310 },
    targets: [0, 1, 2].map((i) => ({ id: 'lorry ' + (i + 1), kind: 'lorry', e: 900 - 3 * 180 - i * 18, n: 5200, ve: 3, vn: 0, need: 3 })) },
  { id: 'f4', n: 4, title: 'Counter-battery', place: 'Miteiriya Ridge, October 1942',
    brief: 'An enemy section has found you. Its shells will walk on to your gun. Knock out both of its guns first.',
    goal: { kind: 'destroy', need: 2 }, par: 5, incoming: { start: 45, every: 16, reach: 330 },
    op: { e: -500, n: 4900 }, datum: null, met: { speed: 5, from: 270 },
    targets: [{ id: 'gun A', kind: 'gun', e: -1400, n: 5900, need: 3 }, { id: 'gun B', kind: 'gun', e: -1378, n: 5902, need: 3 }] },
  { id: 'f5', n: 5, title: 'The Alamein barrage', place: '23 October 1942, 2140 hours',
    brief: 'The fire plan: three targets, each to be hit on its second. Lay the guns, then give fire for effect early by the time of flight. Two of the three must be on time.',
    goal: { kind: 'timed', need: 2, window: 8, within: 120 }, par: 0, dusk: true,
    op: { e: -650, n: 3300 }, datum: null, met: { speed: 3, from: 260 }, targets: [],
    timed: [{ name: 'Target A', at: 75, e: -500, n: 4500 }, { name: 'Target B', at: 150, e: 200, n: 5400 }, { name: 'Target C', at: 225, e: 150, n: 5700 }] },
];

const bump = (e, n, c, r, height) => { const d = Math.hypot(e - c.e, n - c.n) / r; return d >= 1 ? 0 : height * fade(1 - d); };

/** Height of the ground at a map point, m. Level at the gun, rolling beyond, with a rise under each observation post. */
export function heightAt(e, n) {
  let h = (noise(e / 900 + 7.3, n / 900 + 2.1) - 0.5) * 22 + (noise(e / 260 + 1.7, n / 260 + 9.4) - 0.5) * 5 + (noise(e / 60 + 4, n / 60) - 0.5) * 0.7;
  h += 9 * Math.exp(-(((n - 2400 - e * 0.12) / 260) ** 2));   // a long low ridge between the guns and the targets
  h += Math.max(...MISSIONS.map((m) => bump(e, n, m.op, 450, 34)));   // posts close together share one rise, not stacked hills
  return h * fade(Math.min(1, Math.max(0, (Math.hypot(e, n) - 60) / 300)));
}

/** The point a mission is laid on: the datum, the crossroads, the first timed target or the middle of the targets. */
export const missionPoint = (m) => m.point || m.datum || m.timed?.[0]
  || { e: m.targets.reduce((s, t) => s + t.e, 0) / m.targets.length, n: m.targets.reduce((s, t) => s + t.n, 0) / m.targets.length };

/** A mission's targets as boxes standing on the ground at this time on its clock, for the fragments and the drawing. */
export const targetBoxes = (m, clock = 0) => m.targets.map((t) => {
  const e = t.e + (t.ve || 0) * clock, n = t.n + (t.vn || 0) * clock;
  return { ...t, e, n, h: heightAt(e, n), size: t.kind === 'gun' ? [2.4, 1.6, 2.6] : [5.4, 2.6, 2.3] };
});
