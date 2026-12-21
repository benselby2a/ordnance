// The 25-pounder: set the dials, fire at what you cannot see, watch from the observation post, correct, and when the
// round is close enough bring in the troop. The rules live in sim/field.js; this file is the drill and the screen.
import * as THREE from 'three';
import * as F from '../sim/field.js';
import { MISSIONS, heightAt, targetBoxes, missionPoint } from './ground.js';
import { toScene, buildGround, buildScrub, buildGun, buildPit, buildLorry, buildCairn, createEffects } from './scene.js';
import { createBlast } from '../audio/blast.js';
import { DPR } from '../render/params.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const Q = new URLSearchParams(location.search), GUN = { e: 0, n: 0 }, blast = createBlast(), SOUND_SPEED = 340;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('ord-field-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ord-field-' + k, JSON.stringify(v)); } catch { /* ignore */ } } };

// ---- the scene
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(DPR);
const scene = new THREE.Scene();
const SKY = new THREE.Color('#b9c4c6');
scene.background = SKY; scene.fog = new THREE.Fog(SKY, 2500, 11000);
scene.add(new THREE.HemisphereLight('#dfe8ef', '#7a6440', 1.5));
const sun = new THREE.DirectionalLight('#fff0d0', 2.2); sun.position.set(-4, 5, 3); scene.add(sun);
scene.add(buildGround());
scene.add(buildScrub([GUN, ...MISSIONS.flatMap((m) => [m.op, missionPoint(m)])]));
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 14000);
const effects = createEffects(scene);

// the troop: your gun at the origin, three more in line, the tractors behind
const troop = [0, -24, 24, 48].map((dx) => { const g = buildGun(); g.position.set(dx, heightAt(dx, 0), 0); const pit = buildPit(); pit.position.copy(g.position); scene.add(g, pit); return g; });
// the battery's other troop, out for the barrage
const second = [-72, -48, 72, 96].map((dx) => { const g = buildGun(); g.position.set(dx, heightAt(dx, 0), 0); g.visible = false; scene.add(g); return g; });
for (const [x, z] of [[-30, 34], [-4, 38], [22, 36]]) { const q = buildLorry(true); q.position.set(x, heightAt(x, -z), z); q.rotation.y = 0.4 + x * 0.01; scene.add(q); }

// ---- the game
let mission = null, level = store.get('level', 'recruit'), view = 'gun', met = null;
let dials = { charge: '2', bearingMin: 0, rangeYd: 4000 }, aim = null, orders = null;
let loaded = false, loading = 0, layX = 0, seed = 1, shots = 0, ffeUsed = false, over = false;
let flights = [], rounds = [], knocked = {}, hits = {}, targetsObj = [], speedUp = store.get('speed', true);
let clock = 0, incomingN = 0, shellsIn = [], stage = 0, timedHits = 0, queued = false;   // the mission clock, enemy shells on their way, and the fire plan
const lost = new Set();

const slip = (title, lines, actions = []) => {
  const box = $('slip'); box.replaceChildren(el('b', null, title), ...lines.map((l) => el('p', null, l)));
  if (actions.length) { const row = el('div', 'row'); for (const [label, fn, id] of actions) { const b = el('button', 'btn', label, { type: 'button' }); if (id) b.id = id; b.addEventListener('click', fn); row.append(b); } box.append(row); }
};
const targetPoint = () => mission.timed ? mission.timed[Math.min(stage, mission.timed.length - 1)] : missionPoint(mission);
const gridRef = (p) => `${String(Math.round((p.e + 20000) / 10) % 10000).padStart(4, '0')} ${String(Math.round(p.n / 10)).padStart(4, '0')}`;
const bearingText = (min) => `${Math.floor(min / 60)}° ${String(min % 60).padStart(2, '0')}'`;
const metText = () => `Met: wind ${Math.round(mission.met.speed * 2.237)} mph from ${mission.met.from}°.`;

/** The command post's order for the point now being aimed at, as much of it as this level is given. */
function order(title, extra = []) {
  if (mission.id === 'f1' && level === 'recruit' && !shots) extra = ['Set the bearing and range drums to match, load, then fire. You will be taken to the O.P. to watch.', ...extra];
  orders = F.firingData(GUN, aim, { heightAt, met: mission.met });
  if (!orders) { slip('Command post', ['That point is out of range. Check your plot.']); return; }
  if (level === 'recruit') slip(title, [...extra, `${F.chargeName(orders.charge)}. Bearing ${bearingText(orders.bearingMin)}. Range ${orders.rangeYd} yd.`]);
  else if (level === 'gunner') { const { bearing, range } = F.bearingDistance(GUN, aim); slip(title, [...extra, `Bearing ${bearingText(Math.round(bearing * 60))}. Map range ${Math.round(range / F.YD / 25) * 25} yd.`, `${metText()} Choose the charge and allow for the wind.`]); }
  else slip(title, [...extra, `Target at grid ${gridRef(targetPoint())}. ${metText()}`, 'Measure bearing and range on the map.']);
}

