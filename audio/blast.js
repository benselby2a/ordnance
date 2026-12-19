// The report of the gun (task 3.A2): a procedural bang, an echo off the range, and the gunner's ears: a brief muffling
// of everything and a faint ringing afterwards. No sound files: noise from a seeded generator, shaped by filters and
// envelopes. The audio context starts on the first shot (a button press, which browsers require).
import { foleyPlan, playFoley, roomImpulse, TUNING } from './foley.js';
const SR_NOISE = 2.4;   // seconds of noise in the buffer

export function createBlast() {
  let ctx = null, master = null, bus = null, wet = null, actions = 0, ears = null, noise = null, on = true, shots = 0;
  function ensure() {
    if (!on) return null;
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 1.5;
      ears = ctx.createBiquadFilter(); ears.type = 'lowpass'; ears.frequency.value = 20000; ears.Q.value = 0.5;   // the gunner's hearing
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.2;   // a limiter, so layered blasts never clip
      master.connect(lim); lim.connect(ears); ears.connect(ctx.destination);
      const n = Math.floor(ctx.sampleRate * SR_NOISE), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      let s = 12345; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s / 2147483648) - 1; }   // a fixed noise, the same every run
      noise = buf;
      // the sounds of working the gun go through a bus: dry, plus a send to a short synthetic room
      bus = ctx.createGain(); bus.gain.value = 0.6; bus.connect(master);   // 0.6: keeps the drill sounds at their old level now that the master is louder
      const room = ctx.createConvolver(), ir = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate); ir.copyToChannel(roomImpulse(ctx.sampleRate), 0); room.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = TUNING.wet; bus.connect(wet); wet.connect(room); room.connect(master);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});   // suspended, or 'interrupted' after the app was in the background
    return ctx;
  }
  const env = (g, t0, peak, attack, decay) => { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay); };

  return {
    get enabled() { return on; },
    /** Call from a tap or click: starts or resumes the audio context where the browser requires a gesture. */
    unlock() { ensure(); },
    /** The sound of a drill step (breech, loading), lasting about `dur` seconds. */
    foley(kind, dur, o = {}) { const c = ensure(); if (!c) return; const plan = foleyPlan(kind, dur, o); if (plan.length) { wet.gain.value = TUNING.wet; playFoley(c, bus, noise, plan, c.currentTime + 0.01, ++actions); } },
    /** Play any foley plan (events as in audio/foley.js): used by the sound lab. */
    playPlan(plan) { const c = ensure(); if (!c) return; wet.gain.value = TUNING.wet; playFoley(c, bus, noise, plan, c.currentTime + 0.01, ++actions); },
    setEnabled(v) { on = !!v; if (!on && ctx) ctx.suspend().catch(() => {}); },
    /**
     * @param {{power?:number, ears?:boolean, delay?:number}} o  power: 1 for the AP round; ears: muffle and ring (not for a Recruit);
     *        delay: seconds before the sound arrives (distance), for the impact later.
     */
    bang({ power = 1, ears: hurt = true, delay = 0 } = {}) {
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime + delay + 0.005; shots++;
      const rnd = (k) => { const x = Math.sin(shots * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };   // a little different every shot, the same every run
      const off = (k, len) => (rnd(k) * (SR_NOISE - len - 0.1));
      const vary = 0.94 + 0.12 * rnd(1);
      // a soft-clip curve: real blasts overload the air, so the low end carries harmonics instead of a pure sine
      if (!this.curve) { const n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(2.6 * x) / Math.tanh(2.6); } this.curve = cv; }
      const burst = (when, len, lo, hi, q, peak, atk, dec, k, route = master) => {   // band-limited noise burst
        const s = c.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.9 + 0.2 * rnd(k);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(hi, when); f.frequency.exponentialRampToValueAtTime(Math.max(lo, 40), when + len);
        const g = c.createGain(); env(g, when, peak, atk, dec); s.connect(f); f.connect(g); g.connect(route); s.start(when, off(k, len), len + 0.05); };
      // 1. the crack: a hard, near-instant click of high noise
      burst(t0, 0.06, 2500, 7500, 0.8, 0.8 * power, 0.0005, 0.05, 2);
      // 2. the report: broadband noise through a falling low-pass, with a sharp front
      const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = vary;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.setValueAtTime(8000, t0); lp.frequency.exponentialRampToValueAtTime(260, t0 + 0.42);
      const g = c.createGain(); env(g, t0, 1.0 * power, 0.0015, 0.5);
      src.connect(lp); lp.connect(g); g.connect(master); src.start(t0, off(3, 0.6), 0.65);
      // 3. the boom: two falling sines pushed through the soft clip for weight and harmonics
      const sh = c.createWaveShaper(); sh.curve = this.curve; sh.oversample = '2x';
      const bg = c.createGain(); bg.gain.value = 0.55; sh.connect(bg); bg.connect(master);
      [[88, 24, 0.85, 0.45], [150, 55, 0.35, 0.22]].forEach(([f0, f1, pk, dc]) => {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0 * vary, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dc);
        const og = c.createGain(); env(og, t0, pk * power, 0.004, dc + 0.1); o.connect(og); og.connect(sh); o.start(t0); o.stop(t0 + dc + 0.3); });
      // 4. the mechanical shove: a mid-low knock as the gun pushes back
      burst(t0 + 0.012, 0.18, 120, 700, 1.4, 0.45 * power, 0.004, 0.16, 4);
      // 5. the roll: low rumble that outlasts the bang
      burst(t0 + 0.08, 1.1, 60, 260, 0.9, 0.3 * power, 0.12, 0.9, 5);
      // 6. the crackling tail: sparse small pops as the sound breaks up off the ground and hills
      for (let i = 0; i < 7; i++) burst(t0 + 0.2 + i * 0.09 + rnd(10 + i) * 0.08, 0.05, 300, 1800 + 1500 * rnd(20 + i), 1.2, (0.16 - i * 0.017) * power, 0.001, 0.04, 30 + i);
      // 7. echoes off the far range: two dark delayed slaps, then the long wash
      burst(t0 + 0.42, 0.5, 120, 1400, 0.6, 0.22 * power, 0.04, 0.55, 6);
      burst(t0 + 0.9, 0.9, 100, 900, 0.5, 0.14 * power, 0.12, 1.1, 7);
      const e = c.createBufferSource(); e.buffer = noise;
      const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 700;
      const eg = c.createGain(); env(eg, t0 + 0.6, 0.16 * power, 0.25, 1.7);
      e.connect(elp); elp.connect(eg); eg.connect(master); e.start(t0 + 0.6, 0.4, 1.9);
      if (hurt && delay === 0) {   // the blast stuns the ears: everything dull for a moment, then a faint whistle
        const f = ears.frequency; f.cancelScheduledValues(t0); f.setValueAtTime(20000, t0); f.linearRampToValueAtTime(450, t0 + 0.02); f.setValueAtTime(450, t0 + 0.2); f.exponentialRampToValueAtTime(20000, t0 + 3.2);
        const r = c.createOscillator(); r.type = 'sine'; r.frequency.value = 4200;
        const rg = c.createGain(); env(rg, t0 + 0.1, 0.035, 0.3, 3.5); r.connect(rg); rg.connect(c.destination); r.start(t0 + 0.1); r.stop(t0 + 4.2);
      }
    },
  };
}
