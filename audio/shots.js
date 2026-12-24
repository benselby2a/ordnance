// The big sounds, computed sample by sample (no files, no audio context: pure functions, tested in Node): the gun's report, its echoes in
// each kind of country, and shells arriving. Background: docs/sound-research.md. A blast is a near-instant jump in pressure, a quick
// decay and a suction phase after it (a Friedlander wave), followed by its reflection off the ground, the roar of the gas and the
// country's answer. The deep part of a blast is below what a phone can play, so it is also driven into overtones at 150-600 Hz, from
// which the ear supplies the missing bass. Tails are smooth noise, never sparse grains: separate grains read as popping.
import { rng } from './foley.js';
import { renderStrike } from './render.js';

const TAU = 2 * Math.PI, onePole = (f, sr) => 1 - Math.exp(-TAU * f / sr);

/** Scale to a peak of `peak` after a soft clip of strength `drive`. */
function finish(out, drive = 1, peak = 0.95) {
  let m = 1e-9; for (const x of out) m = Math.max(m, Math.abs(x));
  let p = 1e-9; for (let i = 0; i < out.length; i++) { out[i] = Math.tanh(drive * out[i] / m); p = Math.max(p, Math.abs(out[i])); }
  for (let i = 0; i < out.length; i++) out[i] *= peak / p;
  const f = Math.min(out.length, 600); for (let i = 0; i < f; i++) out[out.length - 1 - i] *= i / f;   // always ends at nothing: no click
  return out;
}

/** Pressure of a blast wave t seconds after it arrives: tp is the length of the pressure phase; suction follows. */
export const friedlander = (t, tp, b = 1.2) => (t < 0 ? 0 : (1 - t / tp) * Math.exp(-b * t / tp));

/** Add a noise layer: low-passed from f0 falling to f1 Hz (time constant ft), high-passed at hp, rising over atk and dying with tau. */
function noise(out, sr, R, { at = 0, g, f0, f1 = f0, ft = 0.1, hp = 20, atk = 0.0005, tau, rough = 0 }) {
  let a = 0, b = 0, h = 0, k = 0, am = 0, amT = 0; const kh = onePole(hp, sr), s = Math.floor(at * sr), n = Math.min(out.length - s, Math.ceil((atk + tau * 7) * sr)), ka = onePole(38, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr; if ((i & 31) === 0) { k = onePole(Math.min(sr * 0.45, f1 + (f0 - f1) * Math.exp(-t / ft)), sr); }
    if (rough && (i & 511) === 0) amT = R() * 2 - 1;
    am += (amT - am) * ka;
    a += (R() * 2 - 1 - a) * k; b += (a - b) * k; h += (b - h) * kh;
    out[s + i] += g * (b - h) * (1 + rough * am) * (t < atk ? t / atk : Math.exp(-(t - atk) / tau)) * Math.min(12, 1.7 / Math.sqrt(k));   // the last factor keeps the level about even as the filter closes
  }
}

/** Add a falling tone driven hard enough to grow overtones: weight on a big speaker, and still a "boom" on a small one. */
function boom(out, sr, { at = 0, g, f0, f1, ft = 0.06, tau, drive = 4, over = 0.6 }) {
  let ph = 0, lp = 0, h = 0; const s = Math.floor(at * sr), n = Math.min(out.length - s, Math.ceil(tau * 7 * sr)), k = onePole(900, sr), kh = onePole(150, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr, e = Math.min(1, t / 0.002) * Math.exp(-t / tau); ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / ft)) / sr;
    const x = Math.sin(ph) * e, y = Math.tanh(drive * x + 0.5 * e) - Math.tanh(0.5 * e);   // the offset makes even overtones as well as odd
    lp += (y - lp) * k; h += (lp - h) * kh; out[s + i] += g * (x * 0.5 + over * (lp - h));
  }
}

/**
 * The gun's report heard close to: the blast, its reflection off the ground, the gas and the weight. Mono; the country's answer is separate
 * (renderTail). Peak 0.95. Every seed is a slightly different shot.
 */
