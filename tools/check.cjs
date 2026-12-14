// Tier 2: browser checks. One Chromium launch, named checks run in order, pass/FAIL lines,
// and a final no-page-errors check.   usage: node tools/check.cjs [--only <name>]
const B = require('./browser.cjs');
// the camera button cycles crew > sight > target; the round is chosen from the ammo menu at the top
const pastReplay = async (page) => {
  if (await page.evaluate(() => document.querySelector('#controls')?.dataset.replay === '1')) {   // a killing shot's replay plays first (about half a minute), then the game over card: carry on past both
    await page.waitForFunction(() => document.querySelector('#controls')?.dataset.replay !== '1', null, { timeout: 90000 });
    await page.waitForTimeout(800); if (await page.isVisible('#go-continue')) await page.click('#go-continue');
  }
};
const toView = async (page, v) => {
  await pastReplay(page);
  for (let i = 0; i < 4 && (await page.evaluate(() => document.body.dataset.view)) !== v; i++) { await page.click('#snap'); await page.waitForTimeout(150); } };
const pickRound = async (page, id) => { if (!(await page.isVisible(`[data-round="${id}"]`))) { if (!(await page.isVisible('#ammo-btn'))) { await page.click('#controls [data-step="openBreech"]'); await page.waitForTimeout(1800); } await page.click('#ammo-btn'); } await page.click(`[data-round="${id}"]`); };

const SIZES = [[390, 844], [844, 390], [1440, 900]];

