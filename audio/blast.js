// The game's sound: a mixer over sounds computed in code (no sound files). The renderers are pure and tested: audio/shots.js (the report, the
// country's echoes, arrivals), audio/render.js (working the gun, the shell in flight) and audio/ambience.js (wind, sea, engines).
// The mix, loudest first: the gun, bursts, hits, the drill, then the quiet life of the place (docs/sound-research.md). When the gun fires
// everything else is pushed down for a moment, which is what makes it sound loud. The audio context starts on a button press, as browsers require.
import { foleyPlan, playFoley, roomImpulse, rng, TUNING } from './foley.js';
import { renderFlight, renderCrack, renderTick } from './render.js';
import { renderReport, renderTail, renderImpact, tailLevel, overDistance, roundTheMuzzle } from './shots.js';
import { renderBed, renderEngine, windLevel } from './ambience.js';

/** Levels by ear and by measurement (tools/checks/audio.cjs holds them to their order). */
export const LEVEL = { report: 1.75, tail: 1.0, he: 1.6, ricochet: 0.68, explode: 1.5, wall: 0.8, pop: 0.8, near: 1.1, far: 1.5, foley: 0.52, click: 1.0, crack: 0.45, wind: 0.05, sea: 0.07,
  engine: 0.065, guns: 0.12 };
const TAKES = 6, RATE_LOW = 24000;   // six different reports; echoes and beds hold nothing high, so half the sample rate is enough
const PLATES = [15, 30, 50, 80, 120];   // plate thicknesses (mm) a hit is rendered for

