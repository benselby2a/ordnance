// Sample-level rendering of the sounds of working the gun (no files, no audio context: pure functions, so they can be tested in Node).
// A handful of sine oscillators sounds like a synthesiser; a struck steel part does not. The things that make metal sound like metal are
// all here: many modes that die faster the higher they are, a contact pulse whose length sets how bright the strike is, pairs of
// modes that beat, a dull body thump from the mass, a few tiny rebounds, and sliding that is a train of irregular slips rather than a
// steady hiss. Each sound is rendered once into a buffer, in a few variants, and cached; playing it is then cheap.
import { PARTS } from './modal.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Add a damped sinusoid to `out` (a two-pole resonator run on its own, which is cheap): frequency f Hz, time constant tau s, amplitude a. */
function addMode(out, sr, f, tau, a, phase = 0) {
  const w = 2 * Math.PI * f / sr, r = Math.exp(-1 / (tau * sr)), c1 = 2 * r * Math.cos(w), c2 = -r * r;
  let y1 = a * Math.sin(phase - w), y2 = a * Math.sin(phase - 2 * w);
  const stop = Math.min(out.length, Math.ceil(tau * sr * 7));
  for (let i = 0; i < stop; i++) { const y = c1 * y1 + c2 * y2; out[i] += y; y2 = y1; y1 = y; }
}

/**
 * One strike of `part` (see audio/modal.js) with hardness v (0..1). Returns a Float32Array, peak 1.
 * @param {{seed?:number, decay?:number, bright?:number, pitch?:number}} o
 */
export function renderStrike(part, v, sr, { seed = 1, decay = 1, bright = 1, pitch = 1 } = {}) {
  const P = PARTS[part]; if (!P) throw new Error('unknown part ' + part);
  const R = rng(seed * 2654435761 + part.length * 97), hard = Math.max(0.05, Math.min(1, v));
  const tc = (0.00025 + 0.0012 * (1 - hard)) * (0.6 + 0.8 * Math.sqrt(P.mass)) / Math.max(0.4, bright);   // how long the contact lasts: a short one is bright
  // the modes: the part's own first few, then more, closer and closer together, up the spectrum, each dying faster than the last
  const modes = P.modes.map(([ratio, tau, g]) => ({ f: P.f0 * pitch * ratio * (1 + (R() - 0.5) * 0.02), tau: tau * decay * 0.8, g }));
  let last = modes[modes.length - 1];
  while (modes.length < 30 && last.f < 13000) { last = { f: last.f * (1.1 + R() * 0.3), tau: last.tau * (0.72 + R() * 0.12), g: last.g * (0.78 + R() * 0.14) }; modes.push(last); }
  const maxTau = Math.max(...modes.map((m) => m.tau)), n = Math.ceil(sr * Math.min(1.1, 0.06 + maxTau * 3.5)), out = new Float32Array(n);
  for (const m of modes) {
    const lp = 1 / (1 + Math.pow(Math.PI * m.f * tc, 2));   // the contact pulse's own spectrum: highs fall away above about 1 / tc
    const a = 0.3 * m.g * lp * (0.7 + 0.6 * R()); if (a < 0.0008) continue;
    const det = 1 + (0.0015 + 0.005 * R()) * (R() < 0.5 ? -1 : 1);   // two slightly different frequencies beat, as a real part's twin modes do
    addMode(out, sr, m.f, m.tau, a * 0.58, R() * 6.28); addMode(out, sr, m.f * det, m.tau * 0.85, a * 0.42, R() * 6.28);
  }
  // the body: a dull thump from the mass of the part, falling a little in pitch as it dies
  { const f0 = (60 + 150 * Math.pow(1 - Math.min(1, P.mass), 0.7)) * (0.9 + 0.2 * R()), tau = 0.018 + 0.05 * P.mass, a = 0.5 * hard * (0.3 + 0.7 * Math.min(1, P.mass + 0.15));
    for (let i = 0, ph = 0; i < n && i < tau * sr * 7; i++) { const t = i / sr; ph += 2 * Math.PI * f0 * (1 + 0.25 * Math.exp(-t / 0.012)) / sr; out[i] += a * Math.exp(-t / tau) * Math.sin(ph); } }
  // the contact itself: a click of noise, then one to three tiny rebounds a few ms apart, each different
  const click = (at, lvl, len) => { const f = PARTS[part].noise * bright * (0.5 + 0.9 * hard) * (0.7 + 0.6 * R()), k = 1 - Math.exp(-2 * Math.PI * f / sr); let lo = 0, hp = 0;
    for (let i = 0, s = Math.floor(at * sr); i < len * sr && s + i < n; i++) { const x = R() * 2 - 1; lo += (x - lo) * k; const bp = lo - hp; hp += (lo - hp) * k * 0.5; out[s + i] += lvl * bp * 2.2 * Math.exp(-i / (len * sr * 0.3)); } };
  click(0, 0.55 * hard, 0.012 + 0.02 * hard);
  const rebounds = 1 + Math.floor(R() * 2.5) + (hard > 0.6 ? 1 : 0);
  for (let k = 1; k <= rebounds; k++) click(k * (0.004 + 0.012 * R()), 0.25 * hard / k, 0.006 + 0.01 * R());
  return finish(out);
}

