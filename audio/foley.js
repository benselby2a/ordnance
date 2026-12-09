// The sounds of working the gun (task: breech, loading): a plan of timed events per action, kept pure so it can be tested,
// and the player that turns events into synthesized sound (no files). Event types:
//   click  - a sharp metal tick (latch, catch): {t, f (Hz ring), g}
//   clunk  - a heavy metal thud (block home, round seated): {t, g}
//   scrape - metal sliding on metal for dur seconds: {t, dur, g}
//   ring   - a brass case tinkling on the ground: {t, g}

/**
 * @param {string} kind  the drill step: openBreech, closeBreech, load, ram, unload, recock
 * @param {number} dur  how long the action takes (s)
 * @param {{eject?:boolean}} o  eject: a fired case drops out as the breech opens
 */
export function foleyPlan(kind, dur, { eject = false } = {}) {
  const d = Math.max(0.15, dur);
  switch (kind) {
    case 'openBreech': return [
      { type: 'click', t: 0, f: 2300, g: 0.7 },                                  // the catch lets go
      { type: 'scrape', t: 0.05, dur: d * 0.8, g: 0.35 },                         // the block drops
      { type: 'clunk', t: d, g: 0.6 },                                            // and stops at the bottom
      ...(eject ? [{ type: 'clunk', t: d * 0.7, g: 0.25 }, { type: 'ring', t: d + 0.12, g: 0.5 }, { type: 'ring', t: d + 0.3, g: 0.25 }] : []),
    ];
    case 'closeBreech': return [
      { type: 'scrape', t: 0, dur: d * 0.8, g: 0.35 },                            // the block rises
      { type: 'clunk', t: d * 0.9, g: 0.9 },                                      // slams shut
      { type: 'click', t: d * 0.9 + 0.05, f: 1800, g: 0.8 },                      // the catch drops in
    ];
    case 'load': return [
      { type: 'scrape', t: 0, dur: d * 0.7, g: 0.3 },                             // the round slides in over the block
      { type: 'click', t: d * 0.7, f: 3100, g: 0.45 },                            // the rim meets the extractor
      { type: 'clunk', t: d * 0.85, g: 0.45 },                                    // seated
    ];
    case 'ram': return [
      { type: 'clunk', t: d * 0.4, g: 0.8 }, { type: 'click', t: d * 0.4 + 0.04, f: 2000, g: 0.5 },
    ];
    case 'unload': return [
      { type: 'click', t: 0, f: 2600, g: 0.5 }, { type: 'scrape', t: 0.05, dur: d * 0.7, g: 0.3 }, { type: 'clunk', t: d * 0.8, g: 0.3 },
    ];
    case 'recock': return [
      { type: 'click', t: 0, f: 1500, g: 0.8 }, { type: 'scrape', t: 0.04, dur: 0.12, g: 0.25 }, { type: 'click', t: Math.min(d, 0.3), f: 2400, g: 0.9 },
    ];
    default: return [];
  }
}

/** Play a plan through a Web Audio context: the shared noise buffer and a destination gain are supplied. */
export function playFoley(c, dest, noise, plan, t0) {
  const gain = (g, t, peak, attack, decay) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); };
  for (const e of plan) {
    const t = t0 + e.t;
    if (e.type === 'click') {
      const src = c.createBufferSource(); src.buffer = noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = e.f; bp.Q.value = 3;
      const g = c.createGain(); gain(g, t, e.g, 0.001, 0.035); src.connect(bp); bp.connect(g); g.connect(dest); src.start(t, (e.t * 7.3) % 1.5, 0.08);
      for (const [mul, a] of [[1, 0.5], [2.76, 0.3]]) {   // a short metallic ring
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = e.f * 0.5 * mul; const og = c.createGain(); gain(og, t, e.g * a * 0.5, 0.001, 0.09); o.connect(og); og.connect(dest); o.start(t); o.stop(t + 0.12);
      }
    } else if (e.type === 'clunk') {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      const og = c.createGain(); gain(og, t, e.g, 0.002, 0.16); o.connect(og); og.connect(dest); o.start(t); o.stop(t + 0.25);
      const src = c.createBufferSource(); src.buffer = noise; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
      const g = c.createGain(); gain(g, t, e.g * 0.7, 0.001, 0.07); src.connect(lp); lp.connect(g); g.connect(dest); src.start(t, (e.t * 3.1 + 0.4) % 1.5, 0.12);
    } else if (e.type === 'scrape') {
      const src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.8;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(1500, t); bp.frequency.linearRampToValueAtTime(900, t + e.dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(e.g, t + Math.min(0.06, e.dur / 3)); g.gain.setValueAtTime(e.g, t + e.dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + e.dur);
      src.connect(bp); bp.connect(g); g.connect(dest); src.start(t, 0.2, Math.min(2, e.dur + 0.05));
    } else if (e.type === 'ring') {
      for (const f of [3400, 5200, 7600]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * (1 + (e.t % 0.07)); const og = c.createGain(); gain(og, t, e.g * 0.25, 0.001, 0.25); o.connect(og); og.connect(dest); o.start(t); o.stop(t + 0.3); }
    }
  }
}