export function createBlast() {
  let tickBuf = null, flight = null, flightBuf = null, crackBuf = null, ctx = null, master = null, dull = null, small = null, bus = null, wet = null, actions = 0, ears = null, noise = null,
    on = true, shots = 0;
  let space = 'desert', lastTake = -1, life = null, wanted = null, gunsAt = 0; const made = new Map(), queue = []; let working = 0; const R = rng(20431);
  // silence while the player is elsewhere: the page hidden, or another window in front. Sounds that would start then are dropped, not saved up to play all at once
  let away = false;
  const setAway = (v) => { if (v === away) return; away = v; if (!ctx) return; if (away) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); };
  if (typeof document !== 'undefined') {
    away = document.hidden;
    document.addEventListener('visibilitychange', () => setAway(document.hidden));
    addEventListener('blur', () => setAway(true)); addEventListener('focus', () => setAway(document.hidden));
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => setAway(false), true);   // a touch means the player is here, even if the browser never said so
  }
  function ensure() {
    if (!on || away) return null;
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not every browser has it */ }   // an iPhone set to silent stays silent, and the player's own music plays on
      ctx = new AC();
      // master -> limiter -> out. The report goes straight in; everything else passes the gunner's ears, which the shot deafens
      master = ctx.createGain();
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
      const post = ctx.createGain(); post.gain.value = 1.0;   // takes back the gain the browser's compressor adds by itself
      master.connect(lim); lim.connect(post); post.connect(ctx.destination);
      ears = ctx.createBiquadFilter(); ears.type = 'lowpass'; ears.frequency.value = 20000; ears.Q.value = 0.5; ears.connect(master);
      dull = ctx.createGain(); dull.connect(ears);     // bursts, hits and echoes
      small = ctx.createGain(); small.connect(ears);   // the drill, the shell in flight and the place itself: these duck under the gun
      const n = Math.floor(ctx.sampleRate * 0.5), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      let s = 12345; for (let i = 0; i < n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s / 2147483648) - 1; }   // a fixed noise, the same every run
      noise = buf;
      // the sounds of working the gun go through a bus: dry, plus a send to a short synthetic room
      bus = ctx.createGain(); bus.gain.value = LEVEL.foley; const place = panner(0); bus.pan = place.pan; bus.connect(place); place.connect(small);
      const room = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate);
      ir.copyToChannel(roomImpulse(ctx.sampleRate), 0);
      ir.copyToChannel(roomImpulse(ctx.sampleRate, 0.45, 6), 1);
      room.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = TUNING.wet; bus.connect(wet); wet.connect(room); room.connect(small);
      prepare();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});   // suspended, or 'interrupted' after the app was in the background
    return ctx;
  }
  const env = (g, t0, peak, attack, decay) => {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  };
  const panner = (p) => { if (!ctx.createStereoPanner) return ctx.createGain(); const q = ctx.createStereoPanner(); q.pan.value = Math.max(-1, Math.min(1, p || 0)); return q; };
  /** A rendered sound, made once and kept. `make` returns samples, or a list of channels. */
  function sound(key, make, rate = ctx?.sampleRate ?? 48000) {
    let b = made.get(key); if (b) return b;
    const d = make(rate), ch = Array.isArray(d) ? d : [d];
    b = ctx ? ctx.createBuffer(ch.length, ch[0].length, rate) : new AudioBuffer({ numberOfChannels: ch.length, length: ch[0].length, sampleRate: rate });
    ch.forEach((x, i) => b.copyToChannel(x, i));
    made.set(key, b);
    return b;
  }
  const report = (k) => sound('report' + k, (sr) => renderReport(sr, { seed: k + 1 }));
  const tail = (k) => { const s = space; return sound('tail' + s + k, (sr) => renderTail(sr, s, { seed: k + 1 }), RATE_LOW); };
  const plate = (mm) => PLATES.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
  const PLAIN = ['he', 'explode', 'pop', 'ground', 'wall'];   // these sound the same whatever they strike
  const hitKey = (kind, near, p, soft, k) => ['hit', kind, near, p, soft, k].join('|');
  /** `now`: the shell is landing this moment, so another take that is already made does instead of holding up the frame to make this one. */
  const arrival = (kind, { near = false, mm = 50, soft = 0.5 } = {}, k = 0, now = false) => {
    const p = near && !PLAIN.includes(kind) ? plate(mm || 50) : 0;
    if (now && !made.has(hitKey(kind, near, p, soft, k))) k = [0, 1, 2].find((q) => made.has(hitKey(kind, near, p, soft, q))) ?? k;
    return sound(hitKey(kind, near, p, soft, k), (sr) => renderImpact(kind, sr, { seed: k + 1, near, mm: p || 50, soft }));
  };
  /** Make sounds ahead of time, one in each quiet moment, so no shot waits for its own sound. */
  function later(...jobs) { queue.push(...jobs); if (!working) work(); }
  function work() { working = queue.length ? setTimeout(() => { const j = queue.shift(); try { j?.(); } catch { /* made when it is needed instead */ } work(); }, 40) : 0; }
  const prepare = () => later(() => report(0), () => tail(0), ...[1, 2, 3, 4, 5].map((k) => () => report(k)), () => tail(1));
  /** Play a buffer through a tone filter and a place between the ears. */
  function play(b, { gain = 1, pan = 0, cutoff = 20000, at = 0, rate = 1, out = dull } = {}) {
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = ctx.createGain(); g.gain.value = gain; let head = s;
    if (cutoff < 16000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cutoff; head.connect(f); head = f; }
    const p = panner(pan); head.connect(g); g.connect(p); p.connect(out); s.start(at); return s;
  }
  /** Push the quiet sounds down for a moment. */
  function duck(t, depth, hold, back) { const g = small.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.008); g.setTargetAtTime(1, t + hold, back); }

  return {
    get enabled() { return on; },
    /**
     * The sounds a mission is sure to need, as jobs to run while it loads, before the browser allows an audio context: made later they would each
     * hold up a frame. A device that plays at another rate converts them. engines: the kinds of vehicle that will be moving. soft: the ground. he: the gun has a high-explosive round.
     */
    ahead({ sea = false, engines = [], soft = 0.5, he = false } = {}) {
      if (!on || typeof AudioBuffer === 'undefined') return [];
      const bed = (kind) => () => sound('bed' + kind, (sr) => renderBed(kind, sr), RATE_LOW);
      const hits = ['ground', 'explode', ...(he ? ['he'] : [])].flatMap((kind) => [false, true].map((near) => () => arrival(kind, { near, soft })));
      for (const kind of ['armour', 'ricochet', 'perforated']) { hits.push(() => arrival(kind, { soft })); for (const mm of PLATES.slice(0, 4)) hits.push(() => arrival(kind, { near: true, mm, soft })); }
      return [...hits, ...Array.from({ length: TAKES }, (_, k) => () => report(k)), () => tail(0), () => tail(1), bed('wind'), ...(sea ? [bed('sea')] : []),
          ...engines.map((kind) => () => sound('engine' + kind, (sr) => renderEngine(kind, sr), RATE_LOW))];
    },
    /** Which country the echoes belong to: desert, hammada, sicily, normandy or beach. */
    setSpace(s) { space = s || 'desert'; if (ctx) prepare(); },
    /** Call from a tap or click: starts or resumes the audio context where the browser requires a gesture. */
    unlock() { ensure(); },
    /** The sound of a drill step (breech, loading), lasting about `dur` seconds; pan: where the breech is, -1 left to 1 right. */
    foley(kind, dur, o = {}) {
      const c = ensure();
      if (!c) return;
      const plan = foleyPlan(kind, dur, o);
      if (plan.length) { wet.gain.value = TUNING.wet; if (bus.pan) bus.pan.value = Math.max(-1, Math.min(1, o.pan || 0)); playFoley(c, bus, noise, plan, c.currentTime + 0.01, ++actions); }
    },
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
      const g = c.createGain(); g.gain.value = 0.0001; src.connect(lp); lp.connect(g); g.connect(small); src.start(0, Math.random() * flightBuf.duration);
      const spin = c.createOscillator(); spin.type = 'sawtooth'; spin.frequency.value = 560;   // the buzz of the turning shell
      const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 1800; sl.Q.value = 2;
      const sg = c.createGain(); sg.gain.value = 0.0001; spin.connect(sl); sl.connect(sg); sg.connect(small); spin.start();
      flight = { src, lp, g, spin, sg, timer: setTimeout(() => this.flightStop(), 12000) }; this.flightLevel(0);
    },
    /** `l` 0..1: how much of the flight can be heard (1 in the shell camera, 0 anywhere it cannot be); `speed` 0..1: airspeed as a fraction of muzzle velocity. */
    flightLevel(l, speed = 1) {
      if (!flight || !ctx) return; const t = ctx.currentTime, k = 0.55 + 0.45 * speed;
      flight.g.gain.setTargetAtTime(l > 0 ? 0.04 + 0.55 * l * l * speed * speed : 0.0001, t, 0.04);   // the rush grows with the square of the airspeed
      flight.lp.frequency.setTargetAtTime(900 + 7500 * l * speed, t, 0.05); flight.src.playbackRate.setTargetAtTime(0.7 + 0.6 * k * (0.4 + 0.6 * l), t, 0.2);
      flight.spin.frequency.setTargetAtTime(560 * speed, t, 0.1); flight.sg.gain.setTargetAtTime(l > 0 ? 0.035 * l * speed : 0.0001, t, 0.1);
    },
    /** The shell has landed. `crack`: the listener was near it, so it passes with a supersonic crack. */
    flightStop(crack = false) {
      if (!flight || !ctx) return; const f = flight, t = ctx.currentTime; flight = null; clearTimeout(f.timer);
      f.g.gain.cancelScheduledValues(t);
      f.g.gain.setTargetAtTime(0.0001, t, 0.05);
      f.sg.gain.setTargetAtTime(0.0001, t, 0.05);
      try {
        f.src.stop(t + 0.4);
        f.spin.stop(t + 0.4);
      } catch { /* already stopped */ }
      if (crack) { if (!crackBuf) { const d = renderCrack(ctx.sampleRate); crackBuf = ctx.createBuffer(1, d.length, ctx.sampleRate); crackBuf.copyToChannel(d, 0); }
        const s = ctx.createBufferSource();
        s.buffer = crackBuf;
        s.playbackRate.value = 0.95 + 0.1 * Math.random();
        const g = ctx.createGain();
        g.gain.value = LEVEL.crack;
        s.connect(g);
        g.connect(small);
        s.start(t);
      }
    },
    /** A menu button: one light, quick tick, the same every time. Waits for the audio context to be running so the first press is heard too. */
    click() {
      const c = ensure(); if (!c) return;
      const play = () => { if (!tickBuf) { const d = renderTick(c.sampleRate); tickBuf = c.createBuffer(1, d.length, c.sampleRate); tickBuf.copyToChannel(d, 0); }
        const s = c.createBufferSource(); s.buffer = tickBuf; const g = c.createGain(); g.gain.value = LEVEL.click; s.connect(g); g.connect(small); s.start(); };
      if (c.state === 'running') play(); else c.resume().then(() => { if (c.state === 'running') play(); }).catch(() => {});   // iOS suspends the context (a call, the app in the background): this press wakes it, and the next ones are heard
    },
    /** A shell is on its way and this is how it will end: make that sound now, not at the moment it lands. */
    expect(kind, o = {}) {
      if (!ensure()) return;
      wanted = { kind, k: Math.floor(R() * 3) };
      const w = wanted;
      later(() => arrival(kind, { ...o, near: false }, w.k), () => arrival(kind, { ...o, near: true }, w.k));
    },
    /**
     * What a shell does when it arrives. kind: ground, wall, armour, shatter, ricochet, perforated, he, explode (a vehicle blowing apart), pop
     * (ammunition cooking off). near: heard from beside the target. dist (m), pan: where it is from the listener. delay: the sound's travel time.
     * mm: the plate struck. soft: how loose the ground is, 0 to 1.
     */
    impact(kind = 'ground', { power = 1, delay = 0, near = false, dist = 0, pan = 0, mm = 50, soft = 0.5 } = {}) {
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime + delay + 0.005, big = kind === 'he' || kind === 'explode'; shots++;
      if (kind === 'explode') gunsAt = Math.max(gunsAt, t0 + 20);   // no distant guns for a while: their dull thuds would seem to come from the wreck
      const k = wanted?.kind === kind ? wanted.k : Math.floor(R() * 3), D = near ? { gain: 1, cutoff: 20000 } : overDistance(dist);
      const lv = (LEVEL[kind] ?? (near ? LEVEL.near : LEVEL.far)) * (near && big ? 0.5 : 1) * power * D.gain;
      play(arrival(kind, { near, mm, soft }, k, true), { gain: lv, pan, cutoff: D.cutoff, at: t0, rate: 0.96 + 0.08 * R() });
      if (big) { play(tail(shots % 2), { gain: LEVEL.tail * tailLevel(space) * 0.8 * power * Math.sqrt(D.gain), pan: pan * 0.4, at: t0 }); duck(t0, 0.35, 0.3, 0.35); }
    },
    /**
     * The gun fires. power: 1 for the AP round. ears: muffle the world and ring for a moment (not for a Recruit). dist (m), pan and cos: where the muzzle is
     * from the listener, and whether they stand in front of it (1) or behind (-1). delay: seconds before the sound arrives.
     */
    bang({ power = 1, ears: hurt = true, delay = 0, dist = 0, pan = 0, cos = -1 } = {}) {
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime + delay + 0.005, D = overDistance(dist), M = roundTheMuzzle(cos); shots++;
      // never the same report twice running, and none made on the spot if another is ready
      let k = Math.floor(R() * (TAKES - 1));
      if (k >= lastTake && lastTake >= 0) k++;
      k = Math.min(TAKES - 1, k);
      if (!made.has('report' + k)) {
        for (let i = 0; i < TAKES; i++) if (made.has('report' + i) && i !== lastTake) { k = i; break; }
      }
      lastTake = k;
      play(report(k), { gain: LEVEL.report * power * D.gain * M.gain, pan: pan * 0.6, cutoff: Math.min(D.cutoff, M.cutoff), at: t0, rate: 0.97 + 0.06 * R(), out: master });
      play(tail(shots % 2), { gain: LEVEL.tail * tailLevel(space) * power * Math.sqrt(D.gain), at: t0, rate: 0.96 + 0.08 * R(), out: dull });
      if (dist < 60) duck(t0, 0.12, 0.45, 0.5);
      if (hurt && delay === 0 && dist < 60) {   // the blast stuns the ears: everything after it is dull for a moment, with a faint whistle
        const f = ears.frequency;
        f.cancelScheduledValues(t0);
        f.setValueAtTime(20000, t0);
        f.linearRampToValueAtTime(700, t0 + 0.02);
        f.setValueAtTime(700, t0 + 0.25);
        f.exponentialRampToValueAtTime(20000, t0 + 3.2);
        const r = c.createOscillator(); r.type = 'sine'; r.frequency.value = 4200;
        const rg = c.createGain(); env(rg, t0 + 0.1, 0.02, 0.3, 3.5); r.connect(rg); rg.connect(c.destination); r.start(t0 + 0.1); r.stop(t0 + 4.2);
      }
    },
    /**
     * The life of the place, told a few times a second. on: whether to hear it at all; windMph; sea: true where it belongs; guns: a distant
     * battle; engines: [{id, kind, dist, pan}] for the vehicles moving now (one left out of the list has stopped, and dies away).
     */
    ambience({ on: live = true, windMph = 0, sea = false, guns = false, engines = [] } = {}) {
      if (!ctx || !on || ctx.state !== 'running') return; const t = ctx.currentTime;
      life ??= { beds: {}, engines: new Map() };
      const bed = (kind, level) => {
        let b = life.beds[kind];
        if (!b) { if (!(level > 0)) return; const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(small); b = life.beds[kind] = { g };
          // the two sides drift apart, so it never sounds like a loop
          later(() => {
            const buf = sound('bed' + kind, (sr) => renderBed(kind, sr), RATE_LOW);
            for (const side of [-0.8, 0.8]) {
              const s = ctx.createBufferSource();
              s.buffer = buf;
              s.loop = true;
              s.playbackRate.value = side < 0 ? 1 : 0.93;
              const p = panner(side);
              s.connect(p);
              p.connect(g);
              s.start(0, side < 0 ? 0 : buf.duration * 0.45);
            }
          });
        }
        b.g.gain.setTargetAtTime(Math.max(0.0001, level), t, 0.8); };
      bed('wind', live ? LEVEL.wind * windLevel(windMph) : 0); bed('sea', live && sea ? LEVEL.sea : 0);
      const here = new Set();
      for (const e of live ? engines : []) {
        here.add(e.id); let v = life.engines.get(e.id); if (v && v.kind !== e.kind) { v.src.stop(t + 0.3); v = null; }
        if (!v) {
          const buf = made.get('engine' + e.kind);
          if (!buf) { if (!made.has('ask' + e.kind)) { made.set('ask' + e.kind, true); later(() => sound('engine' + e.kind, (sr) => renderEngine(e.kind, sr), RATE_LOW)); } continue; }
          const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = panner(e.pan);
          src.buffer = buf;
          src.loop = true;
          f.type = 'lowpass';
          g.gain.value = 0.0001;
          src.connect(f);
          f.connect(g);
          g.connect(p);
          p.connect(small);
          src.start(0, R() * buf.duration);
          v = { kind: e.kind, src, f, g, p };
          life.engines.set(e.id, v);
        }
        const D = overDistance(e.dist);
        v.g.gain.setTargetAtTime(LEVEL.engine * D.gain / Math.sqrt(engines.length), t, 0.25);
        v.f.frequency.setTargetAtTime(Math.min(D.cutoff, 6000), t, 0.25);
        v.src.playbackRate.setTargetAtTime(1, t, 0.3);
        if (v.p.pan) v.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, e.pan || 0)), t, 0.15);
      }
      // the engine runs down and stops
      for (const [id, v] of life.engines) if (!here.has(id)) {
        v.g.gain.setTargetAtTime(0.0001, t, 0.35);
        v.src.playbackRate.setTargetAtTime(0.55, t, 0.5);
        v.src.stop(t + 2.5);
        life.engines.delete(id);
      }
      if (!(live && guns)) gunsAt = Math.max(gunsAt, t + 6 + R() * 10);
      // someone else's battle, over the horizon
      else if (t > gunsAt) {
        gunsAt = t + 12 + R() * 30;
        const n = 1 + Math.floor(R() * 3), side = R() * 1.6 - 0.8;
        for (let i = 0; i < n; i++) play(arrival('he', {}, i % 3), { gain: LEVEL.guns * (0.6 + 0.6 * R()), pan: side + (R() - 0.5) * 0.3, cutoff: 260 + 160 * R(), at: t + i * (0.35 + R() * 0.9),
          rate: 0.7 + 0.2 * R(), out: small });
      }
    },
  };
}
