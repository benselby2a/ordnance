// App shell: the render engine, the range, the 6-pounder and its drill, the camera views, the shot
// playback and the numbers card. Render frame (docs/conventions.md): x right, y up, -z downrange,
// origin on the ground at the firing point. Test hooks: window.__ready, __settled, __ordDebug(),
// __ordStep(n), __ordView(pos, target), __ordFire(elevMin, travMin), __ordDrill(), __gun.
import * as THREE from 'three';
import { createRenderer, createEngine } from './render/engine.js';
import { addSun } from './render/lights.js';
import { addSky, addClouds, sunDirection } from './render/sky.js';
import { setEnv } from './render/env.js';
import { num, DETAIL, qualityName, Q } from './render/params.js';
import { buildTerrain } from './range/terrain.js';
import { setSmokeSun } from './range/firelook.js';
import { GROUND, blowDust, blockDust } from './range/grounddetail.js';
import { buildScenery } from './range/scenery.js';
import { buildProps } from './range/props.js';
import { loadPitModel, wearPit } from './range/pit-model.js';
import { createLurch } from './range/lurch.js';
import { buildScatter } from './range/scatter.js';
import { buildOasis } from './range/oasis.js';
import { buildBackdrop } from './range/backdrop.js';
import { flyCase, poseAt, duration } from './range/casephys.js';
import range from './data/range.js';
import { buildQF6 } from './gun/qf6pdr.js';
import { loadQF6Model, wearQF6Model } from './gun/qf6-model.js';
import gunData from './data/guns/qf6pdr.js';
import { load } from './data/load.js';
import { createShotFx } from './range/shotfx.js';
import { makePacer } from './range/pacer.js';
import { createMuzzleFx } from './range/muzzlefx.js';
import { createSim } from './sim/sim.js';
import { createBus, EVENTS } from './sim/events.js';
import { createBore, scaledOdds, LEVELS } from './sim/realism.js';
import { shotRecoil } from './sim/recoilsys.js';
import { createPlates } from './range/plates3d.js';
import softData from './data/soft.js';
import { buildSoft } from './sim/soft.js';
import structureData from './data/structures.js';
import { buildStructure } from './sim/structure.js';
import { exportData, parseBackup, applyBackup } from './ui/backup.js';
import { createPanzer3d } from './range/panzer3d.js';
import { useTankModels, loadTankModels, typeOf } from './range/tank-model.js';
import { buildPanzer, freshState } from './sim/tank.js';
import panzerData from './data/panzer3.js';
import { makePlate } from './sim/plates.js';
import armourData from './data/armour.js';
import { ballisticGround, toRender } from './sim/frames.js';
import { createSection } from './ui/section.js';
import { createBlast } from './audio/blast.js';
import { bindReport } from './ui/report.js';
import { parseResults, addResult, summarise } from './ui/results.js';
import { muzzleVelocity, interiorShot } from './sim/muzzle.js';
import { trunnionRender } from './sim/frames.js';
import { ROUNDS } from './sim/defaults.js';
import { createDrill } from './drill/machine.js';
import { createCameras } from './views/cameras.js';
import { buildPanel } from './ui/panel.js';
import { conditionsFromForm } from './ui/conditions.js';
import { targetFor, weatherFor, layoutOf, describe } from './ui/setup.js';
import { bindNumbers } from './ui/numbers.js';
import { toRad, LIMITS } from './ui/aim.js';
import { layout } from './ui/layout.js';
import BUILD from './version.js';
import { skullSprite, scorchMesh } from './range/marks.js';
import { SCENARIOS, GUNS, scenarioById, menuChoices } from './ui/scenarios.js';
import { buildMenu } from './ui/menu.js';
import { LOOKS } from './data/looks.js';
import { environmentById } from './data/environments/index.js';
import { CAMPAIGNS, doneCount, missionOpen, campaignOpen } from './data/campaigns.js';
import { setupUpdates } from './ui/update.js';
import { makeRecord, append, parseLog, toCsv, encodeLink, decodeLink, verify } from './sim/shotlog.js';
import { renderLog } from './ui/logview.js';
import { shoot as shootRange0 } from './sim/solve.js';
import { routeOffset, coastOffset, leadAngle, MPH } from './sim/route.js';
import { achieved, status as chStatus, starText, parseBest } from './ui/challenges.js';
import { tutorialStep } from './ui/tutorial.js';
import { createPointers } from './ui/pointers.js';
import { createIntro } from './ui/intro.js';
import { createLifecycle } from './ui/lifecycle.js';
import { createWarmup, breathe } from './ui/warmup.js';
import { downloads } from './render/assets.js';
import { createTrail } from './range/trail.js';

const $ = (id) => document.getElementById(id);
// the gun's date is chosen on the start menu (or remembered from last time); ?menu=0 skips the menu
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;   // no camera shake or smear for people who ask for less motion
const prefs = (() => { try { return JSON.parse(localStorage.getItem('ord-ui') || '{}'); } catch { return {}; } })();
const savePref = (k, v) => { try { localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), [k]: v })); } catch { /* ignore */ } };
const scn = scenarioById(new URLSearchParams(location.search).get('scenario') || prefs.scenario);   // chosen on the start menu
// a campaign mission is fought with its own year's gun, whatever the menu last chose
const gunYear = new URLSearchParams(location.search).get('year') ? Number(new URLSearchParams(location.search).get('year')) : (scn.mission ? (scn.years[0] <= 1942 ? 1942 : 1944)
  : (prefs.year === 1942 ? 1942 : 1944));
let sayTimer = 0;
const quietMsgs = !!(scn.mission || scn.tutorial);   // in a mission or the tutorial the coach banner and the report are enough: only warnings and refusals show as toasts
const say = (t, force = false) => {   // a small toast at the top right; it fades after a few seconds
  const m = $('msg'); clearTimeout(sayTimer);
  if (!t || (quietMsgs && !force)) { m.classList.remove('show'); return; }
  m.textContent = t; m.classList.add('show'); sayTimer = setTimeout(() => m.classList.remove('show'), 5000);
};
const canvas = $('gl');
let renderer;
try { renderer = createRenderer(canvas); } catch (e) { say('This browser could not start WebGL.', true); throw e; }

// the loading bar: each stage sets it and lets the page paint before the next heavy piece of work (a long run of synchronous building would otherwise freeze it)
const ldStage = (f, t, detail = '') => { window.__ld?.(f, t, detail); return breathe(); };
/** Wait for the models on their way, telling the bar what is still coming and how much of it has arrived. */
async function ldDownloads(from, to, all) {
  let over = false; all = Promise.resolve(all).finally(() => { over = true; });
  while (!over) {
    const d = downloads();
    if (d.busy) window.__ld?.(from + (to - from) * d.share, d.share >= 0.99 ? 'Unpacking ' + d.what : 'Downloading ' + d.what, d.count);
    await Promise.race([all, new Promise((r) => { setTimeout(r, 100); })]);
  }
  return all;
}
let booted = false, tellLoaded, startIntro = null; const loaded = new Promise((r) => { tellLoaded = r; });   // booted: the loading screen has gone
await ldStage(0.25, 'Setting the scene', 'The sky');
useTankModels(DETAIL > 1 && !Q.has('codetank')); loadTankModels([...(scn.targets ?? []), scn.target].map(typeOf));   // the downloads start now and run while the range is built
const gunFiles = DETAIL > 1 && !Q.has('codegun') ? Promise.all([loadQF6Model(), loadPitModel()]) : null;   // ?codegun shows the gun drawn in code
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 30000);
const TOD = { morning: [17, 118], midday: [64, 200], afternoon: [38, 200], evening: [9, 252] };   // sun elevation and azimuth by time of day
window.__scene = scene; window.__ricochet = (dx, dy, dz) => { const c = panzer3d.center; panzer3d.ricochet(new THREE.Vector3(c.x, c.y + 0.5, c.z + 2), { x: dx, y: dy, z: dz }); engine.kick(); };   // test hooks
const todName = TOD[new URLSearchParams(location.search).get('tod')] ? new URLSearchParams(location.search).get('tod') : (TOD[scn.tod] ? scn.tod : 'afternoon');   // the scenario sets the time of day
for (const [k, v] of Object.entries(LOOKS[scn.look] || {})) if (!Q.has(k)) Q.set(k, String(v));   // a mission's atmosphere: haze, fog and sky, unless the address overrides it
{ const air = { morning: [5, 2.8], midday: [2.6, 2.2], afternoon: [3.2, 2.4], evening: [9, 3.4] }[todName]; if (!Q.has('turb')) Q.set('turb', air[0]); if (!Q.has('ray')) Q.set('ray', air[1]); }   // a low sun looks through more haze, so the sky goes warm
const sunDir = sunDirection(num('elev', TOD[todName][0]), num('az', scn.sunAz ?? TOD[todName][1]));
setEnv(addSky(scene, renderer, sunDir).envTex);
const env = environmentById(new URLSearchParams(location.search).get('env') || scn.env);   // the scene's numbers (data/environments)
const dome = addClouds(scene, sunDir, env.clouds);
const lights = addSun(scene, sunDir, new THREE.Vector3(0, 0, -40), { half: 120, farDist: 400, light: env.light });
await ldStage(0.27, 'Laying the ground');
setSmokeSun(sunDir, env.light?.sunColour ?? 0xffd9b0, (env.light?.sun ?? 3.4) / 3.4 * (scn.look === 'overcast' ? 0.45 : 1));   // smoke is lit by the same sun
const terrain = buildTerrain(scene, { seed: env.seed, style: env.terrain, ground: env.ground, sunDir, detail: !['low', 'saver'].includes(qualityName()) });
await ldStage(0.32, 'Setting out the range', 'Boards, flags and stones');
const props = buildProps(scene, { range, groundAt: terrain.groundAt, boards: !scn.mission });
const scatters = env.scatter.map((o) => buildScatter(scene, { groundAt: terrain.groundAt, centre: trunnionRender(range), ...o })); window.__rocks = () => scatters.flatMap((sc) => sc.bigRocks());
await ldStage(0.335, 'Setting out the range', 'Trees and plants');
// test hook: a free camera
const oasis = buildOasis(scene, { groundAt: terrain.groundAt, ...env.trees });
window.__oasis = oasis;
window.__look = (p, t, fov = 50) => {
  cams.lookFrom(new THREE.Vector3(...p), new THREE.Vector3(...t), fov);
  document.body.dataset.view = 'fire';
  panel.setView('fire');
  engine.invalidate();
};
window.__targets = () => slots.length;
window.__skulls = () => slots.map((S) => S.mover.userData.skull.visible);
window.__setMet = (i) => {
  slots[i].met = true;
  coach();
  engine.invalidate();
};
window.__boardsVisible = () => props.boards.some((b) => b.object.visible);
await ldStage(0.35, 'Setting out the range', 'The country beyond');
buildBackdrop(scene, env.backdrop);
const scenery = env.scenery ? buildScenery(scene, { groundAt: terrain.groundAt, items: env.scenery, lumps: ['low', 'saver'].includes(qualityName()) ? 2 : qualityName() === 'medium' ? 3 : 4 }) : null;
window.__scenery = scenery;

await ldStage(0.36, 'Reading the gun data');
const gunSI = load(gunData, 'gun');
gunSI.firing.misfireProbability = num('misfire', gunSI.firing.misfireProbability);   // ?misfire=0 and ?hangfire=0 for tests
gunSI.firing.hangfireProbability = num('hangfire', gunSI.firing.hangfireProbability);
const baseOdds = { misfire: gunSI.firing.misfireProbability, hangfire: gunSI.firing.hangfireProbability };
let level = (() => { try { return JSON.parse(localStorage.getItem('ord-ui') || '{}').level; } catch { return undefined; } })();
if (!LEVELS[level]) level = 'gunner';
function setLevel(id) {
  level = id; const o = scaledOdds(baseOdds, id); gunSI.firing.misfireProbability = o.misfire; gunSI.firing.hangfireProbability = o.hangfire;
  try { localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), level: id })); } catch { /* ignore */ }
}
setLevel(level);
const bore = createBore();
const blast = createBlast(), gunSound = blast;   // gunSound: for scopes where a local `blast` (the muzzle flash) shadows it
let lastKind = 'ground';
// which impact sound a result makes
const soundKind = (r) => r.he ? 'he' : r.armour ? (r.armour.material ? 'wall' : r.armour.outcome === 'ricochet' ? 'ricochet' : r.armour.outcome === 'perforated' ? 'perforated'
  : r.armour.outcome === 'burst' ? 'ground' : r.armour.outcome === 'shatter' ? 'shatter' : 'armour') : 'ground';

const reportOn = (() => { try { return JSON.parse(localStorage.getItem('ord-ui') || '{}').report !== false; } catch { return true; } })();
let reportDue = false, deadBefore = false, reportWanted = false, missText = '', reportShown = reportOn, reportTimer = 0, busyTimer = 0;
const soundOn = (() => { try { return JSON.parse(localStorage.getItem('ord-ui') || '{}').sound !== false; } catch { return true; } })();
blast.setEnabled(soundOn); blast.setSpace(env.id);   // the echoes belong to the country
const GROUND_SOFT = { desert: 0.8, beach: 0.9, hammada: 0.25, sicily: 0.4, normandy: 0.6 }[env.id] ?? 0.5;
/** Where a point is for the listener, who stands at the camera: how far (m), and how far to one side (-1 left .. 1 right). */
const _hv = new THREE.Vector3(), _hr = new THREE.Vector3();
const heard = (p) => {
  _hv.set(p.x, p.y, p.z).sub(camera.position);
  const dist = _hv.length();
  _hr.setFromMatrixColumn(camera.matrixWorld, 0);
  return { dist, pan: dist > 0.5 ? 0.75 * _hv.dot(_hr) / dist : 0 };
};
let gunHeardAt = 0, hitMm = 50;   // when the report reached the listener (0: not yet, from the target); the plate last struck (mm)
for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, () => blast.unlock(), { passive: true, capture: true });   // iOS only lets audio start from the end of a touch (or a click), not its start: unlock again there, or the first presses after a pause are silent
// a click sound on the main menus only, not in the game
addEventListener('pointerdown', (e) => {
  blast.unlock();
  const b = e.target.closest?.('button, [role=button], .chip');
  if (b && !b.disabled && b.closest('#menu')) blast.click();
}, { passive: true, capture: true });
const trunnion = trunnionRender(range); GROUND.gun.value.set(trunnion.x, trunnion.z);
{
  const jobs = blast.ahead({ sea: env.id === 'beach', engines: [...new Set([...(scn.targets ?? []), scn.target].filter((t) => t?.speedMph > 0).map((t) => t.kind))].filter(
    (k) => ['panzer', 'truck', 'halftrack'].includes(k)) });
  for (let i = 0; i < jobs.length; i++) {
    await ldStage(0.36 + 0.03 * i / jobs.length, 'Making the sounds', `${i + 1} of ${jobs.length}`);
    try { jobs[i](); } catch { /* made when it is first heard instead */ }
  }
}
await ldStage(0.39, 'Building the gun');
const gun = buildQF6(scene, gunSI, { trunnion, mark: 'II' });
if (gunFiles) { const [model, pit] = await ldDownloads(0.4, 0.6, gunFiles); await ldStage(0.6, 'Building the gun'); if (model) wearQF6Model(gun, model); if (pit) wearPit(props.pit, pit); }   // the Blender model over the rig
window.__gun = gun;

