// The gunner's controls (task 1.C5): elevation and traverse in minutes of arc, and FIRE.
// Buttons give exact steps, which suits preparing a shot by hand; keys mirror them on a desktop.
import { stepAim, newAim } from './aim.js';
import { arc } from './format.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** @param {HTMLElement} root @param {{onAim:(aim)=>void, onFire:()=>void}} cb */
export function buildControls(root, { onAim, onFire }) {
  let aim = newAim();
  const readout = {};
  const axisRow = (axis, label, steps) => {
    const row = el('div', 'ctl-row'); row.append(el('span', 'ctl-label', label));
    for (const d of steps.filter((s) => s < 0)) row.append(btn(d));
    readout[axis] = el('output', 'ctl-out'); row.append(readout[axis]);
    for (const d of steps.filter((s) => s > 0)) row.append(btn(d));
    function btn(d) {
      const b = el('button', 'pw-btn ctl-step', (d > 0 ? '+' : '−') + Math.abs(d) + '′');
      b.type = 'button'; b.setAttribute('aria-label', `${label} ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} minutes`);
      b.addEventListener('click', () => nudge(axis, d)); return b;
    }
    return row;
  };
  function show() { readout.elev.textContent = arc(aim.elev); readout.trav.textContent = (aim.trav < 0 ? 'L ' : aim.trav > 0 ? 'R ' : '') + arc(Math.abs(aim.trav)); }
  function nudge(axis, d) { aim = stepAim(aim, axis, d); show(); onAim(aim); }
  const fire = el('button', 'pw-btn ctl-fire', 'Fire'); fire.type = 'button';
  fire.addEventListener('click', () => onFire());
  root.append(axisRow('elev', 'Elev', [-10, -1, 1, 10]), axisRow('trav', 'Trav', [-10, -1, 1, 10]), fire);
  show();
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'w' || e.key === 'W') nudge('elev', big);
    else if (e.key === 's' || e.key === 'S') nudge('elev', -big);
    else if (e.key === 'd' || e.key === 'D') nudge('trav', big);
    else if (e.key === 'a' || e.key === 'A') nudge('trav', -big);
    else if (e.key === ' ' || e.key === 'Enter') { if (e.target.tagName === 'BUTTON') return; if (!e.repeat) onFire(); }
    else return;
    e.preventDefault();
  });
  return { get aim() { return aim; }, set(a) { aim = a; show(); onAim(aim); } };
}
