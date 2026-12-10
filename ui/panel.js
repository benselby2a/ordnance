// The gunner's panel (tasks 2.L6, 2.L7): one panel with three tabs and a FIRE bar. (Target and weather are chosen on the start menu: ui/setup.js.)
//   Drill: open and close the breech, choose and load a round
//   View:  crew, sight and target cameras
// It only builds the DOM and reports what the player did through callbacks; app.js decides what happens.
import { stepAim, newAim } from './aim.js';
import { arc } from './format.js';

const el = (tag, cls, text, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
const btn = (text, cls = '', attrs) => el('button', 'pw-btn ' + cls, text, { type: 'button', ...attrs });

/**
 * @param {HTMLElement} root
 * @param {{rounds:{id:string,label:string}[], onStep:(id:string,args?:object)=>void, onAim:(aim:{elev:number,trav:number})=>void,
 *          onView:(name:string)=>void, onFire:()=>void}} cb
 */
export function buildPanel(root, { rounds, levels = [], level: level0, onStep, onAim, onView, onFire, onLevel, sound = true, onSound, year = 1944, onSpeed = () => {}, speed: speed0 = 'slow', onFollow = () => {}, onTrace = () => {}, follow: follow0 = false, trace: trace0 = false, report = true, onReport = () => {}, weatherFx = true, onWeatherFx = null, onPhoto = null, settingsRoot = null, tod: tod0 = 'afternoon', onTod = () => {}, quality: quality0 = 'high', onQuality = () => {}, metric: metric0 = false, onUnits = () => {}, onGunDate = () => {}, onShotLog = null, onSightNudge = () => {}, onSightZoom = () => {}, onCheckUpdate = null, buildLabel = '' }) {
  let aim = newAim();
  const tabs = el('div', 'tabs', null, { role: 'tablist' }), body = el('div', 'tab-body');
  const pages = {};
  const names = [['ammo', 'Ammo'], ['view', 'View']];
  const select = (name) => {
    for (const [n] of names) { pages[n].hidden = n !== name; tabs.querySelector(`[data-tab="${n}"]`).setAttribute('aria-selected', String(n === name)); }
    root.dataset.tab = name; if (typeof desc !== 'undefined') desc.hidden = name !== 'ammo' || !desc.textContent;
  };
  for (const [n, label] of names) {
    const t = btn(label, 'tab', { role: 'tab', 'data-tab': n, 'aria-selected': 'false' }); t.addEventListener('click', () => select(n)); tabs.append(t);
    pages[n] = el('div', 'page', null, { role: 'tabpanel', hidden: '' }); body.append(pages[n]);
  }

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
  const chipBtns = rounds.map((r) => { const b = btn(r.label, 'chip', { role: 'radio', 'aria-checked': 'false', 'data-round': r.id }); b.addEventListener('click', () => onStep('chooseRound', { round: r.id })); chips.append(b); return b; });
  // The gun's date (1942 or 1944) is chosen outside the game, on a menu to be built later: for now the 1944 set.
  const visibleRounds = () => chipBtns.forEach((b, i) => { b.hidden = (rounds[i].from ?? 0) > year; });
  pages.ammo.append(el('p', 'note', 'Choose the round, then use the buttons by FIRE to load it.'), chips);

  const readout = { elev: { textContent: '' }, trav: { textContent: '' } };   // the figures shown on the sight pad
  // the sight pad: while looking through the sight, fine elevation and traverse buttons (hold to repeat) and the zoom, at the screen edge
  const pad = el('div', 'sight-pad', null, { id: 'sight-pad', 'aria-label': 'Sight controls' });
  const padOut = { elev: el('output', 'sp-out'), trav: el('output', 'sp-out'), zoom: el('output', 'sp-out') };
  const holdBtn = (label, aria, fire) => {
    const b = btn(label, 'sp-btn', { 'aria-label': aria }); let t = 0, iv = 0;
    const stop = () => { clearTimeout(t); clearInterval(iv); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); stop(); t = setTimeout(() => { iv = setInterval(fire, 90); }, 380); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
    return b;
  };
  const group = (name, a, out, b) => { const g = el('div', 'sp-group'), r = el('div', 'sp-row'); r.append(a, out, b); g.append(el('span', 'sp-name', name), r); return g; };
  pad.append(
    group('Elev', holdBtn('▼', 'Elevation down one minute', () => onSightNudge('elev', -1)), padOut.elev, holdBtn('▲', 'Elevation up one minute', () => onSightNudge('elev', 1))),
    group('Trav', holdBtn('◀', 'Traverse left one minute', () => onSightNudge('trav', -1)), padOut.trav, holdBtn('▶', 'Traverse right one minute', () => onSightNudge('trav', 1))),
    group('Zoom', holdBtn('−', 'Zoom out', () => onSightZoom(1.12)), padOut.zoom, holdBtn('+', 'Zoom in', () => onSightZoom(1 / 1.12))));
  function show() {
    readout.elev.textContent = arc(aim.elev);
    readout.trav.textContent = (aim.trav < -0.5 ? 'L ' : aim.trav > 0.5 ? 'R ' : '') + arc(Math.abs(aim.trav));
    padOut.elev.textContent = readout.elev.textContent.replace(/ /g, ''); padOut.trav.textContent = readout.trav.textContent.replace(/ /g, '');   // compact: the strip is narrow
  }
  function nudge(axis, d) { aim = stepAim({ elev: Math.round(aim.elev), trav: Math.round(aim.trav) }, axis, d); show(); onAim(aim); }

  let busy = false, lastCan = () => ({ ok: true });
  // ---- View
  const viewBtns = {};
  const vrow = el('div', 'row');
  for (const [n, label] of [['crew', 'Crew'], ['sight', 'Sight'], ['impact', 'Target']]) { const b = btn(label, 'view', { 'data-view': n, 'aria-pressed': 'false' }); b.addEventListener('click', () => onView(n)); viewBtns[n] = b; vrow.append(b); }
  const vfollow = el('div', 'row');
  pages.view.append(vrow, vfollow, el('p', 'note', 'Drag to circle the gun (or the hit, in the hit view); scroll or pinch to move in and out. In the sight, drag to lay finely.'));

  // ---- Settings (the cog): options that are not part of firing the gun
  const toggle = (label, on, cb) => {
    const b = btn(label + ': ' + (on ? 'on' : 'off'), 'sound', { 'aria-pressed': String(on) });
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = label + ': ' + (v ? 'on' : 'off'); cb(v); });
    return b;
  };
  // Follow shell is in the View tab and in Settings: one setting, two switches
  const followSwitches = [];
  const followToggle = () => { const b = toggle('Follow shell', follow0, (v) => { followSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); x.textContent = 'Follow shell: ' + (v ? 'on' : 'off'); }); onFollow(v); }); b.dataset.follow = '1'; followSwitches.push(b); return b; };
  const traceSwitches = [];   // Trace is in the View tab and in the replay bar: one setting, two switches
  const traceToggle = () => { const b = toggle('Trace', trace0, (v) => { traceSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); x.textContent = 'Trace: ' + (v ? 'on' : 'off'); }); onTrace(v); }); traceSwitches.push(b); return b; };
  vfollow.append(followToggle(), traceToggle());
  const dateBtn = btn('End scenario', 'chip', { id: 'set-date' }); dateBtn.addEventListener('click', () => onGunDate());
  if (settingsRoot) settingsRoot.append(
    (() => { const r = el('div', 'row'); r.append(toggle('Sound', sound, (v) => onSound?.(v)), toggle('Shot report', report, onReport)); return r; })(),
    ...(onWeatherFx ? [(() => { const r = el('div', 'row'); r.append(toggle('Weather effects', weatherFx, onWeatherFx)); if (onPhoto) { const b = btn('Take a photo', 'chip', { id: 'set-photo' }); b.addEventListener('click', () => onPhoto()); r.append(b); } return r; })()] : []),
    ...(onShotLog ? [(() => { const b = btn('Shot log for this scenario', 'chip', { id: 'set-log' }); b.addEventListener('click', () => onShotLog()); return b; })()] : []),
    dateBtn);

  const fire = btn('Fire', 'ctl-fire'); fire.addEventListener('click', () => onFire());
  // the drill bar: only the buttons that make sense now, in line, FIRE last
  const bar = el('div', 'ctl-bar'); bar.append(open, load, ram, unload, recock, fire);
  // replay mode (a shot played back from the log): only the View tab, and a bar with Play again and Exit
  const replayBar = el('div', 'replay-bar'); replayBar.hidden = true;
  const again = btn('Play again', 'ctl-again', { id: 'replay-again' }), exit = btn('Exit replay', '', { id: 'replay-exit' });
  // in a replay: the speed (normal, slow, slower), the trace, and Play / Exit; no camera or gun controls
  const speedRow = el('div', 'row replay-speed', null, { role: 'radiogroup', 'aria-label': 'Replay speed' });
  const speedBtns = [['normal', 'Normal'], ['slow', 'Slow'], ['slower', 'Slower']].map(([v, text]) => { const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(v === speed0), 'data-speed': v }); b.addEventListener('click', () => { speedBtns.forEach((x) => x.setAttribute('aria-checked', String(x === b))); onSpeed(v); }); speedRow.append(b); return b; });
  const replayTrace = traceToggle(); replayTrace.id = 'replay-trace'; replayTrace.className = 'pw-btn';
  const goRow = el('div', 'row'); goRow.append(again, exit);
  const optRow = el('div', 'row'); optRow.append(replayTrace);
  replayBar.append(speedRow, optRow, goRow);
  // the sight's own ammunition selector: in the sight the bottom of the screen is only the lay controls (and FIRE), so the round is chosen from the top right
  const sightTop = el('div', 'sight-top'), ammoBtn = btn('AP', 'sight-ammo', { id: 'sight-ammo', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'Choose the round' });
  const exitSight = btn('Crew', 'sight-exit', { id: 'sight-exit', 'aria-label': 'Leave the sight' }), roundMenu = el('div', 'sight-rounds', null, { role: 'radiogroup', 'aria-label': 'Round' }); roundMenu.hidden = true;
  const menuBtns = rounds.map((r) => { const b = btn(r.label, 'chip', { role: 'radio', 'aria-checked': 'false', 'data-sight-round': r.id }); b.addEventListener('click', () => { onStep('chooseRound', { round: r.id }); roundMenu.hidden = true; ammoBtn.setAttribute('aria-expanded', 'false'); }); roundMenu.append(b); return b; });
  ammoBtn.addEventListener('click', () => { roundMenu.hidden = !roundMenu.hidden; ammoBtn.setAttribute('aria-expanded', String(!roundMenu.hidden)); });
  exitSight.addEventListener('click', () => { roundMenu.hidden = true; onView('crew'); });
  sightTop.append(ammoBtn, exitSight, roundMenu); document.body.append(sightTop);
  const ROUND_INFO = {
    ap: 'AP: solid steel shot. Simple and accurate, but can shatter on hard or sloped armour.',
    apcbc: 'APCBC: capped, with a ballistic cap. Bites into hard plate at an angle and keeps its speed at range.',
    he: 'HE: explosive shell. Weak against armour, deadly to trucks and troops: bursts on impact.',
    apds: 'APDS: light tungsten dart in a discarding sabot. Fastest and best penetration, but fades at long range.',
  };
  const desc = el('p', 'round-desc', ''); desc.hidden = true;
  root.replaceChildren(pad, tabs, body, desc, bar, replayBar);   // the sight pad is a strip along the top of the panel, shown in the sight   // the one-line drill hints are gone (the tutorial coaches instead)
  select('ammo'); visibleRounds(); show();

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
    get aim() { return aim; },
    setSightZoom(k) { padOut.zoom.textContent = '×' + k.toFixed(1); },
    setAim(a) { aim = a; show(); },                 // from a gesture: no feedback to onAim
    select,
    setHint(text) { hint.textContent = text; },
    /** Reflect the drill state: labels, which buttons make sense, the chosen round. */
    /** While the gun is still moving, the drill buttons cannot be pressed. */
    setBusy(on) { busy = on; for (const b of [open, load, unload, recock, ram, fire]) b.disabled = on; chipBtns.forEach((b, i) => { b.disabled = menuBtns[i].disabled = on || !lastCan('chooseRound').ok; }); },
    setState(st, can = () => ({ ok: true })) {
      lastCan = can;
      const set = (b, id) => { const c = can(id); b.hidden = !c.ok; b.disabled = busy; };
      set(open, st.breech === 'open' ? 'closeBreech' : 'openBreech'); set(load, 'load'); set(unload, 'unload'); set(recock, 'recock'); set(ram, 'ram'); set(fire, 'fire');
      chipBtns.forEach((b) => { b.disabled = busy || !can('chooseRound').ok; });
      visibleRounds(); menuBtns.forEach((b, i) => { b.hidden = chipBtns[i].hidden; b.disabled = chipBtns[i].disabled; b.setAttribute('aria-checked', String(rounds[i].id === st.selected)); });
      ammoBtn.textContent = (rounds.find((r) => r.id === st.selected)?.label ?? 'Round') + ' ▾'; ammoBtn.disabled = busy || !can('chooseRound').ok;
      open.textContent = st.breech === 'open' ? 'Close breech' : 'Open breech'; open.dataset.step = st.breech === 'open' ? 'closeBreech' : 'openBreech';
      chipBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.round === st.selected)));
      desc.textContent = ROUND_INFO[st.selected] || ''; desc.hidden = root.dataset.tab !== 'ammo' || !ROUND_INFO[st.selected];
    },
    /** Replay mode: hide the gun's controls except View and show Play again / Exit replay. */
    setReplay(on, { onAgain = () => {}, onExit = () => {}, again: againText = 'Play again' } = {}) {
      root.dataset.replay = on ? '1' : ''; if (!on) delete root.dataset.replay; replayBar.hidden = !on;
      again.onclick = onAgain; exit.onclick = onExit; again.textContent = againText;
    },
    setView(name) { for (const n in viewBtns) viewBtns[n].setAttribute('aria-pressed', String(n === name)); },
  };
}