// ---- shot playback: the sim computes a shot at once; the card is told only when the shell lands on screen
const toRadDeg = (d) => d * Math.PI / 180;   // display only
const muzzleFx = createMuzzleFx(scene, terrain.groundAt);
const display = createBus();
/** The shell's flight ends where it strikes the target, not where it would have landed after going through it: the impact then plays the moment it arrives. */
function cutAtHit(tr, a) {
  if (!a || a.t == null || !a.pos || !(a.t < tr.t[tr.t.length - 1] - 1e-4)) return tr;
  let n = 0; while (n < tr.t.length && tr.t[n] < a.t) n++;
  const p = toRender(a.pos, trunnion);
  return { t: Float64Array.from([...tr.t.subarray(0, n), a.t]), pos: Float64Array.from([...tr.pos.subarray(0, 3 * n), p.x, p.y, p.z]) };
}
let held = [], heldAgain = [], replayRec = null;   // heldAgain: what the first landing of a replay reported, kept so the real-time hit can show it on a clean target
const fx = createShotFx(scene, terrain.groundAt, { onLand(p, dist) {
  const near = cams.view === 'impact' || cams.view === 'shell', h = heard(p), gunAt = heard(gun.muzzle());   /* where the listener is now, before the view changes */
  shellUp = false;
  blast.flightStop(cams.view === 'shell' || cams.view === 'impact');
  knockDown(p);
  if (cams.view === 'shell' && !inReplay && !(goPending && killRec)) applyView(viewBeforeShell);   /* a killing shot goes straight to its replay: no flick back to the old view between */
  {
    blast.impact(lastKind, { power: lastHe ? 1.1 : 1, delay: Math.min(1.2, dist / 343), near: near && h.dist < 120, dist: h.dist, pan: h.pan, mm: hitMm, soft: GROUND_SOFT });
    // the shell outruns its own gun: at the target the crack and the hit come first, then the report
    const g = gunAt;
    if (near && (cams.view === 'impact' || cams.view === 'shell') && g.dist > 150 && !gunHeardAt && !lastHe) {
      gunHeardAt = 1;
      blast.bang({ power: 0.8, ears: false, dist: g.dist, pan: g.pan, cos: 1, delay: Math.max(0.15, Math.min(1.8, g.dist / 343 - fx.duration)) });
    }
  }
  if (inReplay && impactStage === 0) heldAgain = held.slice(); for (const [n, e] of held) display.emit(n, e); held = []; if (inReplay) replayImpact();   // after the shell lands a replay shows the impact again, from other angles and speeds
  if (goReplay) { clearTimeout(goTimer); goTimer = setTimeout(() => { if (goReplay) endReplay(); }, 20000); }   /* a safety net: the replay's own last stage ends it sooner */
  clearTimeout(reportTimer);
  reportDue = reportWanted && reportShown && !deadBefore;
  reportTimer = setTimeout(() => {
    reportDue = false;
    if (inReplay) return;
    if (reportWanted && reportShown && !deadBefore) {
      if (goPending && killRec && !replayRec) { goReplay = reportAfter = true; numSnap = $('numbers').innerHTML; replayShot(killRec); return; }
      showReport();
    } else if (!reportWanted) say(missText);
    if (!(reportWanted && reportShown && !deadBefore)) setTimeout(tryGameOver, 700);
  }, 2000);
  engine.invalidate();
} });
const trail = createTrail(scene, terrain.groundAt); const _trailV = new THREE.Vector3();   // dust behind moving vehicles
// ---- armour plates
const armourSI = load(armourData, 'armour');
const armourModel = { K: armourSI.K, a: armourSI.thicknessExponent, n: armourSI.obliquityExponent, plugDensity: armourSI.plugDensity, critAngleAp: armourSI.criticalAngleAp,
  critAngleCapped: armourSI.criticalAngleCapped, shatterSpeed: armourSI.shatterSpeed, shatterFactor: armourSI.shatterFactor };
// each target on the range (a mission can have several) has its own set of parts: plates with their hit marks, the vehicle model and its
// wreck effects, and a group that slides across the range. The variables below belong to the CURRENT target; useSlot() swaps them.
const _skW = new THREE.Vector3();
function newParts() {
  const p3 = createPlates(scene, trunnion), pz = createPanzer3d(scene, trunnion); pz.onDressed = () => { warmSoon(); engine.markShadows(true, true); engine.invalidate(); };
  const mv = new THREE.Group(), lu = createLurch();
  scene.add(mv); mv.add(p3.group, pz.group); p3.group.matrixAutoUpdate = pz.group.matrixAutoUpdate = false;   // a struck vehicle is shoved back and rocks on its tracks: the model and its plates move together
  const sk = skullSprite(); mv.add(sk); mv.userData.skull = sk; const sc = scorchMesh(); mv.add(sc); mv.userData.scorch = sc;   // the mark over a knocked-out vehicle while others still stand
  return { plates3d: p3, panzer3d: pz, mover: mv, lurch: lu };
}
let { plates3d, panzer3d, mover, lurch } = newParts();
const lurchApplyTo = (S) => {
  S.plates3d.group.matrix.copy(S.lurch.matrix);
  S.panzer3d.group.matrix.copy(S.lurch.matrix);
  S.plates3d.group.matrixWorldNeedsUpdate = S.panzer3d.group.matrixWorldNeedsUpdate = true;
};
function lurchApply() { lurchApplyTo({ plates3d, panzer3d, lurch }); }
function lurchReset() { lurch.reset(); lurchApply(); }
let wclock = 0;   // world seconds: advances with the shot's own (slow-motion) time, so a slow shot and a slow target stay together
let introDue = (() => { try { return !!sessionStorage.getItem('ord-intro') && !/^#s=/.test(location.hash); } catch { return false; } })();   // the intro is to come: the targets' models are still loading
/** Nobody moves before the mission starts (the intro and the briefing), nor once the position is lost: the world clock stands still. */
const worldHeld = () => introDue || document.body.classList.contains('intro') || !$('briefing').hidden || (breached && !shellUp);
const MOVERS = ['panzer', 'truck', 'halftrack'];
let route = { speed: 0, dir: 1, t0: 0, frozen: null, coast: null, course: 'across', kind: 'fro' };
/** Where the target is (metres across the range and along it from its starting place) at world time t. */
const routeAtR = (r, t) => routeOffset(t - r.t0, r);
const routeAt = (t) => routeAtR(route, t);
// a vehicle that is hit and disabled does not stop dead: it rolls on and slows over `T` seconds from where the shell found it (route.coast)
const offAtR = (r, t) => {
  if (r.frozen) return r.frozen;
  const c = r.coast; if (!c || t < c.t0) return routeAtR(r, t);
  return coastOffset(c, t);
};
const offAt = (t) => offAtR(route, t);
function buildVehicle(spec, off) {
  const D = spec.rangeYd * 0.9144 + off.dx, z = off.dz + (spec.zM || 0), groundY = -trunnion.y, yaw = Number.isFinite(off.yaw) ? off.yaw : spec.yawDeg;   // a moving vehicle is pointed along its path
  let tk = null;
  if (spec.layout === 'panzer') tk = buildPanzer(panzerSI, { version: spec.version, range: D, z, yaw, turretYaw: spec.turretDeg || 0, groundY });
  else if (spec.layout === 'truck' || spec.layout === 'halftrack') tk = buildSoft(spec.layout, softSI, { range: D, z, yaw, groundY });
  if (tk && spec.mark) tk.mark = spec.mark;   // the number painted on it
  return tk;
}
const panzerSI = load(panzerData, 'panzer'), softSI = load(softData, 'soft'), structSI = load(structureData, 'structure');
let tankNow = null, tankState = null;
let platesNow = [], targetSpec = null, damageLog = [], lastHit = null;   // what the real shots did to this target, so a replay can be undone
const slots = [{ plates3d, panzer3d, mover, lurch, route, tankNow, tankState, platesNow, targetSpec, damageLog, lastHit, met: false }], pool = []; let cur = 0;   // the targets on the range; `cur` is the one the variables above describe
function saveSlot() { Object.assign(slots[cur], { plates3d, panzer3d, mover, lurch, route, tankNow, tankState, platesNow, targetSpec, damageLog, lastHit }); }
function loadSlot(i) { cur = i; ({ plates3d, panzer3d, mover, lurch, route, tankNow, tankState, platesNow, targetSpec, damageLog, lastHit } = slots[i]); }
function useSlot(i) { if (i === cur || !slots[i]) return; saveSlot(); loadSlot(i); }
const noRoute = () => ({ speed: 0, dir: 1, t0: 0, frozen: null, coast: null, course: 'across', kind: 'fro' });
/** The Target camera: stands off the target and looks at it; with several plates it looks at the one last hit (a vehicle or wall is taken whole). */
function aimAtTarget(hit) {
  if (!hit && slots.length > 1) {   // several targets: stand back far enough to take in all of them, seen from the gun's side
    saveSlot();
    const pts = slots.filter((S) => S.tankNow).map((S) => {
      const q = S.tankNow.plates, c = [0, 1, 2].map((k) => q.reduce((a, pl) => a + pl.c[k], 0) / q.length), r = toRender({ x: c[0], y: c[1], z: c[2] }, trunnion);
      return new THREE.Vector3(r.x, r.y, r.z);
    });
    if (pts.length > 1) {
      const A = pts.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / pts.length), R = pts.reduce((m, v) => Math.max(m, v.distanceTo(A)), 0) + 3;
      cams.setImpact(A, new THREE.Vector3(trunnion.x - A.x, 0, trunnion.z - A.z).normalize(), R);
      return;
    }
  }
  if (!platesNow.length) { cams.clearImpact(); return; }
  const pl = hit ?? platesNow[Math.floor(platesNow.length / 2)], whole = pl.tankId ? platesNow.filter((q) => q.tankId === pl.tankId) : [pl];
  const c = [0, 1, 2].map((k) => whole.reduce((a, q) => a + q.c[k], 0) / whole.length), at = toRender({ x: c[0], y: c[1], z: c[2] }, trunnion);
  const A = new THREE.Vector3(at.x, at.y, at.z).add(mover.position);   // where it is now, not where it started
  let along;
  if (pl.tankId) along = new THREE.Vector3(trunnion.x - A.x, 0, trunnion.z - A.z).normalize();   // a vehicle or wall: seen from the gun's side
  else { const n = toRender({ x: pl.n[0], y: pl.n[1], z: pl.n[2] }, trunnion, true); along = new THREE.Vector3(n.x, n.y, n.z); }
  const R = whole.reduce((m, q) => Math.max(m, Math.hypot(q.c[0] - c[0], q.c[1] - c[1], q.c[2] - c[2]) + 0.5 * Math.hypot(q.width ?? 1, q.height ?? 1)) * 0.7, 0.8);
  cams.setImpact(A, along, R);   // the target view stands back far enough to show all of it
}
let warmTimer = 0; const standIns = () => [...new Set([panzer3d, ...slots.map((S) => S.panzer3d)])].map((p) => p.standIns);
/** A target placed during the game: build and draw the explosion's parts and everything else that is hidden now, not at impact. While loading, the staged warm-up at the end does it. */
function warmSoon() { if (!booted) return; clearTimeout(warmTimer); warmTimer = setTimeout(() => warmup.now(standIns()), 0); }
function placePlates(spec) {
  targetSpec = spec; slots[cur].met = false;
  route = { speed: MOVERS.includes(spec.layout) ? (spec.speedMph || 0) * MPH : 0, dir: spec.dir === -1 ? -1 : 1, t0: wclock, frozen: null, course: spec.course === 'along' ? 'along' : 'across',
    kind: ['once', 'weave', 'advance'].includes(spec.route) ? spec.route : 'fro', sway: spec.sway === -1 ? -1 : 1, coast: null };
  mover.position.set(0, 0, 0);
  mover.rotation.y = 0;
  slots[cur]._lx = slots[cur]._lz = 0;
  const D = spec.rangeYd * 0.9144, e = spec.thicknessMm / 1000, ground = () => -trunnion.y;   // plates stand on a levelled pad at the firing point's ground level (the posts reach down to the dunes)
  const mk = (i, z, slope, thick) => makePlate({ id: 'p' + i, range: D, z, width: 2.0, height: 1.5, e: thick, slope, faceHardened: spec.faceHardened }, ground(D, z));
  tankNow = null; tankState = null; panzer3d.set(null); damageLog = []; lastHit = null; lurchReset();
  if (spec.layout === 'panzer') {
    tankNow = buildPanzer(panzerSI, { version: spec.version, range: D, z: spec.zM || 0, yaw: spec.yawDeg, turretYaw: spec.turretDeg || 0, groundY: ground() });
    tankState = freshState();
    if (spec.mark) tankNow.mark = spec.mark;
    platesNow = tankNow.plates;
    panzer3d.set(tankNow);
  } else if (spec.layout === 'truck' || spec.layout === 'halftrack') {
    tankNow = buildSoft(spec.layout, softSI, { range: D, z: spec.zM || 0, yaw: spec.yawDeg, groundY: ground() });
    tankState = freshState();
    if (spec.mark) tankNow.mark = spec.mark;
    platesNow = tankNow.plates;
    panzer3d.set(tankNow);
  } else if (spec.layout === 'brick' || spec.layout === 'sandbags') {
    tankNow = buildStructure(spec.layout, structSI, { range: D, z: spec.zM || 0, yaw: spec.yawDeg, layers: spec.layers || 1, groundY: ground() });
    tankState = freshState();
    platesNow = tankNow.plates;
    panzer3d.set(tankNow);
  } else
    platesNow = spec.layout === 'one' ? [mk(1, 0, spec.slopeDeg, e)]
    : spec.layout === 'slopes' ? [mk(1, -2.4, 0, e), mk(2, 0, 30, e), mk(3, 2.4, 60, e)]
    : spec.layout === 'ladder' ? [mk(1, -2.4, spec.slopeDeg, e * 0.6), mk(2, 0, spec.slopeDeg, e), mk(3, 2.4, spec.slopeDeg, e * 1.5)] : [];
  plates3d.set(platesNow); aimAtTarget(null); if (tankNow && !inReplay) warmSoon(); engine.invalidate();
}
/** A wreck's rounds cook off with a pop, but not after a high-explosive hit, where the pops read as tapping. The same for every target. */
const popSound = (p3d) => { p3d.onPop = () => { if (!lastHe) blast.impact('pop', heard(p3d.center)); }; };
/** Stand another target on the range beside the first. */
function addTarget(spec) {
  saveSlot(); const keep = cur, parts = pool.pop() ?? newParts(); parts.mover.visible = true; parts.mover.position.set(0, 0, 0); parts.mover.rotation.y = 0;
  popSound(parts.panzer3d);
  slots.push({ ...parts, route: noRoute(), tankNow: null, tankState: null, platesNow: [], targetSpec: null, damageLog: [], lastHit: null, met: false });
  loadSlot(slots.length - 1); placePlates(spec); saveSlot(); loadSlot(keep);
}
/** Take every target but the first off the range (their parts are kept for the next mission). */
function removeExtras() {
  saveSlot(); loadSlot(0);
  while (slots.length > 1) {
    const S = slots.pop();
    S.panzer3d.set(null);
    S.plates3d.set([]);
    S.plates3d.clearMarks?.();
    S.lurch.reset();
    lurchApplyTo(S);
    S.mover.visible = false;
    S.mover.position.set(0, 0, 0);
    S.mover.rotation.y = 0;
    pool.push({ plates3d: S.plates3d, panzer3d: S.panzer3d, mover: S.mover, lurch: S.lurch });
  }
}
/** Several targets at once, spread across the range so they do not stand on each other. */
function placeTargets(specs) {
  removeExtras();
  const kinds = specs.map((sp) => (sp.kind === 'panzer' ? 'panzer' : sp.kind)), seen = {};
  // targets of one kind each get their own number
  specs = specs.map((sp, i) => {
    const k = kinds[i];
    if (kinds.filter((x) => x === k).length < 2) return sp;
    seen[k] = (seen[k] || 0) + 1;
    return { ...sp, mark: (k === 'panzer' ? 210 : k === 'halftrack' ? 30 : 40) + seen[k] + '' };
  });
  const n = specs.length, spread = (sp, i) => (sp.zM != null ? sp : { ...sp, zM: (i - (n - 1) / 2) * 14 });
  placePlates(spread(specs[0], 0));
  for (let i = 1; i < n; i++) addTarget(spread(specs[i], i));
  aimAtTarget(null);
}
const targetSpecOf = (t) => { const o = targetFor({ target: t }); return { ...o, layout: layoutOf(o) }; };
const sim = createSim({ range });
let lastHe = false, lastTraj = null, lastBurst = null;
// scenery is breakable: whatever the shell passes through, or lands on or bursts beside, is knocked down (palms, stones, boards, flags)
const breakers = () => [...scatters.map((x) => x.destroyNear), oasis.destroyNear, props.destroyNear];
function knockDown(p) {
  const r = lastBurst ? Math.min(10, Math.max(1.5, lastBurst.blastRadius * 0.5)) : 0.35, out = [];
  if (lastTraj) {
    const P = lastTraj.pos;
    for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > terrain.groundAt(P[i], P[i + 2]) + 3.5) continue; for (const f of breakers()) out.push(...f(P[i], P[i + 2], 0.25)); }
  }
  for (const f of breakers()) out.push(...f(p.x, p.z, r));
  for (const b of out) fx.debris(b, b.colour);
  if (out.length) engine.invalidate();
}
const focusHit = (r) => { if (!inReplay && r.armour && r.armour.tgt != null) useSlot(r.armour.tgt); };   // the target that was hit becomes the current one
/** Where a shot truly met the model's skin (the sim's armour plates are flat boxes and do not follow its profile), for the marks and sparks to sit on. */
const _sd = new THREE.Vector3();
function skinHit(armour) {
  if (!armour?.tank && !armour?.tankId) return null; const q = toRender(armour.pos, trunnion), P = new THREE.Vector3(q.x, q.y, q.z); _sd.set(q.x, 0, q.z); if (_sd.lengthSq() < 1e-6) return null;
  return panzer3d.surfaceAt(P, _sd.clone().normalize());
}
const hitNormal = (r) => {
  const pl = r.armour && platesNow.find((q) => q.id === r.armour.plateId);
  if (!pl) return null;
  const n = toRender({ x: pl.n[0], y: pl.n[1], z: pl.n[2] }, trunnion, true);
  return { x: n.x, y: n.y, z: n.z };
};
sim.bus.on(EVENTS.shotResult, (r) => {
  focusHit(r);
  lastHe = !!r.he;
  lastKind = soundKind(r);
  { const pl = r.armour && platesNow.find((q) => q.id === r.armour.plateId); hitMm = pl?.e > 0 ? pl.e * 1000 : 50; }
  fx.setBurst(r.he || r.armour ? { craterRadius: r.he ? r.he.craterRadius : 0, big: !!r.he, hit: !!r.armour && !r.armour.material && r.armour.outcome !== 'burst', normal: hitNormal(r),
    at: r.armour && r.armour.outcome !== 'burst' ? toRender(r.armour.pos, trunnion) : null, debris: r.armour?.material === 'brick' ? 0x9a4a35 : r.armour?.material === 'sandbags' ? 0xa89868
    : 0 } : null);
});
display.on(EVENTS.shotResult, (r) => {
  focusHit(r); lastKind = soundKind(r);
  if (lastLead && lastLead.travel > 0.05) {
    const far = metric ? lastLead.travel.toFixed(1) + ' m' : (lastLead.travel / 0.3048).toFixed(0) + ' ft', a = leadAngle(lastLead.across, lastLead.range) * 180 / Math.PI * 60;
    say(lastLead.across >= lastLead.travel * 0.7 ? `The target moved ${far} while the shell flew: a lead of ${a.toFixed(0)}' at this range.`
      : `The target moved ${far} along the range while the shell flew: allow for it in elevation.`);
  }
  if (r.armour) {
    const skin = r.armour.tank && r.armour.outcome !== 'burst' ? skinHit(r.armour) : null; if (r.armour.outcome !== 'burst') plates3d.mark(r.armour, skin);
    // a wall comes down where it is hit
    {
      const dr = r.he ? Math.min(3, Math.max(0.8, r.he.blastRadius * 0.3)) : 0.35;
      if (!inReplay) { damageLog.push([r.armour.plateId, r.armour.u, dr, r.armour.w]); lastHit = r.armour; }
      const at = plates3d.damage(r.armour.plateId, r.armour.u, dr, r.armour.w);
      if (at) fx.debris(at, r.armour.material === 'brick' ? 0x9a4a35 : 0xa89868);
    }
    if (r.armour.tank) {
      tankState = r.armour.tank.state;
      {
        const ip = skin ? { x: skin.point.x, y: skin.point.y, z: skin.point.z } : toRender(r.armour.pos, trunnion), nrm = skin ? { x: skin.normal.x, y: skin.normal.y, z: skin.normal.z } : hitNormal(
          r), power = (r.armour.outcome === 'ricochet' ? 0.45 : r.armour.outcome === 'perforated' ? 1.5 : r.armour.outcome === 'burst' ? (r.he ? 1.9 : 1.2) : 0.9) * Math.min(1.4,
          Math.max(0.7, r.armour.energyFraction ?? 1));
        panzer3d.react(r.armour.tank.effects ?? [], tankState, ip, nrm, power);
        // the shell flies on along the mirror of its path
        if (r.armour.outcome === 'ricochet' && nrm && lastTraj && lastTraj.pos.length >= 6) {
          const P = lastTraj.pos, m = P.length - 3, v = new THREE.Vector3(P[m] - P[m - 3], P[m + 1] - P[m - 2], P[m + 2] - P[m - 1]).normalize(),
            n = new THREE.Vector3(nrm.x, nrm.y, nrm.z).normalize();
          panzer3d.ricochet(new THREE.Vector3(ip.x, ip.y, ip.z), v.addScaledVector(n, -2 * v.dot(n)));
        }
        // fire: a burning wreck; ammunition: it blows apart
        const c = panzer3d.center;
        lurch.kick({ x: ip.x, z: ip.z }, { x: c.x, y: panzer3d.groundY, z: c.z }, power);
        lurchApply();
        engine.invalidate();
      }
      panzer3d.setFire(tankState.fire || tankState.ammoBlown || tankState.wrecked);
      if ((tankState.ammoBlown || tankState.wrecked) && !panzer3d.exploded) {
        panzer3d.explode();
        blast.impact('explode', { delay: 0.05, ...heard(panzer3d.center) });
      }
    }
    const pl = platesNow.find((q) => q.id === r.armour.plateId);
    if (pl && r.armour.outcome !== 'burst') aimAtTarget(pl);   // the Target view turns to the last target hit
    if (r.armour.outcome !== 'burst') section.draw(r.armour, pl);
  }
  engine.invalidate();
});
for (const n of [EVENTS.impact, EVENTS.shotResult]) sim.bus.on(n, (e) => held.push([n, e]));
const numbers = bindNumbers(display, $('numbers'));
const report = bindReport($('report'));
const section = createSection($('section'));
let metric = prefs.metric === true, shotSeed = num('seed', 1);   // units are chosen in Settings (and on the start menu) and remembered
const setMetric = (m) => {
  metric = m; numbers.setMetric(metric); report.setMetric(metric); savePref('metric', metric);
};
numbers.setMetric(metric); report.setMetric(metric);

