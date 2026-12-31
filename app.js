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
import { createBore } from './sim/realism.js';
import { shotRecoil } from './sim/recoilsys.js';
import { createPlates } from './range/plates3d.js';
import softData from './data/soft.js';
import { buildSoft } from './sim/soft.js';
import structureData from './data/structures.js';
import { buildStructure } from './sim/structure.js';
import { createPanzer3d } from './range/panzer3d.js';
import { useTankModels, loadTankModels, typeOf } from './range/tank-model.js';
import { buildPanzer, freshState } from './sim/tank.js';
import panzerData from './data/panzer3.js';
import { makePlate } from './sim/plates.js';
import armourData from './data/armour.js';
import { toRender } from './sim/frames.js';
import { createSection } from './ui/section.js';
import { createBlast } from './audio/blast.js';
import { bindReport } from './ui/report.js';
import { muzzleVelocity, interiorShot } from './sim/muzzle.js';
import { trunnionRender } from './sim/frames.js';
import { ROUNDS } from './sim/defaults.js';
import { createDrill } from './drill/machine.js';
import { createCameras } from './views/cameras.js';
import { buildPanel } from './ui/panel.js';
import { conditionsFromForm } from './ui/conditions.js';
import { targetFor, weatherFor, layoutOf } from './ui/setup.js';
import { bindNumbers } from './ui/numbers.js';
import { toRad, LIMITS } from './ui/aim.js';
import BUILD from './version.js';
import { skullSprite, scorchMesh } from './range/marks.js';
import { scenarioById } from './ui/scenarios.js';
import { LOOKS } from './data/looks.js';
import { environmentById } from './data/environments/index.js';
import { makeRecord, encodeLink, decodeLink, verify } from './sim/shotlog.js';
import { shoot as shootRange0 } from './sim/solve.js';
import { routeOffset, coastOffset, leadAngle, MPH } from './sim/route.js';
import { achieved, stopsIn } from './ui/challenges.js';
import { createPointers } from './ui/pointers.js';
import { createIntro } from './ui/intro.js';
import { clock, now, later, cancel } from './ui/clock.js';
import { createLifecycle } from './ui/lifecycle.js';
import { createWarmup, breathe } from './ui/warmup.js';
import { downloads } from './render/assets.js';
import { createReportCard } from './ui/reportcard.js';
import { createSightArrow, offSight } from './ui/sightarrow.js';
import { createHitPicture } from './ui/hitpicture.js';
import { createMission } from './ui/mission.js';
import { createCamFx } from './views/camfx.js';
import { createRestart } from './ui/restart.js';
import { keepModels } from './ui/keepmodels.js';
import { createStartMenu } from './ui/startmenu.js';
import { createShotLog, wireSettings, openSharedShot } from './ui/dialogs.js';
import { createTrail } from './range/trail.js';
import { createServeAnim } from './views/serveanim.js';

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
  const m = $('msg'); cancel(sayTimer);
  if (!t || (quietMsgs && !force)) { m.classList.remove('show'); return; }
  m.textContent = t; m.classList.add('show'); sayTimer = later(() => m.classList.remove('show'), 5000);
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
const perch = scn.perch ? { drop: scn.perch.dropM, roadM: scn.perch.roadYd ? scn.perch.roadYd * 0.9144 : 0 } : null, plainY = perch ? -perch.drop : 0;   // the gun on high ground: the targets stand on the plain below it
const onRoad = (x, z) => !!perch?.roadM && Math.abs(z + perch.roadM) < 9, hidesRoad = (x, z) => onRoad(x, z) || !!perch?.roadM && Math.abs(x) < 260 && z > -perch.roadM && z < -perch.roadM * 0.7;   // nothing stands on the road, and no trees close in front of it
const terrain = buildTerrain(scene, { perch, seed: env.seed, style: env.terrain, ground: env.ground, sunDir, detail: !['low', 'saver'].includes(qualityName()) });
await ldStage(0.32, 'Setting out the range', 'Boards, flags and stones');
const props = buildProps(scene, { range, groundAt: terrain.groundAt, boards: !scn.mission });
const scatters = env.scatter.map((o) => buildScatter(scene, { groundAt: terrain.groundAt, centre: trunnionRender(range), clear: onRoad, ...o }));
window.__rocks = () => scatters.flatMap((sc) => sc.bigRocks());
await ldStage(0.335, 'Setting out the range', 'Trees and plants');
// test hook: a free camera
const oasis = buildOasis(scene, { groundAt: terrain.groundAt, clear: hidesRoad, ...env.trees, ...(perch && !env.trees.groves ? { count: 0, kind: 'oak', groves: [{ x: 0, z: 0, r: 1 }] } : {}) });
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
  mission.coach();
  engine.invalidate();
};
window.__boardsVisible = () => props.boards.some((b) => b.object.visible);
await ldStage(0.35, 'Setting out the range', 'The country beyond');
buildBackdrop(scene, { ...env.backdrop, base: plainY });
const scenery = env.scenery ? buildScenery(scene, { groundAt: terrain.groundAt, items: env.scenery, clear: onRoad,
  lumps: ['low', 'saver'].includes(qualityName()) ? 2 : qualityName() === 'medium' ? 3 : 4 }) : null;
window.__scenery = scenery;

