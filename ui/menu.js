// The start menu: a main screen (Start, Scenario, Difficulty, gun and units) with a scenario screen and a settings screen behind it. Built from plain data (ui/scenarios.js, sim/realism.js LEVELS),
// so the app decides what happens on Start. Radio groups with big touch targets; the lists scroll inside the box on a small phone.

import { buildSetup } from './setup.js';
const el = (tag, cls, text, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/**
 * @param {HTMLElement} box  the element to fill
 * @param {{scenarios:{id,title,note}[], levels:{id,label,note}[], guns:{year,label,note}[],
 *          choice:{scenario:string, level:string, year:number}, onStart:(choice:object)=>void}} cfg
 */
export function buildMenu(box, { scenarios, levels, guns, choice, onStart, setupFor }) {
  const c = { ...choice };
  const group = (title, items, key, getId, render, col = false, onPick = () => {}) => {
    const wrap = el('div', 'mn-group'), row = el('div', col ? 'mn-list mn-col' : 'mn-list', null, { role: 'radiogroup', 'aria-label': title }), note = el('p', 'mn-note');
    const btns = items.map((it) => {
      const b = el('button', 'pw-btn chip mn-opt', null, { type: 'button', role: 'radio', 'data-id': String(getId(it)) }); render(b, it);
      b.addEventListener('click', () => { c[key] = getId(it); sync(); onPick(); });
      row.append(b); return [b, it];
    });
    const sync = () => { for (const [b, it] of btns) b.setAttribute('aria-checked', String(getId(it) === c[key])); const cur = items.find((it) => getId(it) === c[key]); if (!col) note.textContent = cur ? cur.note : ''; };
    sync(); wrap.append(el('div', 'mn-label', title), row, ...(col ? [] : [note])); return wrap;
  };
  const two = (b, it, title, sub) => { b.append(el('span', 'mn-t', title), ...(sub ? [el('span', 'mn-s', sub)] : [])); };
  // the target and weather: defaulted from the scenario, reset when another scenario is picked; a scenario with a fixed set-up (tutorial, challenges) hides them
  const details = el('details', 'mn-setup'), host = el('div', 'mn-setup-body'); details.append(el('summary', null, 'Target and weather'), host);
  let setup = null;
  const rebuild = () => { const d = setupFor(c.scenario); details.hidden = !!d.fixed; setup = buildSetup(host, { target: d.target, weather: d.weather }); };
  rebuild();
  // three screens: the main menu (Start, Scenario, Difficulty and gun), the scenario list with its target and weather, and the difficulty and gun
  const views = {}, go = (name) => { for (const k in views) views[k].hidden = k !== name; summary(); box.scrollTop = 0; };
  const btn = (text, id, cls = '') => el('button', 'pw-btn ' + cls, text, { type: 'button', id });
  const summaryEl = el('p', 'mn-summary'), startBtn = btn('Start', 'mn-start');
  const title = (list, id, key) => (list.find((x) => x[key] === id) ?? list[0]);
  function summary() {
    const sc = title(scenarios, c.scenario, 'id'), lv = title(levels, c.level, 'id');
    summaryEl.textContent = `${sc.title.replace(/\s+★.*$/, '')} · ${lv.label} · ${c.year} gun`;
    startBtn.textContent = 'Start';
  }
  startBtn.addEventListener('click', () => onStart({ ...c, target: setup.target(), weather: setup.weather() }));
  const nav = (text, id, to) => { const b = btn(text, id, 'mn-nav'); b.addEventListener('click', () => go(to)); return b; };
  const back = (id) => { const b = btn('‹ Back to the menu', id, 'mn-back'); b.addEventListener('click', () => go('main')); return b; };
  views.main = el('div', 'mn-view', null, { 'data-view': 'main' });
  views.main.append(el('div', 'mn-title', 'ORDNANCE'), el('div', 'mn-sub', 'QF 6-pounder 7 cwt'), summaryEl, startBtn,
    nav('Scenario…', 'mn-scenarios', 'scenario'), nav('Difficulty, gun and units…', 'mn-settings', 'settings'));
  views.scenario = el('div', 'mn-view', null, { 'data-view': 'scenario' });
  views.scenario.append(back('mn-back-s'), group('Scenario', scenarios, 'scenario', (x) => x.id, (b, x) => two(b, x, x.title, x.note), true, rebuild), details, btn('Done', 'mn-done', 'mn-nav'));
  views.scenario.lastChild.addEventListener('click', () => go('main'));
  views.settings = el('div', 'mn-view', null, { 'data-view': 'settings' });
  views.settings.append(back('mn-back-g'), group('Difficulty', levels, 'level', (l) => l.id, (b, l) => two(b, l, l.label)), group('Gun', guns, 'year', (g) => g.year, (b, g) => two(b, g, String(g.year), 'Mk II')),
    group('Units', [{ id: false, label: 'Yards, ft/s' }, { id: true, label: 'Metres, m/s' }], 'metric', (u) => u.id, (b, u) => two(b, u, u.label)), btn('Done', 'mn-done-g', 'mn-nav'));
  views.settings.lastChild.addEventListener('click', () => go('main'));
  box.replaceChildren(views.main, views.scenario, views.settings);
  go('main');
}