// ---- controls
const controls = $('controls');
function stepper(label, id, value, steps, apply) {
  const wrap = el('div', 'drum'), out = el('output', null, '', { id });
  const btn = (text, d, name) => {
    const b = el('button', 'btn', text, { type: 'button', 'aria-label': `${label} ${name}` }); let t = 0, n = 0;
    const stop = () => { clearTimeout(t); t = 0; };
    b.addEventListener('pointerdown', () => { n = 0; const go = () => { apply(d * (n > 14 ? 5 : 1)); n++; t = setTimeout(go, n === 1 ? 350 : 70); }; go(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apply(d); } });
    return b;
  };
  const row = el('div', 'row');
  row.append(btn('««', -steps[1], 'down much'), btn('‹', -steps[0], 'down'), out, btn('›', steps[0], 'up'), btn('»»', steps[1], 'up much'));
  wrap.append(el('span', 'lbl', label), row);
  wrap.refresh = () => { out.textContent = value(); };
  return wrap;
}
const bearingDrum = stepper('Bearing (dial sight)', 'd-bearing', () => bearingText(dials.bearingMin), [1, 60], (d) => { dials.bearingMin = (dials.bearingMin + d + 21600) % 21600; refresh(); });
const rangeDrum = stepper('Range drum', 'd-range', () => `${dials.rangeYd} yd`, [25, 250], (d) => { dials.rangeYd = Math.min(13400, Math.max(300, dials.rangeYd + d)); refresh(); });
const charges = el('div', 'row charges', null, { role: 'radiogroup', 'aria-label': 'Charge' });
for (const c of F.CHARGES) { const b = el('button', 'btn', c === 'S' ? 'Super' : c, { type: 'button', role: 'radio', 'data-charge': c }); b.addEventListener('click', () => { if (loaded) return; dials.charge = c; refresh(); }); charges.append(b); }
const level_ = el('div', 'row level'), bubble = el('i'), tube = el('div', 'bubble'); tube.append(bubble);
const nudge = (d) => { layX += d; refresh(); };
const left = el('button', 'btn', '◀', { type: 'button', 'aria-label': 'Level left' }), right = el('button', 'btn', '▶', { type: 'button', 'aria-label': 'Level right' });
left.addEventListener('click', () => nudge(-1)); right.addEventListener('click', () => nudge(1)); level_.append(left, tube, right);
const loadB = el('button', 'btn big', 'Load', { type: 'button', id: 'load' }), fireB = el('button', 'btn big fire', 'Fire', { type: 'button', id: 'fire' }), ffeB = el('button', 'btn big', 'Fire for effect', { type: 'button', id: 'ffe' });
const actions = el('div', 'row'); actions.append(loadB, fireB, ffeB);
controls.append(charges, bearingDrum, rangeDrum, level_, actions);
const rangeB = el('button', 'btn', 'Range table', { type: 'button', id: 'rt' }); charges.append(rangeB);
rangeB.addEventListener('click', () => card('Range table (yards)', F.CHARGES.map((c) => `${F.chargeName(c)}: ${Math.round(F.minRange(c) / F.YD / 100) * 100} to ${Math.round(F.maxRange(c) / F.YD / 100) * 100}`), [['Close', hideCard]]));

function refresh() {
  bearingDrum.refresh(); rangeDrum.refresh();
  for (const b of charges.querySelectorAll('[data-charge]')) { b.setAttribute('aria-checked', String(b.dataset.charge === dials.charge)); b.disabled = loaded && b.dataset.charge !== dials.charge; }
  bubble.style.left = `${50 + Math.max(-3, Math.min(3, layX)) * 13}%`; tube.classList.toggle('level', layX === 0);
  loadB.textContent = loading ? 'Loading…' : loaded ? 'Loaded' : 'Load'; loadB.disabled = !!loading || loaded || over;
  fireB.disabled = !loaded || over || flights.length > 0; ffeB.disabled = over || flights.length > 0 || queued || (!mission?.timed && rounds.length === 0); ffeB.hidden = mission?.goal.kind === 'register';
  troop[0].rotation.y = -(dials.bearingMin + layX * 4) * Math.PI / 10800;
  for (const g of troop.slice(1)) g.rotation.y = -dials.bearingMin * Math.PI / 10800;
  const elev = F.elevationFor(dials.charge, dials.rangeYd * F.YD);
  for (const g of [...troop, ...second]) g.userData.barrel.rotation.x = Number.isFinite(elev) ? elev : 0.3;
  for (const g of second) g.rotation.y = -dials.bearingMin * Math.PI / 10800;
  draw();
}

