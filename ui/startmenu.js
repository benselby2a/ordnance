// The start menu (scenario, difficulty, gun; scenario and gun apply on a reload) and the camera that circles the gun behind it.
import * as THREE from 'three';
import { buildMenu } from './menu.js';
import { SCENARIOS, GUNS, scenarioById, menuChoices } from './scenarios.js';
import { CAMPAIGNS, doneCount, missionOpen, campaignOpen } from '../data/campaigns.js';
import { starText } from './challenges.js';
import { targetFor, weatherFor, layoutOf } from './setup.js';
import { exportData, parseBackup, applyBackup } from './backup.js';
import { LEVELS } from '../sim/realism.js';
import { qualityName } from '../render/params.js';

export function createStartMenu(d) {
  const { $, scn, prefs, savePref, gunYear, camera, trunnion, reduceMotion, engine, openShotLog, setMetric, setLevel, applyView, placePlates, refresh, setGunMover } = d;
  // the start menu's still shot, held exactly: whatever else touches the camera while the menu is up is undone just before each draw
  let menuPose = null; window.__menuFixes = 0;
  const holdMenuPose = () => {
    if (!menuPose || !d.cams.menuLock) return;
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
  function show() {
    const menu = $('menu');
    buildMenu($('mn-box'), {
      editable: new URLSearchParams(location.search).get('setup') === '1',
      openCampaign: (() => { try { const v = sessionStorage.getItem('ord-opencamp') || ''; sessionStorage.removeItem('ord-opencamp'); return v; } catch { return ''; } })(),
      campaigns: CAMPAIGNS.map((k, ki) => ({ k, ki })).filter(({ k }) => k.ready !== false).map(({ k, ki }) => ({ id: k.id, title: k.title, blurb: k.blurb, new: k.new, news: k.news, year: k.year,
        open: campaignOpen(ki, d.best), done: doneCount(k, d.best), total: k.missions.length, status: campaignOpen(ki, d.best) ? '' : 'Locked: finish 3 missions in the one before.',
        missions: k.missions.map((m, i) => ({ id: m.id, n: i + 1, title: m.title, place: m.place, brief: m.brief, open: missionOpen(k, i, d.best), star: starText(d.best[m.id] || 0) })) })),
      scenarios: SCENARIOS.map((s) => ({ ...s, star: s.challenge ? starText(d.best[s.id] || 0) : (d.best[s.id] ? '★' : '☆') })), guns: GUNS,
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
      choice: (() => { const c = { ...menuChoices(prefs, LEVELS), metric: d.metric, quality: qualityName() }; return prefs.scenario ? c : { ...c, scenario: 'tutorial' }; })(),   // a first visit starts on the tutorial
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
          if (!fixed) { d.setWeather({ ...c.weather }); placePlates({ ...c.target, layout: layoutOf(c.target) }); }
          refresh();
          menu.hidden = true;
          setTimeout(d.runIntro, 300);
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
      let live = true, timer = 0, ang0 = 0.35, t0 = performance.now(), last = 0; d.cams.menuLock = true;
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
        d.cams.lookFrom(tmp, aim, fov, 'menu'); camera.updateMatrixWorld(); menuPose = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
      };
      const frame = (now) => {   // about 30 moves a second is smooth at this speed and half the drawing of 60
        timer = 0; if (!live) return;
        if (!document.hidden && now - last > 32) { last = now; place(); engine.invalidate(); }
        timer = requestAnimationFrame(frame);
      };
      place(); timer = requestAnimationFrame(frame);
      new MutationObserver(() => {
        if (menu.hidden && live) { live = false; d.cams.menuLock = false; cancelAnimationFrame(timer); setGunMover(true); applyView('crew', true); }
      }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
    }
    try { if (sessionStorage.getItem('ord-openlog')) { sessionStorage.removeItem('ord-openlog'); setTimeout(() => openShotLog(), 0); } } catch { /* ignore */ }
  }
  return { holdPose: holdMenuPose, show };
}
