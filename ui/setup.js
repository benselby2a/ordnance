// The target and weather settings, chosen on the start menu (they used to be tabs in the gunner's panel). Builds the DOM and reports
// the whole target and weather through onChange; the scenario supplies the defaults.
import { DEFAULT_FORM, FORM_LIMITS } from './conditions.js';
import { environmentById } from '../data/environments/index.js';
import { tankVersion } from '../sim/tank.js';

const el = (tag, cls, text, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
};
const btn = (text, cls = '', attrs) => el('button', 'pw-btn ' + cls, text, { type: 'button', ...attrs });

export const DEFAULT_TARGET = { kind: 'panzer', set: 'one', rangeYd: 100, thicknessMm: 50, slopeDeg: 0, faceHardened: false, version: 'III', yawDeg: 30, turretDeg: 0, layers: 1, speedMph: 0, dir: 1,
  course: 'across', route: 'fro' };
const VEHICLES = ['panzer', 'truck', 'halftrack'], STRUCTS = ['brick', 'sandbags'];

/** The layout name app.js places: a plate set, a vehicle or structure kind, or none. */
export const layoutOf = (t) => (t.kind === 'plate' ? t.set : [...VEHICLES, ...STRUCTS].includes(t.kind) ? t.kind : 'none');

/** Scenario defaults over the standard target and day. */
const named = (t) => ({ ...t, version: tankVersion(t.version) });   // saves from before the marks were dropped
export const targetFor = (scn, over = {}) => named({ ...DEFAULT_TARGET, ...scn.target, ...over });
const TOD_TEMP = { morning: -6, midday: 3, afternoon: 0, evening: -4 };   // degrees C against the environment's afternoon figure
/** The day's weather: the environment's climate (cooler at either end of the day), over which the scenario's own figures and the player's choices sit. */
export const weatherFor = (scn, over = {}) => {
  const c = environmentById(scn.env).climate ?? {};
  return { ...DEFAULT_FORM, ...c, ...(c.tempC != null ? { tempC: c.tempC + (TOD_TEMP[scn.tod] ?? 0) } : {}), ...scn.weather, ...over };
};

const KIND_NAME = { none: 'No target', plate: 'Test plate', panzer: 'Panzer III', truck: '3-ton truck', halftrack: 'Halftrack', brick: 'Brick wall', sandbags: 'Sandbag wall' };
const compass = (d) => ['tail wind', 'wind from the left', 'head wind', 'wind from the right'][Math.round((((d % 360) + 360) % 360) / 90) % 4];
/** The target and the weather in words, as plain lines for the briefing. */
export function describe(t, w, metric = false) {
  const rng = metric ? `${Math.round(t.rangeYd * 0.9144)} m` : `${t.rangeYd} yd`, mph = metric ? `${Math.round(w.windMph * 0.447)} m/s` : `${w.windMph} mph`;
  let what = KIND_NAME[t.kind] || t.kind;
  if (t.kind === 'panzer') what = t.version === 'M' ? 'Italian M13/40' : t.version === 'P' ? 'Panther' : t.version === 'IV' ? 'Panzer IV' : what;
  if (t.kind === 'plate') what += `: ${t.thicknessMm} mm${t.slopeDeg ? ` at ${t.slopeDeg}°` : ''}${t.faceHardened ? ', hard-faced' : ''}`;
  if (t.kind === 'brick' || t.kind === 'sandbags') what += `, ${['single', 'double', 'triple'][(t.layers || 1) - 1]}`;
  const moving = VEHICLES.includes(t.kind) && t.speedMph > 0;
  const target = [what, t.kind === 'none' ? '' : `at ${rng}`, moving ? `moving at ${t.speedMph} mph` : VEHICLES.includes(t.kind) ? 'stationary' : ''].filter(Boolean).join(', ');
  const wind = w.windMph > 0 ? `${mph} ${compass(w.windDeg)}` : 'no wind';
  return { target, weather: `${w.tempC}°C, ${w.pressureMb} mb, ${w.humidityPct}% humidity, ${wind}` };
}

/**
 * @param {HTMLElement} root  filled with the weather and target controls
 * @param {{target:object, weather:object, onChange:(o:{target:object, weather:object})=>void}} cfg
 * @returns {{target:()=>object, weather:()=>object}}
 */
