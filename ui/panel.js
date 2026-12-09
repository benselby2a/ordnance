// The gunner's panel (tasks 2.L6, 2.L7): one panel with four tabs and a FIRE bar.
//   Drill: open and close the breech, choose and load a round
//   Lay:   elevation and traverse in minutes of arc, with exact steps
//   View:  crew, breech and sight cameras
//   Weather: the conditions the next shot flies in
// It only builds the DOM and reports what the player did through callbacks; app.js decides what happens.
import { stepAim, newAim } from './aim.js';
import { arc } from './format.js';
import { DEFAULT_FORM, FORM_LIMITS } from './conditions.js';

const el = (tag, cls, text, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
const btn = (text, cls = '', attrs) => el('button', 'pw-btn ' + cls, text, { type: 'button', ...attrs });

/**
 * @param {HTMLElement} root
 * @param {{rounds:{id:string,label:string}[], onStep:(id:string,args?:object)=>void, onAim:(aim:{elev:number,trav:number})=>void,
 *          onView:(name:string)=>void, onWeather:(form:object)=>void, onFire:()=>void}} cb
 */
export function buildPanel(root, { rounds, levels = [], level: level0, onStep, onAim, onView, onWeather, onFire, onLevel, sound = true, onSound, year = 1944, onSlow = () => {}, onFollow = () => {}, report = true, onReport = () => {}, settingsRoot = null, tod: tod0 = 'afternoon', onTod = () => {}, quality: quality0 = 'high', onQuality = () => {}, metric: metric0 = false, onUnits = () => {}, onGunDate = () => {}, onTarget = () => {}, target: target0 = {}, weather: weather0 = {}, onCheckUpdate = null, buildLabel = '' }) {
  let aim = newAim();
  const tabs = el('div', 'tabs', null, { role: 'tablist' }), body = el('div', 'tab-body');
  const pages = {};
  const names = [['lay', 'Lay'], ['ammo', 'Ammo'], ['view', 'View'], ['weather', 'Weather'], ['target', 'Target']];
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
  pages.view.append(vrow, el('p', 'note', 'Drag to circle the gun (or the hit, in the hit view); scroll or pinch to move in and out. In the sight, drag to lay finely. Sound, slow-motion, follow-the-shell and the shot report are in Settings (the cog).'));

  // ---- Weather
  const form = { ...DEFAULT_FORM, ...weather0 }, inputs = {};
  const fields = [['tempC', 'Temp °C', 1], ['pressureMb', 'Pressure mb', 1], ['humidityPct', 'Humidity %', 1], ['windMph', 'Wind mph', 1], ['windDeg', 'Wind toward °', 15]];
  const grid = el('div', 'wgrid');
  for (const [k, label, step] of fields) {
    const id = 'w-' + k, l = el('label', null, label, { for: id }), i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'decimal', step: String(step), min: String(FORM_LIMITS[k][0]), max: String(FORM_LIMITS[k][1]) });
    i.value = String(form[k]); i.addEventListener('change', () => { const [lo, hi] = FORM_LIMITS[k]; form[k] = Math.max(lo, Math.min(hi, Number(i.value) || 0)); i.value = String(form[k]); onWeather({ ...form }); }); inputs[k] = i; grid.append(l, i);
  }
  const reset = btn('Standard day', 'wreset'); reset.addEventListener('click', () => { Object.assign(form, DEFAULT_FORM); for (const k in inputs) inputs[k].value = String(form[k]); onWeather({ ...form }); });
  // ---- Settings (the cog): options that are not part of firing the gun
  const toggle = (label, on, cb) => {
    const b = btn(label + ': ' + (on ? 'on' : 'off'), 'sound', { 'aria-pressed': String(on) });
    b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = label + ': ' + (v ? 'on' : 'off'); cb(v); });
    return b;
  };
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
    (() => { const r = el('div', 'row'); r.append(toggle('Follow', false, onFollow), toggle('Shot report', report, onReport)); return r; })(),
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
    h('Start menu'), dateBtn, el('p', 'note', 'Scenario, difficulty and gun are chosen on the start menu. This takes you back to it and reloads the game.'));
  pages.weather.append(grid, el('p', 'note', 'Wind direction: 0 tail wind, 90 from the left, 180 head wind, 270 from the right.'), reset);

  // ---- Target: nothing, a test plate, or a Panzer III. Only the controls for the chosen target show.
  const tg = { kind: 'panzer', set: 'one', rangeYd: 100, thicknessMm: 50, slopeDeg: 0, faceHardened: false, version: 'J', yawDeg: 30, turretDeg: 0, layers: 1, speedMph: 0, dir: 1, course: 'across', route: 'fro', ...target0 };
  const emit = () => onTarget({ ...tg, layout: tg.kind === 'plate' ? tg.set : ['panzer', 'truck', 'halftrack', 'brick', 'sandbags'].includes(tg.kind) ? tg.kind : 'none' });
  const modeEls = [];   // [element, kinds it shows for]
  const chipSyncs = [];
  const tgChips = (items, key, label, kinds, { data } = {}) => {
    const row = el('div', 'row', null, { role: 'radiogroup', 'aria-label': label });
    const bs = items.map(([v, text]) => { const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(tg[key] === v), ...(data ? { [data]: String(v) } : {}) }); b.addEventListener('click', () => { tg[key] = v; bs.forEach((x, i) => x.setAttribute('aria-checked', String(items[i][0] === v))); if (key === 'kind') showKind(); emit(); }); row.append(b); return b; });
    chipSyncs.push(() => bs.forEach((x, i) => x.setAttribute('aria-checked', String(items[i][0] === tg[key]))));
    if (kinds) modeEls.push([row, kinds]);
    return row;
  };
  const showKind = () => { for (const [e, kinds] of modeEls) e.hidden = !kinds.includes(tg.kind); };
  const tgGrid = el('div', 'wgrid'), tgInputs = {};
  for (const [k, label, lo, hi, step, kinds] of [['rangeYd', 'Range yd', 50, 2000, 50, ['plate', 'panzer', 'truck', 'halftrack', 'brick', 'sandbags']], ['thicknessMm', 'Thick mm', 10, 150, 5, ['plate']], ['slopeDeg', 'Slope °', 0, 70, 5, ['plate']], ['yawDeg', 'Turn °', 0, 180, 15, ['panzer', 'truck', 'halftrack', 'brick', 'sandbags']], ['turretDeg', 'Turret °', 0, 359, 15, ['panzer']], ['speedMph', 'Speed mph', 0, 25, 1, ['panzer', 'truck', 'halftrack']]]) {
    const id = 't-' + k, i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'numeric', step: String(step), min: String(lo), max: String(hi) });
    const lab = el('label', null, label, { for: id });
    i.value = String(tg[k]); i.addEventListener('change', () => { tg[k] = Math.max(lo, Math.min(hi, Number(i.value) || lo)); i.value = String(tg[k]); emit(); }); tgGrid.append(lab, i); tgInputs[k] = i;
    modeEls.push([lab, kinds], [i, kinds]);
  }
  const note = (text, kinds) => { const p = el('p', 'note', text); modeEls.push([p, kinds]); return p; };
  pages.target.append(
    tgChips([['none', 'None'], ['plate', 'Test plate'], ['panzer', 'Panzer III'], ['truck', '3-ton truck'], ['halftrack', 'Halftrack'], ['brick', 'Brick wall'], ['sandbags', 'Sandbags']], 'kind', 'Target'),
    tgChips([['one', 'One plate'], ['slopes', '3 angles'], ['ladder', '3 thicknesses']], 'set', 'Plates', ['plate']),
    tgChips([[false, 'Plain steel'], [true, 'Hard-faced']], 'faceHardened', 'Steel', ['plate']),
    tgChips([['E', 'E: 30 mm'], ['G', 'G: 30 mm'], ['H', 'H: 60 front'], ['J', 'J: 50 front'], ['L', 'L: 70 front']], 'version', 'Panzer III model', ['panzer'], { data: 'data-version' }),
    tgChips([[1, 'Single'], [2, 'Double'], [3, 'Triple']], 'layers', 'Thickness', ['brick', 'sandbags']),
    tgChips([['across', 'Across'], ['along', 'Toward or away']], 'course', 'Course (when moving)', ['panzer', 'truck', 'halftrack'], { data: 'data-course' }),
    tgChips([[1, 'Right or away'], [-1, 'Left or toward']], 'dir', 'Direction', ['panzer', 'truck', 'halftrack'], { data: 'data-dir' }),
    tgChips([['fro', 'Back and forth'], ['once', 'One pass']], 'route', 'Route', ['panzer', 'truck', 'halftrack'], { data: 'data-route' }),
    tgGrid,
    note('A moving vehicle drives along a 60 m route (to and fro, or one pass), across the range or toward and away from the gun, starting in the middle each time you change the target. Lay off a lead: the shell takes time to arrive. Set Turn to match (0 nose on, 90 side on). A knocked-out vehicle stops.', ['panzer', 'truck', 'halftrack']),
    note('Plain steel is tough all through. Hard-faced steel has a very hard skin: it can shatter an ordinary AP shot that hits it fast, so it is harder to beat.', ['plate']),
    note('Panzer III models by letter, with their front armour. Tank turn: 0 nose on, 90 side on. Turret: 0 forward, 90 to the tank right.', ['panzer']),
    note('Trucks and halftracks have thin skins: any shot goes through, and HE fragments get in. Turn: 0 nose on, 90 side on.', ['truck', 'halftrack']),
    note('Three men stand behind the wall. Single brick is 9 in, one sandbag is 12 in. Turn 0 is face on.', ['brick', 'sandbags']),
    note('Aim with Lay, then fire.', ['plate', 'panzer', 'truck', 'halftrack', 'brick', 'sandbags']));
  showKind();

  const fire = btn('Fire', 'ctl-fire'); fire.addEventListener('click', () => onFire());
  // the drill bar: only the buttons that make sense now, in line, FIRE last
  const bar = el('div', 'ctl-bar'); bar.append(open, load, ram, unload, recock, fire);
  root.replaceChildren(tabs, body, hint, bar);
  select('lay'); visibleRounds(); show();

  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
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
    /** Show another target's settings in the Target tab (a replayed shot): the chips and fields, not firing anything. */
    setTarget(spec) { const { layout, ...rest } = spec; Object.assign(tg, rest); chipSyncs.forEach((f) => f()); for (const k in tgInputs) if (tg[k] != null) tgInputs[k].value = String(tg[k]); showKind(); },
    setWeather(w) { Object.assign(form, w); for (const k in inputs) inputs[k].value = String(form[k]); },
    setUnits(m) { unitBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.metric === String(m)))); },
    setView(name) { for (const n in viewBtns) viewBtns[n].setAttribute('aria-pressed', String(n === name)); },
  };
}