loadB.addEventListener('click', () => { loading = 1.6; refresh(); wake(); });
function gunFires(g, delay = 0) {
  g.updateMatrixWorld(true);
  const at = g.userData.muzzle.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(0, 0, -1).applyQuaternion(g.userData.muzzle.getWorldQuaternion(new THREE.Quaternion()));
  effects.muzzle(at, dir); g.userData.kick = 1;
  const dist = camera.position.distanceTo(at);   // the report reaches you at the speed of sound
  blast.bang({ power: dist > 200 ? 0.25 : 1.2, ears: dist < 30, delay: delay + (dist > 30 ? dist / SOUND_SPEED : 0) });
}
fireB.addEventListener('click', () => {
  blast.unlock();
  if (Math.random() < 0.01) { slip('Gun No. 1', ['Misfire. Fire again.']); return; }
  const r = F.fireRound(dials, { heightAt, met: mission.met, disperse: { seed, n: shots }, drift: { bearingMin: layX * 4, rangeYd: 0 } });
  if (!r) { loaded = false; refresh(); slip('Gun No. 1', [`${F.chargeName(dials.charge)} will not reach ${dials.rangeYd} yd. Change the charge or the range.`]); return; }
  shots++; loaded = false; gunFires(troop[0]);
  flights.push({ r, t: 0, ffe: false });
  layX = (shots % 2 ? 1 : -1) * (1 + (shots % 3 === 0));   // the recoil has shifted her on the platform
  slip('Shot', [`${Math.round(r.time)} seconds flight.`]);
  refresh(); wake();
  if (view === 'gun') setTimeout(() => { if (flights.length) setView('op'); }, 1200);
});
ffeB.addEventListener('click', () => {
  blast.unlock(); ffeUsed = true; loaded = false;
  let i = 0;
  for (let k = 0; k < 3; k++) troop.forEach((g, j) => {
    if (lost.has(j)) return;
    const dx = g.position.x, r = F.fireRound(dials, { heightAt, met: mission.met, disperse: { seed, n: 1000 + shots * 20 + i++ + stage * 40 } });
    if (!r) return;
    // the other guns are laid parallel, so their rounds fall as far to one side as they stand
    r.impact.e += dx * 0.8; r.impact.h = heightAt(r.impact.e, r.impact.n); r.path = r.path.map(([e, h, n, t]) => [e + dx * 0.8, h, n, t]);
    const wait = k * 4 + j * 0.35;
    flights.push({ r, t: -wait, ffe: true, gun: g, fired: false, first: k === 0 && j === 0, stage });
  });
  if (!flights.length) { slip('Gun position', ['Out of reach with that charge and range.']); return; }
  queued = !!mission.timed;
  if (mission.dusk) second.forEach((g, j) => { for (let k = 0; k < 3; k++) setTimeout(() => { if (mission?.dusk) { gunFires(g); wake(); } }, k * 4000 + 500 + j * 420); });
  slip('Fire for effect', ['Troop, three rounds gunfire.']);
  refresh(); wake(); setTimeout(() => { if (flights.length) setView('op'); }, 2500);
});

// ---- what happens when a shell lands
function whistle(delay) {
  try {
    const c = whistle.c || (whistle.c = new (window.AudioContext || window.webkitAudioContext)()); c.resume();
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + Math.max(0, delay);
    o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(520, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.2);
  } catch { /* no sound */ }
}
function land(f) {
  const p = f.r.impact, pos = toScene(p.e, p.h, p.n);
  effects.burst(pos);
  const d = camera.position.distanceTo(pos);
  blast.impact('he', { power: d < 400 ? 1 : 0.6, delay: d / SOUND_SPEED, near: d < 100 });
  const boxes = targetBoxes(mission, clock), got = F.fragmentHits({ ...p }, f.r.dir, boxes, seed * 97 + Math.round(p.e * 7 + p.n * 13));
  for (const t of mission.targets) {
    hits[t.id] = (hits[t.id] || 0) + got[t.id];
    if (!knocked[t.id] && hits[t.id] >= t.need) knocked[t.id] = true;
  }
  if (f.first && mission.timed) {   // was the fire plan's target hit, and on its second?
    const t = mission.timed[f.stage], off = Math.round(clock - t.at), miss = Math.hypot(p.e - t.e, p.n - t.n);
    const good = Math.abs(off) <= mission.goal.window && miss <= mission.goal.within;
    if (good) timedHits++;
    rounds.push({ e: p.e, n: p.n, seen: true, miss, note: `${t.name}: ${off === 0 ? 'on the second' : `${Math.abs(off)} s ${off > 0 ? 'late' : 'early'}`}, ${Math.round(miss / F.YD)} yd off${good ? '' : ' (not counted)'}.` });
    stage = f.stage + 1; queued = false;
  }
  if (f.ffe) return;
  const target = targetPoint(), seen = F.lineOfSight(mission.op, p, heightAt);
  rounds.push({ e: p.e, n: p.n, seen, miss: Math.hypot(p.e - target.e, p.n - target.n) });
}