export function renderReport(sr, { seed = 1 } = {}) {
  const R = rng(seed * 6151 + 11), v = (k) => 1 + (R() - 0.5) * 2 * k, n = Math.floor(sr * 1.1), out = new Float32Array(n);
  const tp = 0.0042 * v(0.12), refl = 0.0021 * v(0.25);   // the pressure phase, and how much later the ground's reflection comes (estimates for a 57 mm gun a few metres off)
  for (let i = 0; i < sr * 0.05; i++) { const t = i / sr; out[i] += 1.5 * friedlander(t, tp) + 0.9 * friedlander(t - refl, tp * 1.15); }
  noise(out, sr, R, { g: 1.5 * v(0.12), f0: 15000, f1: 2500, ft: 0.012, hp: 500, atk: 0.0002, tau: 0.016 });        // the crack of the front
  noise(out, sr, R, { g: 1.25 * v(0.1), f0: 6500 * v(0.15), f1: 420, ft: 0.07 * v(0.15), hp: 90, atk: 0.001, tau: 0.115 * v(0.15), rough: 0.25 });   // the gas roaring out
  noise(out, sr, R, { at: 0.02, g: 0.42 * v(0.2), f0: 1500, f1: 200, ft: 0.16, hp: 60, atk: 0.02, tau: 0.2 * v(0.15), rough: 0.5 });   // the roll that follows
  boom(out, sr, { g: 1.25 * v(0.08), f0: 125 * v(0.08), f1: 44 * v(0.08), tau: 0.13 * v(0.12), over: 1.1 });
  return finish(out, 3.6);
}

/**
 * How each kind of country answers a gun: echoes [delay s, level, cut-off Hz, side -1..1, smear s] and a wash {g, tau, f}. Estimates by the lie of
 * the land: open desert says little; a rocky plain answers from its scarps; a Sicilian valley rolls; hedges and houses answer at once.
 */
export const SPACES = {
  desert: { echoes: [[0.62, 0.16, 700, -0.5, 0.1], [1.25, 0.09, 480, 0.6, 0.16]], wash: { g: 0.2, tau: 0.55, f: 420 } },
  hammada: { echoes: [[0.34, 0.24, 1100, 0.7, 0.06], [0.71, 0.2, 800, -0.7, 0.09], [1.3, 0.12, 520, 0.3, 0.16]], wash: { g: 0.22, tau: 0.6, f: 520 } },
  sicily: { echoes: [[0.42, 0.34, 1300, -0.8, 0.07], [0.86, 0.3, 950, 0.8, 0.1], [1.42, 0.22, 700, -0.4, 0.15], [2.1, 0.14, 480, 0.5, 0.22]], wash: { g: 0.3, tau: 0.95, f: 620 } },
  normandy: { echoes: [[0.085, 0.42, 2100, 0.8, 0.03], [0.15, 0.36, 1700, -0.8, 0.04], [0.29, 0.26, 1200, 0.4, 0.06], [0.7, 0.1, 600, -0.5, 0.14]], wash: { g: 0.26, tau: 0.38, f: 850 } },
  beach: { echoes: [[0.2, 0.26, 1300, -0.8, 0.05], [0.95, 0.09, 450, 0.7, 0.2]], wash: { g: 0.2, tau: 0.5, f: 480 } },
};

/** The country's answer to a blast: two channels [left, right], peak 0.95 across the pair. */
export function renderTail(sr, space = 'desert', { seed = 1 } = {}) {
  const S = SPACES[space] ?? SPACES.desert, R = rng(seed * 4099 + space.length * 31), len = Math.min(3.8, Math.max(S.wash.tau * 4.5, ...S.echoes.map((e) => e[0] + e[4] * 6))), n = Math.floor(
    sr * len), ch = [new Float32Array(n), new Float32Array(n)];
  for (const [d, g, f, side, smear] of S.echoes) {
    const at = d * (1 + (R() - 0.5) * 0.12), lv = g * (0.8 + 0.4 * R());
    for (const c of [0, 1]) noise(ch[c], sr, R, { at: at + (c ? 1 : -1) * side * -0.0003 + 0.001, g: lv * Math.sqrt(0.5 * (1 + (c ? side : -side) * 0.85)), f0: f, f1: f * 0.45, ft: smear, hp: 80,
      atk: smear * 0.35, tau: smear, rough: 0.4 });
  }
  for (const c of ch) noise(c, sr, R, { at: 0.03, g: S.wash.g, f0: S.wash.f * 1.6, f1: S.wash.f * 0.4, ft: S.wash.tau * 0.6, hp: 70, atk: 0.09, tau: S.wash.tau, rough: 0.8 });
  let m = 1e-9; for (const c of ch) for (const x of c) m = Math.max(m, Math.abs(x));
  for (const c of ch) { for (let i = 0; i < n; i++) c[i] *= 0.95 / m; for (let i = 0; i < 600; i++) c[n - 1 - i] *= i / 600; }
  return ch;
}