/** Sliding metal for `dur` seconds, amount g: a train of irregular slips (stick-slip friction) ringing two resonances, over a gritty floor. Peak 1. */
export function renderScrape(dur, g, sr, { seed = 1, pitch = 1 } = {}) {
  const R = rng(seed * 40503 + 7), n = Math.ceil(sr * (dur + 0.05)), out = new Float32Array(n);
  // two band-pass resonators (RBJ biquads), their centre frequencies drifting as the speed falls
  const res = [{ f0: 1900 * pitch, f1: 950 * pitch, q: 3.5, y1: 0, y2: 0, x1: 0, x2: 0 }, { f0: 3900 * pitch, f1: 2300 * pitch, q: 2.2, y1: 0, y2: 0, x1: 0, x2: 0 }];
  const body = { f: 140 * pitch, q: 6, x1: 0, x2: 0, y1: 0, y2: 0 };
  const coefs = (f, q) => { const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0 }; };
  let nextSlip = 0, slipAmp = 0, lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, u = t / Math.max(0.05, dur), env = Math.min(1, t / 0.05) * (u > 0.8 ? Math.max(0, (1 - u) / 0.2) : 1) * (0.75 + 0.25 * Math.sin(t * 9 + R() * 0.1));
    if (i >= nextSlip) { slipAmp = (0.25 + 0.75 * R()) * (R() < 0.08 ? 2.4 : 1); nextSlip = i + sr / (70 + 120 * R()) * (0.4 + 1.2 * R()); }
    const exc = (i === Math.floor(nextSlip - sr / 120) || R() < 0.004 ? slipAmp : 0) + (R() * 2 - 1) * 0.12;   // slips plus a noise floor
    let y = 0;
    for (const r of res) { if ((i & 63) === 0) Object.assign(r, coefs(r.f0 + (r.f1 - r.f0) * u, r.q)); const o = r.b0 * exc + r.b2 * r.x2 - r.a1 * r.y1 - r.a2 * r.y2; r.x2 = r.x1; r.x1 = exc; r.y2 = r.y1; r.y1 = o; y += o; }
    if (i === 0) Object.assign(body, coefs(body.f, body.q));
    { const o = body.b0 * exc + body.b2 * body.x2 - body.a1 * body.y1 - body.a2 * body.y2; body.x2 = body.x1; body.x1 = exc; body.y2 = body.y1; body.y1 = o; y += o * 0.8; }
    lp += ((R() * 2 - 1) - lp) * 0.5; y += (R() * 2 - 1 - lp) * 0.06;   // a high, gritty floor
    out[i] = y * env;
  }
  return finish(out, g);
}

/** Soft-saturate and scale to a peak of `peak` (a little glue and a touch of overdrive, as a recording would have). */
function finish(out, peak = 1) {
  let m = 0; for (let i = 0; i < out.length; i++) { out[i] = Math.tanh(1.3 * out[i]); m = Math.max(m, Math.abs(out[i])); }
  const k = m > 0 ? peak / m : 1; for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}

/**
 * The rush of air round a shell in flight, as a seamless loop of `seconds`: pink turbulence with two broad hums, a buffeting that comes and goes,
 * a thin whistle that wanders in pitch, and a low rumble. Peak 1. It is steady; the player sets its level and brightness as the shot goes on.
 */
