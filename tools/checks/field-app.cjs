// The 25-pounder's page: a registration shoot and a fire-for-effect shoot played through, with no page errors.
const B = require('../browser.cjs');

module.exports = [
  ['field-25pdr', async (c) => {
    const page = await B.openPage(c.browser, c.base, '/field.html', { width: 390, height: 700, query: 'seed=3', timeout: 90000 });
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
    if (page.errors.length) bad.push(page.errors.join('; '));
    await page.context().close();
    return bad.length === 0 || bad.join('; ');
  }],
];