await ldStage(0.36, 'Reading the gun data');
const gunSI = load(gunData, 'gun');
gunSI.firing.misfireProbability = num('misfire', gunSI.firing.misfireProbability);   // ?misfire=0 and ?hangfire=0 for tests
gunSI.firing.hangfireProbability = num('hangfire', gunSI.firing.hangfireProbability);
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
  const jobs = blast.ahead({ sea: env.id === 'beach', soft: GROUND_SOFT, he: gunYear >= 1943, engines: [...new Set([...(scn.targets ?? []), scn.target].filter((t) => t?.speedMph > 0).map((t) => t.kind))].filter(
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
  if (cams.view === 'shell' && !inReplay && !mission.killCamDue()) applyView(viewBeforeShell);   /* a killing shot goes straight to its replay: no flick back to the old view between */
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
  mission.armKillCamEnd(20000);   /* a safety net: the replay's own last stage ends it sooner */
  cancel(reportTimer);
  reportDue = reportWanted && reportShown && !deadBefore;
  reportTimer = later(() => {
    reportDue = false;
    if (inReplay) return;
    if (reportWanted && reportShown && !deadBefore) {
      if (mission.startKillCam(!!replayRec)) return;
      showReport();
    } else if (!reportWanted) say(missText);
    if (!(reportWanted && reportShown && !deadBefore)) later(mission.tryGameOver, 700);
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
const worldHeld = () => introDue || document.body.classList.contains('intro') || !$('briefing').hidden || (mission.breached && !shellUp);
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
function buildVehicle(spec, off) {
  const D = spec.rangeYd * 0.9144 + off.dx, z = off.dz + (spec.zM || 0), groundY = plainY - trunnion.y, yaw = Number.isFinite(off.yaw) ? off.yaw : spec.yawDeg;   // a moving vehicle is pointed along its path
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
/** Where a slot's vehicle is on the range now. */
const slotAt = (S) => { S.mover.updateWorldMatrix(true, false); return S.mover.localToWorld(S.panzer3d.center.clone()); };
/** The middles of the vehicles still to deal with (all of them once every one is down), for the target view. */
function targetGroup() { const all = slots.filter((S) => S.tankNow && S.mover.visible), live = all.filter((S) => !S.met); return (live.length ? live : all).map(slotAt); }
/** The Target camera: stands off the target and looks at it; with several plates it looks at the one last hit (a vehicle or wall is taken whole). */
function aimAtTarget(hit) {
  if (!hit && slots.length > 1) {   // several targets: stand back far enough to take in all of them, seen from the gun's side
    saveSlot();
    const g = targetGroup();
    if (g.length) { const m = g.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(g.length); cams.setGroup(g, new THREE.Vector3(trunnion.x - m.x, 0, trunnion.z - m.z).normalize()); return; }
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
function warmSoon() { if (!booted) return; cancel(warmTimer); warmTimer = later(() => warmup.now(standIns()), 0); }
function placePlates(spec) {
  targetSpec = spec; slots[cur].met = false;
  route = { speed: MOVERS.includes(spec.layout) ? (spec.speedMph || 0) * MPH : 0, dir: spec.dir === -1 ? -1 : 1, t0: wclock, frozen: null, course: spec.course === 'along' ? 'along' : 'across',
    kind: ['once', 'weave', 'advance'].includes(spec.route) ? spec.route : 'fro', sway: spec.sway === -1 ? -1 : 1, coast: null };
  mover.position.set(0, 0, 0);
  mover.rotation.y = 0;
  slots[cur]._lx = slots[cur]._lz = 0;
  const D = spec.rangeYd * 0.9144, e = spec.thicknessMm / 1000, ground = () => plainY - trunnion.y;   // plates stand on a levelled pad at the firing point's ground level (or on the plain below it) (the posts reach down to the dunes)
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
/** Stand another target on the range beside the first. */
function addTarget(spec) {
  saveSlot(); const keep = cur, parts = pool.pop() ?? newParts(); parts.mover.visible = true; parts.mover.position.set(0, 0, 0); parts.mover.rotation.y = 0;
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
let lastHe = false, lastTraj = null, lastFull = null, lastBurst = null;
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
    const skin = r.armour.tank && r.armour.outcome !== 'burst' ? skinHit(r.armour) : null; if (r.armour.outcome !== 'burst') plates3d.mark(r.armour, skin, r.armour.tank ? panzer3d.body : null);
    if (reportWanted && reportShown && !deadBefore) hitPicture.take(r, lastFull, skin ?? (r.armour.outcome === 'burst' && r.armour.plateId !== 'ground' ? skinHit(r.armour) : null));   // before the blast and the smoke hide it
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
        blast.impact('explode', { delay: 0.05, soft: GROUND_SOFT, ...heard(panzer3d.center) });
      }
    }
    const pl = platesNow.find((q) => q.id === r.armour.plateId);
    if (inReplay || slots.length < 2 || mission.finished) { if (pl && r.armour.outcome !== 'burst') aimAtTarget(pl); } else if (!cams.onGroup) aimAtTarget(null);   // the Target view turns to the last target hit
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
let weather = weatherFor(scn, remembered.weather), busyUntil = 0;
// the breech, the round, the spent cases and the recoil, as they move (views/serveanim.js)
const anim = createServeAnim({ scene, gun, get engine() { return engine; }, groundAt: terrain.groundAt, normalRecoil: gunSI.recoil.normalLength, slowK: () => slowK(), done: () => refresh() });
const { setBreech, moveBreech } = anim;
let inReplay = false;
let impactStage = 0;   // a replay shows the hit three ways: slow motion circling the target, then the last half second in real time from the side, then circling again
let replayPhase = 'fire';   // a replay: the gun fires slowly, the flight is followed a little faster, and the last moments before the hit crawl
let pacer = null, pacerTof = 0, flightK = 1;   // the shell in a replay is paced on its own (range/pacer.js): slow leaving the gun, fast, then slow at the target; the whole flight about 6 seconds
// everything else in a replay (recoil, smoke, the hit) runs in slow motion, or in real time for the side view of the hit
const slowK = () => (inReplay ? (replayPhase === 'real' ? 1 : replayPhase === 'final' ? 0.05 : 0.06) : 1);

const shootRange = (r, e) => shootRange0(r, e).range;
let aimNow = { elev: 0, trav: 0 };   // minutes of arc, may be fractional (handwheels)
const clampAim = (a) => ({ elev: Math.max(LIMITS.elevMin, Math.min(LIMITS.elevMax, a.elev)), trav: Math.max(LIMITS.travMin, Math.min(LIMITS.travMax, a.trav)) });
function layGun(a, fromPanel = true) {
  aimNow = clampAim(a);
  {
    const r = ROUNDS[drill.state.selected] ?? ROUNDS.ap;
    cams.setLeadRange(aimNow.elev > 5 ? shootRange(r, toRad(aimNow.elev)) / 0.9144 : 1000);
  }
  mission.noteLaid(aimNow);
  mission.coach();
  gun.setElevation(toRad(aimNow.elev)); gun.setTraverse(toRad(aimNow.trav));
  if (!fromPanel) panel.setAim(aimNow);
  engine.invalidate();
}

/** The gun as it stands at the start of a scenario, for another try: laid level and straight, empty, cold, the sight at its own power, seen from the crew view. */
function resetGun() {
  cancel(busyTimer); busyUntil = 0; panel.setBusy(false);
  drill.reset(); anim.reset(); bore.reset(); muzzleFx.clear(); trail.clear?.();
  layGun({ elev: 0, trav: 0 }, false); cams.setSightZoom(1); applyView('crew', true); refresh();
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
// ---- the mission: coach banner, stars and game over (ui/mission.js)
let shellUp = false;
const mission = createMission({ $, scn, gunYear, engine: { invalidate: () => engine.invalidate() }, drill, slots, targetSpecOf, saveSlot, placeTargets, placePlates, replayShot, endReplay,
  showReport: () => showReport(), resetGun: () => resetGun(), restartIfWaiting: () => restart.applyIfWaiting(), applyView: (n, force) => applyView(n, force),
  get cams() { return cams; }, get panel() { return panel; }, get cur() { return cur; }, get weather() { return weather; }, get metric() { return metric; }, get targetSpec() { return targetSpec; },
  get tankState() { return tankState; }, get lastRec() { return lastRec; }, get inReplay() { return inReplay; }, get reportDue() { return reportDue; }, get shellUp() { return shellUp; } });
function refresh() {
  const st = drill.state; mission.coach();
  panel.setState(st, (id) => drill.can(id)); panel.setHint(hintFor(st));
  if (!anim.cartridgeBusy) gun.setCartridge(st.chamber, st.breech === 'open');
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
let lastRec = null, lastLead = null;
// ui/dialogs.js
const shotLog = createShotLog({ $, engine: { invalidate: () => engine.invalidate() }, say, replayShot, get metric() { return metric; } });
/** Fire a logged shot again: the same round, aim, weather, target and seed, so the result must come out the same. */
let beforeReplay = null, replayCuts = null, cutTimers = [];
let traceWas = false, replayCam = null;   // the side-on camera of a replay's opening: it eases in so the barrel and the breech stay in shot as the gun fires
const stopCuts = () => { cutTimers.forEach(cancel); cutTimers = []; replayCuts = null; replayCam = null; };
/** Leave a replay inside a game: the aim, weather, target and its damage, the camera and the panel go back as they were. */
function endReplay() {
  mission.replayEnded();
  slots.forEach((S) => { S.mover.visible = true; });
  // a replay left with its shell still flying: that shell will never land
  const b = beforeReplay;
  beforeReplay = null;
  inReplay = false;
  if (traceWas) {
    fx.setTrace(true);
    traceWas = false;
  }
  stopCuts();
  cancel(reportTimer);
  reportDue = false;
  hideReport();
  fx.clear();
  shellUp = false;
  blast.flightStop();
  numbers.clear();
  cams.autoOrbit(false); cams.locked = false; panel.setReplay(false); window.__replayMatch = undefined;
  if (b) {
    Object.assign(weather, b.weather); placePlates(b.target ?? { kind: 'none' }); if (b.route) route = b.route;
    damageLog = b.damageLog; lastHit = b.lastHit; plates3d.clearMarks(); lurchReset();
    for (const [id, u, r, w] of damageLog) plates3d.damage(id, u, r, w);
    if (lastHit && lastHit.outcome !== 'burst') plates3d.mark(lastHit, skinHit(lastHit), lastHit.tank ? panzer3d.body : null);
    if (b.tank && tankNow) {
      tankState = b.tank;
      const tr = tankState.tracks.map((id) => platesNow.find((q) => q.id.startsWith(id))).filter(Boolean).map((q) => {
        const v = toRender({ x: q.c[0], y: q.c[1], z: q.c[2] }, trunnion);
        return new THREE.Vector3(v.x, v.y, v.z);
      });
      panzer3d.restore(tankState, tr);
    }
    layGun(b.aim, false); if (mission.finished && scn.challenge && cams.hasImpact) applyView('impact', true); else { applyView(b.view, true); if (b.pose) cams.setPose(b.pose); }
  }
  mission.coach(); refresh(); engine.invalidate();
}
function replayImpact() {
  const orbit = () => { cams.autoOrbit(false); applyView(cams.hasImpact ? 'impact' : 'crew', true); cams.autoOrbit(true); };
  if (impactStage === 0) {   // 1: the shell camera stays with the hit, in slow motion; a pause; then the real-time hit
    impactStage = 1; replayPhase = 'final';
    const go = () => {
      cutTimers.push(later(() => {   /* the close view of the hit has had its moment: cut out to take in the whole target */
        if (!inReplay || impactStage !== 1 || !lastTraj) return;
        const n = lastTraj.t.length, P = lastTraj.pos, L = new THREE.Vector3(P[3 * (n - 1)], P[3 * (n - 1) + 1], P[3 * (n - 1) + 2]), i0 = Math.max(0, n - 6);
        const d = new THREE.Vector3(L.x - P[3 * i0], 0, L.z - P[3 * i0 + 2]).normalize(), side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
        const C = panzer3d.center.y > 0 && panzer3d.center.distanceTo(L) < 15 ? panzer3d.center : L, c = C.clone().addScaledVector(d, -9).addScaledVector(side, 11);
        c.y = Math.max(C.y + 3.2, terrain.groundAt(c.x, c.z) + 2.5);
        cams.lookFrom(c, new THREE.Vector3(C.x, C.y, C.z), 40); document.body.dataset.view = 'fire'; engine.invalidate();
      }, 1300));
      cutTimers.push(later(realTimeImpact, 3800));
    };
    if (replayCuts) replayCuts.after = go; else go();
  } else if (impactStage === 2) {   // 3: the real-time hit has landed: the static camera stays on it a few seconds, then circles the target
    cutTimers.push(later(() => { if (inReplay) {
      replayPhase = 'final';
      impactStage = 3;
      orbit();
      mission.armKillCamEnd(5000);
    } }, 5000));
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
  cutTimers.push(later(() => { if (inReplay) { blast.flightStart(); fx.launch({ t, pos }, camera.position); } }, 1200));   // the static camera waits on the target a moment before the shell comes in
}
function replayShot(rec, { wait = false, fromMenu = false } = {}, tries = 0) {
  if (!inReplay && !slots.every((S) => (S === slots[cur] ? panzer3d : S.panzer3d).settled) && tries < 40) { engine.kick(); later(() => replayShot(rec, { wait, fromMenu }, tries + 1), 400); return; }   // a wreck's turret and parts come down first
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
  mission.coach();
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
  if (!wait) { say('Replay'); cutTimers.push(later(() => { say(''); shoot(rec.round, rec); }, 2200)); } else {   // a couple of seconds of the gun standing ready before it fires
    numbers.clear(); say('Press Play to fire the shot again.', true); engine.invalidate(); }
  return true;
}
function shoot(roundId, replay = null) {
  const round = ROUNDS[roundId] ?? ROUNDS.ap;
  for (const [n, e] of held) display.emit(n, e);   // a shot still in the air reports first, so its marks and the tank's damage are not lost
  held = []; numbers.clear(); plates3d.clearMarks(); section.clear(); if (!replay) hitPicture.clear();
  let trajectory, shotRound, fired, seedUsed, tankBefore, offUsed = { dx: 0, dz: 0 };
  try {
    // the powder: a cold charge burns slower and the shot leaves slower (core/interior.js)
    if (!replay) bore.advance(now() / 1000);   // a replay leaves the barrel alone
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
      tankBefore = tankState ? JSON.parse(JSON.stringify(tankState)) : null; deadBefore = !replay && (mission.finished || achieved('knockout', '', tankBefore)); }   // (deadBefore: a target that is already dead gets no report)
    reportWanted = !!fired.result.armour; { const r = fired.result.rangeFlat; missText = `No hit: the shell landed ${metric ? Math.round(r) + ' m' : Math.round(r / 0.9144) + ' yd'} from the gun.`; }
    trajectory = cutAtHit(fired.trajectory, fired.result.armour); lastTraj = trajectory; lastFull = fired.trajectory; lastBurst = fired.result.he ?? null;
  } catch (err) { say(err.message, true); return; }
  say('');
  cancel(reportTimer);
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
  else { inside = interiorShot(gunSI, round.mass, { chargeTempC: weather.tempC + bore.chargeExcess(), extraVc: bore.extraVc() }); bore.shot(now() / 1000, 1); }   // heat and wear for the next shot
  const fig = repFig ?? { pMax: inside.pMax, tBarrel: inside.tBarrel, recoil: rc.maxRecoil, heat: bore.heat, efc: Math.round(bore.efc) };
  report.set({ muzzleVelocity: shotRound.muzzleVelocity, peakPressure: fig.pMax, barrelTime: fig.tBarrel, recoil: fig.recoil, heat: fig.heat, efc: fig.efc });
  {
    const rec = makeRecord({ scn: scn.id, t: Date.now(), year: gunYear, round: roundId, muzzleVelocity: shotRound.muzzleVelocity, elev: aimNow.elev, trav: aimNow.trav, weather, seed: seedUsed,
      target: targetSpec, tank: tankBefore, dx: offUsed.dx, dz: offUsed.dz, yw: offUsed.yaw, rep: repFig ?? fig, result: fired.result });
    if (!replay) {
      lastRec = rec;
      if (!inReplay) noteFired(roundId);
      mission.shotFired(rec, fired.result.timeOfFlight, fired.result.armour?.tank?.state ?? tankState);
    }
    if (replay) { window.__replayMatch = verify(replay, fired.result); if (!window.__replayMatch) say(`Replay differs from the log (${replay.out.hash} then, ${fired.result.hash} now).`); }   // a match needs no message
    else if (achieved('knockout', '', fired.result.armour?.tank?.state) && !achieved('knockout', '', tankBefore)) shotLog.add({ ...rec, kill: true }); }   // only the shot that knocks a vehicle out is kept
  if (fired.result.armour?.tank) {   // a vehicle that is knocked out rolls on and slows to a stop
    const T = stopsIn(fired.result.armour.tank.state);
    if (T && route.speed > 0 && !route.coast && !route.frozen) {
      const a = wclock + fired.result.timeOfFlight, p0 = offUsed, q = routeAt(a + 0.05), q0 = routeAt(a - 0.05), n = Math.hypot(q.dx - q0.dx, q.dz - q0.dz) || 1;
      route.coast = { t0: a, p0, ux: (q.dx - q0.dx) / n, uz: (q.dz - q0.dz) / n, v: route.speed, T };
    }
  }
  if (fired.result.armour?.tank) tankState = fired.result.armour.tank.state;   // damage counts from the moment of the hit, not when the shell is seen to land
  if (replay) {   // a replay cuts between close-up angles on the gun as it fires, then rides the shell, then circles the target
    viewBeforeShell = 'crew'; { const keep = replayCam; stopCuts(); replayCam = keep; } replayCuts = { after: null };
    if (replayCam) replayCam.t0 = now();
    const d = roundId === 'apds' ? 3400 : 2600;   /* the sabot petals peel away over the first few metres: stay on the gun for them */ // the whole gun fires in slow motion from the side-on view the replay opened on; then the camera follows the shell
    cutTimers = [later(() => {
      if (!inReplay) return; const after = replayCuts?.after; replayCuts = null;
      replayPhase = 'flight'; if (fx.flying) applyView('shell'); else after?.();
    }, d)];
  } else if (followShell) { if (cams.view !== 'shell') viewBeforeShell = cams.view; applyView('shell'); }   // a replay always rides the shell   // ride the shell; it returns when the shell stops
  {
    const M = gun.muzzle(), h = heard(M), back = gun.breechFace(), ax = _hr.set(M.x - back.x, M.y - back.y, M.z - back.z).normalize(), cos = h.dist > 0.1 ? -_hv.dot(ax) / h.dist : -1,
      far = h.dist > 60;
    blast.bang({ power: roundId === 'apcbc' ? 1.08 : 1, ears: true, dist: h.dist, pan: h.pan, cos, delay: far ? Math.min(2.5, h.dist / 343) : 0 }); gunHeardAt = far ? 1 : 0;
    blast.expect(lastKind, { mm: hitMm, soft: GROUND_SOFT }); }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(45);   // a thump in the hand where the browser allows it
  anim.recoil(rc);
  { const e = toRad(aimNow.elev), t = toRad(aimNow.trav), c = Math.cos(e);
    muzzleFx.fire(gun.muzzle(), new THREE.Vector3(Math.sin(t) * c, Math.sin(e), -Math.cos(t) * c), { sight: cams.view === 'sight' ? { pos: camera.position.clone(),
      dir: camera.getWorldDirection(new THREE.Vector3()) } : null, power: roundId === 'apcbc' ? 1.1 : 1, sabot: roundId === 'apds', replay: inReplay, smoke: inReplay ? 2 : 1, wind: (() => {
      const w = weather.windMph * 0.44704, a = toRadDeg(weather.windDeg);
      return { x: w * Math.sin(a), z: -w * Math.cos(a) };
    })() });
  }
  camFx.start(inReplay, gun.muzzle(), new THREE.Vector3(Math.sin(toRad(aimNow.trav)), Math.sin(toRad(aimNow.elev)), -Math.cos(toRad(aimNow.trav))));
  engine.kick();
}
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
  const clockT = now() / 1000;
  if (clockT < busyUntil) { say('Wait: the gun is still moving.', true); return false; }
  const hadCase = drill.state.chamber?.kind === 'case', before = drill.state.chamber;
  if (id === 'load') args = { ...args, stickScale: 1 };   // a round can stick short, at the data-sheet odds
  const res = drill.do(id, args, clockT);
  if (!res.ok) { for (const ev of res.events) handle(ev); say(res.reason.charAt(0).toUpperCase() + res.reason.slice(1) + '.', true); if (res.events.length) refresh(); return false; }
  if (id === 'chooseRound') { mission.tutorCtx.chosen = true; mission.coach(); }
  // choosing a round does not tie up the gun
  say(STEP_SAYS[id]?.(drill.state) ?? '');
  if (id !== 'chooseRound') {
    busyUntil = clockT + res.duration;
    panel.setBusy(true);
    cancel(busyTimer);
    busyTimer = later(() => panel.setBusy(false), res.duration * 1000 + 30);
  }
  blast.foley(id, res.duration, { pan: 0.6 * heard(gun.breechFace()).pan, eject: id === 'openBreech' && (hadCase || res.events.some((e) => e.type === 'caseEjected')) });
  const st = drill.state;
  if (id === 'openBreech') {
    moveBreech(1, res.duration);
    if (before && before.kind === 'case') anim.ejectCase(res.duration * 920 / slowK());   // the case is flung out once the block is down, clear of it
    if (hadCase || res.events.some((e) => e.type === 'caseEjected')) {   // opened on a fired case: the gas that is left curls out
      const b = gun.breechFace(), m = gun.muzzle(), back = new THREE.Vector3().subVectors(b, m).normalize();
      muzzleFx.breechSmoke(b, back, { amount: 1 }); engine.kick();
    }
  }
  else if (id === 'closeBreech') moveBreech(0, res.duration);
  else if (id === 'ram') { moveBreech(0, res.duration); anim.cartridge('ram', res.duration * 0.6, { live: true, home: false }); }
  else if (id === 'load') {
    anim.cartridge('load', res.duration * (st.chamber?.home ? 0.6 : 1), { live: true, home: !!st.chamber?.home });
    if (st.breech === 'closed') later(() => moveBreech(0, res.duration * 0.4), res.duration * 600);   // a round fully home: the block rises once it is in
  }
  else if (id === 'unload') anim.cartridge('unload', res.duration, { live: before?.kind !== 'case', home: !!before?.home });
  for (const ev of res.events) handle(ev);
  refresh();
  return true;
}

fx.setSpin((gunSI.rifling?.twistCalibresPerTurn ?? 0) > 0 ? 180 : 0);   // a rifled barrel spins the shell
const cams = createCameras({ camera, gun, gunData: gunSI, round: ROUNDS.ap, trunnion, engine: { invalidate: () => engine.invalidate() }, shellPose: (a, b) => fx.pose(a, b, inReplay),
  shellClose: () => inReplay, groundAt: (x, z) => terrain.seenAt(x, z) });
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
  mission.coach();
  engine.kick();
}
const menuUp = () => { const m = $('menu'); return !!m && !m.hidden; };
const restart = createRestart({ $, loaded, menuUp });   // ui/restart.js
keepModels({ loaded, say: (t) => { const e = $('mn-offline'); if (e) e.textContent = t; } });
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
  onShotLog: () => { $('settings').hidden = true; shotLog.open(scn.id); },
  onGunDate: () => { try { sessionStorage.removeItem('ord-started'); } catch { /* ignore */ } location.reload(); },
  year: gunYear,
  onTrace: (on) => { fx.setTrace(on); savePref('trace', on); say('Trace: ' + (on ? 'on' : 'off')); engine.invalidate(); }, trace: prefs.trace === true, follow: followShell,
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
cams.onSightZoom = (k) => panel.setSightZoom(k); panel.setSightZoom(cams.sightZoom);

panel.setView('crew');

let lastShake = 0;
const focus = new THREE.Vector3(0, 1, -40), fwd = new THREE.Vector3(), toGun = new THREE.Vector3();
const SAND_BLOWS = DETAIL > 1 && num('dust', 1) > 0 && env.ground?.texture !== 'grass';
const SIGHT_SMOKE = 0.25;   // the gun's own smoke is thinned through the sight, so the target can still be made out
// views/camfx.js
const camFx = createCamFx({ camera, cams, reduceMotion, menuUp, get engine() { return engine; }, get weather() { return weather; } });
// ui/startmenu.js
const startMenu = createStartMenu({ $, scn, prefs, savePref, gunYear, camera, trunnion, reduceMotion, setMetric, refresh,
  get cams() { return cams; }, engine: { invalidate: () => engine.invalidate(), set frameMs(ms) { engine.frameMs = ms; } }, openShotLog: (id) => shotLog.open(id), applyView: (n, force) => applyView(n, force), placePlates,
  setGunMover: (on) => setGunMover(on), setWeather: (w) => { weather = w; }, runIntro: () => runIntro(), get metric() { return metric; }, get best() { return mission.best; } });
// ui/hitpicture.js
const hitPicture = createHitPicture({ $, camera, cams, groundAt: terrain.groundAt, get engine() { return engine; }, get renderer() { return renderer; }, toView: (p) => toRender(p, trunnion), hide: [fx.group, muzzleFx.group],
  get slot() { return slots[cur]; } });
// ui/sightarrow.js
const sightArrow = createSightArrow();
const plateMiddle = (S) => {
  const c = [0, 1, 2].map((k) => S.platesNow.reduce((a, q) => a + q.c[k], 0) / (S.platesNow.length || 1)), v = toRender({ x: c[0], y: c[1], z: c[2] }, trunnion);
  return new THREE.Vector3(v.x, v.y, v.z);
};
const hooks = {
  beforeRender() {
    startMenu.holdPose();
    // a nearer clipping plane only where something is close to the lens: the depth buffer then keeps the far hills and ridges apart (at 0.3 m they flicker and tear at 8 km)
    // through the sight everything but the gun's own smoke is far off, and the plates of a tank half a mile away are only told apart with a far clipping plane: at 1 m its fittings flicker
    const far = cams.view === 'sight' ? (muzzleFx.active ? 3 : 12) : 1;
    const nn = hitPicture.taking || ['impact', 'shell', 'menu'].includes(cams.view) || cams.closeToGun ? 0.3 : cams.nearOverGround(far, 0.3); if (camera.near !== nn) { camera.near = nn; camera.updateProjectionMatrix(); }
  },
  update(dtMs) {
    const clockT = now();
    anim.step(clockT);
    const late = drill.tick(clockT / 1000);
    if (late.length) { late.forEach(handle); refresh(); }
    startMenu.drift(engine.frameTime - clock.lost);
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
        const k0 = Math.min(1, (now() - replayCam.t0) / 2600), c = replayCam, M = gun.muzzle(), Bk = gun.breechFace();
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
      if (mission.running && scn.hold && R.speed > 0 && !S.met && !R.coast && !R.frozen && S.targetSpec && (S.targetSpec.rangeYd * 0.9144 + offAtR(R, wclock).dx) < mission.holdLine) mission.breach();
      if (mission.running && S.targetSpec?.exitM && R.speed > 0 && !S.met && !shellUp && !R.coast && !R.frozen && ((S.targetSpec.zM || 0) + offAtR(R, wclock).dz) * R.dir > S.targetSpec.exitM) mission.breach(true);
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
    // the targets drive about and go down one by one: the target view eases after those that are left
    if (cams.onGroup && cams.view === 'impact' && !inReplay && cams.frameGroup(targetGroup(), 1 - Math.exp(-dtMs / 350))) moving = true;
    sightArrow.show(cams.view !== 'sight' || inReplay ? null : offSight(slots.filter((S) => S.targetSpec && S.targetSpec.kind !== 'none' && !S.met && S.mover.visible).map((S) => {
      const p = (S.tankNow ? slotAt(S) : plateMiddle(S)).applyMatrix4(camera.matrixWorldInverse); return [p.x, p.y, -p.z];
    }), { fov: camera.fov * Math.PI / 180, W: innerWidth, H: innerHeight }));
    camFx.shimmer();
    blockDust([...slots.map((S) => S.targetSpec && S.mover.visible ? S.panzer3d.footprint() : null).filter(Boolean).slice(0, 5),
      { x: trunnion.x, z: trunnion.z, fx: 0, fz: -1, l: 1.2, w: 0.95, h: 1.1 }]);
    blowDust(dtMs, reduceMotion ? 0 : weather.windMph, weather.windDeg, scn.look === 'overcast');
    const blast = muzzleFx.update(sdt, cams.view === 'sight' ? SIGHT_SMOKE : 1) | camFx.update(sdt, dtMs) | trail.update(dtMs);
    if (!reduceMotion && (blast || muzzleFx.shake.x !== lastShake)) { cams.setShake(muzzleFx.shake.x, muzzleFx.shake.y, muzzleFx.shake.rot); lastShake = muzzleFx.shake.x; }
    fx.setFov(camera.fov); if (fx.flying) { const left = Math.min(1, Math.max(0, fx.remaining / Math.max(0.1, fx.duration))), prog = 1 - left;   // a replay from beside the target: the shell is heard coming in, a rush that swells to the crack (the shell camera hears it all the way; the gun hears none of it)
      gunSound.flightLevel(cams.view === 'shell' ? (inReplay ? 0.55 : 1) : inReplay && (cams.view === 'impact' || cams.view === 'fire') ? 0.2 + 0.8 * prog * prog : 0, 1 - 0.22 * prog); }   // a supersonic shell outruns its sound and loses about a fifth of its speed on the way
    // all always update: no short-circuit
    const shellDt = inReplay && (replayPhase === 'fire' || replayPhase === 'flight') && fx.flying ? dtMs * flightK : sdt, flying = fx.update(shellDt, camera.position) | slots.reduce(
      (f, S) => f | S.panzer3d.update(sdt) | (S.lurch.active ? (S.lurch.update(sdt), lurchApplyTo(S), 1) : 0), 0);
    if (inReplay && cams.view === 'shell') cams.update();   // the close shell camera must be placed after the shell has moved this frame, or it trails behind
    engine.ambient = SAND_BLOWS && !reduceMotion && !menuUp() && GROUND.str.value > 0;   // the sand keeps moving when nothing else does: drawn at a slower pace, and not at all on the two lightest settings
    return startMenu.drifting || moving || blast || flying || anim.running || camMoving || drill.state.pending !== null;
  },
  focusPoint: focus,
  layoutCamera(W, H) { camera.aspect = W / H; cams.resize(W, H); },
};
let engine;
engine = createEngine({ renderer, scene, camera, lights, hooks, wait: true });   // it starts when everything is ready, at the end of this file
const warmup = createWarmup({ scene, renderer, camera, engine });
// the recoiling barrel and breech are the moving part the smoothing pass must not smear (box in the part's own frame)
const setGunMover = (on) => engine.setMovers(on ? [gun.recoiling] : [], on ? { centre: new THREE.Vector3(0, 0, gun.breechBack - gun.barrelLength / 2),
  half: new THREE.Vector3(0.45, 0.45, gun.barrelLength / 2 + 0.3) } : null);
setGunMover(true);
cams.setView('crew', true);

// ---- HUD placement
// ui/reportcard.js
const { showReport, hideReport, placeCard } = createReportCard({ $, engine, camera, reduceMotion, slots, coach: () => mission.coach(), tryGameOver: () => mission.tryGameOver(),
  replayShot, hitPicture, get cur() { return cur; }, get weather() { return weather; }, get metric() { return metric; }, get inReplay() { return inReplay; }, get lastRec() { return lastRec; } });

// the camera and ammo buttons sit at the bottom right, just above the control bar wherever its top edge is
{
  const ctl = $('controls'), setH = () => document.documentElement.style.setProperty('--ctl-h', Math.max(0, Math.round(innerHeight - ctl.getBoundingClientRect().top)) + 'px');
  new ResizeObserver(setH).observe(ctl);
  addEventListener('resize', setH);
  setH();
  later(setH, 0);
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
window.__targetsSeen = () => { saveSlot(); return targetGroup().map((p) => p.project(camera).toArray().map((v) => +v.toFixed(2))); };   // where each target falls in the picture, -1 to 1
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
if (new URLSearchParams(location.search).get('menu') !== '0' && !sessionStorage.getItem('ord-started') && !sharedShot) startMenu.show();
// ---- the scenario intro: the camera turns round the gun, pans over to show every target at once with a yellow circle round each, then pans back to the crew view. No controls show; a tap skips it.
new MutationObserver(() => mission.coach()).observe($('briefing'), { attributes: true, attributeFilter: ['hidden'] });   // the tutorial's steps wait for the welcome message to close
// ui/intro.js
const { runIntro } = createIntro({ $, scn, slots, cams, panel, engine, terrain, trunnion, camera, applyView, reduceMotion, sharedShot, get metric() {
  return metric;
}, get targetSpec() {
  return targetSpec;
}, afterIntro: () => mission.announce() });
window.__cases = anim.cases;
window.__engine = engine;
window.__breakAll = () => breakers().reduce((n, f) => n + f(0, 0, 500).length, 0);
window.__checkUpdate = () => restart.check();
window.__setMetric = setMetric;
window.__openLog = () => shotLog.open();
window.__plates3d = plates3d;
window.__panzer3d = panzer3d;
window.__fx = fx;
window.__camera = camera;
window.__plates = () => platesNow;
window.__muzzleFx = muzzleFx;
window.__bore = bore;
await ldDownloads(0.6, 0.62, loadTankModels((mission.missionSpecs ?? [targetFor(scn, remembered.target)]).map(typeOf)));   // the Blender tanks and vehicles this range needs; ?codetank shows the ones drawn in code
await ldStage(0.62, 'Placing the targets');
if (mission.missionSpecs) placeTargets(mission.missionSpecs); else { const t = targetFor(scn, remembered.target); placePlates({ ...t, layout: layoutOf(t) }); }
// once the loading screen has gone
try {
  if (sessionStorage.getItem('ord-intro') && !sharedShot && $('menu').hidden) {
    sessionStorage.removeItem('ord-intro');
    startIntro = () => later(() => { introDue = false; runIntro(); }, 600);
  } else introDue = false;
} catch {
  introDue = false;
}
// test hooks: set the target or weather without the start menu
window.__setTarget = (o) => { const t = { ...targetFor(scn), ...(targetSpec || {}), ...o }; placePlates({ ...t, layout: layoutOf(t) }); };
window.__setWeather = (o) => { Object.assign(weather, o); };
window.__gameOver = (stars = 1) => mission.flagOver(stars); window.__markDone = mission.markDone;   // test hooks for the game over card and the star lock
window.__camView = () => cams.view; window.__cam = camera; window.__mover = mover; window.__route = () => ({ ...route, wclock });
if (prefs.trace === true) fx.setTrace(true);
{ let t = 0; const keep = () => { cancel(t); t = 0; const p = cams.getPose(); if (p) savePref('pose', p); };   // where you left the camera is remembered too
  cams.onChange = () => { cancel(t); t = later(keep, 250); }; addEventListener('pagehide', () => { if (t) keep(); }); }   // a quick reload or close must not lose it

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
window.__blast = blast; window.__clock = clock;
if (sharedShot) openSharedShot({ $, shot: sharedShot, metric, engine, replayShot });
window.__replay = replayShot; window.__shotLog = () => shotLog.list; window.__lastShot = () => lastRec;

// the camera button cycles the camera: crew, then sight, then target, then crew again. (The photo is in Settings.)
const VIEW_NAMES = { crew: 'Crew view', sight: 'Sight view', impact: 'Target view' };
$('snap').addEventListener('click', () => {
  const order = ['crew', 'sight', 'impact'], cur = order.indexOf(cams.view), next = order[(cur + 1) % order.length];   // from the shell or fire view, the next is sight
  applyView(next); say(VIEW_NAMES[next]);
});
wireSettings({ $, engine });
// A fixed screen on a phone: no pinch zoom, no double-tap zoom, no page scroll (Safari ignores the viewport lock).
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest?.('.app-controls, .app-card, #settings, #menu .mn-box, #card, #shotlog, #help')) e.preventDefault(); },
  { passive: false });

// ---- the end of loading: build every shader and send every picture and shape to the graphics chip behind the bar (ui/warmup.js), so nothing is left to stall the intro, the first shot or an explosion (?warm=0 does it in one go after the start instead, for checks that are not about loading: with no graphics chip it takes most of a page's start)
/** A hit on every target before the game starts, then wiped off again: the first real one then finds its shapes measured and its code already run in, and does not hold up the picture. */
async function rehearseHits() {
  const was = cur; saveSlot();
  for (let i = 0; i < slots.length; i++) {
    loadSlot(i); if (!tankNow) continue;
    for (const pl of [platesNow[0], platesNow[platesNow.length >> 1]]) {
      const a = { plateId: pl.id, u: 0, w: 0, outcome: 'perforated', energyFraction: 1, t: 1, pos: { x: pl.c[0], y: pl.c[1], z: pl.c[2] }, tank: {} }, skin = skinHit(a), p = toRender(a.pos, trunnion); if (!skin) continue;
      plates3d.mark(a, skin, panzer3d.body);
      hitPicture.take({ hash: 'rehearsal' + i + pl.id, armour: a }, { t: [0, 1, 2], pos: [trunnion.x, trunnion.y, trunnion.z, p.x, p.y, p.z, p.x, p.y, p.z - 1] }, skin); await breathe();
    }
    plates3d.clearMarks(); saveSlot();
  }
  loadSlot(was); hitPicture.clear();
}
engine.overlays = slots.map((S) => S.mover.userData.skull);   // so the marker of a downed vehicle is made ready with everything else
if (num('warm', 1)) {
  await warmup.staged((f, t, detail) => window.__ld?.(0.64 + 0.36 * f, t, detail), standIns());
  try { await rehearseHits(); } catch (e) { console.warn('rehearsal not finished', e); } engine.renderWorld();
}
booted = true; engine.start(); if (!num('warm', 1)) warmSoon(); createLifecycle({ renderer, engine, cams });   // ui/lifecycle.js
try { sessionStorage.removeItem('ord-updating'); } catch { /* ignore */ }
{ window.__ld?.(1, 'Ready', ''); const ld = $('loading'); if (ld) { ld.classList.add('done'); setTimeout(() => ld.remove(), 500); } }
startIntro?.(); tellLoaded(); window.__ready = true;
