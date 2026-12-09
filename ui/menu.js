// The start menu, in screens: Main (Pick Scenario, Settings, Shot Log) -> Weapon (gun and year) -> Scenarios for that weapon, each with
// a star for done or not -> Briefing (the scenario's target and weather, then Start). Settings holds difficulty and units.
// Built from plain data (ui/scenarios.js, sim/realism.js LEVELS); the app decides what happens on Start.
import { buildSetup } from './setup.js';
const el = (tag, cls, text, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/**
 * @param {HTMLElement} box  the element to fill
 * @param {{scenarios:{id,title,note,years?:number[],star?:string}[], levels:{id,label,note}[], guns:{year,label,note}[],
 *          choice:{scenario:string, level:string, year:number, metric:boolean},
 *          setupFor:(id:string)=>{fixed:boolean, target:object, weather:object},
 *          onStart:(choice:object)=>void, onLog:()=>void}} cfg
 */
export function buildMenu(box, { scenarios, levels, guns, choice, onStart, setupFor, onLog = () => {}, onHelp = () => {}, onCheckUpdate = null, buildLabel = '' }) {
  const c = { ...choice };
  const btn = (text, id, cls = '') => el('button', 'pw-btn ' + cls, text, { type: 'button', id });
  const views = {};
  const go = (name) => { for (const k in views) views[k].hidden = k !== name; box.scrollTop = 0; };
  const back = (id, to, text = '‹ Back') => { const b = btn(text, id, 'mn-back'); b.addEventListener('click', () => go(to)); return b; };
  const two = (b, title, sub) => { b.append(el('span', 'mn-t', title), ...(sub ? [el('span', 'mn-s', sub)] : [])); };
  const radio = (title, items, key, render) => {   // a radio group of options for c[key]
    const wrap = el('div', 'mn-group'), row = el('div', 'mn-list', null, { role: 'radiogroup', 'aria-label': title }), note = el('p', 'mn-note');
    const btns = items.map((it) => { const b = el('button', 'pw-btn chip mn-opt', null, { type: 'button', role: 'radio', 'data-id': String(it.id) }); render(b, it); b.addEventListener('click', () => { c[key] = it.id; sync(); }); row.append(b); return [b, it]; });
    const sync = () => { for (const [b, it] of btns) b.setAttribute('aria-checked', String(it.id === c[key])); note.textContent = items.find((it) => it.id === c[key])?.note ?? ''; };
    sync(); wrap.append(el('div', 'mn-label', title), row, note); return wrap;
  };

  // ---- main
  views.main = el('div', 'mn-view', null, { 'data-view': 'main' });
  const pick = btn('Pick Scenario', 'mn-pick', 'mn-main'), settings = btn('Settings', 'mn-settings', 'mn-main'), log = btn('Shot Log', 'mn-log', 'mn-main');
  pick.addEventListener('click', () => go('weapon')); settings.addEventListener('click', () => go('settings')); log.addEventListener('click', () => onLog());
  views.main.append(el('div', 'mn-title', 'ORDNANCE'), el('div', 'mn-sub', 'QF 6-pounder 7 cwt'), pick, settings, log);

  // ---- weapon (and year)
  views.weapon = el('div', 'mn-view', null, { 'data-view': 'weapon' });
  views.weapon.append(back('mn-back-w', 'main', '‹ Back to the menu'), el('div', 'mn-label', 'Choose your weapon'));
  for (const g of guns) {
    const b = el('button', 'pw-btn chip mn-opt mn-col-opt', null, { type: 'button', 'data-year': String(g.year) }); two(b, g.label, g.note);
    b.addEventListener('click', () => { c.year = g.year; listFor(); go('list'); }); views.weapon.append(b);
  }

  // ---- scenarios for the weapon
  views.list = el('div', 'mn-view', null, { 'data-view': 'list' });
  const listHost = el('div', 'mn-scn', null, { role: 'radiogroup', 'aria-label': 'Scenario' }), listTitle = el('div', 'mn-label', 'Scenarios');
  views.list.append(back('mn-back-l', 'weapon', '‹ Back to weapons'), listTitle, listHost);
  function listFor() {
    listTitle.textContent = 'Scenarios: ' + (guns.find((g) => g.year === c.year)?.label ?? c.year);
    listHost.replaceChildren();
    const ok = scenarios.filter((s) => !s.years || s.years.includes(c.year));
    for (const s of ok) {
      const b = el('button', 'pw-btn chip mn-opt mn-col-opt', null, { type: 'button', role: 'radio', 'aria-checked': String(s.id === c.scenario), 'data-id': s.id });
      two(b, s.title, s.note); b.prepend(el('span', 'mn-star', s.star ?? '☆', { 'aria-label': (s.star ?? '☆').includes('★') ? 'completed' : 'not completed' }));
      b.addEventListener('click', () => { c.scenario = s.id; brief(s); go('brief'); }); listHost.append(b);
    }
  }

  // ---- briefing: the target and weather (defaulted from the scenario), then Start
  views.brief = el('div', 'mn-view', null, { 'data-view': 'brief' });
  const briefTitle = el('div', 'mn-t mn-bt'), briefNote = el('p', 'mn-note'), details = el('details', 'mn-setup'), host = el('div', 'mn-setup-body');
  details.append(el('summary', null, 'Target and weather'), host);
  const start = btn('Start', 'mn-start');
  let setup = null;
  function brief(s) { briefTitle.textContent = s.title.replace(/\s+[★☆]+$/, ''); briefNote.textContent = s.note; const d = setupFor(s.id); details.hidden = !!d.fixed; details.open = false; setup = buildSetup(host, { target: d.target, weather: d.weather }); }
  start.addEventListener('click', () => onStart({ ...c, target: setup.target(), weather: setup.weather() }));
  views.brief.append(back('mn-back-b', 'list', '‹ Back to scenarios'), briefTitle, briefNote, details, start);

  // ---- settings: difficulty and units
  views.settings = el('div', 'mn-view', null, { 'data-view': 'settings' });
  const helpBtn = btn('How to play…', 'mn-help', 'mn-nav'); helpBtn.addEventListener('click', () => onHelp());
  const upd = btn('Check for updates', 'mn-update', 'mn-nav'), updMsg = el('p', 'note', buildLabel + ' The game checks by itself every half hour. On an iPhone, use Share, then Add to Home Screen, to install it.');
  upd.hidden = !onCheckUpdate; updMsg.hidden = !onCheckUpdate;
  upd.addEventListener('click', async () => { upd.disabled = true; updMsg.textContent = 'Checking…'; const r = await onCheckUpdate(); upd.disabled = false; updMsg.textContent = { ready: 'A new version is ready: tap Restart on the bar at the top.', current: 'You have the latest version.', offline: 'No connection: the game works offline, and will check when you are back online.', unsupported: 'This browser cannot install the game or check for updates.', error: 'Could not check just now.' }[r] || ''; });
  const done = btn('Done', 'mn-done-g', 'mn-nav'); done.addEventListener('click', () => go('main'));
  views.settings.append(back('mn-back-g', 'main', '‹ Back to the menu'), radio('Difficulty', levels.map((l) => ({ id: l.id, label: l.label, note: l.note })), 'level', (b, l) => two(b, l.label)),
    radio('Units', [{ id: false, label: 'Yards, ft/s' }, { id: true, label: 'Metres, m/s' }], 'metric', (b, u) => two(b, u.label)),
    radio('Graphics quality', [{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }], 'quality', (b, q) => two(b, q.label)),
    el('p', 'note', 'Low and Medium are lighter on a phone. A change reloads the game when you start.'), helpBtn, upd, updMsg, done);

  box.replaceChildren(views.main, views.weapon, views.list, views.brief, views.settings);
  brief(scenarios.find((s) => s.id === c.scenario) ?? scenarios[0]);
  listFor();
  go('main');
}
