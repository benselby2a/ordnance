// Browser checks: report, settings, sight pad, save data, menus, shot log. Each is ['name', async (ctx) => true | 'failure detail'].
const B = require('../browser.cjs');
const { pastReplay, toView, pickRound, SIZES } = require('./helpers.cjs');
module.exports = [
  // The short report on a vehicle: its picture, range, effect and tank only; More shows the rest, Less puts it back; then it closes by itself.
  ['report-short', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 844, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    const seen = () => page.evaluate(() => {
      const v = (e) => getComputedStyle(e).display !== 'none';
      return { rows: [...document.querySelectorAll('#numbers tr')].filter(v).map((r) => r.cells[0].textContent.toLowerCase()).join(), thumb: v(document.querySelector('#tgt-thumb')),
        section: v(document.querySelector('#section')) };
    });
    await page.evaluate(() => window.__setTarget({ kind: 'panzer', version: 'III', rangeYd: 100 }));
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => !document.querySelector('#card').hidden, null, { timeout: 90000 });
    await page.evaluate(() => document.querySelector('#card-more').click());
    const long = await seen(); if (!/time of flight/.test(long.rows) || !/area hit/.test(long.rows)) bad.push('More hides rows: ' + long.rows);
    await page.evaluate(() => document.querySelector('#card-more').click());
    const short = await seen(); if (short.rows !== 'range,effect,tank') bad.push('short report rows: ' + short.rows);
    if (!short.thumb || short.section) bad.push('the short report should have the picture of the tank and no section');
    if (!/^in\b/.test(await page.getAttribute('#tgt-thumb', 'data-path') || '')) bad.push('the picture is not the hit with its path');
    if (process.env.REPORT_SHOT) await page.screenshot({ path: process.env.REPORT_SHOT });
    await page.waitForFunction(() => document.querySelector('#card').hidden, null, { timeout: 15000 }).catch(() => bad.push('the report did not close by itself'));
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  ['report-popup', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'plate', rangeYd: 100 }));
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Plate'), null, { timeout: 30000 });
    const t0 = Date.now();
    if (!(await page.evaluate(() => document.querySelector('#card').hidden))) bad.push('the report was open before the delay');
    await page.waitForFunction(() => !document.querySelector('#card').hidden, null, { timeout: 8000 });
    const dt = Date.now() - t0; if (dt < 1200 || dt > 4500) bad.push('report opened after ' + dt + ' ms');
    if (!(await page.evaluate(() => { const s = document.querySelector('#section'); return !s.hidden && getComputedStyle(s).display !== 'none'; }))) bad.push('no section image in the short report');
    await page.evaluate(() => document.querySelector('#card-close').click());   // pressed in the page: the report closes itself after 2 s, sooner than a slow machine can aim the mouse
    await page.evaluate(() => window.__setTarget({ kind: 'none' })); await page.evaluate(() => window.__ordFire(4, 0));   // a miss: no report, just a line saying so
    await page.waitForFunction(() => /No hit/.test(document.querySelector('#msg').textContent), null, { timeout: 40000 }).catch(() => bad.push('a miss should say so in a message'));
    if (!(await page.evaluate(() => document.querySelector('#card').hidden))) bad.push('no shot report when no target is hit');
    await page.evaluate(() => window.__setTarget({ kind: 'plate', rangeYd: 100 }));
    await page.click('#cog'); await page.click('button:text-is("Shot report: on")'); await page.click('#settings-close');
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Plate'), null, { timeout: 30000 });
    await page.waitForTimeout(3000);
    if (!(await page.evaluate(() => document.querySelector('#card').hidden))) bad.push('the report opened though it was switched off');
    // busy: right after a step the drill buttons are disabled, and free again after it
    await page.waitForFunction(() => [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden).every((b) => !b.disabled), null, { timeout: 8000 });
    const off = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden);
      bs[0].click();
      return [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden).map((b) => b.disabled);
    });
    if (!off.length || !off.every(Boolean)) bad.push('buttons were not disabled while the gun moved: ' + off.join());
    await page.waitForFunction(() => [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden).every((b) => !b.disabled), null, { timeout: 8000 });
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Settings: the cog opens the dialog; units and realism are set there; the gun date button goes back to the start screen.
  ['settings', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 844, query: B.STD_QUERY, timeout: 60000 });
    const bad = [];
    if (!(await page.evaluate(() => document.querySelector('#settings').hidden))) bad.push('settings open at start');
    await page.click('#cog');
    if (await page.evaluate(() => document.querySelector('#settings').hidden)) bad.push('the cog did not open settings');
    const r = await page.evaluate(() => {
      const d = document.querySelector('#settings').getBoundingClientRect();
      return { l: d.left, r: d.right, t: d.top, b: d.bottom, w: innerWidth, h: innerHeight, small: [...document.querySelectorAll('#settings button')].filter((b) => {
        const q = b.getBoundingClientRect();
        return q.height < 43.5;
      }).map((b) => b.textContent) };
    });
    if (r.l < 0 || r.r > r.w + 1 || r.t < 0 || r.b > r.h + 1) bad.push('settings outside the screen ' + JSON.stringify(r));
    if (r.small.length) bad.push('small buttons: ' + r.small.join(', '));
    for (const need of ['Sound: on', 'Shot report: on', 'Shot log for this scenario', 'End scenario']) if (!(await page.locator('#settings button', { hasText: need }).count())) bad.push(
      'missing ' + need);
    if (await page.locator('#settings button', { hasText: /Metres|Low|Updates|Sound lab|How to play|Slow-mo|Follow/ }).count()) bad.push(
      'units, quality, updates, help and the shot log belong on the start menu');
    await page.click('#set-log');
    if (await page.evaluate(() => document.querySelector('#shotlog').hidden || !document.querySelector('#settings').hidden || !/Kills in/.test(
      document.querySelector('#shotlog-body').textContent))) bad.push('the settings shot log link did not open this scenario\'s log');
    await page.click('#shotlog-close'); await page.click('#cog');
    await page.click('#settings-close');
    if (!(await page.evaluate(() => document.querySelector('#settings').hidden))) bad.push('Close did not close');
    if (await page.evaluate(() => [...document.querySelectorAll('#controls button')].some((b) => /Sound:|Follow:|Shot report:/.test(b.textContent)))) bad.push('toggles still in the panel');
    if (await page.locator('#settings button', { hasText: /^(Recruit|Gunner|Expert)$/ }).count()) bad.push('there is no choice of difficulty');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // In the sight: elevation and traverse buttons, a zoom, and a message for each drill action.
  ['sight-pad', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 844, height: 390, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    const vis = () => page.evaluate(() => { const e = document.querySelector('#sight-pad'); return !!e && getComputedStyle(e).display !== 'none'; });
    if (await vis()) bad.push('the sight pad shows outside the sight');
    if (await page.locator('button.view[data-view=breech]').count()) bad.push('the breech view should be gone');
    const said = () => page.textContent('#msg');
    for (const [step, re] of [['openBreech', /Breech open/], ['load', /Round loaded/], ['openBreech', /Breech open|Round taken out/]]) {
      await page.click(`#controls [data-step="${step}"]`);
      if (!re.test(await said())) bad.push(step + ' says: ' + await said());
      await page.waitForTimeout(1700);
      if (step === 'openBreech' && re.source === 'Breech open') { await pickRound(page, 'ap'); if (!/selected/.test(await said())) bad.push('choosing a round says nothing: ' + await said()); }
    }
    await toView(page, 'sight'); await page.waitForTimeout(800);
    if (!(await vis())) bad.push('the sight pad is missing in the sight');
    if ((await page.evaluate(() => window.__cam.near)) < 3) bad.push('the sight clips too near: a distant tank flickers');
    const a0 = await page.evaluate(() => window.__ordAim()), f0 = await page.evaluate(() => window.__camera.fov);
    await page.click('#sight-pad [aria-label="Elevation up one minute"]'); await page.click('#sight-pad [aria-label="Traverse right one minute"]');
    const a1 = await page.evaluate(() => window.__ordAim());
    if (Math.abs(a1.elev - a0.elev - 1) > 1e-6 || Math.abs(a1.trav - a0.trav - 1) > 1e-6) bad.push('pad buttons did not lay one minute: ' + JSON.stringify([a0, a1]));
    for (let i = 0; i < 20; i++) await page.click('#sight-pad [aria-label="Zoom in"]');
    const f1 = await page.evaluate(() => window.__camera.fov);
    if (!(f1 < f0 * 0.3 && f1 > f0 * 0.2)) bad.push('zoom should end near a quarter of the field: ' + f0 + ' -> ' + f1);
    if (!/×4/.test(await page.textContent('#sight-pad .sp-group:last-child .sp-out'))) bad.push('zoom readout');
    await toView(page, 'crew'); await page.waitForTimeout(500);
    if (await vis()) bad.push('the sight pad stays after leaving the sight');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Saved data: export to a file, import it back (a bad file is refused), and an applied update returns to the main menu.
  ['save-data', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 700, query: B.STD_QUERY + '&menu=1&free=1', timeout: 60000 });
    const bad = [], fs = require('fs'), os = require('os'), path = require('path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ord-save-'));
    await page.evaluate(() => { localStorage.setItem('ord-best', JSON.stringify({ lead: 2 })); });
    await page.click('#mn-settings');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#mn-export')]).catch(() => [null]);
    if (!dl) bad.push('export gave no file'); else {
      const f = path.join(dir, 'save.json'); await dl.saveAs(f); const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (j.app !== 'ordnance' || JSON.parse(j.data['ord-best']).lead !== 2) bad.push('the exported file lacks the saved data: ' + JSON.stringify(j).slice(0, 200));
      fs.writeFileSync(path.join(dir, 'bad.json'), '{"nope":1}');
      await page.setInputFiles('#mn-import-file', path.join(dir, 'bad.json'));
      await page.waitForFunction(() => /not an Ordnance save/.test(document.querySelector('#mn-data-msg').textContent), null, { timeout: 5000 }).catch(
        () => bad.push('a bad file should be refused with a message'));
      j.data['ord-best'] = JSON.stringify({ lead: 3 }); fs.writeFileSync(path.join(dir, 'good.json'), JSON.stringify(j));
      await page.setInputFiles('#mn-import-file', path.join(dir, 'good.json'));
      await page.waitForFunction(() => window.__ready === true && JSON.parse(localStorage.getItem('ord-best')).lead === 3, null, { timeout: 20000 }).catch(
        () => bad.push('importing did not restore the data'));
    }
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // On a phone the menu must scroll: the page cancels touchmoves outside its scrolling panels, so each panel must be on the allow-list.
  ['menu-scroll', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 500, query: B.STD_QUERY + '&menu=1&free=1', timeout: 60000 });
    const bad = [];
    const probe = (sel) => page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return 'missing';
      const t = new Touch({ identifier: 1, target: el, clientX: 100, clientY: 200 });
      const ev = new TouchEvent('touchmove', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, scrolls: el.scrollHeight > el.clientHeight };
    }, sel);
    for (const sel of ['#menu .mn-box']) { const r = await probe(sel); if (r === 'missing' || r.prevented) bad.push(sel + ' touchmove is cancelled, so it cannot scroll on a phone'); }
    await page.click('#mn-settings').catch(() => {});
    const r2 = await probe('#menu .mn-box'); if (r2 !== 'missing' && r2.prevented) bad.push('settings view cancels touchmove');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Walls and sandbags: a shot is resolved by depth in the wall; people behind may be hit; HE bursts on the face.
  ['wall-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'brick', yawDeg: 0 }));
    await page.evaluate(() => window.__ordFire(10, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Reaches'), null, { timeout: 30000 });
    let txt = await page.textContent('#numbers');
    if (!/Perforated/.test(txt) || !/Tank/.test(txt)) bad.push('brick rows: ' + txt.slice(0, 300));
    await page.click('#card-close').catch(() => {});
    await page.evaluate(() => window.__setTarget({ kind: 'sandbags', layers: 3 }));
    await page.evaluate(() => window.__ordFire(10, 0, 'he'));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Lethal radius'), null, { timeout: 30000 });
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The shot log: only the shot that knocks the vehicle out is kept, a replay gives the same result hash, a share link opens in a fresh browser and replays to the same hash, CSV has a row.
  ['shot-log', async (c) => {
    const q = B.STD_QUERY + '&misfire=0&hangfire=0&year=1944';
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: q, timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__ordFire(10, 0));   // it goes through but does not knock the vehicle out
    await page.waitForFunction(() => window.__lastShot() && !window.__fx.flying, null, { timeout: 30000 });
    if ((await page.evaluate(() => [window.__lastShot().out.outcome, window.__shotLog().length].join())) !== 'perforated,0') bad.push('a hit that did not knock the vehicle out was logged');
    await page.evaluate(() => { window.__ordStep(200); });
    await page.evaluate(() => document.querySelector('[data-step=openBreech]').click()); await page.waitForTimeout(2500);
    if (await page.evaluate(() => window.__cases.children.length) !== 1) bad.push('the spent case should stay on the ground after the breech opens');
    const boreBefore = await page.evaluate(() => JSON.stringify([window.__bore.efc, window.__bore.heat]));
    await page.evaluate(() => { window.__marker = 7; window.__lay(25, 0); });
    await page.evaluate(() => window.__replay(window.__lastShot()));
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('replay did not match: ' + '' ));
    if (await page.evaluate(() => JSON.stringify([window.__bore.efc, window.__bore.heat])) !== boreBefore) bad.push('a replay changed the barrel (heat or rounds fired)');
    if (/Replay matches/.test(await page.textContent('#msg'))) bad.push('a matching replay should not show a message');
    if (await page.evaluate(() => document.querySelector('#controls').dataset.replay !== '1')) bad.push('replay did not switch the controls to replay mode');
    if (await page.evaluate(() => !!document.querySelector('.ctl-bar').offsetParent )) bad.push('the gun controls are still visible in replay mode');
    if (!(await page.isVisible('#replay-again')) || !(await page.isVisible('#replay-exit')) || !(await page.isVisible('#replay-share'))) bad.push('replay mode lacks Play again, Share replay or Exit');
    if ((await page.locator('#controls button:visible').count()) !== 3 || (await page.isVisible('#snap'))) bad.push(
      'replay mode should show only Play again, Share replay and Exit, and no camera button');
    if (await page.isVisible('#ammo-btn')) bad.push('replay mode should not offer the ammo menu');
    await page.evaluate(() => { document.querySelector('#msg').textContent = ''; }); await page.click('#replay-again');
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('Play again did not replay the shot'));
    await page.waitForFunction(() => !window.__fx.flying, null, { timeout: 40000 });
    await page.click('#replay-exit'); await page.waitForTimeout(500);   // leaving a replay inside a game: no reload, everything as it was
    {
      const o = await page.evaluate(() => ({ marker: window.__marker, aim: window.__ordAim(), replay: document.querySelector('#controls').dataset.replay, view: document.body.dataset.view,
        tabs: !!document.querySelector('.ctl-bar').offsetParent }));
      if (o.marker !== 7 || o.replay || !o.tabs || o.view !== 'crew' || Math.abs(o.aim.elev - 25) > 1e-6) bad.push('exiting a replay should restore the game: ' + JSON.stringify(o)); }
    await page.evaluate(() => window.__ordFire(10, 0));   // the second knocks it out
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 30000 }).catch(() => bad.push('the shot that knocked the vehicle out was not logged'));
    await page.waitForFunction(() => !window.__fx.flying, null, { timeout: 30000 });
    await page.evaluate(() => window.__replay(window.__shotLog()[0], { wait: true })); await page.waitForTimeout(300);
    await page.evaluate(() => { location.reload(); }); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    if ((await page.evaluate(() => window.__shotLog().length)) !== 1) bad.push('the shot log was lost on reload');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close(); return bad.length === 0 || bad.join('; ');
  }],
  // The second half, on its own so neither runs long: Replay on the shot report, a replay that waits for Play, the CSV, and a shared link.
  ['shot-log-share', async (c) => {
    const q = B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: q, timeout: 60000 });
    await page.evaluate(() => window.__ordFire(10, 0));   // it goes through but does not knock the vehicle out
    await page.waitForFunction(() => !document.getElementById('card').hidden, null, { timeout: 40000 }).catch(() => bad.push('the shot report did not open'));
    if (!(await page.evaluate(() => { const b = document.querySelector('#card-replay'); if (!b || b.hidden) return false; b.click(); return true; }))) bad.push('the shot report has no Replay button');
    await page.waitForFunction(() => window.__replayMatch === true && document.querySelector('#controls').dataset.replay === '1', null, { timeout: 45000 }).catch(
      () => bad.push('Replay on the shot report did not start the replay'));
    await page.waitForFunction(() => !window.__fx.flying, null, { timeout: 30000 });
    if (await page.evaluate(() => window.__shotLog().length)) bad.push('a hit that did not knock the vehicle out was logged');
    await page.evaluate(() => window.__replay(window.__lastShot(), { wait: true }));   // from the menu: it waits on the crew camera for Play
    await page.waitForTimeout(1500);
    if (Math.abs(await page.evaluate(() => window.__camera.position.x)) < 4 || (await page.evaluate(() => window.__fx.flying))) bad.push('a replay should wait on the side-on camera until Play');
    if ((await page.textContent('#replay-again')) !== 'Play') bad.push('the waiting replay button should say Play');
    await page.evaluate(() => {
      window.__views = [document.body.dataset.view];
      setInterval(() => { const v = document.body.dataset.view; if (window.__views[window.__views.length - 1] !== v) window.__views.push(v); }, 20);
    });
    await page.click('#replay-again');
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 45000 }).catch(() => bad.push('Play did not fire the replayed shot'));
    await page.waitForFunction(() => window.__views.includes('impact'), null, { timeout: 40000 }).catch(() => bad.push('a replay should turn to the target after the shell lands'));
    await page.waitForTimeout(3000); if (!(await page.evaluate(() => document.querySelector('#card').hidden))) bad.push('no shot report in a replay');
    {
      const v = (await page.evaluate(() => window.__views)).join('>');
      if (!/^(crew>)?fire(>shell)?(>fire)?>impact/.test(v)) bad.push('a replay should cut to the gun, ride the shell, then circle the target: ' + v);
    }
    await page.click('#replay-exit'); await page.waitForTimeout(500);
    await page.evaluate(() => window.__ordFire(10, 0));   // the second knocks it out
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 30000 }).catch(() => bad.push('the shot that knocked the vehicle out was not logged'));
    const link = await page.evaluate(async () => { const m = await import('/sim/shotlog.js'); return { code: m.encodeLink(window.__shotLog()[0]), csv: m.toCsv(window.__shotLog()) }; });
    if (link.csv.trim().split('\n').length !== 2) bad.push('csv rows: ' + link.csv);
    await page.evaluate(() => window.__openLog());
    if (!(await page.textContent('#shotlog-body')).includes('#1')) bad.push('log dialog has no row');
    await page.context().close();
    const p2 = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: q, timeout: 60000 });
    await p2.goto(`${c.base}/index.html?${q}&fresh=1&menu=0&sw=0#s=${link.code}`);   // a fresh visit by the link
    await p2.waitForSelector('#brief-x', { state: 'visible', timeout: 60000 }).then(() => p2.click('#brief-x')).catch(() => bad.push('a shared link shows no Start replay pop-up'));
    await p2.waitForFunction(() => window.__replayMatch === true, null, { timeout: 60000 }).catch(() => bad.push('shared link did not replay to the same result'));
    if (p2.errors.length) bad.push(p2.errors.join('; '));
    await p2.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The coach banner: the tutorial follows the drill to the first shot; a challenge counts shots, gives a verdict and can be restarted.
];