// ---- the drill, the animations and the weather
const drill = createDrill(gunSI, { seed: shotSeed, rounds: Object.keys(ROUNDS), selected: Object.keys(ROUNDS)[0] });
// target and weather: the scenario's defaults, over which the start menu's choices for this scenario sit (a challenge or the tutorial is fixed)
const fixedSetup = !!(scn.challenge || scn.tutorial), remembered = !fixedSetup && prefs.setup && prefs.setup.scenario === scn.id ? prefs.setup : {};
let weather = weatherFor(scn, remembered.weather), busyUntil = 0, breechK = 0;
const anims = [];
const tween = (dur, fn, done) => { anims.push({ t0: performance.now(), dur, fn, done }); engine.kick(); };
const ease = (k) => k * k * (3 - 2 * k);
function setBreech(k) { breechK = k; gun.setBreech(k); }
let cartBusy = 0;   // while the round or case is being animated, refresh() leaves the cartridge alone
// spent cases thrown out of the breech are flown with real physics (range/casephys.js): gravity, a dead bounce on sand, friction, rolling, and
// contact with the cases already on the ground, so they land, roll, nest and pile up where they fall, and stay
const caseGeo = new THREE.CylinderGeometry(0.031, 0.026, 0.3, 14).rotateX(Math.PI / 2), caseMat = new THREE.MeshStandardMaterial({ color: 0x9e7330, roughness: 0.4, metalness: 0.85 });
const caseGroup = new THREE.Group(); scene.add(caseGroup); const caseRest = []; let caseN = 0;
function throwCase() {
  const p = gun.casePose(), n = caseN++, j = (k) => Math.sin(n * 12.9898 + k * 78.233) * 0.5;   // a repeatable scatter from case to case
  const vel = new THREE.Vector3().addScaledVector(p.back, 2.3 + j(1) * 0.5).addScaledVector(p.left, 0.75 + j(2) * 0.5); vel.y += 0.35 + j(3) * 0.3;
  const spin = new THREE.Vector3(7 + j(4) * 6, j(5) * 6, 2 + j(6) * 4);
  const flight = flyCase({ pos: p.pos, quat: p.quat, vel, spin }, terrain.groundAt, caseRest); caseRest.push(flight.rest);
  const m = new THREE.Mesh(caseGeo, caseMat); m.castShadow = true; caseGroup.add(m); poseAt(flight, 0, m.position, m.quaternion);
  const dur = duration(flight) * 1000;
  anims.push({ t0: performance.now(), dur: dur / slowK(), fn(k) {
    poseAt(flight, k * duration(flight), m.position, m.quaternion);
    engine.invalidate();
  }, done() {
    poseAt(flight, duration(flight), m.position, m.quaternion);
    engine.invalidate();
  } });
  engine.kick();
}
function ejectCase(delay) {
  cartBusy++;
  setTimeout(() => tween(120 / slowK(), (k) => { gun.animateCartridge('eject', k, { live: false }); engine.invalidate(); }, () => { throwCase(); cartBusy--; refresh(); }), delay);
}
function cartAnim(kind, dur, opts, delay = 0, onDone = null) {
  cartBusy++; gun.animateCartridge(kind, 0, opts);
  const go = () => tween(Math.max(80, dur * 1000) / slowK(), (k) => { gun.animateCartridge(kind, k, opts); engine.invalidate(); }, () => { cartBusy--; if (onDone) onDone(); refresh(); });
  if (delay) setTimeout(go, delay); else go();
}
function moveBreech(to, dur) { const from = breechK; tween(dur * 1000, (k) => setBreech(from + (to - from) * ease(k))); }
// Recoil plays back the physics history (core/recoil.js): the gun goes out, is caught by the buffer, and runs out.
let inReplay = false;
const SPEEDS = { normal: 1, slow: 0.2, slower: 0.06 };
const replaySpeed = 'slow';   // replays always run the same sequence: no saved speed is used
let impactStage = 0;   // a replay shows the hit three ways: slow motion circling the target, then the last half second in real time from the side, then circling again
let replayPhase = 'fire';   // a replay: the gun fires slowly, the flight is followed a little faster, and the last moments before the hit crawl
let pacer = null, pacerTof = 0, flightK = 1;   // the shell in a replay is paced on its own (range/pacer.js): slow leaving the gun, fast, then slow at the target; the whole flight about 6 seconds
// everything else in a replay (recoil, smoke, the hit) runs in slow motion, or in real time for the side view of the hit
const slowK = () => (inReplay ? (replayPhase === 'real' ? 1 : replayPhase === 'final' ? 0.05 : 0.06) : 1);
function recoilAnim(rc) {
  const T = rc.t, X = rc.x, normal = gunSI.recoil.normalLength;
  anims.push({ t0: performance.now(), dur: Math.max(60, 1000 * T[T.length - 1]) / slowK(), fn(k) {
    const t = k * T[T.length - 1]; let i = 1; while (i < T.length - 1 && T[i] < t) i++;
    const f = (t - T[i - 1]) / ((T[i] - T[i - 1]) || 1), x = X[i - 1] + f * (X[i] - X[i - 1]);
    gun.setRecoil(Math.min(1.2, x / normal)); engine.invalidate();
  }, done() { gun.setRecoil(0); } });
}

const shootRange = (r, e) => shootRange0(r, e).range;
let aimNow = { elev: 0, trav: 0 };   // minutes of arc, may be fractional (handwheels)
const clampAim = (a) => ({ elev: Math.max(LIMITS.elevMin, Math.min(LIMITS.elevMax, a.elev)), trav: Math.max(LIMITS.travMin, Math.min(LIMITS.travMax, a.trav)) });
function layGun(a, fromPanel = true) {
  aimNow = clampAim(a);
  {
    const r = ROUNDS[drill.state.selected] ?? ROUNDS.ap;
    cams.setLeadRange(aimNow.elev > 5 ? shootRange(r, toRad(aimNow.elev)) / 0.9144 : 1000);
  }
  if (aimNow.elev > 0 && Math.abs(aimNow.trav - tutorTrav()) < 100) tutorCtx.laid = true;
  coach();
  gun.setElevation(toRad(aimNow.elev)); gun.setTraverse(toRad(aimNow.trav));
  if (!fromPanel) panel.setAim(aimNow);
  engine.invalidate();
}

function hintFor(st) {
  if (st.pending) return 'No bang yet. Stand clear.';
  if (st.breech === 'closed') {
    if (!st.chamber) return 'Open the breech to begin.';
    if (st.chamber.kind === 'case') return 'Spent case in the chamber: open the breech.';
    return st.cocked ? '' : 'Not cocked: recock, or open the breech.';
  }
  if (st.chamber) return st.chamber.home ? 'Round home: close the breech.' : 'Round not home: take it out and load again.';
  return st.selected ? 'Load the round.' : 'Choose a round.';
}
// ---- the coach banner: the tutorial's next instruction, or a challenge's goal, shots used and result
const ch = scn.challenge ?? null;
let chUsed = 0, chMet = false, chBusy = false, tutorDone = false, tutorSawReport = false, coachNote = '';
// a mission can have several targets on the range at once (scn.targets): the shot budget is shared and the mission is won when every one is down (or just the named one);
// a 'hold' mission also fails if one reaches the gun
const missionSpecs = scn.targets?.length > 1 ? scn.targets.map(targetSpecOf) : null; let breached = false;
const namedIx = scn.objective === 'named' && missionSpecs ? Math.min(missionSpecs.length - 1, scn.named ?? missionSpecs.length - 1) : -1;
const missionMet = () => (namedIx >= 0 ? !!slots[namedIx]?.met : slots.every((S) => S.met));
const goalFor = (spec) => (scn.mission && spec?.kind !== 'wall' ? 'knockout' : ch.goal);   // in a mission a vehicle counts only when it is out of action, not merely pierced
const HOLD_LINE_M = 100 * 0.9144;
const tutorCtx = { chosen: false, laid: false, fired: false, view: 'crew' };
const tutorTrav = () => (targetSpec?.zM ? Math.atan2(targetSpec.zM, targetSpec.rangeYd * 0.9144) * 10800 / Math.PI : 0);   // the target's bearing in minutes of arc: the tutorial wants the gun laid onto it
let lastTutorStep = 0;
// ---- game over: when the target is destroyed the result is stored, the stars are locked for the rest of the visit, and a card offers the menu or carrying on
let finished = false, goPending = false, shellUp = false, sessionShots = 0, sessionHits = 0, results = (() => { try { return parseResults(
  localStorage.getItem('ord-results') || '[]'); } catch { return []; } })();