function report(p, seen) {
  if (!seen) { slip('O.P.', ['Unobserved. The round fell in dead ground.'], [['Back to the gun', () => setView('gun')]]); return; }
  const target = targetPoint();
  if (mission.goal.kind === 'register' && Math.hypot(p.e - target.e, p.n - target.n) <= mission.goal.within) { finish(true); return; }
  const send = (c) => {
    aim = F.applyCorrection(aim, mission.op, target, c);
    order('Command post', [`O.P. says: ${F.correctionText(c)}.`]);
    setView('gun'); refresh();
  };
  const offer = (c) => slip('Correction', [F.correctionText(c) + ' (metres, from the O.P.)'], [['Send', () => send(c), 'send'], ...(level === 'recruit' ? [] : [['Tap again', () => report(p, true)]])]);
  if (level === 'recruit') offer(F.correctionFor(mission.op, target, p));
  else { slip('O.P.', ['Tap where the round landed.']); tapMode = (seenAt) => { tapMode = null; offer(F.correctionFor(mission.op, target, seenAt)); }; }
}

function checkEnd() {
  if (over || !mission) return false;
  if (mission.goal.kind === 'destroy' && Object.keys(knocked).length >= mission.goal.need) { finish(true); return true; }
  return false;
}
function finish(won, why = '') {
  if (over) return;
  over = true; shellsIn = []; $('clock').hidden = true; refresh();
  const stars = !won ? 0 : mission.timed ? (timedHits === mission.timed.length ? 3 : 2) : shots <= mission.par ? 3 : shots <= mission.par + 2 ? 2 : 1;
  const best = store.get('best', {}); if (stars > (best[mission.id] || 0)) store.set('best', { ...best, [mission.id]: stars });
  setTimeout(() => card(won ? 'Shoot successful' : 'Shoot failed', [
    ...(why ? [why] : []),
    '★'.repeat(stars) + '☆'.repeat(3 - stars),
    mission.timed ? `On time: ${timedHits} of ${mission.timed.length}.` : `Ranging rounds: ${shots} (par ${mission.par}).${ffeUsed ? ' Fire for effect used.' : ''}`,
    ...rounds.map((r, i) => r.note || `Round ${i + 1}: ${Math.round(r.miss / F.YD)} yd off${r.seen ? '' : ', unobserved'}.`),
    ...(mission.targets.length ? [`Knocked out: ${Object.keys(knocked).length} of ${mission.targets.length}.`] : []),
    ...(lost.size ? [`Guns lost: ${lost.size}.`] : []),
  ], [['Missions', menu], ['Again', () => start(mission)]]), 2500);
}

