// Shared helpers for the browser checks in this folder.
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
const pickRound = async (page, id) => {
  if (!(await page.isVisible(`[data-round="${id}"]`))) {
    if (!(await page.isVisible('#ammo-btn'))) { await page.click('#controls [data-step="openBreech"]'); await page.waitForTimeout(1800); }
    await page.click('#ammo-btn');
  }
  await page.click(`[data-round="${id}"]`);
};

const SIZES = [[390, 844], [844, 390], [1440, 900]];

module.exports = { pastReplay, toView, pickRound, SIZES };
