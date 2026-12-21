// The 25-pounder's page: a registration shoot and a fire-for-effect shoot played through, with no page errors.
const B = require('../browser.cjs');

module.exports = [
  ['field-25pdr', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/field.html', { width: 390, height: 700, query: 'seed=3&all=1', timeout: 90000 });
    const bad = [], st = () => page.evaluate(() => window.__field.state);
    const shoot = async () => {
      await page.click('#load'); await page.evaluate(() => window.__field.skip(3)); await page.click('#fire');
      await page.evaluate(() => { window.__field.view('op'); window.__field.skip(60); });
    };
    await page.click('#m-f1'); await page.click('#go'); await page.evaluate(() => window.__field.solve()); await shoot();
    await page.waitForSelector('#card:not([hidden])', { timeout: 30000 }).catch(() => bad.push('the registration did not end'));
    if ((await st()).rounds.length !== 1) bad.push('one round should have been spotted');
    await page.click('#card button'); await page.click('#m-f2'); await page.click('#go');
    await page.evaluate(() => window.__field.solve()); await shoot();
    await page.click('#send', { timeout: 30000 }).catch(() => bad.push('no correction to send'));
    await page.evaluate(() => { window.__field.view('gun'); window.__field.solve(); });
    await page.click('#ffe'); await page.evaluate(() => window.__field.skip(90));
    await page.waitForSelector('#card:not([hidden])', { timeout: 30000 }).catch(() => bad.push('fire for effect did not end the shoot'));
    if ((await st()).knocked.length < 2) bad.push('two lorries should be knocked out: ' + (await st()).knocked.length);
    const skip = (s) => page.evaluate((x) => window.__field.skip(x), s);
    const to = async (t) => { const at = (await st()).clock; if (t > at) await skip(t - at); };
    const next = async (id) => { await page.click('#card button'); await page.click('#m-' + id); await page.click('#go'); };
    const solve = () => page.evaluate(() => window.__field.solve());
    const ended = () => page.waitForSelector('#card:not([hidden])', { timeout: 30000 }).then(() => true, () => false);
    // the column: fire for effect one flight before it reaches the crossroads
    await next('f3'); await solve(); await shoot(); await solve(); await to(180 - (await page.evaluate(() => window.__field.flight()))); await page.evaluate(() => window.__field.view('gun')); await page.click('#ffe'); await skip(60);
    if (!(await ended()) || (await st()).knocked.length < 2) bad.push('the column was not stopped: ' + (await st()).knocked.length);
    await next('f4'); await solve(); await shoot(); await solve(); await page.evaluate(() => window.__field.view('gun')); await page.click('#ffe'); await skip(70);
    if (!(await ended()) || (await st()).knocked.length < 2) bad.push('the enemy guns were not knocked out');
    // the barrage: each target on its second
    await next('f5'); for (const at of [75, 150, 225]) { await solve(); const fl = await page.evaluate(() => window.__field.flight()); await to(at - fl); await page.evaluate(() => window.__field.view('gun')); await page.click('#ffe'); await skip(fl + 16); }
    if (!(await ended()) || (await st()).timedHits < 2) bad.push('the fire plan failed: ' + (await st()).timedHits);
    // left alone under enemy fire, your own gun is found
    await page.click('#card button'); await page.click('#m-f4'); await page.click('#go'); await skip(340);
    if (!(await ended()) || (await st()).lost < 2) bad.push('enemy fire did not end the mission');
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
];
