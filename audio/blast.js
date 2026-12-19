// The report of the gun (task 3.A2): a procedural bang, an echo off the range, and the gunner's ears: a brief muffling
// of everything and a faint ringing afterwards. No sound files: noise from a seeded generator, shaped by filters and
// envelopes. The audio context starts on the first shot (a button press, which browsers require).
import { foleyPlan, playFoley, roomImpulse, TUNING } from './foley.js';
import { renderFlight, renderCrack } from './render.js';
const SR_NOISE = 2.4;   // seconds of noise in the buffer

export function createBlast() {
  let flight = null, flightBuf = null, crackBuf = null, ctx = null, master = null, bus = null, wet = null, actions = 0, ears = null, noise = null, on = true, shots = 0;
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
    setEnabled(v) { on = !!v; if (!on && ctx) ctx.suspend().catch(() => {}); },
    /**
     * The shell leaves: start the sound of its flight, heard from the shell camera. A supersonic shell outruns its own sound, so
     * from the gun or the target nothing of it is heard until the shock arrives (the crack, in flightStop); riding the shell you hear
     * the wake: a turbulent rush whose pitch and loudness follow the airspeed, a wandering whistle, and a faint buzz at the spin rate
     * (a rifled shell turns about 500 times a second at the muzzle). See audio/render.js.
     */
    flightStart() {
      const c = ensure(); if (!c || flight) return;
      if (!flightBuf) { const d = renderFlight(c.sampleRate); flightBuf = c.createBuffer(1, d.length, c.sampleRate); flightBuf.copyToChannel(d, 0); }
      const src = c.createBufferSource(); src.buffer = flightBuf; src.loop = true; src.loopStart = 0; src.loopEnd = flightBuf.duration; src.playbackRate.value = 0.9;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.5;
      const g = c.createGain(); g.gain.value = 0.0001; src.connect(lp); lp.connect(g); g.connect(master); src.start(0, Math.random() * flightBuf.duration);
      const spin = c.createOscillator(); spin.type = 'sawtooth'; spin.frequency.value = 560;   // the buzz of the turning shell
      const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 1800; sl.Q.value = 2;
      const sg = c.createGain(); sg.gain.value = 0.0001; spin.connect(sl); sl.connect(sg); sg.connect(master); spin.start();
      flight = { src, lp, g, spin, sg, timer: setTimeout(() => this.flightStop(), 12000) }; this.flightLevel(0);
    },
    /** `l` 0..1: how much of the flight can be heard (1 in the shell camera, 0 anywhere it cannot be); `speed` 0..1: airspeed as a fraction of muzzle velocity. */
    flightLevel(l, speed = 1) {
      if (!flight || !ctx) return; const t = ctx.currentTime, k = 0.55 + 0.45 * speed;
      flight.g.gain.setTargetAtTime(l > 0 ? 0.04 + 0.5 * l * l * speed * speed : 0.0001, t, 0.1);   // the rush grows with the square of the airspeed
      flight.lp.frequency.setTargetAtTime(900 + 7500 * l * speed, t, 0.1); flight.src.playbackRate.setTargetAtTime(0.7 + 0.6 * k * (0.4 + 0.6 * l), t, 0.2);
      flight.spin.frequency.setTargetAtTime(560 * speed, t, 0.1); flight.sg.gain.setTargetAtTime(l > 0 ? 0.035 * l * speed : 0.0001, t, 0.1);
    },
    /** The shell has landed. `crack`: the listener was near it, so it passes with a supersonic crack. */
    flightStop(crack = false) {
      if (!flight || !ctx) return; const f = flight, t = ctx.currentTime; flight = null; clearTimeout(f.timer);
      f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(0.0001, t, 0.05); f.sg.gain.setTargetAtTime(0.0001, t, 0.05); try { f.src.stop(t + 0.4); f.spin.stop(t + 0.4); } catch { /* already stopped */ }
      if (crack) { if (!crackBuf) { const d = renderCrack(ctx.sampleRate); crackBuf = ctx.createBuffer(1, d.length, ctx.sampleRate); crackBuf.copyToChannel(d, 0); }
        const s = ctx.createBufferSource(); s.buffer = crackBuf; s.playbackRate.value = 0.95 + 0.1 * Math.random(); const g = ctx.createGain(); g.gain.value = 0.55; s.connect(g); g.connect(master); s.start(t); }
    },
    /** A small mechanical click for a menu or dialog button: a dry tick and a short body, a little different each time. */
    click() {
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime + 0.002, r = Math.random();
      const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.9 + 0.3 * r;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.value = 2400 + 1400 * r;
      const g = c.createGain(); env(g, t0, 0.16, 0.0006, 0.014); src.connect(bp); bp.connect(g); g.connect(master); src.start(t0, r * 1.5, 0.05);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(240 + 60 * r, t0); o.frequency.exponentialRampToValueAtTime(120, t0 + 0.04);
      const og = c.createGain(); env(og, t0, 0.14, 0.001, 0.035); o.connect(og); og.connect(master); o.start(t0); o.stop(t0 + 0.1);
    },
    /**
     * What a shell does when it arrives (heard from the gun, so `delay` is the sound's travel time).
     * kind: ground (dull earth thump), wall (brick or sandbags: crunch), armour (a clang that rings), ricochet (a clang then a
     * whine that falls away), perforated (clang, then a deep crack and the crunch of tearing metal), he (a high-explosive burst),
     * explode (a vehicle blowing apart), pop (a small crack: ammunition cooking off).
     */
    impact(kind = 'ground', { power = 1, delay = 0, near = false } = {}) {
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime + delay + 0.005; shots++;
      const rnd = (k) => { const x = Math.sin(shots * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      const far = Math.max(0.35, 1 - delay * 0.07);   // distance dulls and softens the sound
      const burst = (when, len, lo, hi, q, peak, atk, dec, k) => {
        const s = c.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.85 + 0.3 * rnd(k);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(hi * far, when); f.frequency.exponentialRampToValueAtTime(Math.max(lo, 40), when + len);
        const g = c.createGain(); env(g, when, peak * far, atk, dec); s.connect(f); f.connect(g); g.connect(master); s.start(when, rnd(k + 50) * (SR_NOISE - len - 0.1), len + 0.05); };
      const thump = (when, f0, f1, pk, dc) => {   // a falling sine: weight
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + dc);
        const g = c.createGain(); env(g, when, pk * far, 0.004, dc + 0.05); o.connect(g); g.connect(master); o.start(when); o.stop(when + dc + 0.2); };
      const ring = (when, v) => { if (near) playFoley(c, bus, noise, [{ type: 'strike', t: 0, part: 'hit', v }], when, ++actions); };   // the clank of armour (audio/modal.js): only heard close to; from the gun it is a dull thud
      const patter = (when, n, spread, pk) => { if (!near) return; for (let i = 0; i < n; i++) burst(when + spread * Math.pow(rnd(70 + i), 1.6), 0.04, 300, 2500 + 2000 * rnd(90 + i), 1.1, pk * (1 - i / n) * (0.5 + rnd(110 + i)), 0.001, 0.035, 120 + i); };   // debris falling
      switch (kind) {
        case 'ground':
          thump(t0, 70, 30, 0.7 * power, 0.22); burst(t0, 0.25, 90, 900, 0.7, 0.55 * power, 0.003, 0.22, 1); patter(t0 + 0.12, 9, 0.9, 0.12 * power); break;
        case 'wall':
          thump(t0, 90, 35, 0.5 * power, 0.18); burst(t0, 0.12, 400, 4500, 0.9, 0.7 * power, 0.001, 0.1, 2); burst(t0 + 0.02, 0.5, 150, 1500, 0.8, 0.35 * power, 0.01, 0.4, 3); patter(t0 + 0.08, 14, 1.1, 0.2 * power); break;
        case 'armour': case 'ricochet': case 'perforated': {
          const hard = kind === 'ricochet' ? 0.6 : 1;
          if (!near) {   // heard from the gun, half a mile off: a flat, dull thud and a short crack, no clanking, no rattle
            burst(t0, 0.05, 400, 2600, 0.8, 0.5 * power * hard, 0.001, 0.05, 4); thump(t0, 100, 40, 0.55 * power * hard, 0.14);
            if (kind === 'perforated') thump(t0 + 0.02, 70, 28, 0.55 * power, 0.25);
            break; }
          burst(t0, 0.025, 3500, 9000, 1.0, 0.9 * power * hard, 0.0003, 0.03, 4);   // a sharp crack of contact
          burst(t0, 0.09, 1200, 6000, 1.6, 0.5 * power * hard, 0.0005, 0.07, 16); thump(t0, 150, 70, 0.3 * power * hard, 0.06);
          ring(t0, Math.min(1, 0.95 * hard)); ring(t0 + 0.006, 0.7 * hard);
          if (kind === 'ricochet') {   // the shell skips off and whines away, falling in pitch
            const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(2600, t0 + 0.02); o.frequency.exponentialRampToValueAtTime(380, t0 + 0.9);
            const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6; bp.frequency.setValueAtTime(2800, t0); bp.frequency.exponentialRampToValueAtTime(500, t0 + 0.9);
            const g = c.createGain(); env(g, t0 + 0.02, 0.1 * power * far, 0.02, 0.85); o.connect(bp); bp.connect(g); g.connect(master); o.start(t0 + 0.02); o.stop(t0 + 1.1); }
          if (kind === 'perforated') {   // it goes through: a flat report inside the hull, tearing metal, loose pieces rattling
            thump(t0 + 0.012, 90, 34, 0.55 * power, 0.14); burst(t0 + 0.015, 0.2, 300, 3500, 0.9, 0.5 * power, 0.003, 0.16, 5);
            patter(t0 + 0.06, 12, 0.5, 0.22 * power); ring(t0 + 0.04, 0.55); ring(t0 + 0.11, 0.35); }
          break; }
        case 'he':
          burst(t0, 0.07, 2000, 7000, 0.8, 0.7 * power, 0.0007, 0.06, 7); burst(t0, 0.7, 70, 3500, 0.7, 0.95 * power, 0.002, 0.6, 8);
          thump(t0, 80, 22, 0.95 * power, 0.5); burst(t0 + 0.05, 1.4, 50, 300, 0.8, 0.4 * power, 0.1, 1.2, 9); patter(t0 + 0.2, 16, 1.6, 0.2 * power);
          burst(t0 + 0.7, 1.0, 100, 900, 0.5, 0.15 * power, 0.1, 1.1, 10); break;
        case 'explode':
          burst(t0, 0.08, 1500, 6000, 0.8, 0.8 * power, 0.0007, 0.07, 11); burst(t0, 1.2, 50, 3000, 0.7, 1.0 * power, 0.003, 1.0, 12);
          thump(t0, 70, 18, 1.0 * power, 0.8); burst(t0 + 0.1, 2.2, 40, 220, 0.8, 0.5 * power, 0.2, 1.9, 13);
          for (let i = 0; i < 5; i++) burst(t0 + 0.25 + i * 0.22 + rnd(140 + i) * 0.15, 0.1, 200, 2500, 1.1, 0.35 * power * (1 - i * 0.15), 0.002, 0.09, 150 + i);   // cooking-off rounds
          patter(t0 + 0.3, 22, 2.2, 0.2 * power); ring(t0 + 0.04, 0.9); break;
        case 'pop': default:
          burst(t0, 0.04, 1500, 6000, 0.9, 0.7 * power, 0.0005, 0.04, 14); thump(t0, 130, 50, 0.4 * power, 0.1); burst(t0 + 0.03, 0.3, 200, 1500, 0.8, 0.2 * power, 0.01, 0.25, 15);
      }
    },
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
