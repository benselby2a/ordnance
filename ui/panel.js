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
export function buildPanel(root, { rounds, levels = [], level: level0, onStep, onAim, onView, onWeather, onFire, onLevel, sound = true, onSound, onTarget = () => {}, onDate = () => {}, target: target0 = {} }) {
  let aim = newAim();
  const tabs = el('div', 'tabs', null, { role: 'tablist' }), body = el('div', 'tab-body');
  const pages = {};
  const names = [['drill', 'Drill'], ['lay', 'Lay'], ['view', 'View'], ['weather', 'Weather'], ['target', 'Target']];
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
  const recock = btn('Recock', 'step', { 'data-step': 'recock' });
  open.addEventListener('click', () => onStep(open.dataset.step));
  load.addEventListener('click', () => onStep('load'));
  unload.addEventListener('click', () => onStep('unload'));
  recock.addEventListener('click', () => onStep('recock'));
  const chips = el('div', 'chips', null, { role: 'radiogroup', 'aria-label': 'Round' });
  const chipBtns = rounds.map((r) => { const b = btn(r.label, 'chip', { role: 'radio', 'aria-checked': 'false', 'data-round': r.id }); b.addEventListener('click', () => onStep('chooseRound', { round: r.id })); chips.append(b); return b; });
  // Date of the war: 1944 brings the APDS round; in 1942 it is not issued.
  let year = 1944;
  const years = el('div', 'chips years', null, { role: 'radiogroup', 'aria-label': 'Date' });
  const yearBtns = [1942, 1944].map((y) => { const b = btn(String(y), 'chip', { role: 'radio', 'aria-checked': String(y === year), 'data-year': String(y) }); b.addEventListener('click', () => { year = y; yearBtns.forEach((c) => c.setAttribute('aria-checked', String(c === b))); applyYear(); onDate(y); }); years.append(b); return b; });
  function applyYear() { chipBtns.forEach((b, i) => { b.hidden = (rounds[i].from ?? 0) > year; }); const sel = chipBtns.find((b) => b.getAttribute('aria-checked') === 'true'); if (sel && sel.hidden) onStep('chooseRound', { round: rounds.find((r) => (r.from ?? 0) <= year).id }); }
  pages.drill.append(hint, el('div', 'row', null), years, chips, (() => { const r = el('div', 'row'); r.append(open, load, unload, recock); return r; })());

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

  // ---- View
  const viewBtns = {};
  const vrow = el('div', 'row');
  for (const [n, label] of [['crew', 'Crew'], ['breech', 'Breech'], ['sight', 'Sight'], ['shell', 'Shell'], ['impact', 'Hit']]) { const b = btn(label, 'view', { 'data-view': n, 'aria-pressed': 'false' }); b.addEventListener('click', () => onView(n)); viewBtns[n] = b; vrow.append(b); }
  const snd = btn('Sound: ' + (sound ? 'on' : 'off'), 'sound', { 'aria-pressed': String(sound) });
  snd.addEventListener('click', () => { const on = snd.getAttribute('aria-pressed') !== 'true'; snd.setAttribute('aria-pressed', String(on)); snd.textContent = 'Sound: ' + (on ? 'on' : 'off'); onSound?.(on); });
  pages.view.append(vrow, snd, el('p', 'note', 'Drag to look around. In the sight, drag to lay finely. Shell: fire, and ride behind the round.'));

  // ---- Weather
  const form = { ...DEFAULT_FORM }, inputs = {};
  const fields = [['tempC', 'Temp °C', 1], ['pressureMb', 'Pressure mb', 1], ['humidityPct', 'Humidity %', 1], ['windMph', 'Wind mph', 1], ['windDeg', 'Wind toward °', 15]];
  const grid = el('div', 'wgrid');
  for (const [k, label, step] of fields) {
    const id = 'w-' + k, l = el('label', null, label, { for: id }), i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'decimal', step: String(step), min: String(FORM_LIMITS[k][0]), max: String(FORM_LIMITS[k][1]) });
    i.value = String(form[k]); i.addEventListener('change', () => { form[k] = Number(i.value); onWeather({ ...form }); }); inputs[k] = i; grid.append(l, i);
  }
  const reset = btn('Standard day', 'wreset'); reset.addEventListener('click', () => { Object.assign(form, DEFAULT_FORM); for (const k in inputs) inputs[k].value = String(form[k]); onWeather({ ...form }); });
  // level: how much can go wrong, and how much help there is
  const lvRow = el('div', 'row', null, { role: 'radiogroup', 'aria-label': 'Level' }), lvBtns = levels.map((l) => {
    const b = btn(l.label, 'chip', { role: 'radio', 'aria-checked': String(l.id === level0), 'data-level': l.id, title: l.note });
    b.addEventListener('click', () => { lvBtns.forEach((x) => x.setAttribute('aria-checked', String(x === b))); onLevel(l.id); }); lvRow.append(b); return b;
  });
  pages.weather.append(...(levels.length ? [lvRow] : []), grid, el('p', 'note', 'Wind direction: 0 tail wind, 90 from the left, 180 head wind, 270 from the right.'), reset);

  // ---- Target: armour plates to shoot at
  const tg = { layout: 'none', rangeYd: 500, thicknessMm: 50, slopeDeg: 0, faceHardened: false, ...target0 };
  const tgChips = (cls, items, key, label) => {
    const row = el('div', 'row', null, { role: 'radiogroup', 'aria-label': label });
    const bs = items.map(([v, text]) => { const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(tg[key] === v) }); b.addEventListener('click', () => { tg[key] = v; bs.forEach((x, i) => x.setAttribute('aria-checked', String(items[i][0] === v))); onTarget({ ...tg }); }); row.append(b); return b; });
    return row;
  };
  const tgGrid = el('div', 'wgrid'), tgInputs = {};
  for (const [k, label, lo, hi, step] of [['rangeYd', 'Range yd', 50, 2000, 50], ['thicknessMm', 'Thick mm', 10, 150, 5], ['slopeDeg', 'Slope °', 0, 70, 5]]) {
    const id = 't-' + k, i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'numeric', step: String(step), min: String(lo), max: String(hi) });
    i.value = String(tg[k]); i.addEventListener('change', () => { tg[k] = Math.max(lo, Math.min(hi, Number(i.value) || lo)); i.value = String(tg[k]); onTarget({ ...tg }); }); tgGrid.append(el('label', null, label, { for: id }), i); tgInputs[k] = i;
  }
  pages.target.append(
    tgChips('layout', [['none', 'None'], ['one', 'One'], ['slopes', 'Slopes'], ['ladder', 'Ladder']], 'layout', 'Layout'),
    tgChips('type', [[false, 'Soft'], [true, 'Face-hard']], 'faceHardened', 'Plate type'), tgGrid,
    el('p', 'note', 'One plate; Slopes: three plates at 0, 30 and 60 degrees; Ladder: thin, middle and thick. Aim with Lay, then fire.'));

  const fire = btn('Fire', 'ctl-fire'); fire.addEventListener('click', () => onFire());
  root.replaceChildren(tabs, body, fire);
  select('drill'); show();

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
    setState(st, can = () => ({ ok: true })) {
      const set = (b, id) => { const c = can(id); b.disabled = !c.ok; if (c.ok) b.removeAttribute('title'); else b.title = c.reason.charAt(0).toUpperCase() + c.reason.slice(1); };
      set(open, st.breech === 'open' ? 'closeBreech' : 'openBreech'); set(load, 'load'); set(unload, 'unload'); set(recock, 'recock'); set(fire, 'fire');
      chipBtns.forEach((b) => set(b, 'chooseRound'));
      applyYear();
      open.textContent = st.breech === 'open' ? 'Close breech' : 'Open breech'; open.dataset.step = st.breech === 'open' ? 'closeBreech' : 'openBreech';
      chipBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.round === st.selected)));
    },
    setView(name) { for (const n in viewBtns) viewBtns[n].setAttribute('aria-pressed', String(n === name)); },
  };
}