// ---- the clock: moving targets, the fire plan and the enemy's shells
const needsClock = () => !!mission && !over && !!(mission.incoming || mission.timed || mission.deadline) && $('card').hidden;
function enemyFire() {
  const inc = mission.incoming, frac = Math.min(1, (clock - inc.start) / (inc.reach - inc.start));
  if (clock >= inc.start + inc.every * incomingN) {
    const a = incomingN * 2.4 + seed, dist = 12 + 150 * (1 - frac);
    shellsIn.push({ e: Math.cos(a) * dist, n: Math.sin(a) * dist, at: clock + 1.2 });
    incomingN++; whistle(0);
    if (incomingN === 1) slip('Gun position', ['Enemy shells. They are searching for you.']);
  }
  for (const s of [...shellsIn]) if (clock >= s.at) {
    shellsIn.splice(shellsIn.indexOf(s), 1);
    const pos = toScene(s.e, heightAt(s.e, s.n), s.n); effects.burst(pos);
    blast.impact('he', { power: 1.2, delay: camera.position.distanceTo(pos) / SOUND_SPEED, near: true });
    if (view === 'gun') shake = 0.25;
  }
  for (const [j, at] of [[3, 0.6], [2, 0.82]]) if (frac >= at && !lost.has(j)) { lost.add(j); troop[j].rotation.z = 0.2; effects.smoke(troop[j].position.clone().add(new THREE.Vector3(0, 1, 0))); slip('Gun position', [`No. ${j + 1} gun is knocked out.`]); }
  if (frac >= 1) finish(false, 'Your gun is knocked out.');
}
function clockText() {
  const left = (t) => Math.max(0, Math.ceil(t - clock));
  if (mission.timed) { const t = mission.timed[stage]; if (!t) return 'Fire plan complete'; const elev = F.fireRound(dials, { heightAt, met: mission.met }); return `${t.name} due in ${left(t.at)} s${elev && !queued ? ` · flight ${Math.round(elev.time)} s` : ''}`; }
  if (mission.deadline) return clock < mission.arrive ? `Column at the crossroads in ${left(mission.arrive)} s` : 'The column is at the crossroads';
  return `Enemy action · ${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`;
}
let shownClock = '';
function runClock(dt) {
  if (!needsClock()) return;
  clock += dt;
  if (mission.incoming && clock >= mission.incoming.start) enemyFire();
  if (mission.deadline) {
    for (const t of targetBoxes(mission, clock)) { const o = targetsObj.find((x) => x.userData.id === t.id); if (o && !knocked[t.id]) o.position.copy(toScene(t.e, t.h, t.n)); }
    if (clock > mission.deadline && !flights.length) finish(false, 'The column got away.');
  }
  if (mission.timed && !flights.length) {
    const t = mission.timed[stage];
    if (t && clock > t.at + mission.goal.window) { rounds.push({ e: t.e, n: t.n, seen: false, miss: 0, note: `${t.name}: missed, nothing fired in time.` }); stage++; queued = false; }
    if (!mission.timed[stage]) finish(timedHits >= mission.goal.need);
    else if (mission.timed[stage] !== orderedFor) { orderedFor = mission.timed[stage]; aim = { e: orderedFor.e, n: orderedFor.n }; order('Fire plan', [`${orderedFor.name}, due at ${orderedFor.at} seconds.`]); refresh(); }
  }
  if (!over) { const text = clockText(); if (text !== shownClock) { shownClock = text; $('clock').textContent = text; } }
}
let orderedFor = null;

// ---- cards and missions
function card(title, lines, buttons) {
  const c = $('card'); c.replaceChildren(el('h2', null, title), ...lines.map((l) => el('p', null, l)));
  for (const [label, fn, id] of buttons) { const b = el('button', 'btn big', label, { type: 'button' }); if (id) b.id = id; b.addEventListener('click', () => { blast.unlock(); fn(); }); c.append(b); }
  c.hidden = false;
}
function hideCard() { $('card').hidden = true; }
function menu() {
  const best = store.get('best', {}), open = (i) => Q.get('all') === '1' || i === 0 || (best[MISSIONS[i - 1].id] || 0) > 0;
  const c = $('card'); controls.hidden = true; $('clock').hidden = true; $('slip').replaceChildren(); mission = null;
  card('QF 25-pounder', ['North Africa 1942. An early build, on estimated gun figures.'], MISSIONS.map((m, i) => [`${m.n}. ${m.title} ${'★'.repeat(best[m.id] || 0)}${open(i) ? '' : ' (locked)'}`, () => brief(m), 'm-' + m.id]));
  MISSIONS.forEach((m, i) => { $('m-' + m.id).disabled = !open(i); });
  const row = el('div', 'row', null, { role: 'radiogroup', 'aria-label': 'Difficulty' });
  for (const [id, label] of [['recruit', 'Recruit'], ['gunner', 'Gunner'], ['expert', 'Expert']]) {
    const b = el('button', 'btn', label, { type: 'button', role: 'radio', 'data-level': id, 'aria-checked': String(id === level) });
    b.addEventListener('click', () => { level = id; store.set('level', id); menu(); }); row.append(b);
  }
  c.append(el('p', null, { recruit: 'The dials are worked out for you.', gunner: 'You choose the charge, allow for the wind and tap the bursts.', expert: 'You measure the map and plot your own corrections.' }[level]), row);
}
function brief(m) { card(`${m.n}. ${m.title}`, [m.place, m.brief], [['Take post', () => start(m), 'go'], ['Back', menu]]); }