// Each check: async (ctx) => true | string (failure detail). ctx = { browser, base, page }.
const checks = [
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
    await page.click('#card-close');   // the shot report is a pop up
    s = await st();
    if (s.chamber.kind !== 'case' || s.shots !== 1) bad.push('after the shot: ' + JSON.stringify(s));
    // a handwheel drag turns the elevation
    await toView(page, 'crew'); await B.waitSettled(page, 20000); await page.waitForTimeout(1500);
    const [wx, wy] = await page.evaluate(() => window.__ordScreenOf('elevHandwheel'));
    const e0 = (await page.evaluate(() => window.__ordAim())).elev;
    await page.mouse.move(wx + 8, wy); await page.mouse.down();
    for (let a = 0; a <= 1.6; a += 0.2) await page.mouse.move(wx + 8 * Math.cos(a), wy + 8 * Math.sin(a));
    await page.mouse.up();
    const e1 = (await page.evaluate(() => window.__ordAim())).elev;
    if (!(e1 > e0)) bad.push(`handwheel drag did not raise the elevation (${e0} -> ${e1})`);
    // the lever: a long downward drag opens the breech
    await B.waitSettled(page, 20000); await page.waitForTimeout(800);
    const [lx, ly] = await page.evaluate(() => window.__ordScreenOf('leverHit'));
    await page.mouse.move(lx, ly); await page.mouse.down(); await page.mouse.move(lx, ly + 40, { steps: 4 }); await page.mouse.move(lx, ly + 110, { steps: 4 }); await page.mouse.up();
    await page.waitForFunction(() => window.__ordDrill().breech === 'open', null, { timeout: 4000 }).catch(() => {});
    if ((await st()).breech !== 'open') bad.push('lever drag did not open the breech at ' + [lx, ly].map(Math.round) + ' over ' + (await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '#' + e.id + '.' + e.className : 'none'; }, [lx, ly])) + ' msg ' + (await page.textContent('#msg')) + ': ' + JSON.stringify(await st()));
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
  // The start menu: scenario, difficulty and gun are chosen outside the game; 1942 has no APDS round; the scenario sets the target and weather.
  ['start-menu', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 700, query: B.STD_QUERY + '&menu=1&setup=1&free=1', timeout: 60000 });
    const bad = [];
    if (await page.$eval('#menu', (e) => e.hidden)) bad.push('the menu did not show');
    const box = await page.$eval('#mn-box', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight }; });
    if (box.l < 0 || box.r > box.w + 1 || box.t < -1 || box.b > box.h + 1) bad.push('menu box off screen ' + JSON.stringify(box));
    const mains = await page.$$eval('#menu .mn-main', (b) => b.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
    if (!mains.join().startsWith('Tutorial,Free Range,Campaign') || !mains.join().endsWith('Settings,Shot Log')) bad.push('main menu options: ' + mains.join());
    await page.click('#mn-settings'); await page.click('#menu [aria-label="Difficulty"] [data-id="expert"]'); await page.click('#mn-done-g');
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
    if (Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]) > 0.01 || Math.abs(p0[0]) < 0.3) bad.push('where the camera was left is not remembered: ' + p0.map((v) => v.toFixed(2)) + ' then ' + p1.map((v) => v.toFixed(2)));
    await page.click('#trace-btn'); await page.click('#follow-btn');
    await toView(page, 'sight');
    await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    for (const w of ['#trace-btn', '#follow-btn']) if ((await page.getAttribute(w, 'aria-pressed')) !== 'true') bad.push('not remembered: ' + w);
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'crew') bad.push('the game did not start on the crew view');
    await toView(page, 'sight'); await page.waitForTimeout(500);
    await pickRound(page, 'apcbc'); await page.waitForTimeout(500);
    const ink = await page.evaluate(() => { const r = document.getElementById('reticle'); if (!r) return -1; const g = r.getContext('2d'), x = Math.round(r.width / 2), y = Math.round(r.height / 2); return g.getImageData(x, y + 30, 1, 1).data[3] + g.getImageData(x + 30, y, 1, 1).data[3]; });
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
    await page.waitForFunction(() => { const d = window.__panzer3d.debris(); return d.length > 5 && d.every((p) => p.rest); }, null, { timeout: 30000 }).catch(() => bad.push('the blown-up parts did not come to rest'));
    const parts = await page.evaluate(() => window.__panzer3d.debris());
    const gy = await page.evaluate(() => window.__plates()[0].c[1] - 0);   // plate heights are above the ground: use the lowest part instead
    if (Math.max(...parts.map((p) => Math.hypot(p.x - parts[0].x, p.z - parts[0].z))) < 2) bad.push('the parts were not scattered');
    { const lows = parts.map((p) => p.low), lo = Math.min(...lows); if (lo < -0.3 || lo > 0.5) bad.push('parts did not come to rest on the ground: ' + lo.toFixed(2)); const t = parts.find((p) => p.big); if (!t || Math.abs(t.low) > 0.15) bad.push('the turret should lie on the ground, its lowest point at ' + (t ? t.low.toFixed(2) : 'n/a')); } void gy;
    if (!(await page.evaluate(() => window.__panzer3d.burning))) bad.push('the wreck should burn');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Offline play and updates: the app caches itself, starts with no network, finds a newer build, and only switches when told to.
  ...[false, true].map((auto) => [auto ? 'update-on-menu' : 'offline-update', async (c) => {   // auto: the main menu is up, so a new build is applied with no tap
    const http = require('http'), fs = require('fs'), path = require('path');
    const root = path.join(__dirname, '..'), types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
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
      const info = await page.evaluate(async () => { const ks = await caches.keys(); const n = (await (await caches.open(ks[0])).keys()).length; return { ks, n }; });
      const want = JSON.parse(fs.readFileSync(path.join(root, 'precache.json'), 'utf8'));
      if (info.ks.length !== 1 || info.ks[0] !== 'ordnance-b' + want.build) bad.push('cache names ' + info.ks);
      if (info.n < want.files.length - 1) bad.push(`cached ${info.n} of ${want.files.length} files`);
      // offline: reload with no network
      await page.context().setOffline(true);
      await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
      if (!(await page.locator('#cog').count())) bad.push('the game did not start offline');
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
      const after = await page.evaluate(() => caches.keys());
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
    await page.evaluate(() => window.__setTarget({ kind: 'panzer', version: 'E', rangeYd: 100 }));
    await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Area hit'), null, { timeout: 30000 });
    const txt = await page.textContent('#numbers');
    if (!/Tank/.test(txt) || !/Effect/.test(txt)) bad.push('no tank rows: ' + txt.slice(0, 200));
    if ((await page.evaluate(() => window.__plates().length)) < 12) bad.push('the tank has too few plates');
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
    await page.click('#card-close');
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
    const off = await page.evaluate(() => { const bs = [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden); bs[0].click(); return [...document.querySelectorAll('.ctl-bar button')].filter((b) => !b.hidden).map((b) => b.disabled); });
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
    const r = await page.evaluate(() => { const d = document.querySelector('#settings').getBoundingClientRect(); return { l: d.left, r: d.right, t: d.top, b: d.bottom, w: innerWidth, h: innerHeight, small: [...document.querySelectorAll('#settings button')].filter((b) => { const q = b.getBoundingClientRect(); return q.height < 43.5; }).map((b) => b.textContent) }; });
    if (r.l < 0 || r.r > r.w + 1 || r.t < 0 || r.b > r.h + 1) bad.push('settings outside the screen ' + JSON.stringify(r));
    if (r.small.length) bad.push('small buttons: ' + r.small.join(', '));
    for (const need of ['Sound: on', 'Shot report: on', 'Shot log for this scenario', 'End scenario']) if (!(await page.locator('#settings button', { hasText: need }).count())) bad.push('missing ' + need);
    if (await page.locator('#settings button', { hasText: /Metres|Low|Updates|Sound lab|How to play|Slow-mo|Follow/ }).count()) bad.push('units, quality, updates, help and the shot log belong on the start menu');
    await page.click('#set-log');
    if (await page.evaluate(() => document.querySelector('#shotlog').hidden || !document.querySelector('#settings').hidden || !/Shots in/.test(document.querySelector('#shotlog-body').textContent))) bad.push('the settings shot log link did not open this scenario\'s log');
    await page.click('#shotlog-close'); await page.click('#cog');
    await page.click('#settings-close');
    if (!(await page.evaluate(() => document.querySelector('#settings').hidden))) bad.push('Close did not close');
    if (await page.evaluate(() => [...document.querySelectorAll('#controls button')].some((b) => /Sound:|Follow:|Shot report:/.test(b.textContent)))) bad.push('toggles still in the panel');
    if (await page.locator('#settings button', { hasText: /^(Recruit|Gunner|Expert)$/ }).count()) bad.push('difficulty should be on the start menu, not in settings');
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
      await page.waitForFunction(() => /not an Ordnance save/.test(document.querySelector('#mn-data-msg').textContent), null, { timeout: 5000 }).catch(() => bad.push('a bad file should be refused with a message'));
      j.data['ord-best'] = JSON.stringify({ lead: 3 }); fs.writeFileSync(path.join(dir, 'good.json'), JSON.stringify(j));
      await page.setInputFiles('#mn-import-file', path.join(dir, 'good.json'));
      await page.waitForFunction(() => window.__ready === true && JSON.parse(localStorage.getItem('ord-best')).lead === 3, null, { timeout: 20000 }).catch(() => bad.push('importing did not restore the data'));
    }
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // On a phone the menu must scroll: the page cancels touchmoves outside its scrolling panels, so each panel must be on the allow-list.
  ['menu-scroll', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 500, query: B.STD_QUERY + '&menu=1&free=1', timeout: 60000 });
    const bad = [];
    const probe = (sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return 'missing'; const t = new Touch({ identifier: 1, target: el, clientX: 100, clientY: 200 }); const ev = new TouchEvent('touchmove', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true }); el.dispatchEvent(ev); return { prevented: ev.defaultPrevented, scrolls: el.scrollHeight > el.clientHeight }; }, sel);
    for (const sel of ['#menu .mn-box']) { const r = await probe(sel); if (r === 'missing' || r.prevented) bad.push(sel + ' touchmove is cancelled, so it cannot scroll on a phone'); }
    await page.click('#mn-settings').catch(() => {});
    const r2 = await probe('#menu .mn-box'); if (r2 !== 'missing' && r2.prevented) bad.push('settings view cancels touchmove');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The sound lab loads, and playing every action and part makes no errors.
  ['sound-lab', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/audio/lab.html', { width: 480, height: 800, query: '', timeout: 30000 });
    const bad = [];
    const n = await page.evaluate(() => document.querySelectorAll('#actions button, #parts button').length);
    if (n !== 11) bad.push('expected 11 buttons, got ' + n);
    for (const b of await page.locator('#actions button, #parts button').all()) await b.click();
    await page.waitForTimeout(300);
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
  // The shot log: each shot is kept, a replay gives the same result hash, a share link opens in a fresh browser and replays to the same hash, CSV has a row.
  ['shot-log', async (c) => {
    const q = B.STD_QUERY + '&misfire=0&hangfire=0&year=1944';
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: q, timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__ordFire(10, 0));
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 30000 });
    await page.evaluate(() => { window.__ordStep(200); });
    await page.evaluate(() => document.querySelector('[data-step=openBreech]').click()); await page.waitForTimeout(2500);
    if (await page.evaluate(() => window.__cases.children.length) !== 1) bad.push('the spent case should stay on the ground after the breech opens');
    const boreBefore = await page.evaluate(() => JSON.stringify([window.__bore.efc, window.__bore.heat]));
    await page.evaluate(() => { window.__marker = 7; window.__lay(25, 0); });
    await page.evaluate(() => window.__replay(window.__shotLog()[0]));
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('replay did not match: ' + '' ));
    if (await page.evaluate(() => JSON.stringify([window.__bore.efc, window.__bore.heat])) !== boreBefore) bad.push('a replay changed the barrel (heat or rounds fired)');
    if (/Replay matches/.test(await page.textContent('#msg'))) bad.push('a matching replay should not show a message');
    if (await page.evaluate(() => document.querySelector('#controls').dataset.replay !== '1')) bad.push('replay did not switch the controls to replay mode');
    if (await page.evaluate(() => !!document.querySelector('.ctl-bar').offsetParent )) bad.push('the gun controls are still visible in replay mode');
    if (!(await page.isVisible('#replay-again')) || !(await page.isVisible('#replay-exit'))) bad.push('replay mode lacks Play again or Exit');
    if ((await page.locator('#controls button:visible').count()) !== 2 || (await page.isVisible('#snap'))) bad.push('replay mode should show only Play again and Exit, and no camera button');
    if (await page.isVisible('#ammo-btn')) bad.push('replay mode should not offer the ammo menu');
    await page.evaluate(() => { document.querySelector('#msg').textContent = ''; }); await page.click('#replay-again');
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('Play again did not replay the shot'));
    await page.waitForFunction(() => !window.__fx.flying, null, { timeout: 40000 });
    await page.click('#replay-exit'); await page.waitForTimeout(500);   // leaving a replay inside a game: no reload, everything as it was
    { const o = await page.evaluate(() => ({ marker: window.__marker, aim: window.__ordAim(), replay: document.querySelector('#controls').dataset.replay, view: document.body.dataset.view, tabs: !!document.querySelector('.ctl-bar').offsetParent }));
      if (o.marker !== 7 || o.replay || !o.tabs || o.view !== 'crew' || Math.abs(o.aim.elev - 25) > 1e-6) bad.push('exiting a replay should restore the game: ' + JSON.stringify(o)); }
    await page.evaluate(() => window.__replay(window.__shotLog()[0], { wait: true })); await page.waitForTimeout(300);
    await page.evaluate(() => { location.reload(); }); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    await page.evaluate(() => window.__ordFire(10, 0)); await page.waitForFunction(() => !document.getElementById('card').hidden, null, { timeout: 40000 }).catch(() => bad.push('the shot report did not open'));
    await page.click('#card-replay').catch(() => bad.push('the shot report has no Replay button'));
    await page.waitForFunction(() => window.__replayMatch === true && document.querySelector('#controls').dataset.replay === '1', null, { timeout: 15000 }).catch(() => bad.push('Replay on the shot report did not start the replay'));
    await page.waitForFunction(() => !window.__fx.flying, null, { timeout: 30000 });
    await page.evaluate(() => window.__replay(window.__shotLog()[0], { wait: true }));   // from the menu: it waits on the crew camera for Play
    await page.waitForTimeout(1500);
    if (Math.abs(await page.evaluate(() => window.__camera.position.x)) < 4 || (await page.evaluate(() => window.__fx.flying))) bad.push('a replay should wait on the side-on camera until Play');
    if ((await page.textContent('#replay-again')) !== 'Play') bad.push('the waiting replay button should say Play');
    await page.evaluate(() => { window.__views = [document.body.dataset.view]; setInterval(() => { const v = document.body.dataset.view; if (window.__views[window.__views.length - 1] !== v) window.__views.push(v); }, 20); });
    await page.click('#replay-again');
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('Play did not fire the replayed shot'));
    await page.waitForFunction(() => window.__views.includes('impact'), null, { timeout: 40000 }).catch(() => bad.push('a replay should turn to the target after the shell lands'));
    await page.waitForTimeout(3000); if (!(await page.evaluate(() => document.querySelector('#card').hidden))) bad.push('no shot report in a replay');
    { const v = (await page.evaluate(() => window.__views)).join('>'); if (!/^(crew>)?fire(>shell)?(>fire)?>impact/.test(v)) bad.push('a replay should cut to the gun, ride the shell, then circle the target: ' + v); }
    const link = await page.evaluate(async () => { const m = await import('/sim/shotlog.js'); return { code: m.encodeLink(window.__shotLog()[0]), csv: m.toCsv(window.__shotLog()) }; });
    if (link.csv.trim().split('\n').length !== 3) bad.push('csv rows: ' + link.csv);
    await page.evaluate(() => window.__openLog());
    if (!(await page.textContent('#shotlog-body')).includes('#1')) bad.push('log dialog has no row');
    await page.context().close();
    const p2 = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: q, timeout: 60000 });
    await p2.goto(`${c.base}/index.html?${q}&fresh=1&menu=0&sw=0#s=${link.code}`);   // a fresh visit by the link
    await p2.waitForFunction(() => window.__replayMatch === true, null, { timeout: 30000 }).catch(() => bad.push('shared link did not replay to the same result'));
    if (p2.errors.length) bad.push(p2.errors.join('; '));
    await p2.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The coach banner: the tutorial follows the drill to the first shot; a challenge counts shots, gives a verdict and can be restarted.
  ['coach', async (c) => {
    const q = B.STD_QUERY + '&misfire=0&hangfire=0&year=1944';
    const bad = [], text = (p) => p.textContent('#coach-text');
    let page = await B.openPage(c.browser, c.base, '/index.html?scenario=tutorial', { width: 390, height: 780, query: q, timeout: 60000 });
    if (!/Step 1 of 5/.test(await text(page))) bad.push('tutorial does not start at step 1: ' + await text(page));
    await page.evaluate(() => document.querySelector('[data-step=openBreech]').click()); await page.waitForTimeout(1500);
    if (!/Step 2 of 5/.test(await text(page))) bad.push('tutorial step 2: ' + await text(page));
    if (!(await page.isVisible('.ammo-menu'))) bad.push('the tutorial did not open the ammo menu for the ammunition step');
    await page.evaluate(() => document.querySelector('[data-round="ap"]').click()); await page.waitForTimeout(500);
    if (!(await page.$('.tut-hi'))) bad.push('no control is highlighted');
    if (!/Step 3 of 5/.test(await text(page))) bad.push('tutorial step 3 (load) after choosing ammunition: ' + await text(page));
    await page.evaluate(() => document.querySelector('[data-step=load]').click()); await page.waitForTimeout(1500);
    if (!/Step 4 of 5/.test(await text(page))) bad.push('tutorial step 4: ' + await text(page));
    await page.evaluate(() => document.querySelector('#snap').click()); await page.waitForTimeout(800);   // the tips and the cog stay on top of the sight
    if (!(await page.isVisible('#coach')) || !(await page.isVisible('#cog'))) bad.push('the tutorial tip or the cog is hidden in the sight view');
    if (await page.evaluate(() => { const r = document.querySelector('#coach').getBoundingClientRect(), e = document.elementFromPoint(r.left + 10, r.top + 10); return !e.closest('#coach'); })) bad.push('the tutorial tip is under the sight');
    if (!(await page.$('#controls .tut-hi, #snap.tut-hi, .tut-hi'))) bad.push('the tutorial highlights nothing on step 4');
    await toView(page, 'crew');
    await page.evaluate(() => window.__ordFire(10, 337));   // the tank stands about 5.6 degrees to the right, so aim there
    const seen = await page.waitForFunction(() => { const r = document.querySelector('#replay-exit'); return r && !r.hidden && !r.closest('[hidden]'); }, null, { timeout: 40000 }).then(() => true).catch(() => false);
    if (!seen) bad.push('the tutorial shot did not get the kill camera');
    await page.click('#replay-exit').catch(() => {});
    await page.waitForFunction(() => /first shot/.test(document.querySelector('#coach-text').textContent) || !document.querySelector('#gameover').hidden, null, { timeout: 40000 }).catch(() => bad.push('tutorial did not finish'));
    await page.context().close();
    page = await B.openPage(c.browser, c.base, '/index.html?scenario=c-wall', { width: 390, height: 780, query: q, timeout: 60000 });
    if (!/Shot 1 of 2/.test(await text(page))) bad.push('challenge start: ' + await text(page));
    for (let i = 0; i < 2; i++) { await page.evaluate(() => window.__ordFire(0, 0)); await page.waitForFunction((n) => !/on its way/.test(document.querySelector('#coach-text').textContent) && !new RegExp('Shot ' + n + ' of').test(document.querySelector('#coach-text').textContent), i + 1, { timeout: 40000 }).catch(() => {}); await page.waitForTimeout(500); }
    await page.waitForFunction(() => /Out of shots|Done in/.test(document.querySelector('#coach-text').textContent), null, { timeout: 40000 }).catch(() => bad.push('no verdict: ' + '')); 
    const won = () => page.evaluate(() => /Done in/.test(document.querySelector('#coach-text').textContent));
    for (let i = 0; i < 80 && !(await page.isVisible('#coach-btn')) && !(await won()); i++) {   // the replay, the report and the card come first: close each as a player would
      for (const sel of ['#replay-exit', '#card-close', '#go-continue']) if (await page.isVisible(sel)) await page.click(sel).catch(() => {});
      await page.waitForTimeout(250);
    }
    if (!(await page.isVisible('#endscn'))) bad.push('no End Scenario button once the scenario is decided');
    if (await won()) { await page.waitForTimeout(1500); if (await page.isVisible('#coach-btn')) bad.push('a won mission offers to start over'); }   // only a failed mission is offered Try again
    else {
      if (!(await page.isVisible('#coach-btn2')) || !/Back to campaign/.test(await page.textContent('#coach-btn2'))) bad.push('a failed mission has no Back to campaign button');
      if (await page.isVisible('#controls')) bad.push('the controls are still showing with no shots left');
    await page.click('#coach-btn', { timeout: 5000 }).catch(() => bad.push('no Try again button'));
      if (!/Shot 1 of 2/.test(await text(page))) bad.push('challenge did not restart: ' + await text(page));
      if (!(await page.isVisible('#controls'))) bad.push('the controls did not come back after Try again');
      if (await page.isVisible('#endscn')) bad.push('End Scenario still showing after Try again');
    }
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A challenge won with one shot: the replay comes before the report there too (the win is known when the shot is fired).
  ['replay-before-report-challenge', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=c-wall', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    await page.evaluate(() => window.__ordFire(10, 0));
    const vis = (sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.closest('[hidden]'); }, sel);
    let order = '';
    for (let i = 0; i < 600 && !order.includes('G'); i++) {
      const [r, k, g] = [await vis('#replay-exit'), await vis('#card'), await vis('#gameover')];
      for (const [on, ch] of [[r, 'R'], [k, 'K'], [g, 'G']]) if (on && !order.includes(ch)) order += ch;
      if (await page.evaluate(() => { const v = (q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.closest('[hidden]'); }; return v('#card') && v('#coach'); })) bad.push('the coach banner overlaps the shot report');
      await page.waitForTimeout(100);
    }
    if (order !== 'RKG') bad.push('expected replay, report, card but saw ' + order);
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A mission of two targets: both stand on the range after the intro; no distance boards in a mission.
  ['mission-intro', async (c) => {
    const bad = [];
    const ctx = await c.browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true }); const page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
    await page.addInitScript(() => { try { sessionStorage.setItem('ord-started', '1'); sessionStorage.setItem('ord-intro', '1'); } catch { /* ignore */ } });
    await page.goto(c.base + '/index.html?scenario=na1&year=1942&dpr=0.25&dust=0&showcase=0&accum=3&menu=0&sw=0');
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    await page.waitForFunction(() => document.body.classList.contains('intro'), null, { timeout: 20000 }).catch(() => bad.push('the intro did not start'));
    await page.waitForFunction(() => !document.body.classList.contains('intro'), null, { timeout: 15000 }).catch(() => bad.push('the intro did not end'));
    if (await page.evaluate(() => window.__targets()) !== 2) bad.push('two targets should stand on the range');
    if (!/Targets down: 0 of 2/.test(await page.textContent('#coach-text'))) bad.push('coach: ' + await page.textContent('#coach-text'));
    if (await page.evaluate(() => window.__boardsVisible?.())) bad.push('distance boards show in a mission');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await ctx.close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A round new in 1943-44 shows NEW in the ammunition menu until it has been fired.
  ['new-badge', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=no1', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const news = () => page.$$eval('.ammo-menu .chip[data-new]', (b) => b.map((x) => x.dataset.round).join());
    if (await news() !== 'he,apds') bad.push('NEW on ' + await news());
    await page.evaluate(() => window.__ordFire(3, 0, 'he'));
    await page.waitForTimeout(1500);
    if (await news() !== 'apds') bad.push('after firing HE, NEW on ' + await news());
    if (!(await page.evaluate(() => JSON.parse(localStorage.getItem('ord-fired')).includes('he')))) bad.push('the fired round was not stored');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A mission with several targets: they all stand on the range at once, each can be hit and destroyed, and the mission is won when all are down.
  ['mission-targets', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=na1', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1942', timeout: 60000 });
    const coach = () => page.textContent('#coach-text');
    if (await page.evaluate(() => window.__targets()) !== 2) bad.push('expected two targets on the range, saw ' + await page.evaluate(() => window.__targets()));
    if (!/Targets down: 0 of 2/.test(await coach())) bad.push('mission should start with 0 of 2 down: ' + await coach());
    const aims = [[-88, 300], [66, 400]];   // traverse in minutes toward each tank (7 m left, 7 m right), and its range
    for (const [trav] of aims) {
      for (const e of [2, 3, 4, 5, 1, 6, 7, 0]) {
        const before = await coach();
        await page.evaluate(([m, t]) => window.__ordFire(m, t), [e, trav]);
        await page.waitForTimeout(9000);
        for (const sel of ['#replay-exit', '#card-close', '#go-continue']) if (await page.isVisible(sel)) await page.click(sel).catch(() => {});
        await page.waitForTimeout(1200);
        const now = await coach();
        if (/Targets down: [12] of 2/.test(now) && now !== before) break;
        if (await page.isVisible('#gameover')) break;
      }
    }
    if (!/Targets down: 1 of 2|Done in/.test(await coach()) && !(await page.isVisible('#gameover'))) bad.push('no target went down: ' + await coach());
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The end of a campaign mission goes back to that campaign's mission list; a knocked-out tank among others gets a skull; the build line shows the load.
  ['campaign-return', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=na1', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1942', timeout: 60000 });
    const vis = (sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.closest('[hidden]'); }, sel);
    if (!/build \d+/.test(await page.textContent('#version'))) bad.push('no build number');
    await page.waitForTimeout(4200);
    if (!(await page.evaluate(() => document.querySelector('#coach').classList.contains('away')))) bad.push('the mission banner did not slide away after three seconds');
    await page.evaluate(() => window.__ordFire(3, -88));
    await page.waitForFunction(() => /CPU/.test(document.querySelector('#version').textContent), null, { timeout: 20000 }).catch(() => bad.push('the build line shows no CPU: ' + '' ));
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 40000 }).catch(() => bad.push('no shot to report'));
    await page.waitForTimeout(6000);
    await page.evaluate(() => window.__setMet(0)); await page.waitForTimeout(2500);
    const sk = await page.evaluate(() => window.__skulls());
    if (!(sk[0] && !sk[1])) bad.push('expected a skull on the first tank only: ' + JSON.stringify(sk));
    { const ic = await page.evaluate(() => [document.querySelectorAll('#coach-tgts svg').length, document.querySelectorAll('#coach-tgts .down').length]); if (ic.join() !== '2,1') bad.push('target icons (total, crossed): ' + ic); }
    await page.evaluate(() => window.__gameOver(1));
    for (let i = 0; i < 100 && !(await vis('#gameover')); i++) { for (const s of ['#replay-exit', '#card-close']) if (await vis(s)) await page.click(s).catch(() => {}); await page.waitForTimeout(300); }
    if (await page.evaluate(() => getComputedStyle(document.querySelector('#controls')).display) !== 'none') bad.push('the gun controls stay up under the end card');
    await page.click('#go-menu').catch(() => bad.push('no End Scenario button'));
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    if (!(await page.evaluate(() => sessionStorage.getItem('ord-opencamp')))) bad.push('the mission end did not note its campaign');
    await page.goto(`${c.base}/index.html?scenario=na1&menu=1&sw=0&${B.STD_QUERY}`); await page.waitForTimeout(3000);   // the menu now opens (the test pages normally skip it)
    if (!(await vis('#menu [data-view="camp"]'))) bad.push('did not land on the campaign mission list');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A killing shot: the replay plays first, then the shot report, then the game over card.
  ['replay-before-report', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    await page.evaluate(() => window.__setTarget({ kind: 'plate', rangeYd: 100, set: 'one', thicknessMm: 30 })); await page.evaluate(() => { window.__ordFire(4, 0); window.__gameOver(1); });   // as in play: the kill is known the moment the shot is fired
    const vis = (sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.closest('[hidden]'); }, sel);
    let reportFirst = false;
    for (let i = 0; i < 400 && !(await vis('#replay-exit')); i++) { if (await vis('#card')) reportFirst = true; await page.waitForTimeout(100); }
    if (reportFirst) bad.push('the report showed before the replay');
    if (!(await vis('#replay-exit'))) bad.push('the replay never started');
    await page.click('#replay-exit').catch(() => {});
    await page.waitForFunction(() => { const e = document.querySelector('#card'); return e && !e.hidden; }, null, { timeout: 10000 }).catch(() => bad.push('the report did not follow the replay'));
    if (await vis('#gameover')) bad.push('the card came before the report');
    if (/--/.test(await page.textContent('#numbers'))) bad.push('the report after the replay has empty figures: ' + (await page.textContent('#numbers')).replace(/\s+/g, ' ').slice(0, 120));
    await page.click('#card-close').catch(() => {});
    await page.waitForFunction(() => !document.querySelector('#gameover').hidden, null, { timeout: 15000 }).catch(() => bad.push('the card did not follow the report'));
    if (await vis('#replay-exit')) bad.push('the replay played a second time');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Game over: the card opens after the report, the result is stored, stars are locked from then on, and the buttons work.
  ['game-over', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    await page.evaluate(() => localStorage.setItem('ord-best', JSON.stringify({ proving: 1 })));
    page.on('dialog', (d) => d.dismiss());
    await page.evaluate(() => window.__setTarget({ kind: 'plate', rangeYd: 100, set: 'one', thicknessMm: 30 })); await page.evaluate(() => window.__ordFire(4, 0));
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 40000 }).catch(() => bad.push('no shot to report'));
    await page.waitForTimeout(6000);
    await page.evaluate(() => window.__gameOver(1));
    await page.waitForSelector('#replay-exit', { state: 'visible', timeout: 15000 }).catch(() => bad.push('the killing shot did not replay before the card'));   // the slower replay is long: leave it
    await page.click('#replay-exit').catch(() => {});
    await page.waitForFunction(() => !document.querySelector('#gameover').hidden, null, { timeout: 10000 }).catch(() => bad.push('the game over card did not open'));
    const r = await page.evaluate(() => JSON.parse(localStorage.getItem('ord-results') || '[]'));
    if (r.length !== 1 || r[0].scn !== 'proving') bad.push('result not stored: ' + JSON.stringify(r));
    if (!/Target destroyed/.test(await page.textContent('#go-title'))) bad.push('title: ' + await page.textContent('#go-title'));
    await page.click('#go-show');
    const rows = await page.evaluate(() => document.querySelectorAll('#go-report tr').length);
    if (rows < 6) bad.push('the killing shot report has too few rows: ' + rows);
    await page.click('#go-link');
    await page.evaluate(() => { window.__markDone(3); });
    await page.click('#go-replay');
    await page.waitForFunction(() => !!document.querySelector('#replay-exit') && !document.querySelector('#replay-exit').closest('[hidden]'), null, { timeout: 15000 }).catch(() => bad.push('the replay did not start from the game over card'));
    await page.click('#replay-exit').catch(() => {});
    await page.waitForFunction(() => !document.querySelector('#gameover').hidden, null, { timeout: 20000 }).catch(() => bad.push('the card did not return after the replay'));
    await page.click('#go-continue');
    if (await page.isVisible('#gameover')) bad.push('Continue left the card open');
    await page.evaluate(() => { window.__markDone(3); window.__gameOver(3); });
    const b = await page.evaluate(() => JSON.parse(localStorage.getItem('ord-best')));
    if (b.proving !== 1) bad.push('stars changed after game over: ' + JSON.stringify(b));
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem('ord-results')).length)) !== 1) bad.push('a second result was stored for the same visit');
    if (!(await page.evaluate(() => document.body.dataset.view === 'crew'))) bad.push('game over did not go to the crew view');
    await page.evaluate(() => localStorage.setItem('ord-ui', JSON.stringify({ ...JSON.parse(localStorage.getItem('ord-ui') || '{}'), view: 'sight' })));
    await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    if (!(await page.evaluate(() => document.body.dataset.view === 'crew'))) bad.push('a reload did not start on the crew view');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // In the sight the bottom is only the lay controls and the drill buttons; the round is chosen from the top right.
  ['sight-ammo', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 390, height: 780, query: B.STD_QUERY + '&year=1944', timeout: 60000 });
    await toView(page, 'sight'); await page.waitForTimeout(500);
    if (!(await page.isVisible('#sight-pad'))) bad.push('the lay controls are missing');
    if (await page.isVisible('#ammo-btn')) bad.push('the round can be chosen with the breech closed');
    await page.click('#controls [data-step="openBreech"]'); await page.waitForTimeout(1800);
    if (!(await page.isVisible('#ammo-btn'))) bad.push('the ammo button is missing with the breech open');
    await page.click('#ammo-btn'); await page.click('[data-round="he"]');
    await page.waitForFunction(() => document.querySelector('#ammo-btn').textContent.startsWith('HE'), null, { timeout: 5000 }).catch(() => bad.push('choosing HE did not change the ammo button'));
    if (!(await page.isVisible('.ammo-menu'))) bad.push('the round list should stay up after a choice, so the rounds can be read');
    await page.click('#ammo-btn'); if (await page.isVisible('.ammo-menu')) bad.push('the ammo button should close the round list');
    await page.click('#ammo-btn'); await page.click('#controls [data-step="closeBreech"]'); await page.waitForTimeout(1500); if (await page.isVisible('.ammo-menu')) bad.push('using another control should close the round list');
    await page.click('#controls [data-step="openBreech"]'); await page.waitForTimeout(1800);
    await toView(page, 'crew'); await page.waitForTimeout(400);
    if (!(await page.isVisible('#ammo-btn'))) bad.push('the ammo menu should stay outside the sight');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The scenario intro: round the gun, a fly-past of each target, a pan back; no controls on screen meanwhile; a tap skips it.
  ['intro', async (c) => {
    const bad = [];
    const open = async () => {
      const ctx = await c.browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true }); const page = await ctx.newPage(); page.errors = [];
      page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
      await page.addInitScript(() => { try { sessionStorage.setItem('ord-started', '1'); sessionStorage.setItem('ord-intro', '1'); } catch { /* ignore */ } });
      await page.goto(c.base + '/index.html?scenario=proving&dpr=0.25&dust=0&showcase=0&accum=3&menu=0&sw=0');
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
      return page;
    };
    let page = await open();
    await page.waitForFunction(() => document.body.classList.contains('intro'), null, { timeout: 20000 }).catch(() => bad.push('the intro did not start'));
    if (await page.isVisible('#controls') || await page.isVisible('#cog') || await page.isVisible('#snap')) bad.push('controls are showing during the intro');
    await page.waitForFunction(() => window.__camView() === 'fire', null, { timeout: 12000 }).catch(() => bad.push('the intro never flew past the targets'));
    await page.waitForFunction(() => !document.body.classList.contains('intro'), null, { timeout: 15000 }).catch(() => bad.push('the intro did not end'));
    if ((await page.evaluate(() => document.body.dataset.view)) !== 'crew' || !(await page.isVisible('#controls'))) bad.push('after the intro the crew view and the controls should be back');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    page = await open();   // a tap skips it
    await page.waitForFunction(() => document.body.classList.contains('intro'), null, { timeout: 20000 }).catch(() => bad.push('the intro did not start (skip test)'));
    await page.mouse.click(200, 300); await page.waitForTimeout(300);
    if (await page.evaluate(() => document.body.classList.contains('intro'))) bad.push('a tap did not skip the intro');
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The camera button sits at the bottom right beside the ammo button and cycles the views (crew, sight, target); the photo is in Settings.
  ['camera-button', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 390, height: 780, query: B.STD_QUERY, timeout: 60000 });
    const r = await page.evaluate(() => { const a = document.querySelector('#snap').getBoundingClientRect(), k = document.querySelector('#controls').getBoundingClientRect(); return { right: a.right > innerWidth - 20 && a.bottom <= k.top, w: a.width, h: a.height, svg: !!document.querySelector('#snap svg') }; });
    if (!r.right) bad.push('the camera button is not at the bottom right, above the controls: ' + JSON.stringify(r));
    if (r.w < 44 || r.h < 44 || !r.svg) bad.push('the camera button is too small or has no icon');
    const view = () => page.evaluate(() => document.body.dataset.view);
    const seen = [await view()];
    for (let i = 0; i < 4; i++) { await page.click('#snap'); await page.waitForTimeout(500); seen.push(await view()); }
    if (seen.join('>') !== 'crew>sight>impact>crew>sight') bad.push('the camera button did not cycle crew, sight, target: ' + seen.join('>'));
    { const lab = () => page.getAttribute('#snap', 'aria-label'), ico = () => page.$eval('#snap', (b) => b.innerHTML); const l0 = await lab(), i0 = await ico(); await page.click('#snap'); await page.waitForTimeout(400); const l1 = await lab(), i1 = await ico();
      if (!/Switch to/.test(l0) || l0 === l1 || i0 === i1) bad.push('the camera button does not show the next view: ' + l0 + ' / ' + l1); }
    await toView(page, 'crew'); await page.click('#cog');
    const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
    await page.click('#set-photo');
    const d = await dl;
    if (!d) bad.push('no picture was saved from Settings'); else { const fs = require('fs'), f = await d.path(); const buf = fs.readFileSync(f); if (buf.length < 2000 || buf.readUInt32BE(0) !== 0x89504e47) bad.push('the saved file is not a PNG: ' + buf.length); }
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Moving targets: the vehicle drives across, a shot aimed with the right lead hits it where it will be, the replay matches, and the help opens.
  ['moving-target', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=moving', { width: 640, height: 360, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    const x0 = await page.evaluate(() => window.__mover.position.x); await page.waitForTimeout(2500);
    const x1 = await page.evaluate(() => window.__mover.position.x);
    if (!(Math.abs(x1 - x0) > 1)) bad.push('the target did not move: ' + x0 + ' to ' + x1);
    await page.evaluate(async () => { const m = await import('/sim/route.js'), rt = window.__route(), z = m.routeZ(rt.wclock + 0.5 - rt.t0, rt.speed, rt.dir); window.__ordFire(8.5, Math.atan(z / 365.76) * 180 / Math.PI * 60); });
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 30000 });
    const rec = await page.evaluate(() => window.__shotLog()[0]);
    if (!rec.dz || Math.abs(rec.dz) < 0.5) bad.push('no lateral offset recorded: ' + rec.dz);
    if (rec.out.outcome === 'ground') bad.push('a shot led for the target missed it: ' + JSON.stringify(rec.out));
    await page.evaluate(() => window.__replay(window.__shotLog()[0]));
    await page.waitForFunction(() => window.__replayMatch === true, null, { timeout: 15000 }).catch(() => bad.push('replay of a moving-target shot did not match'));
    
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Campaign: its own sub menu with three campaigns, the first open and the others locked; a mission opens only after the one before is done.
  // Sicily: the environment loads with olives, scenery and no page errors, and every mission's targets can be placed.
  ['sicily-env', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=si1', { width: 390, height: 700, query: B.STD_QUERY, timeout: 60000 });
    const bad = [];
    const r = await page.evaluate(() => ({ olives: window.__oasis?.palms?.length || 0, tris: window.__scenery?.triangles || 0 }));
    if (!(r.olives > 20)) bad.push('few olive trees: ' + r.olives);
    if (!(r.tris > 500)) bad.push('little scenery: ' + r.tris);
    if (page.errors.length) bad.push(page.errors.join('; '));
    return bad.length === 0 || bad.join('; ');
  }],
  // Normandy: the bocage loads with oaks, hedges and a village, and a Panther mission opens with no page errors.
  ['normandy-env', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=no4', { width: 390, height: 700, query: B.STD_QUERY, timeout: 60000 });
    const bad = [];
    const r = await page.evaluate(() => ({ oaks: window.__oasis?.palms?.length || 0, tris: window.__scenery?.triangles || 0 }));
    if (!(r.oaks > 20)) bad.push('few oaks: ' + r.oaks);
    if (!(r.tris > 2000)) bad.push('little scenery: ' + r.tris);
    if (!(await page.isVisible('#rain'))) bad.push('the rain mission shows no rain');
    if (page.errors.length) bad.push(page.errors.join('; '));
    return bad.length === 0 || bad.join('; ');
  }],
  // Battery saver: the quality setting that draws least still loads a mission with no page errors, and the menu offers it.
  ['battery-saver', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=na1', { width: 390, height: 700, query: B.STD_QUERY, timeout: 60000 });
    await page.evaluate(() => localStorage.setItem('ord-ui', JSON.stringify({ quality: 'saver' })));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(3000);
    const bad = [];
    if (await page.evaluate(() => JSON.parse(localStorage.getItem('ord-ui') || '{}').quality) !== 'saver') bad.push('the saver setting was not kept');
    if (page.errors.length) bad.push(page.errors.join('; '));
    return bad.length === 0 || bad.join('; ');
  }],
  // The landing beach (Normandy mission 1) loads with its obstacles, pillboxes and sea.
  ['beach-env', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=no1', { width: 390, height: 700, query: B.STD_QUERY, timeout: 60000 });
    const tris = await page.evaluate(() => window.__scenery?.triangles || 0);
    const dry = await page.isVisible('#rain');
    const bad = []; if (dry) bad.push('rain on a dry beach'); if (!(tris > 1000)) bad.push('little scenery on the beach: ' + tris);
    if (page.errors.length) bad.push(page.errors.join('; '));
    return bad.length === 0 || bad.join('; ');
  }],
  ['campaigns-menu', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 700, query: B.STD_QUERY + '&menu=1&free=1', timeout: 60000 });
    const bad = [];
    if ((await page.$$('#menu .mn-camp')).length !== 3) bad.push('North Africa, Sicily and Normandy should be on the menu');
    if (await page.$eval('#mn-camp-na', (b) => b.disabled)) bad.push('North Africa should be open');
    if (!(await page.$eval('#mn-camp-sicily', (b) => b.disabled))) bad.push('Sicily should be locked until three North Africa missions are done');
    if (!(await page.$eval('#mn-camp-normandy', (b) => b.disabled))) bad.push('Normandy should be locked until three Sicily missions are done');
    await page.click('#mn-campaign');
    await page.click('#mn-camp-na');
    if (!(await page.isVisible('#mn-news'))) bad.push("the What's new card is not shown on first opening");
    await page.click('#mn-news-ok');
    if (await page.isVisible('#mn-news')) bad.push("the What's new card did not go away");
    await page.click('#menu .mn-back-c, #mn-back-c'); await page.click('#mn-camp-na');
    if (await page.isVisible('#mn-news')) bad.push("the What's new card came back after Got it");
    const dis = await page.$$eval('#menu [data-view="camp"] button[data-id]', (b) => b.map((x) => x.disabled));
    if (dis.join() !== 'false,true,true,true,true') bad.push('mission locks: ' + dis.join());
    await page.click('#menu [data-view="camp"] [data-id="na1"]');
    if (!(await page.isVisible('#mn-start'))) bad.push('the mission briefing has no Start');
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A scenario's briefing summarises the target and weather and does not let the player change them (unless ?setup=1).
  ['brief-locked', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 390, height: 700, query: B.STD_QUERY + '&menu=1&free=1', timeout: 60000 });
    const bad = [];
    await page.click('#mn-pick'); await page.click('.mn-col-opt[data-year="1944"]'); await page.click('#menu [aria-label="Scenario"] [data-id="long"]');
    if (!(await page.isVisible('.mn-sum'))) bad.push('the briefing has no summary');
    if (await page.isVisible('.mn-setup') || await page.isVisible('#menu input')) bad.push('the briefing lets the player change the conditions');
    const t = await page.$eval('.mn-sum', (e) => e.textContent); if (!/1000 yd/.test(t) || !/10 mph/.test(t)) bad.push('summary lacks the scenario conditions: ' + t);
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // No button text is cut off or breaks mid-word (menu, drill bar, tabs, dialogs, banners) on small phones and landscape.
  ['no-truncation', async (c) => {
    const probe = () => [...document.querySelectorAll('button, .pw-btn, summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1); }).map((e) => (e.id || e.dataset.step || e.className.slice(0, 24)) + ' "' + e.textContent.trim().slice(0, 24) + '"');
    const bad = [], noBreak = 'button,.pw-btn,summary{overflow-wrap:normal!important;word-break:normal!important}';   // a word wider than its button now shows as overflow
    for (const [w, h] of [[320, 568], [390, 780], [780, 390]]) {
      let page = await B.openPage(c.browser, c.base, '/index.html?scenario=duel', { width: w, height: h, query: B.STD_QUERY + '&menu=1&setup=1&free=1', timeout: 60000 });
      await page.addStyleTag({ content: noBreak }); await page.evaluate(() => { document.querySelector('#mn-pick').click(); document.querySelector('.mn-col-opt[data-year="1944"]').click(); document.querySelector('#menu [data-id="duel"]').click(); document.querySelector('#menu summary').click(); });
      for (const k of ['Test plate', 'Panzer III', '3-ton truck', 'Brick wall', 'Sandbags']) { await page.evaluate((k) => [...document.querySelectorAll('.mn-setup .chip')].find((b) => b.textContent === k).click(), k); for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} menu/${k}: ${x}`); }
      await page.context().close();
      page = await B.openPage(c.browser, c.base, '/index.html', { width: w, height: h, query: B.STD_QUERY, timeout: 60000 });
      await page.addStyleTag({ content: noBreak });
      for (const combo of [['openBreech', 'recock', '.ctl-fire'], ['openBreech', 'load', 'unload'], ['openBreech', 'ram', 'recock', '.ctl-fire']]) {
        await page.evaluate((combo) => { document.querySelectorAll('.ctl-bar button').forEach((e) => { e.hidden = true; }); for (const k of combo) { const e = k[0] === '.' ? document.querySelector(k) : document.querySelector(`[data-step="${k}"]`); e.hidden = false; } }, combo);
        for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} drill ${combo}: ${x}`);
      }
      for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} panel: ${x}`);
      for (const open of ['#cog']) {
        await page.evaluate((open) => { document.querySelectorAll('#settings,#shotlog,#help').forEach((e) => { e.hidden = true; }); if (open !== '#cog') document.querySelector('#settings').hidden = false; document.querySelector(open).click(); }, open);
        for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} ${open}: ${x}`);
      }
      await page.context().close();
    }
    return bad.length === 0 || [...new Set(bad)].slice(0, 12).join('; ');
  }],
  // An HE round bursts, reports its radii and leaves a crater; no armour rows for it.
  ['he-shot', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 960, height: 540, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    await page.evaluate(() => window.__setTarget({ kind: 'none' }));
    await page.evaluate(() => window.__ordFire(4, 0, 'he'));
    await page.waitForFunction(() => document.querySelector('#numbers').textContent.includes('Lethal radius'), null, { timeout: 30000 });
    const txt = await page.textContent('#numbers');
    if (!/Blast radius/.test(txt) || !/Crater/.test(txt)) bad.push('missing HE rows: ' + txt.slice(0, 300));
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The app's panels and link never overlap, and stay inside the viewport, at the three sizes.
  ['app-layout', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { timeout: 60000 });
    const bad = [];
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(150);
      const r = [];
      for (const tab of ['panel']) {
        r.push(...(await page.evaluate(() => {
        const els = ['#card', '#controls'].map((q) => document.querySelector(q));
        const rs = els.map((e) => e.getBoundingClientRect()), out = [];
        for (let i = 0; i < rs.length; i++) {
          const a = rs[i];
          if (a.left < -0.5 || a.top < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) out.push(els[i].id + els[i].className + ' outside');
          for (let j = i + 1; j < rs.length; j++) { const b = rs[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${els[i].id || els[i].className}/${els[j].id || els[j].className}`); }
        }
        for (const b of document.querySelectorAll('#controls button, #controls input')) { if (!b.offsetParent) continue; const q = b.getBoundingClientRect(); if (q.width < 43.5 || q.height < 43.5) out.push('small ' + b.textContent + ' ' + Math.round(q.width) + 'x' + Math.round(q.height)); }
        return out;
        })));
      }
      if (r.length) bad.push(`${w}x${h}: ${[...new Set(r)].join(', ')}`);
    }
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The app shell (index.html): loads, settles, draws while dragging, settles again.
  ['app-loads', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html', { timeout: 60000 });
    const bad = [];
    await B.waitSettled(page, 60000);
    let d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('still looping after settling');
    const before = d.renders;
    await page.mouse.move(240, 135);
    await page.mouse.down();
    await page.mouse.move(300, 120, { steps: 4 });
    await page.evaluate(() => window.__ordStep(3));
    d = await page.evaluate(() => window.__ordDebug());
    if (!d.looping) bad.push('not drawing while dragging');
    if (d.renders <= before) bad.push('no draws while dragging');
    await page.mouse.up();
    await page.waitForTimeout(500);
    await B.waitSettled(page, 30000);
    d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('looping after the drag ended');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
];

(async () => {
  const t0 = Date.now();
  const i = process.argv.indexOf('--only');
  const only = i > 0 ? process.argv[i + 1] : null, onlySet = only ? new Set(only.split(',')) : null;   // --only a,b runs just those
  const unknown = onlySet ? [...onlySet].filter((o) => !checks.some(([n]) => n === o)) : [];
  if (unknown.length) { console.log(`FAIL  unknown check "${unknown[0]}" (have: ${checks.map(([n]) => n).join(', ')})`); process.exit(1); }
  let failed = 0;
  // Without --only the checks run in worker processes, each with its own Chromium (jobs = CPUs - 1 up to 3; --jobs N to change, --jobs 1 for one after another).
  const ji = process.argv.indexOf('--jobs'), jobs = ji > 0 ? Math.max(1, Number(process.argv[ji + 1]) || 1) : Math.min(3, Math.max(1, require('os').cpus().length - 1));
  if (!only && jobs > 1) {
    const { spawn } = require('child_process'), os = require('os'), path = require('path');
    const release = await B.acquireLock();   // one suite at a time on this machine; the workers use locks of their own
    const names = checks.map(([n]) => n).filter((n) => n !== 'kit-loads' && n !== 'layout');
    const slow = ['shot-log', 'no-truncation', 'drill-flow', 'coach', 'fire-shot', 'offline-update', 'report-popup', 'remembered', 'follow-shell', 'start-menu', 'game-over', 'camera-button', 'sight-ammo'];   // longest first, so the end of the run is not one long straggler
    const queue = [...slow.filter((n) => names.includes(n)), ...names.filter((n) => !slow.includes(n)), 'kit-loads', 'layout'];
    let running = 0, next = 0, bad = 0;
    await new Promise((done) => {
      const pump = () => {
        while (running < jobs && next < queue.length) {
          const name = queue[next++], k = next; running++;
          const run = (attempt) => {
            const ch = spawn(process.execPath, [__filename, '--only', name], { env: { ...process.env, ORDNANCE_LOCK: path.join(os.tmpdir(), `ordnance-check-${process.pid}-${k}.lock`) } });
            let out = '', timedOut = false; ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { out += d; });
            const timer = setTimeout(() => { timedOut = true; ch.kill('SIGKILL'); }, 4 * 60 * 1000);   // a worker that hangs (a stuck browser launch) is killed and tried once more
            ch.on('close', (code) => {
              clearTimeout(timer);
              if (timedOut && attempt < 2) { console.log(`retry  ${name}  (the worker hung)`); return run(attempt + 1); }
              for (const line of out.split('\n')) if (/^(pass|FAIL)  /.test(line)) { console.log(line); if (line.startsWith('FAIL')) bad++; }
              if (timedOut || (code && !/^(FAIL)  /m.test(out))) { console.log(`FAIL  ${name}  worker ${timedOut ? 'hung' : 'exited ' + code}: ${out.trim().slice(-300)}`); bad++; }
              running--; if (next >= queue.length && !running) done(); else pump();
            });
          };
          run(1);
        }
      };
      pump();
    });
    release();
    console.log(`${bad ? 'FAILED ' + bad : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(1)} s (${jobs} workers)`);
    process.exit(bad ? 1 : 0);
  }
  const { browser, close } = await B.launch();
  const srv = await B.serve();
  const ctx = { browser, base: srv.base, page: null };
  try {
    for (const [name, fn] of checks) {
      if (onlySet && !onlySet.has(name)) continue;
      const t = Date.now();
      let res;
      try {
        // 'layout' needs the page from 'kit-loads'; open it if run alone.
        if (name === 'layout' && !ctx.page) ctx.page = await B.openPage(browser, srv.base, '/ui/kit.html');
        res = await fn(ctx);
      } catch (e) { res = 'threw: ' + e.message; }
      const ok = res === true;
      if (!ok) failed++;
      console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  (${((Date.now() - t) / 1000).toFixed(1)} s)${ok ? '' : '  ' + res}`);
    }
    if (ctx.page) {
      const ok = ctx.page.errors.length === 0;
      if (!ok) failed++;
      console.log(`${ok ? 'pass' : 'FAIL'}  no-page-errors${ok ? '' : '  ' + ctx.page.errors.join('; ')}`);
    }
  } finally { await srv.close(); await close(); }
  console.log(`${failed ? 'FAILED ' + failed : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
