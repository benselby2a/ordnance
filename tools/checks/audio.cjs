// The mix, measured: every sound rendered through the game's own mixer offline, then compared for loudness (docs/sound-research.md).
const B = require('../browser.cjs');

/** Runs in the page: plays one sound through a fresh mixer into an offline context and measures what comes out. */
async function measure({ call, args, base, keep }) {
  const Real = window.OfflineAudioContext; let c;
  window.AudioContext = function () { c = new Real(2, 48000 * 4, 48000); c.resume = () => Promise.resolve(); Object.defineProperty(c, 'state', { value: 'running' }); return c; };
  const { createBlast } = await import(base + '/audio/blast.js');
  const b = createBlast();
  b.setSpace('sicily');
  b.unlock();
  if (keep) for (let i = 0; i < keep; i++) await new Promise((r) => setTimeout(r, 60));
  b[call](...args);
  if (keep) {
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 60));
    b[call](...args);
  }
  const buf = await c.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), sr = 48000;
  // loudness: a K-weighting stand-in (high pass 38 Hz twice, a lift above 1.5 kHz), the loudest 0.4 s; phone: three more high passes, about 9 dB down at 300 Hz
  const level = (x, phone) => {
    let y = Float64Array.from(x); const hp = (f) => { const k = 1 - Math.exp(-2 * Math.PI * f / sr); let lo = 0; for (let i = 0; i < y.length; i++) { lo += (y[i] - lo) * k; y[i] -= lo; } };
    hp(38); hp(38); if (phone) { hp(300); hp(300); hp(300); }
    { const k = 1 - Math.exp(-2 * Math.PI * 1500 / sr); let lo = 0; for (let i = 0; i < y.length; i++) { lo += (y[i] - lo) * k; y[i] += 0.585 * (y[i] - lo); } }
    const w = Math.round(sr * 0.4);
    let e = 0, m = 0;
    for (let i = 0; i < y.length; i++) {
      e += y[i] * y[i];
      if (i >= w) e -= y[i - w] * y[i - w];
      m = Math.max(m, e);
    }
    return 10 * Math.log10(m / w + 1e-12);
  };
  const both = (p) => 10 * Math.log10((10 ** (level(L, p) / 10) + 10 ** (level(R, p) / 10)) / 2);
  let peak = 0, diff = 0, over = 0;
  for (let i = 0; i < L.length; i++) {
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    diff = Math.max(diff, Math.abs(L[i] - R[i]));
    if (Math.abs(L[i]) > 1 || Math.abs(R[i]) > 1) over++;
  }
  return { loud: both(false), phone: both(true), peak, diff, over };
}
const SOUNDS = {
  gun: ['bang', [{ ears: false }]], gunner: ['bang', [{ ears: true }]], gunFar: ['bang', [{ ears: false, dist: 500, cos: 1 }]],
  he: ['impact', ['he', { dist: 450 }]], heNear: ['impact', ['he', { near: true }]], explode: ['impact', ['explode', { dist: 450 }]], armourNear: ['impact', ['armour', { near: true }]],
    perforatedNear: ['impact', ['perforated', { near: true }]], ricochetNear: ['impact', ['ricochet', { near: true }]], shatterNear: ['impact', ['shatter', { near: true }]],
  armourFar: ['impact', ['armour', { dist: 450, pan: 0.4 }]], perforatedFar: ['impact', ['perforated', { dist: 450 }]], ground: ['impact', ['ground', { dist: 450 }]],
    wall: ['impact', ['wall', { dist: 100 }]], pop: ['impact', ['pop', { dist: 450 }]],
  open: ['foley', ['openBreech', 0.8, { eject: true }]], close: ['foley', ['closeBreech', 0.8]], load: ['foley', ['load', 0.8]], ram: ['foley', ['ram', 0.8]], click: ['click', []],
    wind: ['ambience', [{ windMph: 10 }], 20], engineNear: ['ambience', [{ engines: [{ id: 0, kind: 'panzer', dist: 60, pan: 0.2 }] }], 24],
};
module.exports = [
  ['sound-mix', async (c) => {
    const page = await c.browser.newPage(); await page.goto(c.base + '/version.js'); const m = {}, bad = [];
    for (const [k, [call, args, keep]] of Object.entries(SOUNDS)) m[k] = await page.evaluate(measure, { call, args, keep, base: c.base });
    if (process.env.MIX) for (const [k, v] of Object.entries(m)) console.log(k.padEnd(15), v.loud.toFixed(1).padStart(6), v.phone.toFixed(1).padStart(6), 'peak', v.peak.toFixed(2), 'sides',
      v.diff.toFixed(2));
    for (const g of ['gun', 'gunner']) for (const k of Object.keys(SOUNDS)) if (!/^gun/.test(k)) for (const how of ['loud', 'phone']) if (m[k][how] > m[g][how] - (/^(open|close|load|ram)$/.test(k)
      ? 6 : 0.5)) bad.push(`${k} is too loud beside the ${g} (${how}: ${m[k][how].toFixed(1)} against ${m[g][how].toFixed(1)})`);
    for (const [k, v] of Object.entries(m)) { if (v.over > 0) bad.push(`${k} clips (peak ${v.peak.toFixed(2)})`); if (!(v.loud > -70)) bad.push(`${k} is silent`); }
    if (m.gun.diff < 0.02 || m.armourFar.diff < 0.02) bad.push('the sound is not in stereo');
    await page.close(); return bad.length === 0 || bad.join('; ');
  }],
];