function start(m) {
  hideCard(); mission = m; effects.clear(); for (const o of targetsObj) scene.remove(o); targetsObj = [];
  seed = Number(Q.get('seed')) || (Date.now() % 100000); shots = 0; rounds = []; flights = []; knocked = {}; hits = {}; loaded = false; loading = 0; layX = 0; over = false; ffeUsed = false; tapMode = null;
  clock = 0; incomingN = 0; shellsIn = []; stage = 0; timedHits = 0; queued = false; lost.clear(); shownClock = ''; orderedFor = m.timed?.[0] || null; for (const g of troop) g.rotation.z = 0;
  for (const g of second) g.visible = !!m.dusk;
  const night = m.dusk ? new THREE.Color('#6d6a78') : SKY; scene.background = night; scene.fog.color.copy(night); sun.intensity = m.dusk ? 0.8 : 2.2;
  if (m.datum) { const c = buildCairn(); c.position.copy(toScene(m.datum.e, heightAt(m.datum.e, m.datum.n), m.datum.n)); scene.add(c); targetsObj.push(c); }
  for (const t of targetBoxes(m, 0)) { const o = t.kind === 'gun' ? buildGun() : buildLorry(); o.position.copy(toScene(t.e, t.h, t.n)); o.rotation.y = t.kind === 'gun' ? Math.PI : t.ve ? -Math.PI / 2 : 1.9; o.userData.id = t.id; scene.add(o); targetsObj.push(o); }
  // the first order is for a point a little off the real one: the map is never quite right
  const t = targetPoint(); aim = m.timed ? { e: t.e, n: t.n } : { e: t.e + (seed % 2 ? 140 : -130), n: t.n - (150 + (seed % 7) * 15) };   // the fire plan is surveyed; other points are only as good as the map
  const first = F.firingData(GUN, aim, { heightAt, met: m.met });
  dials = { charge: level === 'recruit' ? first.charge : '2', bearingMin: 0, rangeYd: 4000 };
  order(m.timed ? 'Fire plan' : 'Command post', m.timed ? [`${t.name}, due at ${t.at} seconds.`] : []); setView('gun'); refresh(); $('clock').hidden = !needsClock(); wake();
}

// ---- the views
let tapMode = null, shake = 0;
function setView(v) {
  view = v;
  for (const b of $('views').children) b.setAttribute('aria-checked', String(b.dataset.view === v));
  $('bino').hidden = v !== 'op'; $('grat').hidden = v !== 'op'; $('map').hidden = v !== 'map'; controls.hidden = v !== 'gun';
  resize();
}
for (const b of $('views').children) b.addEventListener('click', () => { if (mission) setView(b.dataset.view); });
$('speed').addEventListener('click', () => { speedUp = !speedUp; store.set('speed', speedUp); speedLabel(); });
const speedLabel = () => { $('speed').textContent = speedUp ? 'Speed-up on' : 'Real time'; $('speed').setAttribute('aria-pressed', String(speedUp)); };

function placeCamera() {
  const portrait = camera.aspect < 1;
  if (view === 'op' && mission) {
    const t = targetPoint(), o = mission.op;
    camera.position.copy(toScene(o.e, heightAt(o.e, o.n) + 1.7, o.n));
    const dist = Math.hypot(t.e - o.e, t.n - o.n);
    camera.fov = Math.min(30, 2 * Math.atan((portrait ? 115 / camera.aspect : 90) / dist / 2) * 180 / Math.PI);
    camera.lookAt(toScene(t.e, heightAt(t.e, t.n) + 4, t.n));
    $('grat').style.setProperty('--tick', `${50 / dist / (2 * Math.tan(camera.fov * Math.PI / 360)) * innerHeight}px`);   // a mark every 50 m at the target
  } else {
    const a = dials.bearingMin * Math.PI / 10800, back = portrait ? 9 : 7;
    const fwd = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    camera.position.set(0, heightAt(0, 0) + 3.4, 0).addScaledVector(fwd, -back).addScaledVector(side, -2.4);
    camera.fov = portrait ? 62 : 45;
    camera.lookAt(new THREE.Vector3(0, heightAt(0, 0) + (portrait ? -1.7 : 0.2), 0).addScaledVector(fwd, 3));
  }
  if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
  camera.updateProjectionMatrix();
}

// a tap on the ground through the binoculars: walk the sight line until it meets the ground
$('c').addEventListener('pointerdown', (e) => {
  if (!tapMode || view !== 'op') return;
  const r = e.target.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const p = new THREE.Vector3();
  for (let d = 50; d < 9000; d += 4) { ray.ray.at(d, p); if (p.y <= heightAt(p.x, -p.z)) { tapMode({ e: p.x, n: -p.z }); return; } }
});

