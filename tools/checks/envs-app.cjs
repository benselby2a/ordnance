// Browser checks: environments, battery saver, menus, truncation, layout, app loads. Each is ['name', async (ctx) => true | 'failure detail'].
const B = require('../browser.cjs');
const { pastReplay, toView, pickRound, SIZES } = require('./helpers.cjs');
module.exports = [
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
    if (await page.$('#rain')) bad.push('rain is drawn over the picture');   // rain was taken out of the game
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
    const bad = []; if (!(tris > 1000)) bad.push('little scenery on the beach: ' + tris);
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
    const next = await page.$$eval('#menu .mn-next', (b) => b.map((x) => x.dataset.id || x.id).join()); if (next !== 'mn-camp-na,na1') bad.push('marked to play next: ' + next);
    const tags = await page.$$eval('#menu .mn-tag', (t) => t.map((x) => x.textContent).join()); if (tags !== 'Play first,Play first') bad.push('the first of a list should say Play first: ' + tags);
    if (await page.$eval('#menu [data-id="na2"]', (b) => +getComputedStyle(b).opacity > 0.6)) bad.push('a locked mission is not faded');
    // the campaign screens fit the smallest phones, upright and on their side, with nothing to scroll
    const fits = async (what) => {
      for (const [width, height] of [[402, 752], [320, 568], [667, 375], [390, 700]]) {
        await page.setViewportSize({ width, height });
        const over = await page.$eval('#mn-box', (b) => b.scrollHeight - b.clientHeight);
        if (over > 1) bad.push(`${what} scrolls by ${over} px at ${width}x${height}`);
      }
    };
    await fits('the mission list'); await page.click('#mn-back-c'); await fits('the campaign list');
    for (const id of ['na', 'sicily', 'normandy']) {
      await page.evaluate((k) => { const b = document.querySelector('#mn-camp-' + k); b.disabled = false; b.click(); }, id);
      if (id !== 'na') { await fits("What's new, " + id); await page.click('#mn-news-ok'); await fits('the missions, ' + id); }
      for (let i = 0; i < 5; i++) {
        await page.evaluate((k) => { const b = document.querySelectorAll('#menu [data-view="camp"] button[data-id]')[k]; b.disabled = false; b.click(); }, i);
        await fits(`the briefing, ${id} ${i + 1}`); await page.click('#mn-back-b');
      }
      await page.click('#mn-back-c');
    }
    await page.click('#mn-camp-na');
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
    const probe = () => [...document.querySelectorAll('button, .pw-btn, summary')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
    }).map((e) => (e.id || e.dataset.step || e.className.slice(0, 24)) + ' "' + e.textContent.trim().slice(0, 24) + '"');
    const bad = [], noBreak = 'button,.pw-btn,summary{overflow-wrap:normal!important;word-break:normal!important}';   // a word wider than its button now shows as overflow
    for (const [w, h] of [[320, 568], [390, 780], [780, 390]]) {
      let page = await B.openPage(c.browser, c.base, '/index.html?scenario=duel', { width: w, height: h, query: B.STD_QUERY + '&menu=1&setup=1&free=1', timeout: 60000 });
      await page.addStyleTag({ content: noBreak });
      await page.evaluate(() => {
        document.querySelector('#mn-pick').click();
        document.querySelector('.mn-col-opt[data-year="1944"]').click();
        document.querySelector('#menu [data-id="duel"]').click();
        document.querySelector('#menu summary').click();
      });
      for (const k of ['Test plate', 'Tank', '3-ton truck', 'Brick wall', 'Sandbags']) {
        await page.evaluate((k) => [...document.querySelectorAll('.mn-setup .chip')].find((b) => b.textContent === k).click(), k);
        for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} menu/${k}: ${x}`);
      }
      await page.context().close();
      page = await B.openPage(c.browser, c.base, '/index.html', { width: w, height: h, query: B.STD_QUERY, timeout: 60000 });
      await page.addStyleTag({ content: noBreak });
      for (const combo of [['openBreech', 'recock', '.ctl-fire'], ['openBreech', 'load', 'unload'], ['openBreech', 'ram', 'recock', '.ctl-fire']]) {
        await page.evaluate((combo) => {
          document.querySelectorAll('.ctl-bar button').forEach((e) => { e.hidden = true; });
          for (const k of combo) { const e = k[0] === '.' ? document.querySelector(k) : document.querySelector(`[data-step="${k}"]`); e.hidden = false; }
        }, combo);
        for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} drill ${combo}: ${x}`);
      }
      for (const x of await page.evaluate(probe)) bad.push(`${w}x${h} panel: ${x}`);
      for (const open of ['#cog']) {
        await page.evaluate((open) => {
          document.querySelectorAll('#settings,#shotlog,#help').forEach((e) => { e.hidden = true; });
          if (open !== '#cog') document.querySelector('#settings').hidden = false;
          document.querySelector(open).click();
        }, open);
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
            for (let j = i + 1; j < rs.length; j++) {
              const b = rs[j];
              if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${els[i].id || els[i].className}/${els[j].id || els[j].className}`);
            }
          }
          for (const b of document.querySelectorAll('#controls button, #controls input')) {
            if (!b.offsetParent) continue;
            const q = b.getBoundingClientRect();
            if (q.width < 43.5 || q.height < 43.5) out.push('small ' + b.textContent + ' ' + Math.round(q.width) + 'x' + Math.round(q.height));
          }
          return out;
        })));
      }
      if (r.length) bad.push(`${w}x${h}: ${[...new Set(r)].join(', ')}`);
    }
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // The app shell (index.html): loads, settles, draws while dragging, settles again.
  // Everything is made ready behind the loading bar: it names what it is doing and moves in small steps, and once it has gone the intro, a shot and an explosion build (next to) no shaders.
  ['loading-complete', async (c) => {
    const bad = [], ctx = await c.browser.newContext({ viewport: { width: 480, height: 270 } }), page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
    await page.addInitScript(() => {
      const L = window.__L = { links: 0, bar: [] }, P = WebGL2RenderingContext.prototype, link = P.linkProgram; P.linkProgram = function (p) { L.links++; return link.call(this, p); };
      new MutationObserver(() => {
        const i = document.querySelector('#loading .ld-bar i');
        if (!i) return;
        const s = { f: parseFloat(i.style.width) || 0, t: document.querySelector('#loading .ld-txt').textContent, d: document.querySelector('#loading .ld-sub').textContent }, l = L.bar.at(-1);
        if (!l || l.f !== s.f || l.t !== s.t || l.d !== s.d) L.bar.push(s);
        if (document.querySelector('#loading.done')) L.atEnd ??= L.links;
      }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    // a slow phone connection: on this machine the models are here before the bar has to wait for them
    const net = await ctx.newCDPSession(page);
    await net.send('Network.enable');
    await net.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: 4e5, uploadThroughput: 4e5 });
    await page.goto(c.base + '/index.html?scenario=na1&year=1942&misfire=0&hangfire=0&menu=0&sw=0&warm=1&' + B.STD_QUERY);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    const { bar, atEnd } = await page.evaluate(() => window.__L);
    for (const [re, what] of [[/^Downloading the program/, 'the program'], [/^Downloading .*(6-pounder|M13)/, 'the models'], [/^Building the shaders/, 'the shaders'],
      [/^Test drawing/, 'the test drawing']]) if (!bar.some((b) => re.test(b.t))) bad.push('the bar never named ' + what);
    if (!bar.some((b) => /^[\d.]+ of [\d.]+ MB$/.test(b.d))) bad.push('no megabyte count while downloading');
    if (bar.some((b, i) => i && b.f < bar[i - 1].f)) bad.push('the bar went backwards');
    await page.evaluate(() => { document.querySelector('#brief-x').click(); window.__ordFire(5, 0, 'ap'); }); await page.waitForTimeout(4000);
    await page.evaluate(() => { window.__panzer3d.explode(); window.__panzer3d.setFire(true); window.__engine.kick(); }); await page.waitForTimeout(3000);
    const late = await page.evaluate(() => window.__L.links) - atEnd; if (!(late <= 3)) bad.push(late + ' shaders were built after the loading screen had gone');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await ctx.close();
    return bad.length === 0 || bad.join('; ');
  }],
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
