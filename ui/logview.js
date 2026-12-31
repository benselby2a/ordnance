// The shot log dialog: a list of the shots that knocked a vehicle out, with Replay and Share for each, and CSV and Clear for the whole log.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const OUTCOME = { perforation: 'Through', ricochet: 'Ricochet', shatter: 'Shattered', failure: 'Failed', embedded: 'Stuck', ground: 'Ground', burst: 'Burst' };

/**
 * @param {HTMLElement} body  where the rows go (rebuilt on every call)
 * @param {{log:object[], metric:boolean, onReplay:(r:object)=>void, onShare:(r:object)=>void, onCsv:()=>void, onClear:()=>void}} o
 */
export function renderLog(body, { log: all, only = null, metric, titleOf = (id) => id, onReplay, onShare, onCsv, onClear }) {
  body.textContent = '';
  const log = only ? all.filter((r) => r.scn === only) : all;
  if (only) body.append(el('p', 'note', 'Kills in ' + titleOf(only)));
  if (!log.length) { body.append(el('p', 'note', only ? 'No kills in this scenario yet.' : 'No kills yet. Every shot that knocks out a vehicle is kept here, with what it took to repeat it.')); return; }
  const list = el('ol', 'log-list');
  for (const r of [...log].reverse()) {
    const li = el('li', 'log-row');
    const range = metric ? `${Math.round(r.out.range)} m` : `${Math.round(r.out.range / 0.9144)} yd`;
    const v = metric ? `${Math.round(r.mv)} m/s` : `${Math.round(r.mv / 0.3048)} ft/s`;
    li.append(el('b', null, `#${r.n}`), el('span', null, ` ${r.round.toUpperCase()}  ${(r.elev / 60).toFixed(2)}° up  ${range}  ${v}  `), el('em', null, OUTCOME[r.out.outcome] ?? r.out.outcome));
    const rp = el('button', 'pw-btn log-btn', 'Replay'); rp.type = 'button'; rp.dataset.act = 'replay'; rp.addEventListener('click', () => onReplay(r));
    const sh = el('button', 'pw-btn log-btn', 'Share'); sh.type = 'button'; sh.dataset.act = 'share'; sh.addEventListener('click', () => onShare(r));
    const when = r.t ? new Date(r.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + new Date(r.t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
    const meta = el('div', 'log-meta', [r.scn ? titleOf(r.scn) : '', when, r.year ? 'Gun ' + r.year : ''].filter(Boolean).join(' · '));
    li.append(meta, rp, sh); list.append(li);
  }
  const bar = el('div', 'row');
  const csv = el('button', 'pw-btn', 'Download CSV'); csv.type = 'button'; csv.id = 'log-csv'; csv.addEventListener('click', onCsv);
  const clr = el('button', 'pw-btn', 'Clear log'); clr.type = 'button'; clr.id = 'log-clear'; clr.addEventListener('click', onClear);
  bar.append(csv, clr);
  body.append(list, bar);
}
