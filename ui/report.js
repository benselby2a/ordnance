// The gun report (task 3.C1): what happened inside and around the gun for the last shot, beside the range card.
// Pure rows plus a small binder. Period units, with the card's metric toggle.
import { speed, seconds } from './format.js';

const PSI = 6894.757, IN = 0.0254;

/** @param {{muzzleVelocity:number, peakPressure:number, barrelTime:number, recoil:number, heat:number, efc:number}|null} r */
export function reportRows(r, metric) {
  if (!r) return [['Muzzle velocity', '--'], ['Peak pressure', '--'], ['Time in barrel', '--'], ['Recoil', '--'], ['Barrel heat', '--'], ['Rounds fired', '--']];
  return [
    ['Muzzle velocity', speed(r.muzzleVelocity, metric)],
    ['Peak pressure', metric ? `${(r.peakPressure / 1e6).toFixed(0)} MPa` : `${Math.round(r.peakPressure / PSI).toLocaleString('en-GB')} psi`],
    ['Time in barrel', `${(r.barrelTime * 1000).toFixed(1)} ms`],
    ['Recoil', metric ? `${Math.round(r.recoil * 1000)} mm` : `${(r.recoil / IN).toFixed(1)} in`],
    ['Barrel heat', metric ? `+${Math.round(r.heat)} °C` : `+${Math.round(r.heat * 1.8)} °F`],
    ['Rounds fired', String(r.efc)],
  ];
}

/** Wire a table body element. Returns {set, setMetric, clear}. */
export function bindReport(tbody) {
  let rep = null, metric = false;
  const draw = () => tbody.replaceChildren(...reportRows(rep, metric).map(([k, v]) => {
    const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
    th.textContent = k; td.textContent = v; tr.append(th, td); return tr;
  }));
  draw();
  return { set(r) { rep = r; draw(); }, setMetric(m) { metric = m; draw(); }, clear() { rep = null; draw(); } };
}