// ---- the map sheet
let mapBase = null, ruler = null;
const MAP = { e0: -2500, e1: 2500, n0: -500, n1: 7500 };
function mapXY(c) { const s = Math.min(c.width / (MAP.e1 - MAP.e0), c.height / (MAP.n1 - MAP.n0)), ox = (c.width - s * (MAP.e1 - MAP.e0)) / 2, oy = (c.height - s * (MAP.n1 - MAP.n0)) / 2; return { s, ox, oy, x: (e) => ox + (e - MAP.e0) * s, y: (n) => c.height - oy - (n - MAP.n0) * s, e: (x) => MAP.e0 + (x - ox) / s, n: (y) => MAP.n0 + (c.height - oy - y) / s }; }
function paintBase(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), m = mapXY(c);
  x.fillStyle = '#e3d6ac'; x.fillRect(0, 0, w, h);
  const step = 60, level = 5; x.strokeStyle = 'rgba(140,95,50,.6)'; x.lineWidth = 1;
  x.beginPath();
  for (let e = MAP.e0; e < MAP.e1; e += step) for (let n = MAP.n0; n < MAP.n1; n += step) {   // contours every 5 m, by marching squares
    const p = [[e, n], [e + step, n], [e + step, n + step], [e, n + step]], v = p.map(([pe, pn]) => heightAt(pe, pn));
    for (let l = Math.floor(Math.min(...v) / level) + 1; l * level <= Math.max(...v); l++) {
      const cut = [];
      for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; if ((v[k] < l * level) !== (v[k2] < l * level)) { const t = (l * level - v[k]) / (v[k2] - v[k]); cut.push([p[k][0] + (p[k2][0] - p[k][0]) * t, p[k][1] + (p[k2][1] - p[k][1]) * t]); } }
      for (let k = 0; k + 1 < cut.length; k += 2) { x.moveTo(m.x(cut[k][0]), m.y(cut[k][1])); x.lineTo(m.x(cut[k + 1][0]), m.y(cut[k + 1][1])); }
    }
  }
  x.stroke();
  x.strokeStyle = 'rgba(40,50,70,.45)'; x.fillStyle = '#2c2a20'; x.font = `${Math.max(10, w / 40)}px "Courier New", monospace`;
  for (let k = -3; k <= 3; k++) { x.beginPath(); x.moveTo(m.x(k * 1000), m.y(MAP.n0)); x.lineTo(m.x(k * 1000), m.y(MAP.n1)); x.stroke(); }
  for (let k = 0; k <= 7; k++) { x.beginPath(); x.moveTo(m.x(MAP.e0), m.y(k * 1000)); x.lineTo(m.x(MAP.e1), m.y(k * 1000)); x.stroke(); x.fillText(`${k * 1000} m`, m.x(MAP.e0) + 4, m.y(k * 1000) - 3); }
  return c;
}
function drawMap() {
  const c = $('map'), w = c.clientWidth * DPR, h = c.clientHeight * DPR; if (!w || !mission) return;
  if (c.width !== Math.round(w) || c.height !== Math.round(h) || !mapBase) { c.width = w; c.height = h; mapBase = paintBase(c.width, c.height); }
  const x = c.getContext('2d'), m = mapXY(c); x.drawImage(mapBase, 0, 0);
  const mark = (p, label, color, shape) => { const px = m.x(p.e), py = m.y(p.n), r = 5 * DPR; x.strokeStyle = x.fillStyle = color; x.lineWidth = 2 * DPR; x.beginPath(); if (shape === 'x') { x.moveTo(px - r, py - r); x.lineTo(px + r, py + r); x.moveTo(px + r, py - r); x.lineTo(px - r, py + r); x.stroke(); } else { x.arc(px, py, r, 0, 7); if (shape === 'dot') x.fill(); else x.stroke(); } x.font = `bold ${11 * DPR}px "Courier New", monospace`; x.fillText(label, px + r + 3, py + 4); };
  mark(GUN, 'GUNS', '#1d2a4a', 'dot'); mark(mission.op, 'O.P.', '#1d2a4a', 'ring'); mark(targetPoint(), 'TGT', '#8c1c13', 'ring');
  rounds.forEach((r, i) => { if (r.seen) mark(r, String(i + 1), '#8c1c13', 'x'); });
  if (ruler) {
    const { bearing, range } = F.bearingDistance(GUN, ruler);
    x.strokeStyle = '#1d2a4a'; x.lineWidth = 2 * DPR; x.beginPath(); x.moveTo(m.x(0), m.y(0)); x.lineTo(m.x(ruler.e), m.y(ruler.n)); x.stroke(); mark(ruler, '', '#1d2a4a', 'ring');
    x.fillStyle = '#1d2a4a'; x.font = `bold ${14 * DPR}px "Courier New", monospace`; x.fillText(`${bearingText(Math.round(bearing * 60 / 10) * 10 % 21600)}  ${Math.round(range / F.YD / 25) * 25} yd`, 10 * DPR, c.height - 12 * DPR);
  }
}
const measure = (e) => { const c = $('map'), r = c.getBoundingClientRect(), m = mapXY(c); ruler = { e: m.e((e.clientX - r.left) * c.width / r.width), n: m.n((e.clientY - r.top) * c.height / r.height) }; drawMap(); };
$('map').addEventListener('pointerdown', (e) => { $('map').setPointerCapture(e.pointerId); measure(e); });
$('map').addEventListener('pointermove', (e) => { if (e.buttons) measure(e); });

