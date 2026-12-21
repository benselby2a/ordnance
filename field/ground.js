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
];

const bump = (e, n, c, r, height) => { const d = Math.hypot(e - c.e, n - c.n) / r; return d >= 1 ? 0 : height * fade(1 - d); };

/** Height of the ground at a map point, m. Level at the gun, rolling beyond, with a rise under each observation post. */
export function heightAt(e, n) {
  let h = (noise(e / 900 + 7.3, n / 900 + 2.1) - 0.5) * 22 + (noise(e / 260 + 1.7, n / 260 + 9.4) - 0.5) * 5 + (noise(e / 60 + 4, n / 60) - 0.5) * 0.7;
  h += 9 * Math.exp(-(((n - 2400 - e * 0.12) / 260) ** 2));   // a long low ridge between the guns and the targets
  for (const m of MISSIONS) h += bump(e, n, m.op, 450, 34);
  return h * fade(Math.min(1, Math.max(0, (Math.hypot(e, n) - 60) / 300)));
}

/** A mission's targets as boxes standing on the ground, for the fragments. */
export const targetBoxes = (m) => m.targets.map((t) => ({ ...t, h: heightAt(t.e, t.n), size: [5.4, 2.6, 2.3] }));
