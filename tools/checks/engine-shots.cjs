// Browser checks: kit, layout, demo, drill, shots, destructibles. Each is ['name', async (ctx) => true | 'failure detail'].
const B = require('../browser.cjs');
const { pastReplay, toView, pickRound, SIZES } = require('./helpers.cjs');
module.exports = [
  ['kit-loads', async (c) => {
    c.page = await B.openPage(c.browser, c.base, '/ui/kit.html');
    await B.waitSettled(c.page);
    return c.page.errors.length === 0 || c.page.errors.join('; ');
  }],
  ['layout', async (c) => {
    const bad = [];
    for (const [w, h] of SIZES) {
      await c.page.setViewportSize({ width: w, height: h });
      await c.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await c.page.evaluate(() => {
        const out = { overlap: [], small: [], wide: [], mode: document.body.dataset.mode };
        const panels = [...document.querySelectorAll('.pw-panel')];
        const rects = panels.map((p) => p.getBoundingClientRect());
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.overlap.push(panels[i].id + '/' + panels[j].id);
        }
        // Tick-boxes are tapped through their label row, so the label is the target.
        for (const el of document.querySelectorAll('button, select, a[href], label.pw-check')) {
          const q = el.getBoundingClientRect();
          if (q.width < 43.5 || q.height < 43.5) out.small.push(`${el.tagName} ${Math.round(q.width)}x${Math.round(q.height)}`);
        }
        if (document.documentElement.scrollWidth > innerWidth) out.wide.push('page');
        for (const p of panels) {
          const q = p.getBoundingClientRect();
          if (p.scrollWidth > p.clientWidth + 1) out.wide.push(p.id + ' content');
          if (q.left < 0 || q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5) out.wide.push(p.id + ' outside viewport');
        }
        return out;
      });
      if (r.overlap.length) bad.push(`${w}x${h} overlap ${r.overlap}`);
      if (r.small.length) bad.push(`${w}x${h} small taps ${r.small}`);
      if (r.wide.length) bad.push(`${w}x${h} too wide ${r.wide}`);
      const want = { 390: 'portrait-phone', 844: 'landscape-phone', 1440: 'desktop' }[w];
      if (r.mode !== want) bad.push(`${w}x${h} mode ${r.mode}`);
    }
    return bad.length === 0 || bad.join('; ');
  }],
  // The render engine (render/demo.html): loads, refines, stops drawing when still, draws while
  // something moves, and settles again. Starting WebGL on SwiftShader takes about 12 s.
  ['engine-demo', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/render/demo.html', { timeout: 60000 });
    c.demo = page;
    const bad = [];
    await B.waitSettled(page, 60000);
    let d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('still looping after settling');
    if (d.refining) bad.push('still refining after settling');
    const before = d.renders;
    await page.evaluate(() => window.__ordSpin(true));
    await page.evaluate(() => window.__ordStep(6));
    d = await page.evaluate(() => window.__ordDebug());
    if (!d.looping) bad.push('not drawing while an object moves');
    if (d.renders < before + 6) bad.push('step did not draw');
    await page.evaluate(() => window.__ordSpin(false));
    await page.evaluate(() => window.__ordStep(1));
    await B.waitSettled(page, 30000);
    d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('looping after the moving object stopped');
    if (page.errors.length) bad.push(page.errors.join('; '));
    return bad.length === 0 || bad.join('; ');
  }],
  // Firing: the controls change the aim, FIRE plays the shell back, the numbers card fills from the
  // impact event, the same aim gives the same numbers, and the page stops drawing afterwards.
  ['fire-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 844, height: 390, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    const card = () => page.evaluate(() => [...document.querySelectorAll('#numbers tr')].map((r) => r.textContent).join('|'));
    if (!(await card()).includes('--')) bad.push('card should start empty');
    await page.evaluate(() => window.__setTarget({ kind: 'none' })); 
    if (await page.locator('[data-tab]').count()) bad.push('the panel should have no tabs');
    await toView(page, 'sight');
    await page.click('#sight-pad [aria-label="Elevation up one minute"]');
    if (Math.abs((await page.evaluate(() => window.__ordAim())).elev - 1) > 1e-6 || !(await page.textContent('#sight-pad .sp-out')).startsWith('0')) bad.push('the sight pad did not lay one minute');
    await toView(page, 'crew');
    await page.evaluate(() => window.__ordFire(30, 0));
    await page.waitForFunction(() => !document.querySelector('#numbers').textContent.includes('--'), null, { timeout: 30000 });
    const first = await card();
    await B.waitSettled(page, 60000);
    let d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('still looping after the shot');
    await page.evaluate(() => { window.__bore.reset(); window.__ordFire(30, 0); });   // a cold barrel again: the same shot
    await page.waitForTimeout(300);
    await page.waitForFunction(() => !window.__ordDebug().animating, null, { timeout: 30000 });
    if ((await card()) !== first) bad.push('same aim gave different numbers');
    if (!/Range.*yd/.test(first)) bad.push('card: ' + first);
    if (await page.$('#card.collapsed')) await page.click('#card .collapse');   // short screens start with the card folded
    await page.evaluate(() => window.__setMetric(true));
    if (!(await card()).includes('m/s')) bad.push('metric toggle did not change the card');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The drill by hand: buttons walk the breech, the round and the gun through every step; a wrong
  // step says why; a handwheel drag and the breech lever (pointer events) do the same jobs.
  ['drill-flow', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    const st = () => page.evaluate(() => window.__ordDrill());
    const msg = () => page.textContent('#msg');
    const step = async (name) => { await page.click(`#controls [data-step="${name}"]`); await page.waitForTimeout(1700); };
    // buttons that make no sense now are hidden from the bar by FIRE
    const dis = (sel) => page.$eval(sel, (b) => b.hidden);
    if (!(await dis('#controls .ctl-fire'))) bad.push('FIRE should be hidden on an empty gun');
    if (!(await dis('#controls [data-step="unload"]'))) bad.push('Unload should be hidden on an empty gun');
    if (await dis('#controls [data-step="openBreech"]')) bad.push('Open breech should be shown');
    await step('openBreech');
    if ((await st()).breech !== 'open') bad.push('breech did not open');
    if (!(await dis('#controls .ctl-fire'))) bad.push('FIRE should be hidden with the breech open');
    if (await dis('#controls [data-step="load"]')) bad.push('Load should be shown: the first round is chosen by default');
    await pickRound(page, 'ap');
    await step('load');
    let s = await st();
    if (!(s.breech === 'closed' && s.chamber && s.chamber.kind === 'live' && s.cocked)) bad.push('load did not leave a cocked live round: ' + JSON.stringify(s));
    await page.click('#controls .ctl-fire');
    await page.waitForFunction(() => !document.querySelector('#numbers').textContent.includes('--'), null, { timeout: 30000 });
    await page.evaluate(() => document.querySelector('#card-close').click());   // the shot report is a pop up
    s = await st();
    if (s.chamber.kind !== 'case' || s.shots !== 1) bad.push('after the shot: ' + JSON.stringify(s));
    // a handwheel drag turns the elevation
    await toView(page, 'crew'); await B.waitSettled(page, 60000); await page.waitForTimeout(1500);
    const [wx, wy] = await page.evaluate(() => window.__ordScreenOf('elevHandwheel'));
    const e0 = (await page.evaluate(() => window.__ordAim())).elev;
    await page.mouse.move(wx + 8, wy); await page.mouse.down();
    for (let a = 0; a <= 1.6; a += 0.2) await page.mouse.move(wx + 8 * Math.cos(a), wy + 8 * Math.sin(a));
    await page.mouse.up();
    const e1 = (await page.evaluate(() => window.__ordAim())).elev;
    if (!(e1 > e0)) bad.push(`handwheel drag did not raise the elevation (${e0} -> ${e1})`);
    // the lever: a long downward drag opens the breech
    await B.waitSettled(page, 60000); await page.waitForTimeout(800);
    const [lx, ly] = await page.evaluate(() => window.__ordScreenOf('leverHit'));
    await page.mouse.move(lx, ly); await page.mouse.down(); await page.mouse.move(lx, ly + 40, { steps: 4 }); await page.mouse.move(lx, ly + 110, { steps: 4 }); await page.mouse.up();
    await page.waitForFunction(() => window.__ordDrill().breech === 'open', null, { timeout: 4000 }).catch(() => {});
    if ((await st()).breech !== 'open') bad.push('lever drag did not open the breech at ' + [lx, ly].map(Math.round) + ' over ' + (await page.evaluate(([x, y]) => {
      const e = document.elementFromPoint(x, y);
      return e ? e.tagName + '#' + e.id + '.' + e.className : 'none';
    }, [lx, ly])) + ' msg ' + (await page.textContent('#msg')) + ': ' + JSON.stringify(await st()));
    // the sight view draws the graticule
    await toView(page, 'sight'); await page.waitForTimeout(400);
    if (!(await page.evaluate(() => { const r = document.getElementById('reticle'); return !!r && r.style.display === 'block'; }))) bad.push('sight view has no graticule');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Armour: a plate in the way gives a verdict on the card, a hit mark on the plate and a section drawing.
  ['armour-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'plate', set: 'one', rangeYd: 100, thicknessMm: 30 }));
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Plate'), null, { timeout: 30000 });
    const txt = await page.textContent('#numbers');
    if (!/Perforated|Stopped|Ricochet/.test(txt)) bad.push('no verdict on the card: ' + txt.slice(0, 120));
    if ((await page.evaluate(() => window.__plates3d.group.children[0].children.filter((c) => c.userData.mat).length)) !== 1) bad.push('no hit mark on the plate');
    if (await page.$eval('#section', (e) => e.hidden)) bad.push('no section drawing');
    await toView(page, 'impact'); await page.waitForTimeout(1200);
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The start menu: scenario and gun are chosen outside the game; 1942 has no APDS round; the scenario sets the target and weather.
  ['start-menu', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 700, query: B.STD_QUERY + '&menu=1&setup=1&free=1', timeout: 60000 });
    const bad = [];
    if (await page.$eval('#menu', (e) => e.hidden)) bad.push('the menu did not show');
    const box = await page.$eval('#mn-box', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight }; });
    if (box.l < 0 || box.r > box.w + 1 || box.t < -1 || box.b > box.h + 1) bad.push('menu box off screen ' + JSON.stringify(box));
    const mains = await page.$$eval('#menu .mn-main', (b) => b.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
    if (!mains.join().startsWith('Tutorial,Free Range,Campaign') || !mains.join().endsWith('Settings,Shot Log')) bad.push('main menu options: ' + mains.join());
    await page.click('#mn-settings'); if (await page.$('#menu [aria-label="Difficulty"]')) bad.push('there is no choice of difficulty any more'); await page.click('#mn-done-g');
    await page.click('#mn-pick');
    if (await page.isVisible('[aria-label="Scenario"]')) bad.push('scenarios are shown before a weapon is chosen');
    await page.click('.mn-col-opt[data-year="1942"]');
    if (await page.$('#menu [aria-label="Scenario"] [data-id="soft"]')) bad.push('the HE-only scenario is offered for the 1942 gun');
    if ((await page.$$('#menu [aria-label="Scenario"] .mn-star')).length < 5) bad.push('scenarios lack their completion star');
    await page.click('#mn-back-l'); await page.click('.mn-col-opt[data-year="1944"]');
    if (!(await page.$('#menu [aria-label="Scenario"] [data-id="soft"]'))) bad.push('the soft-targets scenario is missing for the 1944 gun');
    await page.click('#menu [aria-label="Scenario"] [data-id="soft"]');
    { const t = await page.$eval('.mn-sum', (e) => e.textContent); if (!/3-ton truck/.test(t) || !/300 yd/.test(t) || !/°C/.test(t)) bad.push('the briefing summary is wrong: ' + t); }
    await page.click('#menu summary');
    if ((await page.$eval('#t-rangeYd', (i) => i.value)) !== '300') bad.push('the soft-targets scenario should start at 300 yd');
    if ((await page.$eval('.mn-setup .chip:text-is("3-ton truck")', (b) => b.getAttribute('aria-checked'))) !== 'true') bad.push('the scenario target (truck) is not selected');
    await page.click('#mn-back-b'); await page.click('#menu [aria-label="Scenario"] [data-id="long"]'); await page.click('#menu summary');
    if ((await page.$eval('#t-rangeYd', (i) => i.value)) !== '1000' || (await page.$eval('#w-windMph', (i) => i.value)) !== '10') bad.push('another scenario should show its own target and weather');
    await page.click('#mn-back-b'); await page.click('#mn-back-l'); await page.click('.mn-col-opt[data-year="1942"]');
    await page.click('#menu [aria-label="Scenario"] [data-id="duel"]'); await page.click('#menu summary');
    await page.fill('#t-rangeYd', '250'); await page.dispatchEvent('#t-rangeYd', 'change');
    await page.evaluate(() => { localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), view: 'sight' })); });
    await page.click('#mn-start');
    await page.waitForFunction(() => window.__ready === true && document.getElementById('menu').hidden, null, { timeout: 60000 });
    if (!(await page.$eval('[data-round="apds"]', (b) => b.hidden))) bad.push('APDS should not be offered in 1942');
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'crew') bad.push('a new scenario should open on the crew view');
    const d = await page.evaluate(() => Math.round(window.__plates()[0].c[0] / 0.9144));
    if (Math.abs(d - 250) > 12) bad.push('the range chosen on the menu (250 yd) was not applied: plate at ' + d + ' yd');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Switches and the camera view are remembered; the sight keeps its lines when the round changes; the Target view turns to the target.
  ['remembered', async (c) => {
    const q = B.STD_QUERY + '&year=1944';
    let page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 960, height: 540, query: q, timeout: 60000 });
    const bad = [];
    for (let k = 0; k < 5; k++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    const p0 = await page.evaluate(() => window.__camera.position.toArray());
    await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    const p1 = await page.evaluate(() => window.__camera.position.toArray());
    if (Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]) > 0.01 || Math.abs(p0[0]) < 0.3) bad.push('where the camera was left is not remembered: ' + p0.map(
      (v) => v.toFixed(2)) + ' then ' + p1.map((v) => v.toFixed(2)));
    await page.click('#trace-btn'); await page.click('#follow-btn');
    await toView(page, 'sight');
    await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    for (const w of ['#trace-btn', '#follow-btn']) if ((await page.getAttribute(w, 'aria-pressed')) !== 'true') bad.push('not remembered: ' + w);
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'crew') bad.push('the game did not start on the crew view');
    await toView(page, 'sight'); await page.waitForTimeout(500);
    await pickRound(page, 'apcbc'); await page.waitForTimeout(500);
    const ink = await page.evaluate(() => {
      const r = document.getElementById('reticle');
      if (!r) return -1;
      const g = r.getContext('2d'), x = Math.round(r.width / 2), y = Math.round(r.height / 2);
      return g.getImageData(x, y + 30, 1, 1).data[3] + g.getImageData(x + 30, y, 1, 1).data[3];
    });
    if (!(ink > 100)) bad.push('the sight lines vanished after changing the round (' + ink + ')');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.evaluate(() => window.__setTarget({ kind: 'plate', rangeYd: 200, set: 'slopes' }));
    await toView(page, 'crew');
    await toView(page, 'impact'); await page.waitForTimeout(1200);
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'impact') bad.push('the Target view is not available before a hit');
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Scenery and walls are breakable: a hit brings part of a wall down; shells and bursts knock down palms, stones and boards.
  ['destructible', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'brick', rangeYd: 100 }));
    await page.evaluate(() => window.__ordFire(10, 0));
    await page.waitForFunction(() => window.__plates3d.fallen > 0, null, { timeout: 30000 }).catch(() => bad.push('a hit on a brick wall did not bring any of it down'));
    const n = await page.evaluate(() => window.__breakAll());
    if (!(n > 0)) bad.push('no scenery was breakable'); if (await page.evaluate(() => window.__breakAll()) !== 0) bad.push('scenery broke twice');
    // a vehicle whose ammunition goes up blows apart: the turret and parts come down scattered on the floor, and the hulk burns
    await page.evaluate(() => window.__setTarget({ kind: 'panzer', rangeYd: 200 }));
    await page.evaluate(() => { window.__panzer3d.explode(); window.__panzer3d.setFire(true); });
    await page.waitForFunction(() => {
      const d = window.__panzer3d.debris();
      return d.length > 5 && d.every((p) => p.rest);
    }, null, { timeout: 30000 }).catch(() => bad.push('the blown-up parts did not come to rest'));
    const parts = await page.evaluate(() => window.__panzer3d.debris());
    const gy = await page.evaluate(() => window.__plates()[0].c[1] - 0);   // plate heights are above the ground: use the lowest part instead
    if (Math.max(...parts.map((p) => Math.hypot(p.x - parts[0].x, p.z - parts[0].z))) < 2) bad.push('the parts were not scattered');
    {
      const lows = parts.map((p) => p.low), lo = Math.min(...lows);
      if (lo < -0.3 || lo > 0.5) bad.push('parts did not come to rest on the ground: ' + lo.toFixed(2));
      const t = parts.find((p) => p.big);
      if (!t || Math.abs(t.low) > 0.15) bad.push('the turret should lie on the ground, its lowest point at ' + (t ? t.low.toFixed(2) : 'n/a'));
    }
    void gy;
    if (!(await page.evaluate(() => window.__panzer3d.burning))) bad.push('the wreck should burn');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Offline play and updates: the app caches itself, starts with no network, finds a newer build, and only switches when told to.
    ...[false, true].map((auto) => [auto ? 'update-on-menu' : 'offline-update', async (c) => {   // auto: the main menu is up, so a new build is applied with no tap
      const http = require('http'), fs = require('fs'), path = require('path');
      const root = path.join(__dirname, '..', '..'), types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json',
        '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
      let bump = false;
      const srv = http.createServer((req, res) => {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
        const f = path.join(root, p);
        if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
        let body = fs.readFileSync(f);
        if (bump && ['/sw.js', '/precache.json', '/version.js'].includes(p)) body = Buffer.from(body.toString().replace(/(const BUILD = |"build": |build: )(\d+)/, (m, a, n) => a + (Number(n) + 1)));
        res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
      });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      const base = 'http://localhost:' + srv.address().port, bad = [];
      try {
        const page = await B.openPage(c.browser, base, '/index.html', { width: 390, height: 780, query: B.STD_QUERY + '&sw=1&menu=1&free=1', timeout: 60000 });
        await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30000 });
        const info = await page.evaluate(async () => {
          const ks = (await caches.keys()).filter((k) => k !== 'ordnance-models');
          const n = (await (await caches.open(ks[0])).keys()).length;
          return { ks, n };
        });
        const want = JSON.parse(fs.readFileSync(path.join(root, 'precache.json'), 'utf8'));
        if (info.ks.length !== 1 || info.ks[0] !== 'ordnance-b' + want.build) bad.push('cache names ' + info.ks);
        if (info.n < want.files.length - 1) bad.push(`cached ${info.n} of ${want.files.length} files`);
        // the models are not fetched on install but in the background afterwards, all of them; then they are there with no network
        if (want.files.some((f) => f.startsWith('models/'))) bad.push('models are fetched on install');
        const kept = () => page.evaluate(async () => (await (await caches.open('ordnance-models')).keys()).map((k) => k.url.split('/').slice(-2).join('/')).sort());
        const all = Object.entries(want.models).map(([f, h]) => f + '?h=' + h).sort();
        await page.waitForFunction(() => /Ready/.test(document.querySelector('#mn-offline').textContent), null, { timeout: 60000 }).catch(() => bad.push('the settings screen never said the game is ready to play offline'));
        if (String(await kept()) !== String(all)) bad.push(`kept ${(await kept()).length} of ${all.length} models`);
        // offline: reload with no network
        await page.context().setOffline(true);
        await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
        if (!(await page.locator('#cog').count())) bad.push('the game did not start offline');
        if (!(await page.evaluate(async () => (await (await fetch('models/m13.glb')).arrayBuffer()).byteLength > 1e5).catch(() => false))) bad.push('the kept model is not there offline');
        await page.context().setOffline(false);
        // a newer build is published: Check for updates finds it, the bar appears, and the build changes only after Restart
        bump = true;
        if (!auto) await page.evaluate(() => { document.getElementById('menu').hidden = true; });   // in a game: the bar, not a restart
        if (auto) await page.evaluate(() => { window.__marker = 1; });
        const found = await page.evaluate(() => window.__checkUpdate()).catch(() => 'ready');   // on the menu the page restarts under us
        if (found !== 'ready') bad.push('the update check did not find the newer build');
        if (!auto && await page.$eval('#update-bar', (e) => e.hidden)) bad.push('the update bar did not show');
        if (!auto) {
          const before = await page.evaluate(() => caches.keys());
          if (before.length < 2) bad.push('the new build should be cached alongside the old: ' + before);
          await page.evaluate(() => { window.__marker = 1; sessionStorage.setItem('ord-started', '1'); });
          await page.click('#update-go');
        }
        await page.waitForFunction(() => window.__marker === undefined && window.__ready === true, null, { timeout: 60000 });
        if (await page.evaluate(() => sessionStorage.getItem('ord-started'))) bad.push('after an update the game should go back to the main menu');
        const after = (await page.evaluate(() => caches.keys())).filter((k) => k !== 'ordnance-models');
        if (after.length !== 1 || after[0] !== 'ordnance-b' + (want.build + 1)) bad.push('after Restart the cache should be the new build only: ' + after);
        if (page.errors.length) bad.push(page.errors.join('; '));
        await page.context().close();
      } finally { srv.close(); }
      return bad.length === 0 || bad.join('; ');
    }]),
  // Follow: the camera rides the shell while it flies, then goes back to the view it had.
  ['follow-shell', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'none' })); 
    await page.click('#follow-btn');
    await page.evaluate(() => window.__ordFire(30, 0));
    await page.waitForTimeout(300);
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'shell') bad.push('did not ride the shell');
    await page.waitForFunction(() => !document.querySelector('#numbers').textContent.includes('--'), null, { timeout: 30000 });
    await B.waitSettled(page, 60000);
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'crew') bad.push('did not return to the crew view: ' + await page.evaluate(() => document.body.dataset.view));
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A Panzer III: the shot meets an armour area, the card names it and the tank's state.
  ['panzer-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'panzer', version: 'III', rangeYd: 100 }));
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Area hit'), null, { timeout: 30000 });
    const txt = await page.textContent('#numbers');
    if (!/Tank/.test(txt) || !/Effect/.test(txt)) bad.push('no tank rows: ' + txt.slice(0, 200));
    if ((await page.evaluate(() => window.__plates().length)) < 12) bad.push('the tank has too few plates');
    // the marks lie on the tank's own parts (range/wrap.js), not on flat cards that stick out beside it
    if (!(await page.evaluate(() => { const w = window.__plates3d.worn; return w.length > 0 && w.every((q) => { for (let o = q; o; o = o.parent) if (o === window.__panzer3d.group) return true; return false; }); }))) bad.push('the hit left no marks on the tank itself');
    await toView(page, 'impact'); await page.waitForTimeout(1200);
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Soft vehicles: an AP shot goes through a truck; an HE round bursts on a halftrack and reports what the fragments did.
  ['soft-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'truck', yawDeg: 90 }));
    if ((await page.evaluate(() => window.__plates().length)) < 8) bad.push('the truck has too few plates');
    await page.evaluate(() => window.__ordFire(20, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Area hit'), null, { timeout: 30000 });
    let txt = await page.textContent('#numbers');
    if (!/Perforated/.test(txt) || !/Tank/.test(txt)) bad.push('truck shot rows: ' + txt.slice(0, 250));
    await page.click('#card-close').catch(() => {}); await page.waitForTimeout(3500); await pastReplay(page);
    await page.evaluate(() => window.__setTarget({ kind: 'halftrack' }));
    await page.evaluate(() => window.__ordFire(20, 0, 'he'));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Lethal radius'), null, { timeout: 30000 });
    txt = await page.textContent('#numbers');
    if (!/Effect/.test(txt)) bad.push('HE on halftrack: no Effect row: ' + txt.slice(0, 300));
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The shot report: opens about 2 s after the shell stops, shows the section image, can be switched off in the View tab;
  // the drill buttons cannot be pressed while the gun is moving.
];
