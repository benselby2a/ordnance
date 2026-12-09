// The gunner's panel (tasks 2.L6, 2.L7): one panel with three tabs and a FIRE bar. (Target and weather are chosen on the start menu: ui/setup.js.)
//   Drill: open and close the breech, choose and load a round
//   Lay:   elevation and traverse in minutes of arc, with exact steps
//   View:  crew, breech and sight cameras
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
export function buildPanel(root, { rounds, levels = [], level: level0, onStep, onAim, onView, onFire, onLevel, sound = true, onSound, year = 1944, onSlow = () => {}, onFollow = () => {}, report = true, onReport = () => {}, settingsRoot = null, tod: tod0 = 'afternoon', onTod = () => {}, quality: quality0 = 'high', onQuality = () => {}, metric: metric0 = false, onUnits = () => {}, onGunDate = () => {}, onCheckUpdate = null, buildLabel = '' }) {
  let aim = newAim();
  const tabs = el('div', 'tabs', null, { role: 'tablist' }), body = el('div', 'tab-body');
  const pages = {};
  const names = [['lay', 'Lay'], ['ammo', 'Ammo'], ['view', 'View']];
  const select = (name) => {
    for (const [n] of names) { pages[n].hidden = n !== name; tabs.querySelector(`[data-tab="${n}"]`).setAttribute('aria-selected', String(n === name)); }
    root.dataset.tab = name;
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

  // ---- Lay
  const readout = {};
  const axisRow = (axis, label) => {
    const row = el('div', 'ctl-row'); row.append(el('span', 'ctl-label', label));
    const mk = (d) => { const b = btn((d > 0 ? '+' : '−') + Math.abs(d) + '′', 'ctl-step', { 'aria-label': `${label} ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} minutes` }); b.addEventListener('click', () => nudge(axis, d)); return b; };
    row.append(mk(-10), mk(-1)); readout[axis] = el('output', 'ctl-out'); row.append(readout[axis], mk(1), mk(10)); return row;
  };
  pages.lay.append(axisRow('elev', 'Elev'), axisRow('trav', 'Trav'));
  function show() {
    readout.elev.textContent = arc(aim.elev);
    readout.trav.textContent = (aim.trav < -0.5 ? 'L ' : aim.trav > 0.5 ? 'R ' : '') + arc(Math.abs(aim.trav));
  }
  function nudge(axis, d) { aim = stepAim({ elev: Math.round(aim.elev), trav: Math.round(aim.trav) }, axis, d); show(); onAim(aim); }

  let busy = false, lastCan = () => ({ ok: true });
  // ---- View
  const viewBtns = {};
  const vrow = el('div', 'row');
  for (const [n, label] of [['crew', 'Crew'], ['breech', 'Breech'], ['sight', 'Sight'], ['impact', 'Hit']]) { const b = btn(label, 'view', { 'data-view': n, 'aria-pressed': 'false' }); b.addEventListener('click', () => onView(n)); viewBtns[n] = b; vrow.append(b); }
  const vfollow = el('div', 'row');
  pages.view.append(vrow, vfollow, el('p', 'note', 'Drag to circle the gun (or the hit, in the hit view); scroll or pinch to move in and out. In the sight, drag to lay finely. Sound, slow-motion and the shot report are in Settings (the cog).'));

  // ---- Settings (the cog): options that are not part of firing the gun
  const toggle = (label, on, cb) => {
    const b = btn(label + ': ' + (on ? 'on' : 'off'), 'sound', { 'aria-pressed': String(on) });
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = label + ': ' + (v ? 'on' : 'off'); cb(v); });
    return b;
  };
  // Follow shell is in the View tab and in Settings: one setting, two switches
  const followSwitches = [];
  const followToggle = () => { const b = toggle('Follow shell', false, (v) => { followSwitches.forEach((x) => { x.setAttribute('aria-pressed', String(v)); x.textContent = 'Follow shell: ' + (v ? 'on' : 'off'); }); onFollow(v); }); b.dataset.follow = '1'; followSwitches.push(b); return b; };
  vfollow.append(followToggle());
  const unitBtns = [[false, 'Yards, ft/s'], [true, 'Metres, m/s']].map(([m, text]) => { const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(m === metric0), 'data-metric': String(m) }); b.addEventListener('click', () => { onUnits(m); }); return b; });
  const unitRow = el('div', 'row', null, { role: 'radiogroup', 'aria-label': 'Units' }); unitRow.append(...unitBtns);
  const dateBtn = btn('Back to the start menu…', 'chip', { id: 'set-date' }); dateBtn.addEventListener('click', () => onGunDate());
  const choice = (items, value, label, cb, attr) => {
    const row = el('div', 'row', null, { role: 'radiogroup', 'aria-label': label });
    const bs = items.map(([v, text]) => { const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(v === value), [attr]: v }); b.addEventListener('click', () => { if (v !== value) cb(v); }); return b; });
    row.append(...bs); return row;
  };
  const todRow = choice([['morning', 'Morning'], ['midday', 'Midday'], ['afternoon', 'Afternoon'], ['evening', 'Evening']], tod0, 'Time of day', onTod, 'data-tod');
  const qualRow = choice([['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], quality0, 'Graphics quality', onQuality, 'data-quality');
  const h = (t) => el('h2', 'set-h', t);
  if (settingsRoot) settingsRoot.append(
    h('Sound and camera'), (() => { const r = el('div', 'row'); r.append(toggle('Sound', sound, (v) => onSound?.(v)), toggle('Slow-mo', false, onSlow)); return r; })(),
    (() => { const r = el('div', 'row'); r.append(followToggle(), toggle('Shot report', report, onReport)); return r; })(),
    el('p', 'note', 'Follow: when you fire, the camera rides behind the shell, then returns to the view you had. Shot report: the pop up that opens after each shot.'),
    h('Units'), unitRow,
    h('Time of day'), todRow, el('p', 'note', 'Changing the time of day or the graphics quality reloads the game.'),
    h('Graphics quality'), qualRow, el('p', 'note', 'Low and Medium are lighter on a phone: fewer refinement frames, no ambient occlusion on Low, less lens effect.'),
    h('Sound lab'), (() => { const a = el('a', 'pw-btn', 'Open the sound lab', { href: 'audio/lab.html', target: '_blank', rel: 'noopener' }); a.style.cssText = 'display:block;text-align:center;line-height:30px;'; return a; })(), el('p', 'note', 'Audition and tune the drill sounds.'),
    ...(onCheckUpdate ? (() => {
      const b = btn('Check for updates', 'chip', { id: 'check-update' }), msg = el('p', 'note', buildLabel + ' The game checks by itself every half hour. On an iPhone, use Share, then Add to Home Screen, to install it.');
      b.addEventListener('click', async () => { b.disabled = true; msg.textContent = 'Checking…'; const r = await onCheckUpdate(); b.disabled = false; msg.textContent = { ready: 'A new version is ready: tap Restart on the bar at the top.', current: 'You have the latest version.', offline: 'No connection: the game works offline, and will check when you are back online.', unsupported: 'This browser cannot install the game or check for updates.', error: 'Could not check just now.' }[r] || ''; });
      return [h('Updates'), b, msg];
    })() : []),
    h('Start menu'), dateBtn, el('p', 'note', 'Scenario, difficulty, gun, target and weather are chosen on the start menu. This takes you back to it and reloads the game.'));

  const fire = btn('Fire', 'ctl-fire'); fire.addEventListener('click', () => onFire());
  // the drill bar: only the buttons that make sense now, in line, FIRE last
  const bar = el('div', 'ctl-bar'); bar.append(open, load, ram, unload, recock, fire);
  // replay mode (a shot played back from the log): only the View tab, and a bar with Play again and Exit
  const replayBar = el('div', 'replay-bar'); replayBar.hidden = true;
  const again = btn('Play again', 'ctl-again', { id: 'replay-again' }), exit = btn('Exit replay', '', { id: 'replay-exit' });
  replayBar.append(again, exit);
  root.replaceChildren(tabs, body, hint, bar, replayBar);
  select('lay'); visibleRounds(); show();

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
    setAim(a) { aim = a; show(); },                 // from a gesture: no feedback to onAim
    select,
    setHint(text) { hint.textContent = text; },
    /** Reflect the drill state: labels, which buttons make sense, the chosen round. */
    /** While the gun is still moving, the drill buttons cannot be pressed. */
    setBusy(on) { busy = on; for (const b of [open, load, unload, recock, ram, fire]) b.disabled = on; chipBtns.forEach((b) => { b.disabled = on || !lastCan('chooseRound').ok; }); },
    setState(st, can = () => ({ ok: true })) {
      lastCan = can;
      const set = (b, id) => { const c = can(id); b.hidden = !c.ok; b.disabled = busy; };
      set(open, st.breech === 'open' ? 'closeBreech' : 'openBreech'); set(load, 'load'); set(unload, 'unload'); set(recock, 'recock'); set(ram, 'ram'); set(fire, 'fire');
      chipBtns.forEach((b) => { b.disabled = busy || !can('chooseRound').ok; });
      visibleRounds();
      open.textContent = st.breech === 'open' ? 'Close breech' : 'Open breech'; open.dataset.step = st.breech === 'open' ? 'closeBreech' : 'openBreech';
      chipBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.round === st.selected)));
    },
    /** Replay mode: hide the gun's controls except View and show Play again / Exit replay. */
    setReplay(on, { onAgain = () => {}, onExit = () => {} } = {}) {
      root.dataset.replay = on ? '1' : ''; if (!on) delete root.dataset.replay; replayBar.hidden = !on;
      again.onclick = onAgain; exit.onclick = onExit;
      if (on) select('view');
    },
    setUnits(m) { unitBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.metric === String(m)))); },
    setView(name) { for (const n in viewBtns) viewBtns[n].setAttribute('aria-pressed', String(n === name)); },
  };
}
