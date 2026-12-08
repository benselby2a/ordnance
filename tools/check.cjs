// Tier 2: browser checks. One Chromium launch, named checks run in order, pass/FAIL lines,
// and a final no-page-errors check.   usage: node tools/check.cjs [--only <name>]
const B = require('./browser.cjs');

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
    const page = await B.openPage(c.browser, c.base, '/index.html', { width: 844, height: 390, timeout: 60000 });
    const bad = [];
    const card = () => page.evaluate(() => [...document.querySelectorAll('#numbers tr')].map((r) => r.textContent).join('|'));
    if (!(await card()).includes('--')) bad.push('card should start empty');
    await page.click('button[aria-label="Elev up 10 minutes"]');
    const elev = await page.textContent('#controls .ctl-out');
    if (!elev.startsWith('0')) bad.push('elevation readout ' + elev);
    await page.evaluate(() => window.__ordFire(30, 0));
    await page.waitForFunction(() => !document.querySelector('#numbers').textContent.includes('--'), null, { timeout: 30000 });
    const first = await card();
    await B.waitSettled(page, 60000);
    let d = await page.evaluate(() => window.__ordDebug());
    if (d.looping) bad.push('still looping after the shot');
    await page.evaluate(() => window.__ordFire(30, 0));
    await page.waitForTimeout(300);
    await page.waitForFunction(() => !window.__ordDebug().animating, null, { timeout: 30000 });
    if ((await card()) !== first) bad.push('same aim gave different numbers');
    if (!/Range.*yd/.test(first)) bad.push('card: ' + first);
    await page.click('#units');
    if (!(await card()).includes('m/s')) bad.push('metric toggle did not change the card');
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
      const r = await page.evaluate(() => {
        const els = ['#card', '#controls', '.app-link'].map((q) => document.querySelector(q));
        const rs = els.map((e) => e.getBoundingClientRect()), out = [];
        for (let i = 0; i < rs.length; i++) {
          const a = rs[i];
          if (a.left < -0.5 || a.top < -0.5 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) out.push(els[i].id + els[i].className + ' outside');
          for (let j = i + 1; j < rs.length; j++) { const b = rs[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${els[i].id || els[i].className}/${els[j].id || els[j].className}`); }
        }
        for (const b of document.querySelectorAll('#controls button, #units')) { const q = b.getBoundingClientRect(); if (q.width < 43.5 || q.height < 43.5) out.push('small ' + b.textContent); }
        return out;
      });
      if (r.length) bad.push(`${w}x${h}: ${r.join(', ')}`);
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
  const only = i > 0 ? process.argv[i + 1] : null;
  if (only && !checks.some(([n]) => n === only)) { console.log(`FAIL  unknown check "${only}" (have: ${checks.map(([n]) => n).join(', ')})`); process.exit(1); }
  let failed = 0;
  const { browser, close } = await B.launch();
  const srv = await B.serve();
  const ctx = { browser, base: srv.base, page: null };
  try {
    for (const [name, fn] of checks) {
      if (only && name !== only) continue;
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