// ---- drawing and time: frames are drawn only while something is moving
let raf = 0, last = 0;
function draw() { placeCamera(); renderer.render(scene, camera); if (view === 'map') drawMap(); }
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = 0; const real = Math.min(0.1, (now - last) / 1000); last = now; advance(real);
  const busy = flights.length || loading > 0 || moving || shake > 0;
  if (busy || mission?.deadline || now - drawn > 250) { drawn = now; draw(); }
  if (busy || needsClock()) raf = requestAnimationFrame(tick);
}
let drawn = 0;
let moving = false;
function advance(real) {
  if (loading > 0) { loading -= real; if (loading <= 0) { loading = 0; loaded = true; refresh(); } }
  // the speed-up: fast while there is nothing to see, real time as the shells come in
  const soonest = flights.length ? Math.min(...flights.map((f) => f.r.time - f.t)) : 0;
  const dt = real * (speedUp && soonest > 4 && !flights.some((f) => f.ffe && !f.fired) ? 5 : 1);
  runClock(dt);
  for (const f of [...flights]) {
    const before = f.r.time - f.t; f.t += dt;
    if (f.ffe && !f.fired && f.t >= 0) { f.fired = true; gunFires(f.gun); }
    if (before > 1.1 && f.r.time - f.t <= 1.1 && view === 'op') whistle(0);
    if (f.t >= f.r.time) {
      flights.splice(flights.indexOf(f), 1); land(f);
      if (!flights.length) { refresh(); if (!checkEnd() && !mission.timed) setTimeout(() => { if (f.ffe) slip('O.P.', [`${Object.keys(knocked).length} of ${mission.targets.length} knocked out.`], [['Back to the gun', () => setView('gun')]]); else if (rounds.length) report(f.r.impact, rounds[rounds.length - 1].seen); }, 1200); }
    }
  }
  if (mission?.dusk && needsClock() && Math.random() < real * 6) effects.far(toScene(-5000 + Math.random() * 10000, 25, 6500 + Math.random() * 2500));
  for (const g of [...troop, ...second]) { const k = g.userData.kick || 0; g.userData.recoil.position.z = k > 0 ? Math.sin(Math.min(1, (1 - k) * 4) * Math.PI / 2) * 0.55 * Math.min(1, k * 1.4) : 0; if (k > 0) g.userData.kick = Math.max(0, k - real * 1.2); }
  shake = Math.max(0, (view === 'gun' && troop[0].userData.kick > 0.85 ? 0.12 : shake - real * 0.5));
  for (const o of targetsObj) if (knocked[o.userData.id]) { if (!o.userData.dead) { o.userData.dead = true; o.rotation.z = 0.16; o.traverse((m) => { if (m.isMesh) m.material = dead; }); } o.userData.next = (o.userData.next || 0) - real; if (o.userData.next <= 0 && o.userData.puffs !== 40) { o.userData.next = 0.35; o.userData.puffs = (o.userData.puffs || 0) + 1; effects.smoke(o.position.clone().add(new THREE.Vector3(0, 1.8, 0))); } }
  const wind = mission ? new THREE.Vector3(-Math.sin(mission.met.from * Math.PI / 180), 0, Math.cos(mission.met.from * Math.PI / 180)).multiplyScalar(mission.met.speed * 0.6) : new THREE.Vector3();
  moving = effects.update(real, wind) || troop.some((g) => g.userData.kick > 0);
}
const dead = new THREE.MeshStandardMaterial({ color: '#2a2520', roughness: 1 });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // the binoculars: two round fields
  $('bino').style.setProperty('--r', `${Math.min(w * 0.36, h * 0.3)}px`);
  draw();
}
addEventListener('resize', resize);
document.addEventListener('touchmove', (e) => { if (!e.target.closest('#card')) e.preventDefault(); }, { passive: false });

speedLabel(); setView('gun'); menu();
window.__field = { get state() { return { view, shots, loaded, over, knocked: Object.keys(knocked), flights: flights.length, dials, aim, rounds, clock, stage, timedHits, lost: lost.size }; }, solve: () => { const d = F.firingData(GUN, targetPoint(), { heightAt, met: mission.met }); dials = { ...d }; refresh(); return d; }, flight: () => F.fireRound(dials, { heightAt, met: mission.met }).time, skip: (s = 40) => { for (let i = 0; i < s * 10; i++) advance(0.1); draw(); }, view: setView };
window.__ready = true;
