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
      master = ctx.createGain(); master.gain.value = 0.9;
      ears = ctx.createBiquadFilter(); ears.type = 'lowpass'; ears.frequency.value = 20000; ears.Q.value = 0.5;   // the gunner's hearing
      master.connect(ears); ears.connect(ctx.destination);
      const n = Math.floor(ctx.sampleRate * SR_NOISE), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      let s = 12345; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s / 2147483648) - 1; }   // a fixed noise, the same every run
      noise = buf;
      // the sounds of working the gun go through a bus: dry, plus a send to a short synthetic room
      bus = ctx.createGain(); bus.connect(master);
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
      // crack: noise through a falling low-pass
      const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 1;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.setValueAtTime(9000, t0); lp.frequency.exponentialRampToValueAtTime(350, t0 + 0.28);
      const g = c.createGain(); env(g, t0, 1.0 * power, 0.002, 0.34);
      src.connect(lp); lp.connect(g); g.connect(master); src.start(t0, (shots * 0.31) % 1.2, 0.5);
      // thump: a falling sine
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, t0); o.frequency.exponentialRampToValueAtTime(28, t0 + 0.3);
      const og = c.createGain(); env(og, t0, 0.9 * power, 0.004, 0.32); o.connect(og); og.connect(master); o.start(t0); o.stop(t0 + 0.5);
      // echo off the far range: a quieter, darker, longer noise
      const e = c.createBufferSource(); e.buffer = noise;
      const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 900;
      const eg = c.createGain(); env(eg, t0 + 0.55, 0.22 * power, 0.12, 1.5);
      e.connect(elp); elp.connect(eg); eg.connect(master); e.start(t0 + 0.55, 0.4, 1.9);
      if (hurt && delay === 0) {   // the blast stuns the ears: everything dull for a moment, then a faint whistle
        const f = ears.frequency; f.cancelScheduledValues(t0); f.setValueAtTime(20000, t0); f.linearRampToValueAtTime(450, t0 + 0.02); f.setValueAtTime(450, t0 + 0.2); f.exponentialRampToValueAtTime(20000, t0 + 3.2);
        const r = c.createOscillator(); r.type = 'sine'; r.frequency.value = 4200;
        const rg = c.createGain(); env(rg, t0 + 0.1, 0.035, 0.3, 3.5); r.connect(rg); rg.connect(c.destination); r.start(t0 + 0.1); r.stop(t0 + 4.2);
      }
    },
  };
}
