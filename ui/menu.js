// The start menu, in screens: Main (Tutorial, Free Range, Campaign, Settings, Shot Log). Campaign goes theatre -> gun -> missions.
// Free Range goes Weapon (gun and year) -> Scenarios for that weapon, each with
// a star for done or not -> Briefing (the scenario's target and weather, then Start). Settings holds difficulty and units.
// Built from plain data (ui/scenarios.js, sim/realism.js LEVELS); the app decides what happens on Start.
import { buildSetup, describe } from './setup.js';
const el = (tag, cls, text, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/**
 * @param {HTMLElement} box  the element to fill
 * @param {{scenarios:{id,title,note,years?:number[],star?:string}[], levels:{id,label,note}[], guns:{year,label,note}[],
 *          choice:{scenario:string, level:string, year:number, metric:boolean},
 *          setupFor:(id:string)=>{fixed:boolean, target:object, weather:object},
 *          onStart:(choice:object)=>void, onLog:()=>void}} cfg
 */
export function buildMenu(box, { editable = false, campaigns = [], weapons = [], openCampaign = '', scenarios, levels, guns, choice, onStart, setupFor, onLog = () => {}, onHelp = () => {}, onExport = () => {}, onImport = async () => '', onReset = async () => {} }) {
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
  const tut = btn('Tutorial', 'mn-tutorial', 'mn-main'), pick = btn('Free Range', 'mn-pick', 'mn-main'), settings = btn('Settings', 'mn-settings', 'mn-main'), log = btn('Shot Log', 'mn-log', 'mn-main');
  tut.addEventListener('click', () => { const t = scenarios.find((x) => x.tutorial); if (t) { c.scenario = t.id; brief(t); backTo = 'main'; go('brief'); } });
  if (new URLSearchParams(location.search).get('free') !== '1') { pick.hidden = true; pick.style.display = 'none'; }   // Free Range is kept but not offered (open it with ?free=1)
  pick.addEventListener('click', () => go('weapon')); settings.addEventListener('click', () => go('settings')); log.addEventListener('click', () => onLog());
  const campMain = btn('Campaign', 'mn-campaign', 'mn-main'); campMain.addEventListener('click', () => go('camps'));
  const logo = el('img', 'mn-logo'); logo.src = 'icons/icon-192.png'; logo.alt = ''; logo.width = logo.height = 96;
  views.main.append(logo, el('div', 'mn-title', 'ORDNANCE'), el('div', 'mn-sub', 'QF 6-pounder 7 cwt'), tut, pick, campMain, settings, log);

  // ---- Campaign: choose the theatre first; a locked one says what opens it
  views.camps = el('div', 'mn-view', null, { 'data-view': 'camps' });
  views.camps.append(back('mn-back-cs', 'main', '‹ Back to the menu'), el('div', 'mn-label', 'Theatre'));
  for (const k of campaigns) {
    const b = btn('', 'mn-camp-' + k.id, 'pw-btn chip mn-opt mn-col-opt mn-camp'); two(b, k.title, k.status); b.disabled = !k.open;
    b.addEventListener('click', () => { gunsFor(k); go('guns'); }); views.camps.append(b);
  }

  // ---- the guns in a theatre: every one is listed, built or not
  views.guns = el('div', 'mn-view', null, { 'data-view': 'guns' });
  const gunsTitle = el('div', 'mn-label'), gunsHost = el('div', 'mn-scn');
  views.guns.append(back('mn-back-gs', 'camps', '‹ Back to the theatres'), gunsTitle, gunsHost);
  function gunsFor(k) {
    gunsTitle.textContent = k.title; gunsHost.replaceChildren();
    for (const w of weapons) {
      const b = btn('', 'mn-gun-' + w.id, 'pw-btn chip mn-opt mn-col-opt mn-weapon'); two(b, w.name, [w.note, w.open && !w.href ? `${k.done} of ${k.total} missions done.` : '', w.lock].filter(Boolean).join(' '));
      b.disabled = !w.open; b.addEventListener('click', () => { if (w.href) { location.href = w.href; return; } campFor(k); go('camp'); }); gunsHost.append(b);
    }
  }

  // ---- a campaign: its five missions in order, each locked until the one before is done
  views.camp = el('div', 'mn-view', null, { 'data-view': 'camp' });
  const campTitle = el('div', 'mn-label'), campNote = el('p', 'mn-note'), campHost = el('div', 'mn-scn');
  const newsBox = el('div', 'mn-news', null, { id: 'mn-news' }), newsText = el('p', 'mn-news-t'), newsOk = el('button', 'pw-btn chip', 'Got it', { type: 'button', id: 'mn-news-ok' });
  newsBox.append(el('b', null, "What's new"), newsText, newsOk); newsBox.hidden = true;
  const seenKey = 'ord-seen-news', seen = () => { try { const a = JSON.parse(localStorage.getItem(seenKey) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  let newsFor = '';
  newsOk.addEventListener('click', () => { try { localStorage.setItem(seenKey, JSON.stringify([...seen(), newsFor])); } catch { /* ignore */ } newsBox.hidden = true; });
  views.camp.append(back('mn-back-c', 'guns', '‹ Back to the guns'), campTitle, campNote, newsBox, campHost);
  function campFor(k) {
    campTitle.textContent = k.title; campNote.textContent = k.blurb + (k.new ? ' New: ' + k.new : ''); campHost.replaceChildren();
    newsFor = k.id; newsText.textContent = k.news || ''; newsBox.hidden = !k.news || seen().includes(k.id);   // the card shows once per campaign, until it is dismissed
    for (const m of k.missions) {
      const b = el('button', 'pw-btn chip mn-opt mn-col-opt', null, { type: 'button', 'data-id': m.id });
      two(b, `${m.n}. ${m.title}`, m.open ? `${m.place}: ${m.brief}` : 'Locked: finish the mission before it.'); b.prepend(el('span', 'mn-star', m.star));
      b.disabled = !m.open; b.addEventListener('click', () => { c.scenario = m.id; c.year = k.year; const s = scenarios.find((x) => x.id === m.id); brief(s); backTo = 'camp'; go('brief'); }); campHost.append(b);
    }
  }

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
    const ok = scenarios.filter((s) => !s.mission && !s.tutorial && (!s.years || s.years.includes(c.year)));
    for (const s of ok) {
      const b = el('button', 'pw-btn chip mn-opt mn-col-opt', null, { type: 'button', role: 'radio', 'aria-checked': String(s.id === c.scenario), 'data-id': s.id });
      two(b, s.title, s.note); b.prepend(el('span', 'mn-star', s.star ?? '☆', { 'aria-label': (s.star ?? '☆').includes('★') ? 'completed' : 'not completed' }));
      b.addEventListener('click', () => { c.scenario = s.id; brief(s); backTo = 'list'; go('brief'); }); listHost.append(b);
    }
  }

  // ---- briefing: the target and weather (defaulted from the scenario), then Start
  views.brief = el('div', 'mn-view', null, { 'data-view': 'brief' });
  const briefTitle = el('div', 'mn-t mn-bt'), briefNote = el('p', 'mn-note'), details = el('details', 'mn-setup'), host = el('div', 'mn-setup-body');
  details.append(el('summary', null, 'Target and weather'), host);
  const start = btn('Start', 'mn-start');
  let setup = null, backTo = 'list';
  const sumT = el('p', 'mn-sum-t'), sumW = el('p', 'mn-sum-w'), sum = el('div', 'mn-sum'); sum.append(el('div', 'mn-label', 'Target'), sumT, el('div', 'mn-label', 'Weather'), sumW);
  const refresh = () => { const d = describe(setup.target(), setup.weather(), !!c.metric); sumT.textContent = d.target; sumW.textContent = d.weather; };
  // the controls are built either way (the app reads the values from them) but only show with ?setup=1; a scenario's own conditions are not the player's to change
  function brief(s) { briefTitle.textContent = s.title.replace(/\s+[★☆]+$/, ''); briefNote.textContent = s.note; const d = setupFor(s.id); details.hidden = !editable || !!d.fixed; details.open = false; setup = buildSetup(host, { target: d.target, weather: d.weather, onChange: refresh }); refresh(); }
  start.addEventListener('click', () => onStart({ ...c, target: setup.target(), weather: setup.weather() }));
  const backB = btn('‹ Back', 'mn-back-b', 'mn-back'); backB.addEventListener('click', () => go(backTo));
  views.brief.append(backB, briefTitle, briefNote, sum, details, start);

  // ---- settings: difficulty and units
  views.settings = el('div', 'mn-view', null, { 'data-view': 'settings' });
  const helpBtn = btn('How to play…', 'mn-help', 'mn-nav'); helpBtn.addEventListener('click', () => onHelp());
  // saved data: everything the game keeps on this device, as a file to keep or move
  const exp = btn('Export saved data', 'mn-export', 'mn-nav'), imp = btn('Import saved data', 'mn-import', 'mn-nav'), dataMsg = el('p', 'note', ''); dataMsg.id = 'mn-data-msg'; dataMsg.setAttribute('role', 'status');
  const file = document.createElement('input'); file.type = 'file'; file.accept = 'application/json,.json'; file.id = 'mn-import-file'; file.hidden = true;
  exp.addEventListener('click', () => { dataMsg.textContent = onExport() || ''; });
  imp.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => { const f = file.files?.[0]; if (!f) return; try { dataMsg.textContent = await onImport(await f.text()); } catch { dataMsg.textContent = 'That file could not be read.'; } file.value = ''; });
  // reset: wipes everything the game keeps on this device and fetches a fresh copy of the game; it asks twice
  const reset = btn('Reset cache and saved data', 'mn-reset', 'mn-nav'); let armed = 0;
  reset.addEventListener('click', async () => {
    if (!armed) { reset.textContent = 'Tap again to wipe everything'; armed = setTimeout(() => { armed = 0; reset.textContent = 'Reset cache and saved data'; }, 4000); return; }
    clearTimeout(armed); reset.textContent = 'Resetting…'; await onReset();
  });
  const done = btn('Done', 'mn-done-g', 'mn-nav'); done.addEventListener('click', () => go('main'));
  views.settings.append(back('mn-back-g', 'main', '‹ Back to the menu'), radio('Difficulty', levels.map((l) => ({ id: l.id, label: l.label, note: l.note })), 'level', (b, l) => two(b, l.label)),
    radio('Units', [{ id: false, label: 'Yards, ft/s' }, { id: true, label: 'Metres, m/s' }], 'metric', (b, u) => two(b, u.label)),
    radio('Graphics quality', [{ id: 'saver', label: 'Battery saver' }, { id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }], 'quality', (b, q) => two(b, q.label)),
    el('div', 'mn-h', 'Saved data'), el('p', 'note', 'Settings, best stars and the shot log. Export them to a file to keep or move to another browser; importing replaces what is saved here.'), exp, imp, file, dataMsg, reset, el('p', 'note', 'Wipes the settings, stars, shot log and the stored copy of the game on this device, then reloads a fresh one.'), helpBtn, done);

  box.replaceChildren(views.main, views.camps, views.guns, views.camp, views.weapon, views.list, views.brief, views.settings);
  brief(scenarios.find((s) => s.id === c.scenario) ?? scenarios[0]);
  listFor();
  const oc = campaigns.find((k) => k.id === openCampaign && k.open);   // coming back from a mission: straight to that campaign's missions
  if (oc) { gunsFor(oc); campFor(oc); go('camp'); } else go('main');
}
