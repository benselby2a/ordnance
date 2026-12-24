// The gunner's panel (tasks 2.L6, 2.L7): one panel with the drill buttons and a FIRE bar. (Target and weather are chosen on the start menu: ui/setup.js.)
//   Drill: open and close the breech, choose and load a round
//   View:  crew, sight and target cameras
// It only builds the DOM and reports what the player did through callbacks; app.js decides what happens.
import { stepAim, newAim } from './aim.js';
import { arc } from './format.js';
import { shellIcon } from './shellicons.js';

const el = (tag, cls, text, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
};
const btn = (text, cls = '', attrs) => el('button', 'pw-btn ' + cls, text, { type: 'button', ...attrs });

/**
 * @param {HTMLElement} root
 * @param {{rounds:{id:string,label:string}[], onStep:(id:string,args?:object)=>void, onAim:(aim:{elev:number,trav:number})=>void,
 *          onView:(name:string)=>void, onFire:()=>void}} cb
 */
export function buildPanel(root, { rounds, levels = [], level: level0, onStep, onAim, onView, onFire, onLevel, sound = true, onSound, battle = true, onBattle, fresh = [], year = 1944,
  onSpeed = () => {}, speed: speed0 = 'slow', onFollow = () => {}, onTrace = () => {}, follow: follow0 = false, trace: trace0 = false, report = true, onReport = () => {}, weatherFx = true,
  onWeatherFx = null, settingsRoot = null, tod: tod0 = 'afternoon', onTod = () => {}, quality: quality0 = 'high', onQuality = () => {}, metric: metric0 = false, onUnits = () => {},
  onGunDate = () => {}, onShotLog = null, onSightNudge = () => {}, onSightZoom = () => {}, onCheckUpdate = null, buildLabel = '' }) {
  let aim = newAim();

  // ---- Drill
  const hint = el('output', 'hint', ''); hint.setAttribute('aria-live', 'polite');
  const open = btn('Open breech', 'step', { 'data-step': 'openBreech' }), load = btn('Load', 'step', { 'data-step': 'load' }), unload = btn('Unload', 'step', { 'data-step': 'unload' });
  const recock = btn('Recock', 'step', { 'data-step': 'recock' }), ram = btn('Ram home', 'step', { 'data-step': 'ram' });
  ram.addEventListener('click', () => onStep('ram'));
  open.addEventListener('click', () => onStep(open.dataset.step));
  load.addEventListener('click', () => onStep('load'));
  unload.addEventListener('click', () => onStep('unload'));
  recock.addEventListener('click', () => onStep('recock'));
  const chips = el('div', 'chips', null, { role: 'radiogroup', 'aria-label': 'Round' });
  const chipBtns = rounds.map((r) => {
    const b = btn('', 'chip', { role: 'radio', 'aria-checked': 'false', 'data-round': r.id });
    b.innerHTML = `${shellIcon(r.id, 13)}<span>${r.label}</span>`;
    b.addEventListener('click', () => onStep('chooseRound', { round: r.id }));
    chips.append(b);
    return b;
  });
  // The gun's date (1942 or 1944) is chosen outside the game, on a menu to be built later: for now the 1944 set.
  chipBtns.forEach((b) => { if (fresh.includes(b.dataset.round)) b.dataset.new = '1'; });   // a round new to the player shows a NEW mark until it has been fired
  const visibleRounds = () => chipBtns.forEach((b, i) => { b.hidden = (rounds[i].from ?? 0) > year; });

  const readout = { elev: { textContent: '' }, trav: { textContent: '' } };   // the figures shown on the sight pad
  // the sight pad: while looking through the sight, fine elevation and traverse buttons (hold to repeat) and the zoom, at the screen edge
  const pad = el('div', 'sight-pad', null, { id: 'sight-pad', 'aria-label': 'Sight controls' });
  const padOut = { elev: el('output', 'sp-out'), trav: el('output', 'sp-out'), zoom: el('output', 'sp-out') };
  const holdBtn = (label, aria, fire) => {
    const b = btn(label, 'sp-btn', { 'aria-label': aria }); let t = 0, iv = 0, n = 0;
    const stop = () => { clearTimeout(t); clearInterval(iv); };
    // a tap moves one minute; holding repeats, and after a second it runs five minutes at a time
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(1); stop(); n = 0; t = setTimeout(() => { iv = setInterval(() => fire(++n > 10 ? 5 : 1), 90); }, 380); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(1); } });
    return b;
  };
  // each axis is a safe dial: a black bezel with an engraved ring (which turns as the value changes) round a brass knob carrying the reading, with a brass button either side
  const dials = {};
  const group = (name, a, out, b) => {
    const g = el('div', 'sp-group'), r = el('div', 'sp-row'), d = el('div', 'sp-dial'), ring = el('div', 'sp-ring'), knob = el('div', 'sp-knob');
    knob.append(out);
    d.append(ring, knob);
    dials[name] = ring;
    r.append(a, d, b);
    g.append(el('span', 'sp-name', name), r);
    return g;
  };
  pad.append(
    group('Elev', holdBtn('▼', 'Elevation down one minute', (m) => onSightNudge('elev', -m)), padOut.elev, holdBtn('▲', 'Elevation up one minute', (m) => onSightNudge('elev', m))),
    group('Trav', holdBtn('◀', 'Traverse left one minute', (m) => onSightNudge('trav', -m)), padOut.trav, holdBtn('▶', 'Traverse right one minute', (m) => onSightNudge('trav', m))),
    group('Zoom', holdBtn('−', 'Zoom out', () => onSightZoom(1.12)), padOut.zoom, holdBtn('+', 'Zoom in', () => onSightZoom(1 / 1.12))));
  function show() {
    readout.elev.textContent = arc(aim.elev);
    readout.trav.textContent = (aim.trav < -0.5 ? 'L ' : aim.trav > 0.5 ? 'R ' : '') + arc(Math.abs(aim.trav));
    padOut.elev.textContent = readout.elev.textContent.replace(/ /g, ''); padOut.trav.textContent = readout.trav.textContent.replace(/ /g, '');
    dials.Elev.style.setProperty('--a', (aim.elev * 0.6) + 'deg'); dials.Trav.style.setProperty('--a', (aim.trav * 0.6) + 'deg');   // compact: the strip is narrow
  }
  function nudge(axis, d) { aim = stepAim({ elev: Math.round(aim.elev), trav: Math.round(aim.trav) }, axis, d); show(); onAim(aim); }

  let busy = false, lastCan = () => ({ ok: true });
  // ---- View
  const viewBtns = {};   // the camera is chosen with the camera button at the top: nothing to show here

  // ---- Settings (the cog): options that are not part of firing the gun
  const toggle = (label, on, cb) => {
    const b = btn(label + ': ' + (on ? 'on' : 'off'), 'sound', { 'aria-pressed': String(on) });
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = label + ': ' + (v ? 'on' : 'off'); cb(v); });
    return b;
  };
  // Follow shell is in the View tab and in Settings: one setting, two switches
  const followSwitches = [];
  const followToggle = () => {
    const b = toggle('Follow shell', follow0, (v) => {
      followSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); if (!x.dataset.icon) x.textContent = 'Follow shell: ' + (v ? 'on' : 'off'); });
      onFollow(v);
    });
    b.dataset.follow = '1';
    followSwitches.push(b);
    return b;
  };
  const traceSwitches = [];   // Trace is in the View tab and in the replay bar: one setting, two switches
  const traceToggle = () => {
    const b = toggle('Trace', trace0, (v) => {
      traceSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); if (!x.dataset.icon) x.textContent = 'Trace: ' + (v ? 'on' : 'off'); });
      onTrace(v);
    });
    traceSwitches.push(b);
    return b;
  };
  // the trace button: the same setting as Trace in the replay bar, as an icon beside the follow button
  const traceBtn = btn('', 'trace-btn', { id: 'trace-btn', 'aria-label': 'Show the shells\' paths', title: 'Show the shells\' paths', 'aria-pressed': String(trace0) });
  traceBtn.dataset.icon = '1';
  traceSwitches.push(traceBtn);
  traceBtn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 19C8 5 15 3 21 7" stroke-dasharray="1 4"/><circle cx="21" cy="7" r="2" fill="currentColor"/></svg>';
  traceBtn.addEventListener('click', () => {
    const v = traceBtn.getAttribute('aria-pressed') !== 'true';
    traceSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); if (!x.dataset.icon) x.textContent = 'Trace: ' + (v ? 'on' : 'off'); });
    onTrace(v);
  });
  const dateBtn = btn('End scenario', 'chip', { id: 'set-date' }); dateBtn.addEventListener('click', () => onGunDate());
  if (settingsRoot) settingsRoot.append(
    (() => { const r = el('div', 'row'); r.append(toggle('Sound', sound, (v) => onSound?.(v)), toggle('Shot report', report, onReport)); return r; })(),
      ...(onShotLog ? [(() => { const b = btn('Shot log for this scenario', 'chip', { id: 'set-log' }); b.addEventListener('click', () => onShotLog()); return b; })()] : []),
    dateBtn);

  const fire = btn('Fire', 'ctl-fire'); fire.addEventListener('click', () => onFire());
  // the drill bar: only the buttons that make sense now, in line, FIRE last
  const bar = el('div', 'ctl-bar');   // the ammo button (built below) sits right next to Load: the round is chosen as part of loading
  // replay mode (a shot played back from the log): only the View tab, and a bar with Play again and Exit
  const replayBar = el('div', 'replay-bar'); replayBar.hidden = true;
  const again = btn('Play again', 'ctl-again', { id: 'replay-again' }), exit = btn('Exit replay', '', { id: 'replay-exit' }), share = btn('Share replay', '', { id: 'replay-share' });
  // in a replay: the speed (normal, slow, slower), the trace, and Play / Exit; no camera or gun controls
  const speedRow = el('div', 'row replay-speed', null, { role: 'radiogroup', 'aria-label': 'Replay speed' });
  const speedBtns = [['normal', 'Normal'], ['slow', 'Slow'], ['slower', 'Slower']].map(([v, text]) => {
    const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(v === speed0), 'data-speed': v });
    b.addEventListener('click', () => { speedBtns.forEach((x) => x.setAttribute('aria-checked', String(x === b))); onSpeed(v); });
    speedRow.append(b);
    return b;
  });
  const replayTrace = traceToggle(); replayTrace.id = 'replay-trace'; replayTrace.className = 'pw-btn';
  const goRow = el('div', 'row'); goRow.append(again, share, exit);   // three in a row: Play again, Share replay, Exit replay
  const optRow = el('div', 'row'); optRow.append(replayTrace);
  replayBar.append(goRow);   // a replay shows only Play again and Exit (the speed and trace rows are not shown; replays run their own slow-motion sequence)
  // the ammunition menu: a button at the top next to the camera button opens the list of rounds
  const ammoTop = el('div', 'ammo-top'), ammoBtn = btn('AP', 'ammo-btn', { id: 'ammo-btn', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'Choose the round' });
  const roundMenu = el('div', 'ammo-menu'); roundMenu.hidden = true;
  const closeMenu = () => { roundMenu.hidden = true; ammoBtn.setAttribute('aria-expanded', 'false'); };
  for (const b of [open, load, ram, unload, recock, fire]) b.addEventListener('click', closeMenu, true);   // the list stays up (to read the rounds) until the ammo button is pressed again or another control is used
  // the follow button: the same setting as Follow shell in the bar, as an icon beside the ammo and camera buttons
  const followBtn = btn('', 'follow-btn', { id: 'follow-btn', 'aria-label': 'Follow the shell', title: 'Follow the shell', 'aria-pressed': String(follow0) });
  followBtn.dataset.icon = '1';
  followBtn.dataset.follow = '1';
  followSwitches.push(followBtn);
  followBtn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="12" r="3" fill="currentColor"/><path d="M2 12h9M4 7h7M4 17h7"/></svg>';
  followBtn.addEventListener('click', () => {
    const v = followBtn.getAttribute('aria-pressed') !== 'true';
    followSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); if (!x.dataset.icon) x.textContent = 'Follow shell: ' + (v ? 'on' : 'off'); });
    onFollow(v);
  });
  ammoBtn.addEventListener('click', () => { roundMenu.hidden = !roundMenu.hidden; ammoBtn.setAttribute('aria-expanded', String(!roundMenu.hidden)); });
  ammoBtn.classList.add('step'); ammoBtn.dataset.step = 'ammo'; bar.append(open, ammoBtn, load, ram, unload, recock, fire);
  ammoTop.append(roundMenu); document.body.append(ammoTop, followBtn, traceBtn);
  const ROUND_INFO = {
    ap: 'AP: solid steel shot. Simple and accurate, but can shatter on hard or sloped armour.',
    apcbc: 'APCBC: capped, with a ballistic cap. Bites into hard plate at an angle and keeps its speed at range.',
    he: 'HE: explosive shell. Weak against armour, deadly to trucks and troops: bursts on impact.',
    apds: 'APDS: light tungsten dart in a discarding sabot. Fastest and best penetration, but fades at long range.',
  };
  const desc = el('p', 'round-desc', ''); desc.hidden = true; roundMenu.append(chips, desc);
  root.replaceChildren(pad, bar, replayBar);   // the sight pad is a strip along the top of the panel, shown in the sight   // the one-line drill hints are gone (the tutorial coaches instead)
  visibleRounds(); show();

  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey || root.dataset.replay) return;
    const big = e.shiftKey ? 10 : 1;
    const k = e.key.toLowerCase();
    if (k === 'w') nudge('elev', big); else if (k === 's') nudge('elev', -big); else if (k === 'd') nudge('trav', big); else if (k === 'a') nudge('trav', -big);
    else if (k === 'o') onStep(open.dataset.step); else if (k === 'l') onStep('load'); else if (k === 'u') onStep('unload'); else if (k === 'r') onStep('recock');
    else if (k === ' ' || k === 'enter') { if (e.target.tagName === 'BUTTON') return; if (!e.repeat) onFire(); }
    else if (k === '1' || k === '2' || k === '3') { const r = rounds[Number(k) - 1]; if (r && (r.from ?? 0) <= year) onStep('chooseRound', { round: r.id }); }
    else return;
    e.preventDefault();
  });

  return {
    clearFresh(id) { chipBtns.forEach((b) => { if (b.dataset.round === id) delete b.dataset.new; }); },
    get aim() { return aim; },
    setSightZoom(k) { padOut.zoom.textContent = '×' + k.toFixed(1); dials.Zoom.style.setProperty('--a', ((k - 1) * 120) + 'deg'); },
    setAim(a) { aim = a; show(); },                 // from a gesture: no feedback to onAim
    setHint(text) { hint.textContent = text; },
    /** Reflect the drill state: labels, which buttons make sense, the chosen round. */
    /** While the gun is still moving, the drill buttons cannot be pressed. */
    setBusy(on) {
      busy = on;
      for (const b of [open, load, unload, recock, ram, fire]) b.disabled = on;
      chipBtns.forEach((b) => { b.disabled = on || !lastCan('chooseRound').ok; });
      ammoBtn.disabled = on || !lastCan('chooseRound').ok;
    },
    setState(st, can = () => ({ ok: true })) {
      lastCan = can;
      const set = (b, id) => { const c = can(id); b.hidden = !c.ok; b.disabled = busy; };
      set(open, st.breech === 'open' ? 'closeBreech' : 'openBreech'); set(load, 'load'); set(unload, 'unload'); set(recock, 'recock'); set(ram, 'ram'); set(fire, 'fire');
      chipBtns.forEach((b) => { b.disabled = busy || !can('chooseRound').ok; });
      visibleRounds();
      ammoBtn.innerHTML = `${shellIcon(st.selected, 12)}<span>${rounds.find((r) => r.id === st.selected)?.label ?? 'Round'} ▾</span>`;
      ammoBtn.hidden = !can('chooseRound').ok;
      ammoBtn.disabled = busy;
      if (ammoBtn.hidden) closeMenu();
      open.textContent = st.breech === 'open' ? 'Close breech' : 'Open breech'; open.dataset.step = st.breech === 'open' ? 'closeBreech' : 'openBreech';
      chipBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.round === st.selected)));
      desc.textContent = ROUND_INFO[st.selected] || ''; desc.hidden = !ROUND_INFO[st.selected];
    },
    /** Replay mode: hide the gun's controls except View and show Play again / Exit replay. */
    setReplay(on, { onAgain = () => {}, onExit = () => {}, onShare = null, again: againText = 'Play again', exit: exitText = 'Exit replay' } = {}) {
      root.dataset.replay = on ? '1' : ''; if (!on) delete root.dataset.replay; replayBar.hidden = !on;
      again.onclick = onAgain;
      exit.onclick = onExit;
      share.hidden = !onShare;
      share.textContent = 'Share replay';
      share.onclick = onShare ? () => {
        const r = onShare();
        Promise.resolve(r).then((ok) => { if (ok) { share.textContent = 'Link copied'; setTimeout(() => { share.textContent = 'Share replay'; }, 2500); } });
      } : null;
      again.textContent = againText;
      exit.textContent = exitText;
    },
    /** Open the ammunition menu (the tutorial does, for the ammunition step). */
    openAmmo() { roundMenu.hidden = false; ammoBtn.setAttribute('aria-expanded', 'true'); },
    setView(name) { for (const n in viewBtns) viewBtns[n].setAttribute('aria-pressed', String(n === name)); },
  };
}