let goStars = 0, killRec = null;
function flagOver(stars) {
  if (finished) return;
  if (scn.tutorial) markDone();   // the tutorial's shot counts as done before the kill cam locks the stars
  finished = true; goPending = true; goStars = stars; killRec = lastRec; killShown = false;
  results = addResult(results, { scn: scn.id, title: scn.title.replace(/\s+[★☆]+$/, ''), t: Date.now(), shots: sessionShots, hits: sessionHits, stars: ch ? stars : 0, year: gunYear });
  if (!scn.tutorial) try { localStorage.setItem('ord-results', JSON.stringify(results)); } catch { /* storage full or off */ }
  if (card.hidden) setTimeout(tryGameOver, 700);   // otherwise the report's closing starts it
}
let goReplay = false, goTimer = 0, reportAfter = false, killShown = false, numSnap = '';   // reportAfter: the killing shot's replay comes first, then its report, then the card
function tryGameOver() {
  if (!goPending || !card.hidden || shellUp || chBusy || inReplay || reportDue) return;   // reportDue: the shot's report has not shown yet (the killing shot's replay comes first, then it)
  goPending = false;
  if (killRec && !killShown) {   // the report is gone: the killing shot plays again in slower motion, and the card follows when the replay ends
    goReplay = true; replayShot(killRec); return;
  }
  showGameOver();
}
function showGameOver() {
  if (!(ch && cams.hasImpact)) applyView('crew', true);   // a won mission stays on the target   // the end of the game is seen from the crew view
  const r = results[results.length - 1], box = $('gameover');
  $('go-title').textContent = scn.tutorial ? 'Tutorial complete' : ch ? 'Challenge complete' : 'Target destroyed';
  $('go-sub').textContent = r.title;
  const body = $('go-body'); body.textContent = '';
  for (const [k, v] of summarise(r, !!ch, goStars)) { const row = body.insertRow(); row.insertCell().textContent = k; row.insertCell().textContent = v; }
  $('go-report').hidden = true; $('go-show').setAttribute('aria-expanded', 'false'); $('go-show').hidden = !killRec; $('go-replay').hidden = $('go-link').hidden = !killRec;
  box.hidden = false; engine.invalidate();
}
// the killing shot's report, replay and link, from the game over card
const OUTCOME_TEXT = { perforation: 'Went through', ricochet: 'Ricochet', shatter: 'Shattered', failure: 'Failed', embedded: 'Stuck in the plate', ground: 'Hit the ground', burst: 'Burst' };
function killReport() {
  const r = killRec, body = $('go-report'); body.textContent = '';
  if (!r) return;
  const len = (m) => metric ? `${Math.round(m)} m` : `${Math.round(m / 0.9144)} yd`, spd = (v) => metric ? `${Math.round(v)} m/s` : `${Math.round(v / 0.3048)} ft/s`;
  const rows = [['Round', r.round.toUpperCase()], ['Range', len(r.out.range)], ['Time of flight', r.out.tof.toFixed(2) + ' s'], ['Muzzle velocity', spd(r.mv)],
    ['Elevation', (r.elev / 60).toFixed(2) + '° up'], ['Outcome', OUTCOME_TEXT[r.out.outcome] ?? r.out.outcome], ['Striking speed', spd(r.out.vr)]];
  const t = tankState;
  if (t) {
    const fx = [t.fire && 'on fire', t.ammoBlown && 'ammunition exploded', t.wrecked && 'blown apart', t.dead?.length && `${t.dead.length} crew killed`, t.engineOut && 'engine out'].filter(Boolean);
    if (fx.length) rows.push(['Target', fx.join(', ')]);
  }
  for (const [k, v] of rows) { const row = body.insertRow(); row.insertCell().textContent = k; row.insertCell().textContent = v; }
}
$('go-show').addEventListener('click', () => { const rp = $('go-report'); if (rp.hidden) killReport(); rp.hidden = !rp.hidden; $('go-show').setAttribute('aria-expanded', String(!rp.hidden)); });
$('go-replay').addEventListener('click', () => { if (!killRec) return; $('gameover').hidden = true; goReplay = true; replayShot(killRec); });
$('go-link').addEventListener('click', () => {
  if (!killRec) return;
  const url = location.origin + location.pathname + '#s=' + encodeLink(killRec);
  (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => {
    $('go-link').textContent = 'Link copied';
    setTimeout(() => { $('go-link').textContent = 'Copy replay link'; }, 2500);
  }, () => {
    prompt('Copy this link', url);
  });
});
$('go-continue').addEventListener('click', () => { $('gameover').hidden = true; engine.invalidate(); });
const campaignOfScn = () => CAMPAIGNS.find((k) => k.missions.some((m) => m.id === scn.id));
{ const sub = $('card-sub'); if (sub) sub.textContent = scn.title.replace(/\s+[★☆]+$/, ''); }   // the shot report is headed with the scenario, not always the proving ground
// a campaign mission ends on its campaign's mission list
function leaveToMenu() {
  try { const k = campaignOfScn(); if (k) sessionStorage.setItem('ord-opencamp', k.id); else sessionStorage.removeItem('ord-opencamp'); } catch { /* ignore */ }
  if (pendingRestart) { applyUpdate(); return; }
  try { sessionStorage.removeItem('ord-started'); } catch { /* ignore */ }
  location.reload();
}
$('go-menu').addEventListener('click', leaveToMenu);
$('endscn').addEventListener('click', leaveToMenu);
let best = (() => { try { return parseBest(localStorage.getItem('ord-best') || '{}'); } catch { return {}; } })();
const freeGoal = ['truck', 'halftrack'].includes(scn.target.kind) ? 'knockout' : 'perforate';
function markDone(stars = 1) {
  if (finished || (best[scn.id] || 0) >= stars) return;
  best = { ...best, [scn.id]: stars };
  try { localStorage.setItem('ord-best', JSON.stringify(best)); } catch { /* ignore */ }
}
const GOALS = { perforate: 'Get a round through the armour.', knockout: 'Knock it out: set it on fire, or kill enough of its crew or wreck enough of its gun and drive that it cannot fight on.' };
let hiNow = '';
function highlight(sel) {   // ring the controls the tutorial wants pressed
  if (sel === hiNow) return; hiNow = sel;
  document.querySelectorAll('.tut-hi').forEach((e) => e.classList.remove('tut-hi'));
  if (sel) document.querySelectorAll(sel).forEach((e) => e.classList.add('tut-hi'));
}
const TANK_ICON = '<svg viewBox="0 0 38 22"><path class="tk" d="M3 15h32l-2 5H6zM9 15l2-5h14l3 5zM17 10l1-4h9v2h-6l-1 2z"/><path class="x" d="M5 2l28 18M33 2L5 20"/></svg>';
function tgtIcons() {   // one tank icon per target of a mission; a red cross goes through each as it is destroyed
  const host = $('coach-tgts'); if (!host) return;
  const n = ch && missionSpecs ? slots.length : 0;
  if (host.children.length !== n) {
    host.innerHTML = '';
    for (let i = 0; i < n; i++) { const s = document.createElement('span'), mk = slots[i].targetSpec?.mark; s.innerHTML = TANK_ICON + (mk ? `<i>${mk}</i>` : ''); host.append(s); }
  }
  for (let i = 0; i < n; i++) host.children[i].classList.toggle('down', !!slots[i].met && !shellUp);
}
let coachTimer = 0, lastCoachKey = '';
function coach() {
  const box = $('coach'), txt = $('coach-text'), btn = $('coach-btn'), btn2 = $('coach-btn2');
  let text = '', action = null, action2 = null;
  document.body.dataset.left = missionSpecs && !finished && !breached && !missionMet() ? '1' : '';   // targets still to deal with: the controls stay up under the shot report
  if (!$('card').hidden && scn.tutorial && tutorCtx.fired) tutorSawReport = true;
  if (inReplay || !$('card').hidden || !$('briefing').hidden) { box.hidden = true; return; }   // not over a replay, the shot report, or the scenario's introduction message (the banner waits until it is closed)
  if (scn.tutorial && !tutorDone) {
    tutorCtx.view = cams.view; const step = tutorialStep(drill.state, tutorCtx); text = step.text; highlight(step.hi);
    if (step.i !== lastTutorStep) { lastTutorStep = step.i; if (step.tab === 'ammo' && panel) panel.openAmmo(); }   // the ammunition step opens the ammo menu
    if (step.done) { markDone(); if (tutorSawReport) { tutorDone = true; highlight(''); box.hidden = true; return; } action = ['Got it', () => { tutorDone = true; coach(); }]; }   // the report has been read and closed: the last tip goes with it
  } else if (ch) {
    const st = chStatus(ch, chUsed, chMet && !breached);
    if (breached) { text = 'It reached the gun. Hold the position, then try again.'; action = ['Try again', challengeReset]; action2 = ['Back to campaign', leaveToMenu]; }
    else if (chBusy) text = `Shot ${chUsed} of ${ch.shots} is on its way.`;
    else if (st.state === 'won') { text = `Done in ${chUsed} shot${chUsed > 1 ? 's' : ''}: ${starText(st.stars)}${best[scn.id] ? `  Best ${starText(best[scn.id])}` : ''}`; }
    else if (st.state === 'lost') { text = `Out of shots. ${coachNote}`; action = ['Try again', challengeReset]; action2 = ['Back to campaign', leaveToMenu]; }
    else {
      text = `${missionSpecs ? (namedIx >= 0 ? `Knock out the ${describe(missionSpecs[namedIx], weather, metric).target.split(', ').slice(0, 2).join(' ')}. ` : `Targets down: ${slots.filter(
        (S) => S.met).length} of ${slots.length}. `) : ''}${missionSpecs && namedIx < 0 ? 'Knock out each: a hole alone is not enough. '
        : GOALS[ch.goal]} Shot ${chUsed + 1} of ${ch.shots}.${best[scn.id] ? `  Best ${starText(best[scn.id])}` : ''}`;
    }
  }
  if (!(scn.tutorial && !tutorDone)) highlight('');
  document.body.dataset.spent = ch && !chBusy && (breached || chStatus(ch, chUsed, chMet && !breached).state === 'lost') ? '1' : '';   // out of shots (or overrun): the controls go until Try again
  { const over = finished || (!!ch && !chBusy && (breached || chStatus(ch, chUsed, chMet && !breached).state !== 'playing')), b = $('endscn'); if (b) b.hidden = !over || scn.tutorial && !finished; }   // the scenario is won or lost: it can be ended
  tgtIcons();
  box.hidden = !text;
  // a mission's status slides down for three seconds when it changes, then slides away; a verdict with a button, and the tutorial, stay up
  const auto = !!ch && !scn.tutorial && !action && !!text, key = text + '|' + (action ? action[0] : '');
  if (ch && chBusy && !breached) { /* a shot in the air: leave the banner as it is */ }
  else if (!auto) { clearTimeout(coachTimer); box.classList.remove('away'); lastCoachKey = ''; }
  else if (key !== lastCoachKey) {
    lastCoachKey = key; clearTimeout(coachTimer); box.classList.remove('away', 'drop'); void box.offsetWidth; box.classList.add('drop');
    coachTimer = setTimeout(() => { box.classList.remove('drop'); box.classList.add('away'); }, 3000);
  } txt.textContent = text; btn.hidden = !action;
  if (action) { btn.textContent = action[0]; btn.onclick = action[1]; }
  btn2.hidden = !action2; if (action2) { btn2.textContent = action2[0]; btn2.onclick = action2[1]; }
}
function challengeReset() {
  chUsed = 0;
  chMet = false;
  chBusy = false;
  coachNote = '';
  breached = false;
  if (missionSpecs) placeTargets(missionSpecs); else if (targetSpec) placePlates(targetSpec);
  coach();
}
function challengeShot(rec, tof, tankAfter) {
  chUsed++; const S = slots[cur]; saveSlot();
  if (achieved(goalFor(S.targetSpec), rec.out.outcome, tankAfter)) S.met = true;   // this target is down for good
  chMet = missionMet(); chBusy = true; coach();
  const win = () => {
    const st = chStatus(ch, chUsed, chMet);
    if (st.state === 'won' && !finished && st.stars > (best[scn.id] || 0)) {
      best = { ...best, [scn.id]: st.stars };
      try { localStorage.setItem('ord-best', JSON.stringify(best)); } catch { /* ignore */ }
    }
    if (st.state === 'won') flagOver(st.stars);
  };
  win();   // a winning shot is known the moment it is fired: flag it now so its replay comes before the shot report
  setTimeout(() => {   // the rest of the verdict waits for the shell to land
    chBusy = false; win();
    coach();
  }, 3500 + tof * 1000);
}
function refresh() {
  const st = drill.state; coach();
  panel.setState(st, (id) => drill.can(id)); panel.setHint(LEVELS[level].hints ? hintFor(st) : '');
  if (!cartBusy) gun.setCartridge(st.chamber, st.breech === 'open');
  cams.setRound(ROUNDS[st.selected] ?? ROUNDS.ap);
  engine.invalidate();
}
function handle(ev) {
  switch (ev.type) {
    case 'fired': shoot(ev.round); break;
    case 'misfire': say(`Misfire. Wait ${Math.round(ev.wait)} s, then recock and try again, or open the breech.`, true); break;
    case 'hangfire': say('No bang. A hangfire? Stand clear and wait.', true); break;
    case 'danger': say('The breech was opened on a hangfire. That is dangerous.', true); break;
    case 'caseEjected': say('Breech open. Empty case ejected.'); break;
    case 'stuck': say('The round stuck short of home. Ram it home, or take it out.', true); break;
    case 'rammed': say('Rammed home.'); break;
    case 'roundUnloaded': say('Round taken out.'); break;
    default: break;
  }
}
let lastRec = null, lastLead = null, openShotLog = () => {};
let shotLog = (() => { try { return parseLog(localStorage.getItem('ord-log') || '[]'); } catch { return []; } })();
let logChanged = () => {};
/** Fire a logged shot again: the same round, aim, weather, target and seed, so the result must come out the same. */
let beforeReplay = null, replayCuts = null, cutTimers = [];
let traceWas = false, replayCam = null;   // the side-on camera of a replay's opening: it eases in so the barrel and the breech stay in shot as the gun fires
const stopCuts = () => { cutTimers.forEach(clearTimeout); cutTimers = []; replayCuts = null; replayCam = null; };
/** Leave a replay inside a game: the aim, weather, target and its damage, the camera and the panel go back as they were. */
function endReplay() {
  if (goReplay) {
    goReplay = false;
    clearTimeout(goTimer);
    if (reportAfter) {
      reportAfter = false;
      killShown = true;
      setTimeout(() => { $('numbers').innerHTML = numSnap; showReport(); }, 400);   /* the replay cleared the figures: put back the ones of the real shot */
    } else setTimeout(showGameOver, 300);
  }
  slots.forEach((S) => { S.mover.visible = true; });
  const b = beforeReplay;
  beforeReplay = null;
  inReplay = false;
  if (traceWas) {
    fx.setTrace(true);
    traceWas = false;
  }
  stopCuts();
  clearTimeout(reportTimer);
  reportDue = false;
  hideReport();
  fx.clear();
  numbers.clear();
  cams.autoOrbit(false); cams.locked = false; panel.setReplay(false); window.__replayMatch = undefined;
  if (b) {
    Object.assign(weather, b.weather); placePlates(b.target ?? { kind: 'none' }); if (b.route) route = b.route;
    damageLog = b.damageLog; lastHit = b.lastHit; plates3d.clearMarks(); lurchReset();
    for (const [id, u, r, w] of damageLog) plates3d.damage(id, u, r, w);
    if (lastHit && lastHit.outcome !== 'burst') plates3d.mark(lastHit, skinHit(lastHit));
    if (b.tank && tankNow) {
      tankState = b.tank;
      const tr = tankState.tracks.map((id) => platesNow.find((q) => q.id.startsWith(id))).filter(Boolean).map((q) => {
        const v = toRender({ x: q.c[0], y: q.c[1], z: q.c[2] }, trunnion);
        return new THREE.Vector3(v.x, v.y, v.z);
      });
      panzer3d.restore(tankState, tr);
    }
    layGun(b.aim, false); if (finished && ch && cams.hasImpact) applyView('impact', true); else { applyView(b.view, true); if (b.pose) cams.setPose(b.pose); }
  }
  coach(); refresh(); engine.invalidate();
}
function replayImpact() {
  const orbit = () => { cams.autoOrbit(false); applyView(cams.hasImpact ? 'impact' : 'crew', true); cams.autoOrbit(true); };
  if (impactStage === 0) {   // 1: the shell camera stays with the hit, in slow motion; a pause; then the real-time hit
    impactStage = 1; replayPhase = 'final';
    const go = () => {
      cutTimers.push(setTimeout(() => {   /* the close view of the hit has had its moment: cut out to take in the whole target */
        if (!inReplay || impactStage !== 1 || !lastTraj) return;
        const n = lastTraj.t.length, P = lastTraj.pos, L = new THREE.Vector3(P[3 * (n - 1)], P[3 * (n - 1) + 1], P[3 * (n - 1) + 2]), i0 = Math.max(0, n - 6);
        const d = new THREE.Vector3(L.x - P[3 * i0], 0, L.z - P[3 * i0 + 2]).normalize(), side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
        const C = panzer3d.center.y > 0 && panzer3d.center.distanceTo(L) < 15 ? panzer3d.center : L, c = C.clone().addScaledVector(d, -9).addScaledVector(side, 11);
        c.y = Math.max(C.y + 3.2, terrain.groundAt(c.x, c.z) + 2.5);
        cams.lookFrom(c, new THREE.Vector3(C.x, C.y, C.z), 40); document.body.dataset.view = 'fire'; engine.invalidate();
      }, 1300));
      cutTimers.push(setTimeout(realTimeImpact, 3800));
    };
    if (replayCuts) replayCuts.after = go; else go();
  } else if (impactStage === 2) {   // 3: the real-time hit has landed: the static camera stays on it a few seconds, then circles the target
    cutTimers.push(setTimeout(() => {
      if (inReplay) { replayPhase = 'final'; impactStage = 3; orbit(); if (goReplay) { clearTimeout(goTimer); goTimer = setTimeout(() => { if (goReplay) endReplay(); }, 5000); } }
    }, 5000));
  }
}
function realTimeImpact() {   // 2: the last half second of the flight again, at full speed, from a camera at the side
  if (!inReplay || !lastTraj) return;
  const T = Array.from(lastTraj.t), P = Array.from(lastTraj.pos), n = T.length, end = T[n - 1]; let i0 = n - 1; while (i0 > 0 && T[i0] > end - 0.5) i0--;
  const t = Float64Array.from(T.slice(i0), (v) => v - T[i0]), pos = Float64Array.from(P.slice(3 * i0));
  const L = new THREE.Vector3(P[3 * (n - 1)], P[3 * (n - 1) + 1], P[3 * (n - 1) + 2]), d = new THREE.Vector3(L.x - P[3 * i0], L.y - P[3 * i0 + 1], L.z - P[3 * i0 + 2]).normalize();
  const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(), c = L.clone().addScaledVector(d, -7).addScaledVector(side, 8);
  c.y = Math.max(L.y + 1.8, terrain.groundAt(c.x, c.z) + 1.4);
  impactStage = 2; replayPhase = 'real'; cams.autoOrbit(false);
  if (replayRec?.target) {   // the target goes back to how it stood before the shot: the slow-motion hit's marks, dents and wreck are gone, and the hit is reported again when this shell lands
    placePlates(replayRec.target); fx.clear(); if (replayRec.tank && tankNow) tankState = JSON.parse(JSON.stringify(replayRec.tank));
    if (replayRec.dx || replayRec.dz || replayRec.yw != null) route.frozen = { dx: replayRec.dx || 0, dz: replayRec.dz || 0, ...(replayRec.yw != null ? { yaw: replayRec.yw } : {}) };
    held = heldAgain.slice(); numbers.clear(); engine.invalidate();
  }
  cams.lookFrom(c, L, 42); document.body.dataset.view = 'fire'; panel.setView('fire'); engine.kick();
  cutTimers.push(setTimeout(() => { if (inReplay) { blast.flightStart(); fx.launch({ t, pos }, camera.position); } }, 1200));   // the static camera waits on the target a moment before the shell comes in
}
function replayShot(rec, { wait = false, fromMenu = false } = {}, tries = 0) {
  // a wreck's turret and parts come down first
  if (!inReplay && !slots.every((S) => (S === slots[cur] ? panzer3d : S.panzer3d).settled) && tries < 40) {
    engine.kick();
    setTimeout(() => replayShot(rec, { wait, fromMenu }, tries + 1), 400);
    return;
  }
  if (!ROUNDS[rec.round]) { say('This gun does not have that round.', true); return false; }
  if (rec.year !== gunYear && !new URLSearchParams(location.search).get('year')) { savePref('year', rec.year); location.hash = '#s=' + encodeLink(rec); location.reload(); return true; }   // a shot from the other gun: switch gun, then replay
  if (!inReplay) beforeReplay = { weather: { ...weather }, target: targetSpec ? { ...targetSpec } : null, route: { ...route }, tank: tankState ? JSON.parse(JSON.stringify(tankState)) : null,
    aim: { ...aimNow }, view: cams.view === 'shell' ? viewBeforeShell : cams.view, pose: cams.getPose(), damageLog: [...damageLog], lastHit };
  if (!inReplay) { traceWas = fx.trace; if (traceWas) fx.setTrace(false); }   // the replay shows the shell, not the earlier shots' trace
  replayRec = rec;
  stopCuts();
  window.__replayMatch = undefined;
  inReplay = true;
  replayPhase = 'fire';
  impactStage = 0;
  pacer = null;
  coach();
  cams.locked = true;
  cams.autoOrbit(false);   /* no panning or zooming in a replay: the replay's own camera is the show */
  applyView('crew', true); /* a replay opens on the crew camera */
  panel.setReplay(true, { again: wait ? 'Play' : 'Play again', exit: sharedShot ? 'Click here to play Ordnance' : 'Exit replay', onAgain: () => replayShot(rec, { fromMenu }), onShare: () => {
    const url = location.origin + location.pathname + '#s=' + encodeLink(rec);
    if (navigator.share) return navigator.share({ title: 'Ordnance', url }).then(() => false, () => false);
    return (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => true, () => { prompt('Copy this link', url); return false; });
  }, onExit: () => {
    if (sharedShot) { try { sessionStorage.removeItem('ord-started'); } catch { /* ignore */ } location.replace(location.pathname); return; }
    if (fromMenu || !beforeReplay) { try { sessionStorage.removeItem('ord-started'); sessionStorage.setItem('ord-openlog', '1'); } catch { /* ignore */ } location.reload(); } else endReplay();
  } });
  Object.assign(weather, rec.weather); muzzleFx.clear(); trail.clear?.(); engine.invalidate();   // a replay starts from a clean gun: no smoke from the last shot still hanging round the barrel
  slots.forEach((S, i) => { if (i !== cur) S.mover.visible = false; });   // a replay shows the one target that was hit
  if (rec.target) placePlates(rec.target);
  if (rec.tank && tankNow) tankState = JSON.parse(JSON.stringify(rec.tank));
  layGun({ elev: rec.elev, trav: rec.trav }, false);
  { // the opening: close to the gun from a slight angle ahead of the side, the barrel and the breech centred, so the recoil and the heat at the muzzle show
    const M = gun.muzzle().clone(), Bk = gun.breechFace().clone(), fwd = M.clone().sub(Bk); fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), mid = M.clone().add(Bk).multiplyScalar(0.5); mid.y = Math.max(0.9, mid.y);
    const dir = right.clone().multiplyScalar(Math.cos(0.5)).addScaledVector(fwd, -Math.sin(0.5));   // about 29 degrees round towards the breech, so the breech and the firing mechanism show
    const asp = innerWidth / Math.max(1, innerHeight), fov = asp < 0.9 ? 56 : 34, half = M.distanceTo(Bk) * 0.5 + 0.5;
    const dist = Math.min(16, (asp < 0.9 ? 1 : 1.5) * half / Math.tan(Math.atan(Math.tan(0.5 * fov * Math.PI / 180) * Math.min(1.8, asp))));
    const p = mid.clone().addScaledVector(dir, dist); p.y = 1.3;
    replayCam = { right: dir, mid: mid.clone(), dist, y: p.y, fov, t0: 0 };
    cams.lookFrom(p, mid, fov); document.body.dataset.view = 'fire'; panel.setView('fire'); engine.kick();
  }
  if (!wait) { say('Replay'); cutTimers.push(setTimeout(() => { say(''); shoot(rec.round, rec); }, 2200)); } else {   // a couple of seconds of the gun standing ready before it fires
    numbers.clear(); say('Press Play to fire the shot again.', true); engine.invalidate(); }
  return true;
}
function shoot(roundId, replay = null) {
  const round = ROUNDS[roundId] ?? ROUNDS.ap;
  for (const [n, e] of held) display.emit(n, e);   // a shot still in the air reports first, so its marks and the tank's damage are not lost
  held = []; numbers.clear(); plates3d.clearMarks(); section.clear();
  let trajectory, shotRound, fired, seedUsed, tankBefore, offUsed = { dx: 0, dz: 0 };
  try {
    // the powder: a cold charge burns slower and the shot leaves slower (core/interior.js)
    if (!replay) bore.advance(performance.now() / 1000);   // a replay leaves the barrel alone
    shotRound = { ...round, muzzleVelocity: replay ? replay.mv : muzzleVelocity(gunSI, round.mass, round.muzzleVelocity,
      { chargeTempC: weather.tempC + bore.chargeExcess(), extraVc: bore.extraVc() }) };
    // every target as it will stand when the shell arrives: a moving one is led by solving for the shell's flight time against its own route
    saveSlot();
    const base = { round: shotRound, elevation: toRad(aimNow.elev), traverse: toRad(aimNow.trav), conditions: conditionsFromForm(weather), seed: 0, armourModel, groundAtRender: terrain.groundAt,
      dry: true };
    const live = replay ? [cur] : slots.map((_, i) => i);   // a replay shows the one target that was hit
    const armed = slots.map((S, i) => {
      let o = { dx: 0, dz: 0 };
      if (replay) { if (i === cur) { o = { dx: replay.dx || 0, dz: replay.dz || 0, ...(replay.yw != null ? { yaw: replay.yw } : {}) }; if (o.dx || o.dz || o.yaw != null) S.route.frozen = o; } }
      else if (S.route.frozen) o = S.route.frozen;
      else if (S.route.speed > 0 && S.targetSpec) {
        const trial = (q) => { const tk = buildVehicle(S.targetSpec, q); return sim.fire({ ...base, plates: tk.plates, tank: tk, tankState: S.tankState }).result.timeOfFlight; };
        o = offAtR(S.route, wclock); for (let k = 0; k < 3; k++) o = offAtR(S.route, wclock + trial(o));
      }
      if ((o.dx || o.dz || o.yaw != null) && S.targetSpec) { const tk = buildVehicle(S.targetSpec, o); if (tk) { S.tankNow = tk; S.platesNow = tk.plates; } }
      return { o, atFire: S.route.speed > 0 ? offAtR(S.route, wclock) : { dx: 0, dz: 0 } };
    });
    loadSlot(cur);
    for (const i of live) for (const q of slots[i].platesNow) q.tgt = i;   // which target a plate belongs to: the result names it
    tankBefore = tankState ? JSON.parse(JSON.stringify(tankState)) : null;
    fired = sim.fire({ round: shotRound, elevation: toRad(aimNow.elev), traverse: toRad(aimNow.trav), conditions: conditionsFromForm(weather), seed: seedUsed = replay ? replay.seed : shotSeed++,
      plates: live.flatMap((i) => slots[i].platesNow), tank: tankNow, tankState, targets: slots.map((S) => ({ tank: S.tankNow, tankState: S.tankState })), armourModel,
      groundAtRender: terrain.groundAt });
    { const hit = !replay && fired.result.armour?.tgt != null ? fired.result.armour.tgt : cur; useSlot(hit);   // the target that was struck is the one the rest of this shot is about
      offUsed = armed[hit].o; const atFire = armed[hit].atFire;
      lastLead = (offUsed.dx || offUsed.dz) && targetSpec ? { travel: Math.hypot(offUsed.dx - atFire.dx, offUsed.dz - atFire.dz), across: Math.abs(offUsed.dz - atFire.dz),
        range: targetSpec.rangeYd * 0.9144 } : null;
      tankBefore = tankState ? JSON.parse(JSON.stringify(tankState)) : null; deadBefore = !replay && (finished || achieved('knockout', '', tankBefore)); }   // (deadBefore: a target that is already dead gets no report)
    reportWanted = !!fired.result.armour; { const r = fired.result.rangeFlat; missText = `No hit: the shell landed ${metric ? Math.round(r) + ' m' : Math.round(r / 0.9144) + ' yd'} from the gun.`; }
    trajectory = cutAtHit(fired.trajectory, fired.result.armour); lastTraj = trajectory; lastBurst = fired.result.he ?? null;
  } catch (err) { say(err.message, true); return; }
  say('');
  clearTimeout(reportTimer);
  hideReport();
  shellUp = true;
  blast.flightStart();
  fx.setShell(roundId);
  fx.launch(trajectory, camera.position, inReplay && roundId === 'apds' ? { muzzle: gun.muzzle().clone(), peel: true,
    onSabot: (list) => muzzleFx.release(list.map((it) => ({ pos: it.pos, quat: it.quat, scale: it.scale, vel: it.fwd.clone().multiplyScalar(it.speed * flightK * 0.8).addScaledVector(it.out, 1.2).add(
    new THREE.Vector3(0, 0.4, 0)) }))) } : { muzzle: gun.muzzle().clone() });
  const repFig = replay?.rep;   // the gun's figures: recorded with the shot, so a replay shows them as they were and does not heat the barrel or count a round
  const rc = shotRecoil(gunSI, { mass: round.mass, muzzleVelocity: shotRound.muzzleVelocity, charge: gunSI.interior.chargeMass, elevation: toRad(aimNow.elev) });
  let inside;
  if (repFig) inside = { pMax: repFig.pMax, tBarrel: repFig.tBarrel };
  else { inside = interiorShot(gunSI, round.mass, { chargeTempC: weather.tempC + bore.chargeExcess(), extraVc: bore.extraVc() }); bore.shot(performance.now() / 1000, 1); }   // heat and wear for the next shot
  const fig = repFig ?? { pMax: inside.pMax, tBarrel: inside.tBarrel, recoil: rc.maxRecoil, heat: bore.heat, efc: Math.round(bore.efc) };
  report.set({ muzzleVelocity: shotRound.muzzleVelocity, peakPressure: fig.pMax, barrelTime: fig.tBarrel, recoil: fig.recoil, heat: fig.heat, efc: fig.efc });
  {
    const rec = makeRecord({ scn: scn.id, t: Date.now(), year: gunYear, round: roundId, muzzleVelocity: shotRound.muzzleVelocity, elev: aimNow.elev, trav: aimNow.trav, weather, seed: seedUsed,
      target: targetSpec, tank: tankBefore, dx: offUsed.dx, dz: offUsed.dz, yw: offUsed.yaw, rep: repFig ?? fig, result: fired.result });
    if (!replay) {
      lastRec = rec;
      tutorCtx.fired = true;
      if (!inReplay) noteFired(roundId);
      sessionShots++;
      if (rec.out.plate != null) sessionHits++;
      const tankAfter = fired.result.armour?.tank?.state ?? tankState;
      if (ch) challengeShot(rec, fired.result.timeOfFlight, tankAfter);
      else if (scn.tutorial) { if (rec.out.plate != null) flagOver(1); }   // the tutorial's first hit gets the kill camera too
      else if (achieved(freeGoal, rec.out.outcome, tankAfter)) { markDone(); if (achieved('knockout', rec.out.outcome, tankAfter)) flagOver(1); }   // game over only when a vehicle is really knocked out   // a free scenario is done the first time its goal is met
    }
    if (replay) { window.__replayMatch = verify(replay, fired.result); if (!window.__replayMatch) say(`Replay differs from the log (${replay.out.hash} then, ${fired.result.hash} now).`); }   // a match needs no message
    else if (rec.out.plate != null) {   // only shots that hit the target are kept
      shotLog = append(shotLog, rec); try { localStorage.setItem('ord-log', JSON.stringify(shotLog)); } catch { /* storage full or off: the log lives for this visit */ } logChanged(); } }
  if (fired.result.armour?.tank) {   // a vehicle that is knocked out rolls on and slows to a stop (an ammunition explosion stops it almost at once)
    const st = fired.result.armour.tank.state, T = st.ammoBlown || st.wrecked ? 0.4 : st.fire || st.dead.includes('driver') ? 4 : 2.5;
    if (route.speed > 0 && !route.coast && !route.frozen && (st.engineOut || st.fire || st.ammoBlown || st.wrecked || st.tracks.length || st.dead.includes('driver'))) {
      const a = wclock + fired.result.timeOfFlight, p0 = offUsed, q = routeAt(a + 0.05), q0 = routeAt(a - 0.05), n = Math.hypot(q.dx - q0.dx, q.dz - q0.dz) || 1;
      route.coast = { t0: a, p0, ux: (q.dx - q0.dx) / n, uz: (q.dz - q0.dz) / n, v: route.speed, T };
    }
  }
  if (fired.result.armour?.tank) tankState = fired.result.armour.tank.state;   // damage counts from the moment of the hit, not when the shell is seen to land
  if (replay) {   // a replay cuts between close-up angles on the gun as it fires, then rides the shell, then circles the target
    viewBeforeShell = 'crew'; { const keep = replayCam; stopCuts(); replayCam = keep; } replayCuts = { after: null };
    const M = gun.muzzle().clone(), Bk = gun.breechFace().clone(), fwd = M.clone().sub(Bk).normalize(), right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(),
      up = new THREE.Vector3(0, 1, 0);
    const at = (v, ...k) => { const o = v.clone(); for (const [d, m] of k) o.addScaledVector(d, m); o.y = Math.max(0.4, o.y); return o; };
    const cut = (p, a, f) => { cams.lookFrom(p, a, f); document.body.dataset.view = 'fire'; panel.setView('fire'); engine.kick(); };
    if (replayCam) replayCam.t0 = performance.now();
    const d = roundId === 'apds' ? 3400 : 2600;   /* the sabot petals peel away over the first few metres: stay on the gun for them */ // the whole gun fires in slow motion from the side-on view the replay opened on; then the camera follows the shell
    cutTimers = [setTimeout(() => {
      if (!inReplay) return; const after = replayCuts?.after; replayCuts = null;
      replayPhase = 'flight'; if (fx.flying) applyView('shell'); else after?.();
    }, d)];
  } else if (followShell) { if (cams.view !== 'shell') viewBeforeShell = cams.view; applyView('shell'); }   // a replay always rides the shell   // ride the shell; it returns when the shell stops
  {
    const M = gun.muzzle(), h = heard(M), back = gun.breechFace(), ax = _hr.set(M.x - back.x, M.y - back.y, M.z - back.z).normalize(), cos = h.dist > 0.1 ? -_hv.dot(ax) / h.dist : -1,
      far = h.dist > 60;
    blast.bang({ power: roundId === 'apcbc' ? 1.08 : 1, ears: level !== 'recruit', dist: h.dist, pan: h.pan, cos, delay: far ? Math.min(2.5, h.dist / 343) : 0 }); gunHeardAt = far ? 1 : 0;
    blast.expect(lastKind, { mm: hitMm, soft: GROUND_SOFT }); }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(level === 'recruit' ? 25 : 45);   // a thump in the hand where the browser allows it
  recoilAnim(rc);
  { const e = toRad(aimNow.elev), t = toRad(aimNow.trav), c = Math.cos(e);
    muzzleFx.fire(gun.muzzle(), new THREE.Vector3(Math.sin(t) * c, Math.sin(e), -Math.cos(t) * c), { sight: cams.view === 'sight' ? { pos: camera.position.clone(),
      dir: camera.getWorldDirection(new THREE.Vector3()) } : null, power: roundId === 'apcbc' ? 1.1 : 1, sabot: roundId === 'apds', replay: inReplay, smoke: inReplay ? 2 : 1, wind: (() => {
      const w = weather.windMph * 0.44704, a = toRadDeg(weather.windDeg);
      return { x: w * Math.sin(a), z: -w * Math.cos(a) };
    })() });
  }
  if (!reduceMotion) camFx.t = camFx.z = 0;
  camFx.k = inReplay ? 2.2 : 1;
  camFx.p.copy(gun.muzzle());
  camFx.d.set(Math.sin(toRad(aimNow.trav)), Math.sin(toRad(aimNow.elev)), -Math.cos(toRad(aimNow.trav)));
  engine.kick();
}
const st0 = () => drill.state;
// what the gun crew reports for each step of the drill that goes well (a problem is reported by its own event, after this)
const STEP_SAYS = {
  chooseRound: (st) => `${ROUNDS[st.selected]?.label ?? 'Round'} selected.`,
  openBreech: () => 'Breech open.',
  closeBreech: () => 'Breech closed.',
  load: (st) => (st.chamber?.home ? 'Round loaded.' : 'Round loaded, but not home.'),
  ram: () => 'Rammed home.',
  unload: () => 'Round taken out.',
  recock: () => 'Gun recocked.',
};
function runStep(id, args = {}) {
  const now = performance.now() / 1000;
  if (now < busyUntil) { say('Wait: the gun is still moving.', true); return false; }
  const hadCase = drill.state.chamber?.kind === 'case', before = drill.state.chamber;
  if (id === 'load') args = { ...args, stickScale: LEVELS[level].failScale };   // a round can stick short: more often at the harder levels
  const res = drill.do(id, args, now);
  if (!res.ok) { for (const ev of res.events) handle(ev); say(res.reason.charAt(0).toUpperCase() + res.reason.slice(1) + '.', true); if (res.events.length) refresh(); return false; }
  if (id === 'chooseRound') { tutorCtx.chosen = true; coach(); }
  // choosing a round does not tie up the gun
  say(STEP_SAYS[id]?.(st0()) ?? '');
  if (id !== 'chooseRound') {
    busyUntil = now + res.duration;
    panel.setBusy(true);
    clearTimeout(busyTimer);
    busyTimer = setTimeout(() => panel.setBusy(false), res.duration * 1000 + 30);
  }
  blast.foley(id, res.duration, { pan: 0.6 * heard(gun.breechFace()).pan, eject: id === 'openBreech' && (hadCase || res.events.some((e) => e.type === 'caseEjected')) });
  const st = drill.state;
  if (id === 'openBreech') {
    moveBreech(1, res.duration);
    if (before && before.kind === 'case') ejectCase(res.duration * 920 / slowK());   // the case is flung out once the block is down, clear of it
    if (hadCase || res.events.some((e) => e.type === 'caseEjected')) {   // opened on a fired case: the gas that is left curls out
      const b = gun.breechFace(), m = gun.muzzle(), back = new THREE.Vector3().subVectors(b, m).normalize();
      muzzleFx.breechSmoke(b, back, { amount: 1 }); engine.kick();
    }
  }
  else if (id === 'closeBreech') moveBreech(0, res.duration);
  else if (id === 'ram') { moveBreech(0, res.duration); cartAnim('ram', res.duration * 0.6, { live: true, home: false }); }
  else if (id === 'load') {
    cartAnim('load', res.duration * (st.chamber?.home ? 0.6 : 1), { live: true, home: !!st.chamber?.home });
    if (st.breech === 'closed') { const to = setTimeout(() => moveBreech(0, res.duration * 0.4), res.duration * 600); void to; }   // a round fully home: the block rises once it is in
  }
  else if (id === 'unload') cartAnim('unload', res.duration, { live: before?.kind !== 'case', home: !!before?.home });
  for (const ev of res.events) handle(ev);
  refresh();
  return true;
}

