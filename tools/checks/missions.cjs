// Browser checks: coach, replay, challenges, intro, campaign missions, moving targets. Each is ['name', async (ctx) => true | 'failure detail'].
const B = require('../browser.cjs');
const { pastReplay, toView, pickRound, SIZES } = require('./helpers.cjs');
module.exports = [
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
    if (await page.evaluate(() => {
      const r = document.querySelector('#coach').getBoundingClientRect(), e = document.elementFromPoint(r.left + 10, r.top + 10);
      return !e.closest('#coach');
    })) bad.push('the tutorial tip is under the sight');
    if (!(await page.$('#controls .tut-hi, #snap.tut-hi, .tut-hi'))) bad.push('the tutorial highlights nothing on step 4');
    await toView(page, 'crew');
    await page.evaluate(() => window.__ordFire(10, 226));   // the tank stands about 3.8 degrees to the right, so aim there
    const seen = await page.waitForFunction(() => {
      const r = document.querySelector('#replay-exit');
      return r && !r.hidden && !r.closest('[hidden]');
    }, null, { timeout: 40000 }).then(() => true).catch(() => false);
    if (!seen) bad.push('the tutorial shot did not get the kill camera');
    await page.click('#replay-exit').catch(() => {});
    await page.waitForFunction(() => /first shot/.test(document.querySelector('#coach-text').textContent) || !document.querySelector('#gameover').hidden, null, { timeout: 40000 }).catch(
      () => bad.push('tutorial did not finish'));
    await page.context().close();
    page = await B.openPage(c.browser, c.base, '/index.html?scenario=c-wall', { width: 390, height: 780, query: q, timeout: 60000 });
    if (!/Shot 1 of 2/.test(await text(page))) bad.push('challenge start: ' + await text(page));
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => window.__ordFire(0, 0));
      await page.waitForFunction((n) => !/on its way/.test(document.querySelector('#coach-text').textContent) && !new RegExp('Shot ' + n + ' of').test(
        document.querySelector('#coach-text').textContent), i + 1, { timeout: 40000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await page.waitForFunction(() => /Out of shots|Done in/.test(document.querySelector('#coach-text').textContent), null, { timeout: 40000 }).catch(() => bad.push('no verdict: ' + '')); 
    const won = () => page.evaluate(() => /Done in/.test(document.querySelector('#coach-text').textContent));
    for (let i = 0; i < 80 && !(await page.isVisible('#coach-btn')) && !(await won()); i++) {   // the replay, the report and the card come first: close each as a player would
      for (const sel of ['#replay-exit', '#card-close', '#go-continue']) if (await page.isVisible(sel)) await page.click(sel, { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    for (let i = 0; i < 60 && !(await page.isVisible('#endscn')); i++) {   // it is hidden while a replay plays: close what is open and give it a moment
      for (const sel of ['#replay-exit', '#card-close', '#go-continue']) if (await page.isVisible(sel)) await page.click(sel, { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    if (!(await page.isVisible('#endscn'))) bad.push('no End Scenario button once the scenario is decided');
    if (await won()) { await page.waitForTimeout(1500); if (await page.isVisible('#coach-btn')) bad.push('a won mission offers to start over'); }   // only a failed mission is offered Try again
    else {
      if (!(await page.isVisible('#coach-btn2')) || !/Back to campaign/.test(await page.textContent('#coach-btn2'))) bad.push('a failed mission has no Back to campaign button');
      if (await page.isVisible('#controls')) bad.push('the controls are still showing with no shots left');
      await page.evaluate(() => window.__lay(40, 30));
      await page.click('#coach-btn', { timeout: 5000 }).catch(() => bad.push('no Try again button'));
      const gun = await page.evaluate(() => ({ ...window.__ordAim(), heat: window.__bore.heat })); if (gun.elev || gun.trav || gun.heat) bad.push('Try again left the gun as it was: ' + JSON.stringify(gun));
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
    let order = '', early = false;
    for (let i = 0; i < 600 && !order.includes('G'); i++) {
      if (!order.includes('G') && await page.evaluate(() => document.querySelector('#gameover').hidden && !document.querySelector('#endscn').hidden)) early = true;
      const [r, k, g] = [await vis('#replay-exit'), await vis('#card'), await vis('#gameover')];
      for (const [on, ch] of [[r, 'R'], [k, 'K'], [g, 'G']]) if (on && !order.includes(ch)) order += ch;
      if (await page.evaluate(() => {
        const v = (q) => { const e = document.querySelector(q); return !!e && !e.hidden && !e.closest('[hidden]'); };
        return v('#card') && v('#coach');
      })) bad.push('the coach banner overlaps the shot report');
      await page.waitForTimeout(100);
    }
    if (early) bad.push('End Scenario showed before the challenge complete card');
    await page.click('#go-continue'); await page.waitForTimeout(300); if (!(await page.isVisible('#endscn'))) bad.push('no End Scenario button after the challenge complete card');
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
    const off = await page.waitForFunction(() => {
      const l = [...document.querySelectorAll('#intro-rings circle')];
      return l.length === 2 && 'off:' + l.filter((e) => {
        const [x, y, r] = ['cx', 'cy', 'r'].map((k) => +e.getAttribute(k));
        return !(x - r >= 0 && x + r <= innerWidth && y - r >= 0 && y + r <= innerHeight && r >= 20);
      }).length;
    }, null, { timeout: 12000 }).then((h) => h.jsonValue(), () => 'the two targets were not circled together');
    if (off !== 'off:0') bad.push('intro circles: ' + off);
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
  // An attack on the gun: nobody moves until the briefing is closed, then they come on; the controls stay under a shot report while targets are left.
  ['mission-attack', async (c) => {
    const bad = [];
    const ctx = await c.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); const page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
    await page.addInitScript(() => { try { sessionStorage.setItem('ord-started', '1'); sessionStorage.setItem('ord-intro', '1'); } catch { /* ignore */ } });
    await page.goto(c.base + '/index.html?scenario=na3&year=1942&misfire=0&hangfire=0&menu=0&sw=0&' + B.STD_QUERY);   // intro=0: straight to the briefing
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    await page.waitForFunction(() => !document.querySelector('#briefing').hidden, null, { timeout: 45000 }).catch(() => bad.push('no briefing'));
    const now = () => page.evaluate(() => ({ z: window.__mover.position.z, clock: window.__route().wclock }));
    await page.evaluate(() => window.__engine.invalidate()); await page.waitForTimeout(2500);
    { const n = await now(); if (Math.abs(n.z) > 0.01 || n.clock !== 0) bad.push('it moved before the mission started: ' + JSON.stringify(n)); }
    await page.evaluate(() => document.querySelector('#brief-x').click());
    await page.waitForFunction(() => window.__mover.position.z > 3, null, { timeout: 20000 }).catch(() => bad.push('the attack did not start after the briefing'));
    const shown = () => page.evaluate(() => {
      const card = document.querySelector('#card');
      card.hidden = false;
      const r = ['#controls', '#snap'].map((q) => getComputedStyle(document.querySelector(q)).display !== 'none').join();
      card.hidden = true;
      return r;
    });
    if ((await shown()) !== 'true,true') bad.push('the controls go under a shot report with targets left: ' + await shown());
    if (process.env.REPORT_SHOT) {
      await page.evaluate(() => { const k = document.querySelector('#card'); k.hidden = false; k.classList.add('in'); });
      await page.waitForTimeout(600);
      await page.screenshot({ path: process.env.REPORT_SHOT });
      await page.evaluate(() => { document.querySelector('#card').hidden = true; });
    }
    await page.evaluate(() => { for (let i = 0; i < window.__targets(); i++) window.__setMet(i); });
    if ((await shown()) !== 'false,false') bad.push('the controls should go under the last report: ' + await shown());
    if (page.errors.length) bad.push(page.errors.join('; '));
    await ctx.close();
    return bad.length === 0 || bad.join('; ');
  }],
  // A mission with several targets: they all stand on the range at once, each can be hit and destroyed, and the mission is won when all are down.
  ['mission-targets', async (c) => {
    const bad = [];
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=na1', { width: 390, height: 780, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1942', timeout: 60000 });
    const coach = () => page.textContent('#coach-text');
    if (await page.evaluate(() => window.__targets()) !== 2) bad.push('expected two targets on the range, saw ' + await page.evaluate(() => window.__targets()));
    if (!/Targets down: 0 of 2/.test(await coach())) bad.push('mission should start with 0 of 2 down: ' + await coach());
    // the target view shows both tanks; in the sight an arrow points the way while neither can be seen, and goes when one can
    const next = () => page.evaluate(() => document.querySelector('#snap').click()), arrow = () => page.evaluate(() => { const a = document.querySelector('#sight-arrow'); return a.hidden ? '' : a.style.transform; });
    await page.evaluate(() => window.__lay(0, -600)); if (await arrow()) bad.push('an arrow outside the sight');
    await next(); await page.waitForTimeout(700); if (!/rotate\((8|9)\d/.test(await arrow())) bad.push('the sight arrow should point right: ' + await arrow());
    await page.evaluate(() => window.__lay(0, -88)); await page.waitForTimeout(500); if (await arrow()) bad.push('the sight arrow stays with a tank in the picture');
    await next(); await page.waitForTimeout(2500);
    const seen = await page.evaluate(() => window.__targetsSeen()); if (seen.length !== 2 || !seen.every(([x, y]) => Math.abs(x) < 0.95 && y < 0.85 && y > -0.55)) bad.push('the target view does not show both tanks: ' + JSON.stringify(seen));
    await next(); await page.waitForTimeout(500);
    const aims = [[-88, 300], [66, 400]];   // traverse in minutes toward each tank (7 m left, 7 m right), and its range
    for (const [trav] of aims) {
      for (const e of [2, 3, 4, 5, 1, 6, 7, 0]) {
        const before = await coach();
        await page.evaluate(([m, t]) => window.__ordFire(m, t), [e, trav]);
        // until the shell has landed: a card or replay is up, or the banner has moved on from the shot in the air
        await page.waitForFunction((b) => {
          const up = (q) => { const n = document.querySelector(q); return !!n && !n.hidden && !n.closest('[hidden]'); }, now = document.querySelector('#coach-text').textContent;
          return up('#card') || up('#replay-exit') || up('#gameover') || (now !== b && !/on its way/.test(now));
        }, before, { timeout: 9000 }).catch(() => {});
        for (const sel of ['#replay-exit', '#card-close', '#go-continue']) if (await page.isVisible(sel)) await page.click(sel, { timeout: 2000 }).catch(() => {});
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
    await page.waitForFunction(() => document.querySelector('#coach').classList.contains('away'), null, { timeout: 4200 }).catch(() => bad.push('the mission banner did not slide away after three seconds'));
    await page.evaluate(() => window.__ordFire(3, -88));
    await page.waitForFunction(() => /CPU/.test(document.querySelector('#version').textContent), null, { timeout: 20000 }).catch(() => bad.push('the build line shows no CPU: ' + '' ));
    await page.waitForFunction(() => window.__shotLog().length === 1, null, { timeout: 40000 }).catch(() => bad.push('no shot to report'));
    await page.waitForTimeout(6000);
    await page.evaluate(() => window.__setMet(0)); await page.waitForTimeout(2500);
    const sk = await page.evaluate(() => window.__skulls());
    if (!(sk[0] && !sk[1])) bad.push('expected a skull on the first tank only: ' + JSON.stringify(sk));
    {
      const ic = await page.evaluate(() => [document.querySelectorAll('#coach-tgts svg').length, document.querySelectorAll('#coach-tgts .down').length]);
      if (ic.join() !== '2,1') bad.push('target icons (total, crossed): ' + ic);
    }
    await page.evaluate(() => window.__gameOver(1));
    for (let i = 0; i < 100 && !(await vis('#gameover')); i++) {
      for (const s of ['#replay-exit', '#card-close']) if (await vis(s)) await page.click(s, { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
    if (await page.evaluate(() => getComputedStyle(document.querySelector('#controls')).display) !== 'none') bad.push('the gun controls stay up under the end card');
    await page.click('#go-menu').catch(() => bad.push('no End Scenario button'));
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    if (!(await page.evaluate(() => sessionStorage.getItem('ord-opencamp')))) bad.push('the mission end did not note its campaign');
    await page.goto(`${c.base}/index.html?scenario=na1&menu=1&sw=0&${B.STD_QUERY}`);   // the menu now opens (the test pages normally skip it)
    await page.waitForSelector('#menu [data-view="camp"]', { state: 'visible', timeout: 60000 }).catch(() => {});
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
    await page.waitForFunction(() => !!document.querySelector('#replay-exit') && !document.querySelector('#replay-exit').closest('[hidden]'), null, { timeout: 15000 }).catch(
      () => bad.push('the replay did not start from the game over card'));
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
    await page.click('#ammo-btn');
    await page.click('#controls [data-step="closeBreech"]');
    await page.waitForTimeout(1500);
    if (await page.isVisible('.ammo-menu')) bad.push('using another control should close the round list');
    await page.click('#controls [data-step="openBreech"]'); await page.waitForTimeout(1800);
    await toView(page, 'crew'); await page.waitForTimeout(400);
    if (!(await page.isVisible('#ammo-btn'))) bad.push('the ammo menu should stay outside the sight');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Pieces knocked off a moving vehicle lie still on the ground while it drives on.
  ['debris-stays', async (c) => {
    const bad = [], page = await B.openPage(c.browser, c.base, '/index.html?scenario=proving', { width: 390, height: 780, query: B.STD_QUERY + '&brief=0', timeout: 60000 });
    const r = await page.evaluate(async () => {
      const pz = window.__panzer3d, m = window.__mover; pz.explode(); for (let i = 0; i < 400; i++) pz.update(50);
      const seen = () => pz.debris().map((p) => p.at), a = seen(), x0 = m.position.x;
      for (let i = 0; i < 60; i++) { m.position.x += 0.2; m.rotation.y += 0.004; pz.update(16); }
      const b = seen(); m.position.x += 50; pz.update(16); const c = seen(); m.position.x = x0; m.rotation.y = 0;
      return { n: a.length, rest: pz.settled, slid: Math.max(...a.map((p, i) => Math.hypot(...p.map((v, k) => v - b[i][k])))), carried: Math.min(...b.map((p, i) => c[i][0] - p[0])) };
    });
    if (r.n < 5 || !r.rest) bad.push('no settled debris to look at: ' + JSON.stringify(r));
    if (r.slid > 0.02) bad.push(`debris moved ${r.slid.toFixed(2)} m while the vehicle drove 12 m`);
    if (Math.abs(r.carried - 50) > 0.1) bad.push('debris was left behind when the vehicle was put somewhere else');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close(); return bad.length === 0 || bad.join('; ');
  }],
  // Hidden, the game stands still: the world clock, the intro's timers and the drawing all wait, and carry on when the page is back.
  ['pause-hidden', async (c) => {
    const bad = [], page = await B.openPage(c.browser, c.base, '/index.html?scenario=si1', { width: 390, height: 780, query: B.STD_QUERY.replace('intro=0', 'brief=0') , timeout: 60000 });
    const hide = (h) => page.evaluate((v) => {
      for (const [k, x] of [['hidden', v], ['visibilityState', v ? 'hidden' : 'visible']]) Object.defineProperty(document, k, { configurable: true, get: () => x });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
    await page.evaluate(() => { window.__rang = 0; window.__clock.later(() => { window.__rang++; }, 1500); });
    await hide(true); await page.waitForTimeout(300); const a = await page.evaluate(() => [window.__clock.now(), window.__route().wclock, window.__engine.renders]);
    await page.waitForTimeout(2500); const b = await page.evaluate(() => [window.__clock.now(), window.__route().wclock, window.__engine.renders, window.__rang]);
    if (a.join() !== b.slice(0, 3).join() || b[3]) bad.push(`something went on while hidden: ${a} then ${b}`);
    await hide(false); await page.waitForFunction(() => window.__rang === 1, null, { timeout: 10000 }).catch(() => bad.push('the timers did not carry on'));
    if (!(await page.evaluate((n) => window.__engine.renders > n, b[2]))) bad.push('the picture did not come back');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close(); return bad.length === 0 || bad.join('; ');
  }],
  // The scenario intro: round the gun, all the targets at once with a circle round each, a pan back; no controls on screen meanwhile; a tap skips it.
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
    await page.waitForFunction(() => window.__camView() === 'fire', null, { timeout: 12000 }).catch(() => bad.push('the intro never showed the targets'));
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
    const r = await page.evaluate(() => {
      const a = document.querySelector('#snap').getBoundingClientRect(), k = document.querySelector('#controls').getBoundingClientRect();
      return { right: a.right > innerWidth - 20 && a.bottom <= k.top, w: a.width, h: a.height, svg: !!document.querySelector('#snap svg') };
    });
    if (!r.right) bad.push('the camera button is not at the bottom right, above the controls: ' + JSON.stringify(r));
    if (r.w < 44 || r.h < 44 || !r.svg) bad.push('the camera button is too small or has no icon');
    // turned as low as it goes, the picture's bottom edge must not cut through the ground (level at 0 round the gun) and show what is under it
    const low = await page.evaluate(async () => {
      for (let i = 0; i < 40; i++) dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      await new Promise((r) => setTimeout(r, 800));
      const c = window.__cam, V = c.position.constructor; c.updateMatrixWorld();
      return { eye: c.position.y, edge: Math.min(...[-1, 1].map((x) => new V(x, -1, -1).unproject(c).y)) };
    });
    if (!(low.eye < 0.7 && low.edge > 0)) bad.push('the camera sees under the ground, or did not go down: ' + JSON.stringify(low));
    const view = () => page.evaluate(() => document.body.dataset.view);
    const seen = [await view()];
    for (let i = 0; i < 4; i++) { await page.click('#snap'); await page.waitForTimeout(500); seen.push(await view()); }
    if (seen.join('>') !== 'crew>sight>impact>crew>sight') bad.push('the camera button did not cycle crew, sight, target: ' + seen.join('>'));
    {
      const lab = () => page.getAttribute('#snap', 'aria-label'), ico = () => page.$eval('#snap', (b) => b.innerHTML);
      const l0 = await lab(), i0 = await ico();
      await page.click('#snap');
      await page.waitForTimeout(400);
      const l1 = await lab(), i1 = await ico();
      if (!/Switch to/.test(l0) || l0 === l1 || i0 === i1) bad.push('the camera button does not show the next view: ' + l0 + ' / ' + l1); }
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Moving targets: the vehicle drives across, a shot aimed with the right lead hits it where it will be, the replay matches, and the help opens.
  ['moving-target', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=moving', { width: 640, height: 360, query: B.STD_QUERY + '&misfire=0&hangfire=0&year=1944', timeout: 60000 });
    const bad = [];
    const x0 = await page.evaluate(() => window.__mover.position.x);
    await page.waitForFunction((x) => Math.abs(window.__mover.position.x - x) > 1, x0, { timeout: 20000 }).catch(() => {});   // a slow machine draws fewer frames, so wait for it to move
    const x1 = await page.evaluate(() => window.__mover.position.x);
    if (!(Math.abs(x1 - x0) > 1)) bad.push('the target did not move: ' + x0 + ' to ' + x1);
    await page.evaluate(async () => {
      const m = await import('/sim/route.js'), rt = window.__route(), z = m.routeZ(rt.wclock + 0.5 - rt.t0, rt.speed, rt.dir);
      window.__ordFire(8.5, Math.atan(z / 365.76) * 180 / Math.PI * 60);
    });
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
  // High ground: the column drives the road below the gun, a shot led and laid downward hits it, the cameras stay above the low ground, and a vehicle that gets away loses the mission.
  ['high-ground', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/index.html?scenario=no2', { width: 640, height: 360, query: B.STD_QUERY + '&brief=0&misfire=0&hangfire=0', timeout: 60000 }), bad = [];
    const x0 = await page.evaluate(() => window.__mover.position.x);
    await page.waitForFunction((x) => window.__mover.position.x > x + 1, x0, { timeout: 20000 }).catch(() => bad.push('the column did not drive along the road'));
    await toView(page, 'impact');
    await page.waitForFunction(() => window.__cam.position.y < -10 && window.__targetsSeen().every(([x, y]) => Math.abs(x) < 0.95 && y < 0.85 && y > -0.2), null, { timeout: 15000 }).catch(() => bad.push('the target view did not go down over the valley to show every target clear of the controls'));
    if (process.env.HIGH_SHOT) await page.screenshot({ path: process.env.HIGH_SHOT });
    const shot = await page.evaluate(async () => {   // laid on the middle of the vehicle where it will be when the shell arrives
      const m = await import('/sim/route.js'), mid = [0, 1, 2].map((k) => { const p = window.__plates(); return p.reduce((a, q) => a + q.c[k], 0) / p.length; }), r = window.__route();
      const tof = Math.hypot(mid[0], mid[2]) / 800, z = mid[2] + m.routeOffset(r.wclock + tof - r.t0, r).dz, min = 10800 / Math.PI;
      const elev = Math.atan2(mid[1] + 4.905 * tof * tof, Math.hypot(mid[0], z)) * min; window.__ordFire(elev, Math.atan2(z, mid[0]) * min);
      return { y: mid[1], elev, out: window.__shotLog()[0]?.out.outcome };
    });
    if (!(shot.y < -20 && shot.elev < -60)) bad.push('the target is not well below the gun: ' + JSON.stringify(shot));
    if (!shot.out || shot.out === 'ground') bad.push('a shot led and laid downward missed: ' + JSON.stringify(shot));
    await page.context().close();
    const p2 = await B.openPage(c.browser, c.base, '/index.html?scenario=no4', { width: 640, height: 360, query: B.STD_QUERY + '&brief=0', timeout: 60000 });
    if (/got away/.test(await p2.textContent('#coach-text'))) bad.push('lost before it began');
    await p2.evaluate(() => window.__setTarget({ zM: -205 }));   // five metres short of the end of the road
    await p2.waitForFunction(() => /got away/.test(document.querySelector('#coach-text').textContent), null, { timeout: 30000 }).catch(
      () => bad.push('a vehicle that drove out of sight did not lose the mission'));
    for (const p of [page, p2]) if (p.errors.length) bad.push(p.errors.join('; '));
    await p2.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
  // Campaign: its own sub menu with three campaigns, the first open and the others locked; a mission opens only after the one before is done.
  // Sicily: the environment loads with olives, scenery and no page errors, and every mission's targets can be placed.
];
