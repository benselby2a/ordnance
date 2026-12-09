// The start menu: pick a scenario, a difficulty and the gun, then Start. Built from plain data (ui/scenarios.js, sim/realism.js LEVELS),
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
  const start = el('button', 'pw-btn', 'Start', { type: 'button', id: 'mn-start' });
  start.addEventListener('click', () => onStart({ ...c, target: setup.target(), weather: setup.weather() }));
  box.replaceChildren(
    el('div', 'mn-title', 'ORDNANCE'), el('div', 'mn-sub', 'QF 6-pounder 7 cwt'),
    group('Scenario', scenarios, 'scenario', (s) => s.id, (b, s) => two(b, s, s.title, s.note), true, rebuild),
    group('Difficulty', levels, 'level', (l) => l.id, (b, l) => two(b, l, l.label)),
    group('Gun', guns, 'year', (g) => g.year, (b, g) => two(b, g, String(g.year), 'Mk II')),
    details,
    start,
  );
}