export function renderFlight(sr, seconds = 2.4, { seed = 1 } = {}) {
  const R = rng(seed * 7717 + 3), fade = Math.floor(sr * 0.12), n = Math.floor(sr * seconds) + fade, raw = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lo = 0, lo2 = 0, hp = 0, buf1 = 0, buf2 = 0, ph = 0, ph2 = 0, fm = 0, am = 0, amT = 0;
  const bp = (f, q) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; };
  const run = (f, x) => { const o = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = o; return o; };
  const h1 = bp(650, 0.7), h2 = bp(2600, 0.9);
  for (let i = 0; i < n; i++) {
    const w = R() * 2 - 1;   // pink noise (Kellet's filter)
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    if (i % 512 === 0) amT = R();   // buffeting: a smoothed random gain that wanders
    am += (amT - am) * 0.004;
    lo += (w - lo) * 0.012; lo2 += (lo - lo2) * 0.02;   // rumble
    fm += ((R() - 0.5) * 0.0004 - fm * 0.0005);         // the whistle's pitch wanders
    ph += 2 * Math.PI * 1850 * (1 + fm * 40) / sr; ph2 += 2 * Math.PI * 3720 * (1 + fm * 40) / sr;
    const whistle = (Math.sin(ph) + 0.3 * Math.sin(ph2)) * 0.05 * (0.5 + am);
    hp += (w - hp) * 0.3; buf1 = w - hp;   // a little hiss
    raw[i] = (pink * 0.9 + run(h1, w) * 0.5 + run(h2, w) * 0.35 + lo2 * 9 + buf1 * 0.12) * (0.65 + 0.7 * am) + whistle;
  }
  const out = new Float32Array(n - fade);   // make it loop: cross-fade the tail into the head
  for (let i = 0; i < out.length; i++) { const k = i < fade ? i / fade : 1; out[i] = i < fade ? raw[i] * k + raw[out.length + i] * (1 - k) : raw[i]; }
  return finish(out);
}

/** The crack of a supersonic shell passing close: an N-wave (a sharp rise, a fall through zero, a sharp return), a ringing burst of high noise, and a small thump. Peak 1. */
export function renderCrack(sr, { seed = 1 } = {}) {
  const R = rng(seed * 991 + 5), n = Math.floor(sr * 0.5), out = new Float32Array(n), a = Math.floor(sr * 0.0004), b = Math.floor(sr * 0.0011), c = Math.floor(sr * 0.0018);
  for (let i = 0; i < c; i++) out[i] = i < a ? i / a : i < b ? 1 - 1.8 * (i - a) / (b - a) : -0.8 * (1 - (i - b) / (c - b));
  let l1 = 0, l2 = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, w = R() * 2 - 1; l1 += (w - l1) * 0.55; l2 += (l1 - l2) * 0.2; out[i] += (l1 - l2) * 0.9 * Math.exp(-t / 0.012) + 0.5 * Math.sin(2 * Math.PI * 135 * t * (1 - 0.3 * t)) * Math.exp(-t / 0.035); }
  return finish(out);
}

/** A typewriter key: a dry, quick "tick": the type bar striking (a burst of high noise), a short metallic ring, a small knock from the frame, and the rebound a few ms later. Always the same. Peak 1. */
export function renderTick(sr) {
  const R = rng(4242), n = Math.floor(sr * 0.07), out = new Float32Array(n);
  const hit = (at, lvl) => { let lo = 0, lo2 = 0; for (let i = 0, s = Math.floor(at * sr); i < sr * 0.006 && s + i < n; i++) { const w = R() * 2 - 1; lo += (w - lo) * 0.7; lo2 += (lo - lo2) * 0.12; out[s + i] += lvl * (lo - lo2) * 2.5 * Math.exp(-i / (sr * 0.0018)); } };
  hit(0, 1); hit(0.0075, 0.4);
  for (const [f, tau, a] of [[2150, 0.006, 0.35], [3480, 0.0045, 0.3], [5300, 0.003, 0.2]]) { const o = new Float32Array(n); addMode(o, sr, f, tau, a); for (let i = 0; i < n; i++) out[i] += o[i]; }
  for (let i = 0; i < n; i++) { const t = i / sr; out[i] += 0.55 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.011); }
  return finish(out);
}