/** How loud a country's answer is beside the report itself. */
export const tailLevel = (space) => ({ desert: 0.2, hammada: 0.26, sicily: 0.36, normandy: 0.36, beach: 0.22 }[space] ?? 0.2);

/** The kinds of arrival renderImpact knows. */
export const IMPACTS = ['ground', 'wall', 'armour', 'shatter', 'ricochet', 'perforated', 'he', 'explode', 'pop'];

/**
 * A shell arriving. near: heard from beside the target; otherwise from the gun, where armour is a solid report and a boom with no clank and no
 * rattle. mm: the plate struck (a thick plate answers lower and shorter). soft: 0 hard ground .. 1 loose sand. Mono, peak 0.95.
 */
export function renderImpact(kind, sr, { seed = 1, near = false, mm = 50, soft = 0.5 } = {}) {
  const R = rng(seed * 7907 + kind.length * 53 + (near ? 1 : 0)), v = (k) => 1 + (R() - 0.5) * 2 * k;
  const out = new Float32Array(Math.floor(sr * ({ he: 1.9, explode: 2.6, ground: 0.8, wall: 1.3, ricochet: 1.2 }[kind] ?? 0.9)));
  const N = (o) => noise(out, sr, R, o), B = (o) => boom(out, sr, o);
  const wave = (tp, g) => { const d = 0.0016 * v(0.3); for (let i = 0; i < sr * tp * 10; i++) { const t = i / sr; out[i] += g * (friedlander(t, tp) + 0.6 * friedlander(t - d, tp * 1.2)); } };
  const strike = (at, g, hard) => {   // the plate's own voice, with its pitch set by the thickness
    const s = renderStrike('hit', hard, sr, { seed: seed * 3 + Math.round(at * 1000), pitch: Math.max(0.62, Math.min(1.45, Math.pow(50 / Math.max(8, mm), 0.35))), decay: mm > 60 ? 0.75 : 1 });
    for (let i = 0, a = Math.floor(at * sr); i < s.length && a + i < out.length; i++) out[a + i] += g * s[i]; };
  switch (kind) {
    case 'ground':
    N({ g: 0.9, f0: 2600 - 1500 * soft, f1: 180, ft: 0.03, hp: 70, atk: 0.0012 + 0.002 * soft, tau: 0.05 + 0.02 * soft });
    B({ g: 1, f0: 120 * v(0.1), f1: 52, tau: 0.075, over: 0.8 });
    N({ at: 0.015, g: near ? 0.3 : 0.12, f0: 3200, f1: 900, ft: 0.2, hp: 350, atk: 0.05, tau: 0.13 + 0.06 * soft, rough: 0.5 });   // earth thrown up: a soft rush
    break;
    case 'wall':
    N({ g: 1.1, f0: 9000, f1: 700, ft: 0.02, hp: 200, atk: 0.0004, tau: 0.03 }); B({ g: 0.9, f0: 150 * v(0.1), f1: 60, tau: 0.08 });
    N({ at: 0.02, g: 0.55, f0: 2600, f1: 500, ft: 0.25, hp: 140, atk: 0.03, tau: 0.17, rough: 1.1 });   // masonry breaking and sliding
    if (near) N({ at: 0.18, g: 0.28, f0: 1500, f1: 350, ft: 0.3, hp: 110, atk: 0.09, tau: 0.2, rough: 1.2 });
    break;
    case 'armour': case 'shatter': case 'ricochet': case 'perforated': {
      const through = kind === 'perforated', skip = kind === 'ricochet';
      if (!near) {
        N({ g: skip ? 0.8 : 1.1, f0: 5200, f1: 500, ft: 0.025, hp: 220, atk: 0.0006, tau: 0.045 }); B({ g: skip ? 0.6 : 1, f0: 190 * v(0.08), f1: 70, tau: through ? 0.13 : 0.085, over: 0.9 });
        if (through) { N({ at: 0.03, g: 0.6, f0: 1300, f1: 220, ft: 0.1, hp: 90, atk: 0.012, tau: 0.13, rough: 0.5 }); B({ at: 0.035, g: 0.7, f0: 105, f1: 48, tau: 0.16, over: 0.8 }); }
        break; }
      // the contact itself: two steel surfaces stopped dead, a crisp noise a millisecond or two long that the ringing alone lacks
      N({ g: 0.6, f0: 18000, hp: 1800, atk: 0.00008, tau: 0.0014 }); N({ g: 0.6, f0: 11000, f1: 1800, ft: 0.014, hp: 350, atk: 0.0002, tau: 0.03 });
      strike(0, skip ? 0.9 : 1.2, 1); B({ g: 0.5, f0: 210 * v(0.08), f1: 90, tau: 0.05, over: 0.9 });
      if (kind === 'shatter') N({ at: 0.004, g: 0.6, f0: 12000, f1: 4500, ft: 0.08, hp: 2400, atk: 0.004, tau: 0.06, rough: 0.8 });   // the shell breaking up: a spray of steel
      if (through) {   // it goes through: a flat report inside the hull, then torn metal settling
        N({ at: 0.01, g: 0.9, f0: 4200, f1: 420, ft: 0.05, hp: 160, atk: 0.003, tau: 0.085, rough: 0.5 }); B({ at: 0.011, g: 1, f0: 130, f1: 56, tau: 0.13, over: 0.9 }); strike(0.05, 0.22, 0.5); }
      if (skip) {   // and it whines away, falling, unsteady as it tumbles
        let ph = 0, a = 0, b = 0; const f0 = 2500 * v(0.15), wob = 23 * v(0.25), k = onePole(5200, sr);
        for (let i = Math.floor(sr * 0.015); i < out.length; i++) { const t = i / sr, f = 420 + (f0 - 420) * Math.exp(-t / 0.42); ph += TAU * f * (1 + 0.02 * Math.sin(TAU * wob * t)) / sr;
          a += ((R() * 2 - 1) - a) * onePole(f, sr);
          b += (a - b) * k;
          const e = Math.min(1, t / 0.05) * Math.exp(-t / 0.3);
          out[i] += e * (0.3 * Math.sin(ph) + 0.1 * Math.sin(2 * ph) + 0.35 * b) * (0.72 + 0.28 * Math.sin(TAU * wob * t));
        }
      }
      break; }
    case 'he':
    wave(0.0045, 1.4); N({ g: 1.3, f0: 13000, f1: 1500, ft: 0.018, hp: 350, atk: 0.0002, tau: 0.024 });
    N({ g: 1.2, f0: 4800, f1: 260, ft: 0.11, hp: 70, atk: 0.002, tau: 0.15, rough: 0.4 }); B({ g: 1.3, f0: 105 * v(0.1), f1: 40, tau: 0.18, over: 0.8 });
    N({ at: 0.06, g: 0.35, f0: 1100, f1: 160, ft: 0.4, hp: 60, atk: 0.08, tau: 0.32, rough: 0.7 }); break;
    case 'explode':
    wave(0.007, 1.4); N({ g: 1.1, f0: 10000, f1: 1100, ft: 0.03, hp: 250, atk: 0.0003, tau: 0.04 });
    N({ g: 1.2, f0: 3800, f1: 200, ft: 0.2, hp: 55, atk: 0.003, tau: 0.26, rough: 0.6 }); B({ g: 1.4, f0: 90 * v(0.1), f1: 34, tau: 0.28, over: 0.8 });
    N({ at: 0.12, g: 0.5, f0: 900, f1: 140, ft: 0.6, hp: 50, atk: 0.16, tau: 0.5, rough: 0.9 });
    if (near) strike(0.03, 0.4, 0.8);
    break;
    case 'pop': default:
    N({ g: 0.9, f0: 5000, f1: 500, ft: 0.025, hp: 150, atk: 0.0008, tau: 0.04 }); B({ g: 0.8, f0: 150 * v(0.15), f1: 70, tau: 0.06 });
  }
  return finish(out, kind === 'he' || kind === 'explode' ? 2.4 : near ? 2.6 : 1.7);
}

/** What distance does to a sound: a level (gentler than nature, so far things can still be heard) and the highest pitch the air lets through. */
export function overDistance(m) {
  const d = Math.max(0, Number.isFinite(m) ? m : 0);
  return { gain: 1 / (1 + Math.pow(d / 260, 0.9)), cutoff: Math.max(900, 20000 / (1 + d / 130)) };
}

/** Where the listener stands round the muzzle: cos 1 in front, -1 behind. A gun is about 15 dB louder in front; the game keeps part of that. */
export const roundTheMuzzle = (cos) => { const c = (Math.max(-1, Math.min(1, cos)) + 1) / 2; return { gain: 1 + 0.25 * c, cutoff: 8500 + 11500 * c }; };