fx.setSpin((gunSI.rifling?.twistCalibresPerTurn ?? 0) > 0 ? 180 : 0);   // a rifled barrel spins the shell
const cams = createCameras({ camera, gun, gunData: gunSI, round: ROUNDS.ap, trunnion, engine: { invalidate: () => engine.invalidate() }, shellPose: (a, b) => fx.pose(a, b, inReplay),
  shellClose: () => inReplay, groundAt: (x, z) => terrain.groundAt(x, z) });
let followShell = prefs.follow === true, viewBeforeShell = 'crew';
// the view button shows what it will switch to: crosshairs for the sight, a small gun for the crew view, a small tank for the target view
const SNAP_ICONS = {
  sight: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  crew: '<circle cx="8" cy="16" r="4"/><circle cx="8" cy="16" r="1" fill="currentColor"/><path d="M8 12V9h5l8-3M4 18l-3 3M12 16l4 5"/>',
  impact: '<path d="M3 16h18l-2 4H5zM6 16v-4h9l1 4M9 12V9h4v3M13 10.5h8"/><path d="M5 18h14" stroke-dasharray="1 2"/>',
};
const SNAP_NAMES = { sight: 'the sight', crew: 'the crew view', impact: 'the target view' };
function snapIcon(cur) {
  const order = ['crew', 'sight', 'impact'], i = order.indexOf(cur), next = order[(i + 1) % order.length], b = $('snap');
  if (!b) return;
  b.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${SNAP_ICONS[next]}</svg>`;
  b.setAttribute('aria-label', 'Switch to ' + SNAP_NAMES[next]); b.title = 'Switch to ' + SNAP_NAMES[next];
}
function applyView(n, force = false, dur = 0) {
  cams.setView(n, false, force, dur);
  if (cams.view !== 'shell' && cams.view !== 'fire') savePref('view', cams.view);
  const v = cams.view;
  panel.setView(v);
  document.body.dataset.view = v;
  snapIcon(v);
  coach();
  engine.kick();
}
let pendingRestart = null;   // set when a new build is downloaded and waiting
const UPDATE_TEXT = 'Restarting to Pick up App Update';
const applyUpdate = () => {
  try { sessionStorage.removeItem('ord-started'); sessionStorage.setItem('ord-updating', '1'); } catch { /* ignore */ }
  { let ld = document.getElementById('loading');   // the reload screen says why it is reloading, now and again when the new page starts
    if (!ld) {
      ld = document.createElement('div');
      ld.id = 'loading';
      ld.setAttribute('role', 'status');
      ld.innerHTML = '<div class="ld-box"><div class="ld-title">ORDNANCE</div><div class="ld-bar"><i></i></div><div class="ld-txt"></div></div>';
      document.body.appendChild(ld);
    }
    ld.classList.remove('done'); const t = ld.querySelector('.ld-txt'); if (t) t.textContent = UPDATE_TEXT + '…'; const bi = ld.querySelector('.ld-bar i'); if (bi) bi.style.width = '100%'; }
  pendingRestart();
};   // a new version starts again from the main menu
const menuUp = () => { const m = $('menu'); return !!m && !m.hidden; };
// on the main menu nothing is at stake, so a waiting update is applied at once (also when the app comes back to the front); in a game the bar offers it
document.addEventListener('visibilitychange', () => { if (!document.hidden && pendingRestart && menuUp()) applyUpdate(); });
// a new version starts again from the main menu
const updates = setupUpdates({ loaded, onReady: (restart) => {
  pendingRestart = restart;
  if (menuUp()) { applyUpdate(); return; }
  const bar = $('update-bar');
  bar.hidden = false;
  $('update-go').onclick = applyUpdate;
  $('update-later').onclick = () => { bar.hidden = true; }; } });
const firedRounds = (() => { try { const a = JSON.parse(localStorage.getItem('ord-fired') || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } })();   // rounds this player has fired: the NEW mark goes
function noteFired(id) {
  if (firedRounds.includes(id)) return;
  firedRounds.push(id);
  try { localStorage.setItem('ord-fired', JSON.stringify(firedRounds)); } catch { /* ignore */ }
  panel.clearFresh(id);
}
const panel = buildPanel($('controls'), {
  settingsRoot: $('settings-body'),
  onSightNudge: (axis, d) => layGun(axis === 'elev' ? { ...aimNow, elev: aimNow.elev + d } : { ...aimNow, trav: aimNow.trav + d }, false),
  onSightZoom: (f) => cams.zoom(f),
  onShotLog: () => { $('settings').hidden = true; openShotLog(scn.id); },
  onGunDate: () => { try { sessionStorage.removeItem('ord-started'); } catch { /* ignore */ } location.reload(); },
  year: gunYear,
  onTrace: (on) => { fx.setTrace(on); savePref('trace', on); say('Trace: ' + (on ? 'on' : 'off')); engine.invalidate(); }, trace: prefs.trace === true, follow: followShell,
  levels: Object.entries(LEVELS).map(([id, l]) => ({ id, label: l.label, note: l.note })), level,
  onLevel: (id) => { setLevel(id); refresh(); },
  sound: soundOn, onSound: (on) => {
    blast.setEnabled(on);
    try { localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), sound: on })); } catch { /* ignore */ }
  },
  rounds: Object.entries(ROUNDS).filter(([id]) => !(scn.mission && scn.years[0] === 1943 && id === 'apds') && !(scn.tutorial && id !== 'ap')).map(([id, r]) => ({ id, label: r.label, from: r.from })),   // Sicily (1943) has HE but not yet the APDS round
  fresh: Object.entries(ROUNDS).filter(([id, r]) => (r.from ?? 0) > 1942 && !firedRounds.includes(id)).map(([id]) => id),
  onStep: runStep,
  onAim: (a) => layGun(a),
  onView: (n) => { applyView(n); },

  onFollow: (on) => { followShell = on; savePref('follow', on); say('Follow shell: ' + (on ? 'on' : 'off')); },
  report: reportOn, onReport: (on) => {
    reportShown = on;
    if (!on) hideReport();
    try { localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), report: on })); } catch { /* ignore */ }
  },
  onFire: () => runStep('fire'),
});
popSound(panzer3d);
cams.onSightZoom = (k) => panel.setSightZoom(k); panel.setSightZoom(cams.sightZoom);

panel.setView('crew');

let lastShake = 0;
const focus = new THREE.Vector3(0, 1, -40), fwd = new THREE.Vector3(), toGun = new THREE.Vector3();
// the start menu's still shot, held exactly: whatever else touches the camera while the menu is up is undone just before each draw
let menuPose = null; window.__menuFixes = 0;
const holdMenuPose = () => {
  if (!menuPose || !cams.menuLock) return;
  if (camera.position.distanceToSquared(menuPose.p) > 1e-3 || camera.quaternion.angleTo(menuPose.q) > 1e-3 || camera.fov !== menuPose.fov) {
    window.__menuFixes++;
    camera.position.copy(menuPose.p);
    camera.quaternion.copy(menuPose.q);
    if (camera.fov !== menuPose.fov) {
      camera.fov = menuPose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
};
const hooks = {
  beforeRender() {
    holdMenuPose();
    // a nearer clipping plane only where something is close to the lens: the depth buffer then keeps the far hills and ridges apart (at 0.3 m they flicker and tear at 8 km)
    const nn = ['impact', 'shell', 'menu'].includes(cams.view) || cams.closeToGun ? 0.3 : 1; if (camera.near !== nn) { camera.near = nn; camera.updateProjectionMatrix(); }
  },
  update(dtMs) {
    const now = performance.now();
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i], k = Math.min(1, (now - a.t0) / a.dur);
      a.fn(k);
      if (k >= 1) { anims.splice(i, 1); a.done?.(); }
    }
    const late = drill.tick(now / 1000);
    if (late.length) { late.forEach(handle); refresh(); }
    const camMoving = cams.update();
    // depth of field: keep the gun sharp when it is in front of the camera, the far range in the sight, else 60 m ahead
    camera.updateMatrixWorld();
    camera.getWorldDirection(fwd);
    toGun.set(trunnion.x, trunnion.y, trunnion.z).sub(camera.position);
    if (cams.focusTarget) focus.copy(cams.focusTarget);
    else if (cams.view === 'sight') {
      if (tankNow && panzer3d.center) focus.copy(panzer3d.center); else focus.copy(camera.position).addScaledVector(fwd, 1500);
    }   /* a telescope stays focused on the target (or far off): it must not follow the shell, and the target is never left soft in the haze */
    else if (toGun.length() < 25 && (cams.view === 'menu' || toGun.normalize().dot(fwd) > 0.6)) focus.set(trunnion.x, trunnion.y, trunnion.z);
    else focus.copy(camera.position).addScaledVector(fwd, 60);
    if (replayCam && replayCam.t0) {   // the opening side view eases in on the barrel and the breech
      if (!inReplay || replayPhase !== 'fire' || cams.view !== 'fire') replayCam = null;
      else {
        const k0 = Math.min(1, (performance.now() - replayCam.t0) / 2600), c = replayCam, M = gun.muzzle(), Bk = gun.breechFace();
        const aim = new THREE.Vector3().lerpVectors(c.mid, M.clone().add(Bk).multiplyScalar(0.5), k0), d = c.dist * (1 - 0.1 * k0);   // follows the gun as it recoils, easing slowly in
        cams.lookFrom(aim.clone().addScaledVector(c.right, d).setY(c.y), aim, c.fov);
      }
    }
    if (inReplay && (replayPhase === 'fire' || replayPhase === 'flight') && fx.flying && fx.duration > 0) {
      if (!pacer || pacerTof !== fx.duration) { pacer = makePacer(fx.duration, 6); pacerTof = fx.duration; }
      flightK = pacer.k(fx.duration - fx.remaining);
    }
    fx.setHideNear(cams.view === 'sight' ? 250 : 0);
    const sdt = dtMs * slowK();
    const held = worldHeld(); if (!held) wclock += sdt / 1000;
    saveSlot();
    let moving = false;
    engine.overlays = slots.map((S) => S.mover.userData.skull);
    slots.forEach((S, i) => {   // every target: its wreck effects, whether it is moving, and where it has got to
      {
        const sk = S.mover.userData.skull, on = slots.length > 1 && S.met && !shellUp && !inReplay && !!S.targetSpec;
        {
          const sc = S.mover.userData.scorch, burnt = S.met && !shellUp && !inReplay && !!S.targetSpec;
          if (sc.visible !== burnt) sc.visible = burnt;
          if (burnt) { const c = S.panzer3d.center; sc.position.set(c.x, terrain.groundAt(c.x + S.mover.position.x, c.z + S.mover.position.z) - S.mover.position.y + 0.05, c.z); }
        }
        if (sk.visible !== on) sk.visible = on;
        if (on) {
          const c = S.panzer3d.center;
          sk.position.set(c.x, c.y + 1.6, c.z);
          sk.getWorldPosition(_skW);
          const dist = camera.position.distanceTo(_skW), sz = 1.2 + 0.006 * dist;
          sk.position.set(c.x, c.y + 1.8 + sz * 0.6, c.z); sk.getWorldPosition(_skW);   // lifted by its own full size (not last frame's pulled-in scale), so its foot is above the roof
          sk.scale.set(sz, sz, 1); } }   // above the hull, sized with its distance, so it never covers the vehicle   // a downed vehicle among others is marked with a skull, seen through the sight too
      const R = S.route; S.panzer3d.debrisRate = inReplay && replayPhase === 'final' ? 6 : 1;
      if (ch && scn.hold && R.speed > 0 && !S.met && !breached && !finished && !R.coast && !R.frozen && S.targetSpec && (S.targetSpec.rangeYd * 0.9144 + offAtR(R, wclock).dx) < HOLD_LINE_M) {
        breached = true;
        coach();
      }
      if (!held && R.speed > 0 && R.frozen == null && !(R.coast && wclock > R.coast.t0 + R.coast.T)) moving = true;
      if (R.speed > 0) {
        const o = offAtR(R, wclock), px = S._lx ?? 0, pz = S._lz ?? 0;
        {
          const sp = S.targetSpec, dl = Number.isFinite(o.yaw) && sp ? -(o.yaw - (sp.yawDeg || 0)) * Math.PI / 180 : 0, cs = Math.cos(dl), sn = Math.sin(dl), Px = sp?.zM || 0, Pz = sp
            ? -sp.rangeYd * 0.9144 : 0;   /* it steers: the model turns about its own middle, and the armour is rebuilt at that heading for each shot */
          // render x is across (ballistic z), render -z is downrange (ballistic x)
          S.mover.rotation.y = dl;
          S.mover.position.set(o.dz + Px - (Px * cs + Pz * sn), 0, -o.dx + Pz - (-Px * sn + Pz * cs));
        }
        const ddx = o.dz - px, ddz = -o.dx - pz;
        S._lx = o.dz;
        S._lz = -o.dx;   /* the cameras follow the vehicle itself, not the pivot of its turn */
        if (i === cur && (ddx || ddz) && Math.hypot(ddx, ddz) < 2.5) cams.followTarget(new THREE.Vector3(ddx, 0, ddz));
        {
          const sp = Math.hypot(ddx, ddz);
          if (sp > 1e-4 && sp < 2.5 && dtMs > 0 && !(R.coast && wclock > R.coast.t0 + R.coast.T) && !R.frozen) {
            _trailV.copy(S.panzer3d.center);
            S.panzer3d.group.localToWorld(_trailV);
            trail.emit(_trailV.x - ddx / sp * 3.4, _trailV.z - ddz / sp * 3.4, sp / (dtMs / 1000), dtMs / 1000);
          }
        }
      }   /* dust behind a moving vehicle; the cameras that show the target move with it */
    });
    shimmerUpdate();
    blockDust([...slots.map((S) => S.targetSpec && S.mover.visible ? S.panzer3d.footprint() : null).filter(Boolean).slice(0, 5),
      { x: trunnion.x, z: trunnion.z, fx: 0, fz: -1, l: 1.2, w: 0.95, h: 1.1 }]);
    blowDust(dtMs, reduceMotion ? 0 : weather.windMph, weather.windDeg, scn.look === 'overcast');
    const blast = muzzleFx.update(sdt, cams.view === 'sight' ? SIGHT_SMOKE : 1) | camFxUpdate(sdt, dtMs) | trail.update(dtMs);
    if (!reduceMotion && (blast || muzzleFx.shake.x !== lastShake)) { cams.setShake(muzzleFx.shake.x, muzzleFx.shake.y, muzzleFx.shake.rot); lastShake = muzzleFx.shake.x; }
    fx.setFov(camera.fov); if (fx.flying) { const left = Math.min(1, Math.max(0, fx.remaining / Math.max(0.1, fx.duration))), prog = 1 - left;   // a replay from beside the target: the shell is heard coming in, a rush that swells to the crack (the shell camera hears it all the way; the gun hears none of it)
      gunSound.flightLevel(cams.view === 'shell' ? (inReplay ? 0.55 : 1) : inReplay && (cams.view === 'impact' || cams.view === 'fire') ? 0.2 + 0.8 * prog * prog : 0, 1 - 0.22 * prog); }   // a supersonic shell outruns its sound and loses about a fifth of its speed on the way
    // all always update: no short-circuit
    const shellDt = inReplay && (replayPhase === 'fire' || replayPhase === 'flight') && fx.flying ? dtMs * flightK : sdt, flying = fx.update(shellDt, camera.position) | slots.reduce(
      (f, S) => f | S.panzer3d.update(sdt) | (S.lurch.active ? (S.lurch.update(sdt), lurchApplyTo(S), 1) : 0), 0);
    if (inReplay && cams.view === 'shell') cams.update();   // the close shell camera must be placed after the shell has moved this frame, or it trails behind
    engine.ambient = SAND_BLOWS && !reduceMotion && !menuUp() && GROUND.str.value > 0;   // the sand keeps moving when nothing else does: drawn at a slower pace, and not at all on the two lightest settings
    return moving || blast || flying || anims.length > 0 || camMoving || drill.state.pending !== null;
  },
  focusPoint: focus,
  layoutCamera(W, H) { camera.aspect = W / H; cams.resize(W, H); },
};
// camera response to a shot: exposure dips after the flash and recovers, a brief radial smear, and heat shimmer over the muzzle
const SAND_BLOWS = DETAIL > 1 && num('dust', 1) > 0 && env.ground?.texture !== 'grass';
const SIGHT_SMOKE = 0.25;   // the gun's own smoke is thinned through the sight, so the target can still be made out
const camFx = { t: -1, z: 0, k: 1, p: new THREE.Vector3(), d: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };
function camFxUpdate(dtMs, realMs) {
  const u = engine.lens.uniforms;
  if (camFx.t < 0) return false;
  camFx.t += Math.min(0.05, dtMs / 1000); camFx.z += Math.min(0.05, realMs / 1000); const t = camFx.t, z = camFx.z;   // the smear is the camera's own jolt: it runs in real time, or a slow-motion replay would hold it and draw the shell several times over
  if (t > 4 * camFx.k) { camFx.t = -1; u.uExpo.value = 1; u.uZoom.value = 0; u.uHeatR.value = 0; return true; }
  u.uExpo.value = 1 - 0.28 * Math.exp(-t * 2.2) * Math.min(1, t * 40);
  u.uZoom.value = (cams.view === 'sight' ? 0.5 : 1) * Math.exp(-z * 10) * Math.min(1, z * 40);
  camFx.a.copy(camFx.p).project(camera); camFx.b.copy(camFx.p).addScaledVector(camFx.d, 3 * camFx.k).project(camera);
  u.uHeat0.value.set(camFx.a.x * 0.5 + 0.5, camFx.a.y * 0.5 + 0.5, camFx.b.x * 0.5 + 0.5, camFx.b.y * 0.5 + 0.5); u.uHeat1.value.copy(u.uHeat0.value);
  u.uHeatR.value = camFx.a.z < 1 ? 0.05 * camFx.k * Math.exp(-t * 0.9 / camFx.k) * Math.min(1, t * 6) * (1 + 0.9 * Math.exp(-t * 4)) : 0;   // strongest as the shell leaves the barrel   // a replay lingers on the hot barrel: a wider, longer shimmer
  return true;
}
// ambient heat shimmer: above about 24 C the ground bends the light near the horizon. It follows the camera's horizon and the air temperature; it moves only while the scene is already drawing, so it costs no battery of its own
const horizonV = new THREE.Vector3();
function shimmerUpdate() {
  const u = engine.lens.uniforms, s = qualityName() === 'saver' || reduceMotion || menuUp() || cams.view === 'menu' ? 0 : Math.max(0, Math.min(1, (weather.tempC - 24) / 14)) * (cams.view === 'sight'
    ? 1.4 : 1);
  u.uShim.value = s; if (!s) return;
  camera.getWorldDirection(horizonV); horizonV.y = 0; if (horizonV.lengthSq() < 1e-6) horizonV.set(0, 0, -1); horizonV.normalize().multiplyScalar(4000).add(camera.position).setY(0);
  u.uHorizon.value = horizonV.project(camera).y * 0.5 + 0.5; u.uTime.value = performance.now() / 1000;
}
let engine;
engine = createEngine({ renderer, scene, camera, lights, hooks, wait: true });   // it starts when everything is ready, at the end of this file
const warmup = createWarmup({ scene, renderer, camera, engine });
// the recoiling barrel and breech are the moving part the smoothing pass must not smear (box in the part's own frame)
const setGunMover = (on) => engine.setMovers(on ? [gun.recoiling] : [], on ? { centre: new THREE.Vector3(0, 0, gun.breechBack - gun.barrelLength / 2),
  half: new THREE.Vector3(0.45, 0.45, gun.barrelLength / 2 + 0.3) } : null);
setGunMover(true);
cams.setView('crew', true);

// ---- HUD placement
const card = $('card');
// the shot report is a pop up: it opens when the shell lands and closes with its button, Escape, or the next shot
const KEEP = ['range', 'effect', 'tank'], KEEP_PLATE = ['range', 'plate', 'wall'];   // the short report; More shows the rest. A bare plate or wall has no effect or tank row, so its verdict stands in
const fitReport = () => {
  const more = card.classList.contains('more'), name = (tr) => tr.cells[0].textContent.trim().toLowerCase(), all = [...$('numbers').rows];
  const keep = all.some((tr) => name(tr) === 'tank') ? KEEP : KEEP_PLATE;
  for (const tr of all) tr.hidden = !more && !keep.includes(name(tr));
};
new MutationObserver(fitReport).observe($('numbers'), { childList: true });
const setMore = (on) => {
  card.classList.toggle('more', on);
  if (on) clearTimeout(toastTimer); else toastStart();
  $('card-more').textContent = on ? 'Less' : 'More';
  $('card-more').setAttribute('aria-expanded', String(on));
  fitReport();
  engine.invalidate();
};
$('card-more').addEventListener('click', () => setMore(!card.classList.contains('more')));
// the report is a toast: it slides down from the top after a shot, waits 2 seconds (touching or hovering over it, or opening More, keeps it), then slides back up
let toastTimer = 0, toastHeld = false, toastHide = 0;
const toastStart = () => { clearTimeout(toastTimer); if (!card.hidden && !toastHeld && !card.classList.contains('more')) toastTimer = setTimeout(hideReport, 2000); };
card.addEventListener('pointerenter', () => { toastHeld = true; clearTimeout(toastTimer); }); card.addEventListener('pointerleave', () => { toastHeld = false; toastStart(); });
card.addEventListener('pointerdown', () => { toastHeld = true; clearTimeout(toastTimer); });
// a picture of the target as it stands now (damage, fire and its number), taken from a three-quarter view with the camera moved for one draw and put back
const thumbSize = new THREE.Vector3(), thumbC = new THREE.Vector3(), thumbSave = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
function targetThumb() {
  const cv = $('tgt-thumb'), nm = $('tgt-name'); cv.hidden = true; nm.hidden = true;
  // the model, as a line of its own
  {
    const sp = slots[cur]?.targetSpec;
    if (sp && sp.kind !== 'none') { nm.textContent = 'Target: ' + describe(sp, weather, metric).target.split(', ')[0] + (sp.mark ? ` (no. ${sp.mark})` : ''); nm.hidden = false; }
  }
  try {
    const S = slots[cur]; if (!S || !S.mover || !S.mover.visible || !S.targetSpec || !['panzer', 'truck', 'halftrack'].includes(S.targetSpec.kind)) return;
    S.panzer3d.group.updateWorldMatrix(true, false); thumbC.copy(S.panzer3d.center); S.panzer3d.group.localToWorld(thumbC); thumbC.y += 1.1;
    // the model's place on the range: its own centre, carried by the shove and the slide of its group
    const size = thumbSize.set(S.targetSpec.kind === 'panzer' ? 7.2 : 6.4, 3, 7.2);   // the vehicle's own length and height: the mover's box takes in the ruts and scorch marks too
    const fov0 = camera.fov, near0 = camera.near, far0 = camera.far; thumbSave.p.copy(camera.position); thumbSave.q.copy(camera.quaternion);
    camera.fov = 28; camera.updateProjectionMatrix();
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(28) / 2) * camera.aspect), d = Math.max(size.x, size.z) * 0.58 / Math.tan(hfov / 2) + size.y * 0.5;
    camera.position.set(thumbC.x + d * 0.5, thumbC.y + d * 0.18 + 0.3, thumbC.z + d * 0.82); camera.lookAt(thumbC.x, thumbC.y - size.y * 0.3, thumbC.z); camera.updateMatrixWorld();
    engine.renderWorld();
    const src = renderer.domElement, sw = src.width, sh = Math.min(src.height, Math.round(sw * 9 / 16)), sy = Math.round((src.height - sh) / 2);
    cv.getContext('2d').drawImage(src, 0, sy, sw, sh, 0, 0, cv.width, cv.height); cv.hidden = false;
    camera.fov = fov0;
    camera.near = near0;
    camera.far = far0;
    camera.updateProjectionMatrix();
    camera.position.copy(thumbSave.p);
    camera.quaternion.copy(thumbSave.q);
    camera.updateMatrixWorld();
    cams.redraw();
    engine.invalidate();
  } catch (err) { cv.hidden = true; window.__thumbErr = String(err); }
}
window.__thumb = () => { targetThumb(); const cv = $('tgt-thumb'); return cv.hidden ? '' : cv.toDataURL('image/png'); };
const showReport = () => {
  targetThumb();
  $('card-tip').hidden = true;
  document.querySelectorAll('#card .tut-hi').forEach((e) => e.classList.remove('tut-hi'));
  clearTimeout(toastHide);
  setMore(false);
  $('card-replay').hidden = inReplay || !lastRec;
  toastHeld = false;
  card.classList.remove('in');
  card.hidden = false;
  coach();
  void card.offsetWidth;
  card.classList.add('in');
  toastStart();
  engine.invalidate();
};
function hideReport() {
  clearTimeout(toastTimer);
  if (card.hidden) return;
  card.classList.remove('in');
  clearTimeout(toastHide);
  toastHide = setTimeout(() => { card.hidden = true; coach(); engine.invalidate(); setTimeout(tryGameOver, 400); }, reduceMotion ? 0 : 350);
  engine.invalidate();
}
$('card-replay').addEventListener('click', () => { if (lastRec) { hideReport(); replayShot(lastRec); } });
$('card-close').addEventListener('click', hideReport);
addEventListener('keydown', (e) => { if (e.key === 'Escape') hideReport(); });
function placeCard() {
  document.body.dataset.mode = layout(innerWidth, innerHeight).mode;
}

// the camera and ammo buttons sit at the bottom right, just above the control bar wherever its top edge is
{
  const ctl = $('controls'), setH = () => document.documentElement.style.setProperty('--ctl-h', Math.max(0, Math.round(innerHeight - ctl.getBoundingClientRect().top)) + 'px');
  new ResizeObserver(setH).observe(ctl);
  addEventListener('resize', setH);
  setH();
  setTimeout(setH, 0);
}

// ui/pointers.js
const { screenOf } = createPointers({ canvas, camera, cams, engine, gun, gunSI, drill, layGun, moveBreech, setBreech, runStep, placeCard, get aimNow() { return aimNow; },
  get inReplay() { return inReplay; } });
// ---- test hooks
window.__ordDebug = () => engine.debug();
window.__ordStep = (n) => { engine.step(n); };
window.__ordView = (pos, tgt) => { camera.position.set(...pos); camera.lookAt(...tgt); dome.position.copy(camera.position); engine.invalidate(); };
window.__ordDrill = () => drill.state;
window.__ordScreenOf = (name) => screenOf(gun.parts[name]);   // pixel position of a gun part, for gesture tests
window.__ordAim = () => ({ ...aimNow });
window.__lay = (e, t = 0) => layGun({ elev: e, trav: t }, false);
// Serve one round through the whole drill with no waiting, then fire it. Returns true if it fired.
window.__ordFire = (elevMin = 0, travMin = 0, roundId = 'ap') => {
  layGun({ elev: elevMin, trav: travMin }, false);
  const go = (id, a) => { busyUntil = 0; return runStep(id, a); };
  if (drill.state.chamber && drill.state.breech === 'closed') go('openBreech');
  if (drill.state.breech === 'closed') go('openBreech');
  if (drill.state.chamber) go('unload');
  go('chooseRound', { round: roundId }); go('load');
  return go('fire');
};

dome.position.copy(camera.position);
placeCard();
engine.resize(innerWidth, innerHeight);
refresh();
{
  const v = document.getElementById('version');
  if (v) { const base = `v${BUILD.version} · build ${BUILD.build} · ${BUILD.time.replace('T', ' ').replace(/:\d\dZ$/, ' UTC')}`; let last = ''; v.textContent = base;
    engine.onLoad = (l) => { const t = l ? `${base}\nCPU ${Math.round(l.pct)}% · ${Math.round(l.fps)} fps` : `${base}\nCPU idle`; if (t !== last) { last = t; v.textContent = t; } }; } }   // the load of the page's own frame work, shown beside the build
const sharedShot = /^#s=/.test(location.hash) ? decodeLink(location.hash) : null;   // a share link: skip the start menu and replay the shot
if (new URLSearchParams(location.search).get('menu') !== '0' && !sessionStorage.getItem('ord-started') && !sharedShot) {   // the start menu: scenario, difficulty, gun; scenario and gun apply on a reload
  const menu = $('menu');
  buildMenu($('mn-box'), {
    editable: new URLSearchParams(location.search).get('setup') === '1',
    openCampaign: (() => { try { const v = sessionStorage.getItem('ord-opencamp') || ''; sessionStorage.removeItem('ord-opencamp'); return v; } catch { return ''; } })(),
    campaigns: CAMPAIGNS.map((k, ki) => ({ k, ki })).filter(({ k }) => k.ready !== false).map(({ k, ki }) => ({ id: k.id, title: k.title, blurb: k.blurb, new: k.new, news: k.news, year: k.year,
      open: campaignOpen(ki, best), done: doneCount(k, best), total: k.missions.length, status: campaignOpen(ki, best) ? '' : 'Locked: finish 3 missions in the one before.',
      missions: k.missions.map((m, i) => ({ id: m.id, n: i + 1, title: m.title, place: m.place, brief: m.brief, open: missionOpen(k, i, best), star: starText(best[m.id] || 0) })) })),
    scenarios: SCENARIOS.map((s) => ({ ...s, star: s.challenge ? starText(best[s.id] || 0) : (best[s.id] ? '★' : '☆') })), guns: GUNS,
      levels: Object.entries(LEVELS).map(([id, l]) => ({ id, label: l.label, note: l.note })),
    onLog: () => openShotLog(), onHelp: () => { $('help').hidden = false; engine.invalidate(); },
    onExport: () => {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([exportData(localStorage)], { type: 'application/json' }));
        a.download = 'ordnance-save.json';
        a.style.display = 'none';
        document.body.append(a);
        a.click();
        setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 2000);
        return 'Saved data exported.';
      } catch {
        return 'Could not export the saved data.';
      }
    },
    onReset: async () => {   // everything the game keeps here: saved data, the stored copy of the game and its service worker
      try { localStorage.clear(); sessionStorage.clear(); } catch { /* ignore */ }
      try { if (self.caches) for (const k of await caches.keys()) await caches.delete(k); } catch { /* ignore */ }
      try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* ignore */ }
      location.replace(location.pathname);
    },
    onImport: async (text) => {
      const r = parseBackup(text);
      if (!r.ok) return r.error;
      try { applyBackup(localStorage, r.data); } catch { return 'Could not store the imported data.'; }
      setTimeout(() => location.reload(), 900);
      return `Imported${r.shots ? ' (' + r.shots + ' shots)' : ''}. Reloading…`;
    },
    choice: (() => { const c = { ...menuChoices(prefs, LEVELS), metric, quality: qualityName() }; return prefs.scenario ? c : { ...c, scenario: 'tutorial' }; })(),   // a first visit starts on the tutorial
    setupFor: (id) => {
      const sc = scenarioById(id), fixed = !!(sc.challenge || sc.tutorial), r = !fixed && prefs.setup && prefs.setup.scenario === sc.id ? prefs.setup : {};
      return { fixed, target: targetFor(sc, r.target), weather: weatherFor(sc, r.weather) };
    },
    onStart(c) {
      savePref('scenario', c.scenario);
      savePref('level', c.level);
      savePref('year', c.year);
      setMetric(!!c.metric);
      const qChanged = c.quality !== qualityName();
      if (qChanged) savePref('quality', c.quality);
      const fixed = !!(scenarioById(c.scenario).challenge || scenarioById(c.scenario).tutorial); savePref('setup', fixed ? null : { scenario: c.scenario, target: c.target, weather: c.weather });
      savePref('view', 'crew');   /* every new scenario opens on the crew view */
      try { sessionStorage.setItem('ord-started', '1'); sessionStorage.setItem('ord-intro', '1'); } catch { /* ignore */ }
      if (qChanged || c.year !== gunYear || c.scenario !== scn.id) { const u = new URL(location.href); u.searchParams.delete('year'); u.searchParams.delete('scenario'); location.replace(u); }
      else {
        setLevel(c.level);
        applyView('crew', true);
        if (!fixed) { weather = { ...c.weather }; placePlates({ ...c.target, layout: layoutOf(c.target) }); }
        refresh();
        menu.hidden = true;
        setTimeout(runIntro, 300);
      }
    },
  });
  menu.hidden = false;
  // behind the menu the camera drifts slowly round the gun, cutting between close and wide shots
  if (!reduceMotion && new URLSearchParams(location.search).get('showcase') !== '0') {
    const T = trunnion, V = (x, y, z) => new THREE.Vector3(T.x + x, T.y + y, T.z + z);
    // a slow orbit round the gun: one turn in about two minutes, high enough to look down on it and aimed at its middle
    const at = V(0, 0.1, -0.9), R = 7, H = 0.9, FOV = 34, TURN = 120000;
    setGunMover(false);   // the gun never recoils on the menu: with the camera circling, the smoothing pass would treat the breech and barrel as a moving part and shimmer there
    let live = true, timer = 0, ang0 = 0.35, t0 = performance.now(), last = 0; cams.menuLock = true;
    const tmp = new THREE.Vector3(), aim = new THREE.Vector3();
    const place = () => {   // put the camera on the orbit for the screen as it is now
      const ang = ang0 + (performance.now() - t0) / TURN * Math.PI * 2, fov = FOV;
      tmp.set(at.x + R * Math.cos(ang), at.y + H, at.z + R * Math.sin(ang)); aim.copy(at);
      { const asp = innerWidth / innerHeight; if (asp < 1.1) tmp.sub(at).multiplyScalar(Math.min(2.4, 0.95 / asp)).add(at); }   // a narrow screen: stand back so the whole gun fits
      if (innerHeight > innerWidth * 0.8) {   // the menu card fills the lower part of the screen: frame the gun in the strip above it, centred, and far enough back to fit in it
        const top = Math.max(120, Math.min(innerHeight * 0.7, $('mn-box').firstElementChild?.offsetTop ?? innerHeight * 0.45)), t = Math.tan(fov * Math.PI / 360);
        const need = 3.8 / (top / innerHeight) / (2 * t); if (tmp.distanceTo(at) < need) tmp.sub(at).setLength(need).add(at);   // about 5 m of picture high in the strip, so the gun and its trail fit from any side
        aim.y -= tmp.distanceTo(at) * t * (1 - 0.88 * top / innerHeight - 0.22 * top / innerHeight);   // the gun sits in the lower part of the strip with the horizon and some sky above it
      }
      cams.lookFrom(tmp, aim, fov, 'menu'); camera.updateMatrixWorld(); menuPose = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
    };
    const frame = (now) => {   // about 30 moves a second is smooth at this speed and half the drawing of 60
      timer = 0; if (!live) return;
      if (!document.hidden && now - last > 32) { last = now; place(); engine.invalidate(); }
      timer = requestAnimationFrame(frame);
    };
    place(); timer = requestAnimationFrame(frame);
    new MutationObserver(() => {
      if (menu.hidden && live) { live = false; cams.menuLock = false; cancelAnimationFrame(timer); setGunMover(true); applyView('crew', true); }
    }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
  }
  try { if (sessionStorage.getItem('ord-openlog')) { sessionStorage.removeItem('ord-openlog'); setTimeout(() => openShotLog(), 0); } } catch { /* ignore */ }
}
// ---- the scenario intro: the camera turns round the gun for 1 s, then shows every target at once with a yellow circle round each for 4 s, then pans back to the crew view. No controls show; a tap skips it.
new MutationObserver(() => coach()).observe($('briefing'), { attributes: true, attributeFilter: ['hidden'] });   // the tutorial's steps wait for the welcome message to close
// ui/intro.js
const { runIntro } = createIntro({ $, scn, slots, cams, panel, engine, terrain, trunnion, camera, applyView, reduceMotion, sharedShot, get metric() {
  return metric;
}, get targetSpec() {
  return targetSpec;
}, afterIntro: () => {
  lastCoachKey = '';
  coach();
} });
{
  const dlg = $('shotlog'), body = $('shotlog-body');
  let only = null;
  const draw = () => renderLog(body, { log: shotLog, only, metric, titleOf: (id) => scenarioById(id).title.replace(/\s+[★☆]+$/, ''),
    onReplay: (r) => {
      dlg.hidden = true;
      $('settings').hidden = true;
      const fromMenu = !$('menu').hidden;
      if (fromMenu) { $('menu').hidden = true; try { sessionStorage.setItem('ord-started', '1'); } catch { /* ignore */ } }
      replayShot(r, { wait: fromMenu, fromMenu });
    },
    onShare: (r) => {
      const url = location.origin + location.pathname + '#s=' + encodeLink(r);
      (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => say('Link copied.'), () => { prompt('Copy this link', url); });
    },
    onCsv: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([toCsv(shotLog)], { type: 'text/csv' }));
      a.download = 'ordnance-shots.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    onClear: () => { shotLog = []; try { localStorage.removeItem('ord-log'); } catch { /* ignore */ } draw(); } });
  logChanged = () => { if (!dlg.hidden) draw(); };
  openShotLog = (scnId = null) => { only = scnId; draw(); dlg.hidden = false; engine.invalidate(); };
  $('help-close').addEventListener('click', () => { $('help').hidden = true; engine.invalidate(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $('help').hidden = true; });
  $('shotlog-close').addEventListener('click', () => { dlg.hidden = true; engine.invalidate(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') dlg.hidden = true; });
}
// (updates: ui/update.js asks the service worker for a new build and shows the Restart bar; with no service worker the page just stays as it is)
window.__cases = caseGroup;
window.__engine = engine;
window.__breakAll = () => breakers().reduce((n, f) => n + f(0, 0, 500).length, 0);
window.__checkUpdate = () => updates.check();
window.__setMetric = setMetric;
window.__openLog = () => openShotLog();
window.__plates3d = plates3d;
window.__panzer3d = panzer3d;
window.__fx = fx;
window.__camera = camera;
window.__plates = () => platesNow;
window.__muzzleFx = muzzleFx;
window.__bore = bore;
await ldDownloads(0.6, 0.62, loadTankModels((missionSpecs ?? [targetFor(scn, remembered.target)]).map(typeOf)));   // the Blender tanks and vehicles this range needs; ?codetank shows the ones drawn in code
await ldStage(0.62, 'Placing the targets');
if (missionSpecs) placeTargets(missionSpecs); else { const t = targetFor(scn, remembered.target); placePlates({ ...t, layout: layoutOf(t) }); }
// once the loading screen has gone
try {
  if (sessionStorage.getItem('ord-intro') && !sharedShot && $('menu').hidden) {
    sessionStorage.removeItem('ord-intro');
    startIntro = () => setTimeout(() => { introDue = false; runIntro(); }, 600);
  } else introDue = false;
} catch {
  introDue = false;
}
// test hooks: set the target or weather without the start menu
window.__setTarget = (o) => { const t = { ...targetFor(scn), ...(targetSpec || {}), ...o }; placePlates({ ...t, layout: layoutOf(t) }); };
window.__setWeather = (o) => { Object.assign(weather, o); };
window.__gameOver = (stars = 1) => flagOver(stars); window.__markDone = markDone;   // test hooks for the game over card and the star lock
window.__camView = () => cams.view; window.__cam = camera; window.__mover = mover; window.__route = () => ({ ...route, wclock });
if (prefs.trace === true) fx.setTrace(true);
{ let t = 0; const keep = () => { clearTimeout(t); t = 0; const p = cams.getPose(); if (p) savePref('pose', p); };   // where you left the camera is remembered too
  cams.onChange = () => { clearTimeout(t); t = setTimeout(keep, 250); }; addEventListener('pagehide', () => { if (t) keep(); }); }   // a quick reload or close must not lose it

if (!sharedShot) applyView('crew');   /* the game always opens on the crew view */
if (!sharedShot && prefs.pose) cams.setPose(prefs.pose);   // the camera view and the switches (slow-mo, follow, trace) are remembered
// the life of the place: wind by the weather, the sea where it belongs, guns over the horizon in a mission, and the engines of whatever is moving
if (qualityName() !== 'saver') setInterval(() => {
  if (document.hidden) return; const engines = [];
  if (!menuUp() && !worldHeld()) slots.forEach((S, i) => {
    const r = S.route, k = S.targetSpec?.kind;
    if (['panzer', 'truck', 'halftrack'].includes(k) && r?.speed > 0 && r.frozen == null && !r.coast && !S.met && S.mover.visible) {
      const c = S.panzer3d.center;
      engines.push({ id: i, kind: k, ...heard({ x: c.x + S.mover.position.x, y: c.y, z: c.z + S.mover.position.z }) });
    }
  });
  blast.ambience({ windMph: weather.windMph, sea: env.id === 'beach', guns: !!scn.mission && !menuUp() && !inReplay, engines });
}, 250);
window.__blast = blast;
if (sharedShot) {   // a shared shot: a pop-up with the shot report and a Start replay button first, then the replay (Exit goes to the main menu)
  history.replaceState(null, '', location.pathname + location.search);
  const r = sharedShot, OUT = { perforation: 'Through the armour', ricochet: 'Ricochet', shatter: 'The shell shattered', failure: 'The shell failed', embedded: 'Stuck in the armour',
    ground: 'Hit the ground', burst: 'Burst' };
  const rng = metric ? `${Math.round(r.out.range)} m` : `${Math.round(r.out.range / 0.9144)} yd`, vel = metric ? `${Math.round(r.mv)} m/s` : `${Math.round(r.mv / 0.3048)} ft/s`;
  $('br-title').textContent = 'Shot report'; const body = $('br-body'); body.textContent = '';
  for (const l of [`${r.round.toUpperCase()} from the ${r.year} gun: ${(r.elev / 60).toFixed(2)}° up, ${vel} at the muzzle.`, `Range ${rng}, flight ${r.out.tof.toFixed(2)} s.`,
    `Result: ${OUT[r.out.outcome] ?? r.out.outcome}.`]) {
    const p = document.createElement('p');
    p.textContent = l;
    body.appendChild(p);
  }
  $('brief-x').textContent = 'Start replay'; $('briefing').hidden = false; engine.invalidate();
  $('brief-x').addEventListener('click', () => setTimeout(() => replayShot(sharedShot), 200), { once: true });
}
window.__replay = replayShot; window.__shotLog = () => shotLog;

// the camera button cycles the camera: crew, then sight, then target, then crew again. (The photo is in Settings.)
const VIEW_NAMES = { crew: 'Crew view', sight: 'Sight view', impact: 'Target view' };
$('snap').addEventListener('click', () => {
  const order = ['crew', 'sight', 'impact'], cur = order.indexOf(cams.view), next = order[(cur + 1) % order.length];   // from the shell or fire view, the next is sight
  applyView(next); say(VIEW_NAMES[next]);
});
// the settings dialog: opened by the cog, closed by its button, the cog again, or Escape
{
  const dlg = $('settings'), show = (on) => { dlg.hidden = !on; $('cog').setAttribute('aria-expanded', String(on)); engine.invalidate(); };
  $('cog').addEventListener('click', () => show(dlg.hidden));
  $('settings-close').addEventListener('click', () => show(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
}

// A fixed screen on a phone: no pinch zoom, no double-tap zoom, no page scroll (Safari ignores the viewport lock).
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest?.('.app-controls, .app-card, #settings, #menu .mn-box, #card, #shotlog, #help')) e.preventDefault(); },
  { passive: false });

// ---- the end of loading: build every shader and send every picture and shape to the graphics chip behind the bar (ui/warmup.js), so nothing is left to stall the intro, the first shot or an explosion (?warm=0 does it in one go after the start instead, for checks that are not about loading: with no graphics chip it takes most of a page's start)
if (num('warm', 1)) await warmup.staged((f, t, detail) => window.__ld?.(0.64 + 0.36 * f, t, detail), standIns());
booted = true; engine.start(); if (!num('warm', 1)) warmSoon(); createLifecycle({ renderer, engine, cams });   // ui/lifecycle.js
try { sessionStorage.removeItem('ord-updating'); } catch { /* ignore */ }
{ window.__ld?.(1, 'Ready', ''); const ld = $('loading'); if (ld) { ld.classList.add('done'); setTimeout(() => ld.remove(), 500); } }
startIntro?.(); tellLoaded(); window.__ready = true;