export function buildSetup(root, { target, weather, onChange = () => {} }) {
  const tg = named({ ...DEFAULT_TARGET, ...target }), form = { ...DEFAULT_FORM, ...weather };
  const emit = () => onChange({ target: { ...tg }, weather: { ...form } });
  // ---- weather
  const inputs = {}, wgrid = el('div', 'wgrid');
  for (const [k, label, step] of [['tempC', 'Temp °C', 1], ['pressureMb', 'Pressure mb', 1], ['humidityPct', 'Humidity %', 1], ['windMph', 'Wind mph', 1], ['windDeg', 'Wind toward °', 15]]) {
    const id = 'w-' + k, l = el('label', null, label, { for: id }), i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'decimal', step: String(step), min: String(FORM_LIMITS[k][0]),
      max: String(FORM_LIMITS[k][1]) });
    i.value = String(form[k]);
    i.addEventListener('change', () => {
      const [lo, hi] = FORM_LIMITS[k];
      form[k] = Math.max(lo, Math.min(hi, Number(i.value) || 0));
      i.value = String(form[k]);
      emit();
    });
    inputs[k] = i;
    wgrid.append(l, i);
  }
  const reset = btn('Standard day', 'wreset'); reset.addEventListener('click', () => { Object.assign(form, DEFAULT_FORM); for (const k in inputs) inputs[k].value = String(form[k]); emit(); });
  // ---- target: only the controls for the chosen kind show
  const modeEls = [];
  const showKind = () => { for (const [e, kinds] of modeEls) e.hidden = !kinds.includes(tg.kind); };
  const chips = (items, key, label, kinds, { data, cls = '' } = {}) => {
    const row = el('div', 'row ' + cls, null, { role: 'radiogroup', 'aria-label': label });
    const bs = items.map(([v, text]) => {
      const b = btn(text, 'chip', { role: 'radio', 'aria-checked': String(tg[key] === v), ...(data ? { [data]: String(v) } : {}) });
      b.addEventListener('click', () => { tg[key] = v; bs.forEach((x, i) => x.setAttribute('aria-checked', String(items[i][0] === v))); if (key === 'kind') showKind(); emit(); });
      row.append(b);
      return b;
    });
    if (kinds) modeEls.push([row, kinds]);
    return row;
  };
  const tgrid = el('div', 'wgrid');
  const ALL = ['plate', ...VEHICLES, ...STRUCTS];
  for (const [k, label, lo, hi, step, kinds] of [['rangeYd', 'Range yd', 50, 2000, 50, ALL], ['thicknessMm', 'Thick mm', 10, 150, 5, ['plate']], ['slopeDeg', 'Slope °', 0, 70, 5, ['plate']],
    ['yawDeg', 'Turn °', 0, 180, 15, [...VEHICLES, ...STRUCTS]], ['turretDeg', 'Turret °', 0, 359, 15, ['panzer']], ['speedMph', 'Speed mph', 0, 25, 1, VEHICLES]]) {
    const id = 't-' + k, i = el('input', 'pw-field', null, { id, type: 'number', inputmode: 'numeric', step: String(step), min: String(lo), max: String(hi) }), lab = el('label', null, label,
      { for: id });
    i.value = String(tg[k]); i.addEventListener('change', () => { tg[k] = Math.max(lo, Math.min(hi, Number(i.value) || lo)); i.value = String(tg[k]); emit(); }); tgrid.append(lab, i);
    modeEls.push([lab, kinds], [i, kinds]);
  }
  const note = (text, kinds) => { const p = el('p', 'note', text); modeEls.push([p, kinds]); return p; };
  root.replaceChildren(
    el('div', 'mn-label', 'Target'),
    chips([['none', 'None'], ['plate', 'Test plate'], ['panzer', 'Tank'], ['truck', '3-ton truck'], ['halftrack', 'Halftrack'], ['brick', 'Brick wall'], ['sandbags', 'Sandbags']], 'kind', 'Target',
      undefined, { cls: 'kinds' }),
    chips([['one', 'One plate'], ['slopes', '3 angles'], ['ladder', '3 thick']], 'set', 'Plates', ['plate']),
    chips([[false, 'Plain steel'], [true, 'Hard-faced']], 'faceHardened', 'Steel', ['plate']),
    chips([['III', 'Panzer III: 50 front'], ['IV', 'Panzer IV: 80 front'], ['P', 'Panther: 80 at 55°'], ['M', 'M13/40: 30 front']], 'version', 'Tank', ['panzer'], { data: 'data-version' }),
    chips([[1, 'Single'], [2, 'Double'], [3, 'Triple']], 'layers', 'Thickness', STRUCTS),
    chips([['across', 'Across'], ['along', 'Toward or away']], 'course', 'Course (when moving)', VEHICLES, { data: 'data-course' }),
    chips([[1, 'Right or away'], [-1, 'Left or toward']], 'dir', 'Direction', VEHICLES, { data: 'data-dir' }),
    chips([['fro', 'Back and forth'], ['once', 'One pass'], ['weave', 'Weaving']], 'route', 'Route', VEHICLES, { data: 'data-route' }),
    tgrid,
    note('A moving vehicle drives along a 60 m route (to and fro, one pass, or weaving toward and away as it goes), across the range or toward and away from the gun. Lay off a lead: the shell takes time to arrive. Set Turn to match (0 nose on, 90 side on). A knocked-out vehicle stops.', VEHICLES),
    note('Plain steel is tough all through. Hard-faced steel has a very hard skin: it can shatter an ordinary AP shot that hits it fast.', ['plate']),
    note('Panzer III models by letter, with their front armour. Turret: 0 forward, 90 to the tank right.', ['panzer']),
    note('Trucks and halftracks have thin skins: any shot goes through, and HE fragments get in.', ['truck', 'halftrack']),
    note('Three men stand behind the wall. Single brick is 9 in, one sandbag is 12 in. Turn 0 is face on.', STRUCTS),
    el('div', 'mn-label', 'Weather'), wgrid,
    el('p', 'note', 'Wind direction: 0 tail wind, 90 from the left, 180 head wind, 270 from the right.'), reset);
  showKind();
  return { target: () => ({ ...tg }), weather: () => ({ ...form }) };
}
