// Shared helpers for the browser tiers (tools/check.cjs, tools/shots.cjs).
// - launch(): one Chromium launch, serialised across processes by `.browser.lock`
//   (headless Chromium has no GPU and is slow; lanes share one machine).
// - serve(): a tiny static file server for the repo root.
// - openPage(): a page with the standard test query, waits for window.__ready, collects errors.
const fs = require('fs'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const WAIT_MS = 10 * 60 * 1000;
const STD_QUERY = 'dpr=0.25&accum=3&dust=0&showcase=0&intro=0&warm=0';
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];

// Worktrees share one machine, so the lock lives in the main checkout (the parent of the
// git common dir), not in each worktree. ORDNANCE_LOCK overrides it.
function lockPath() {
  if (process.env.ORDNANCE_LOCK) return process.env.ORDNANCE_LOCK;
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim();
    return path.join(path.dirname(common), '.browser.lock');
  } catch { return path.join(ROOT, '.browser.lock'); }
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function acquireLock(file = lockPath()) {
  const t0 = Date.now();
  let told = false;
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
      let released = false;
      const release = () => { if (released) return; released = true; try { if (fs.readFileSync(file, 'utf8') === String(process.pid)) fs.unlinkSync(file); } catch {} };
      process.on('exit', release);
      for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { release(); process.exit(1); });
      return release;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    let holder = NaN;
    try { holder = parseInt(fs.readFileSync(file, 'utf8'), 10); } catch { continue; }   // vanished: retry
    if (!(holder > 0) || !alive(holder)) {           // stale lock: holder is gone
      try { if (parseInt(fs.readFileSync(file, 'utf8'), 10) === holder) fs.unlinkSync(file); } catch {}   // re-read: another waiter may have replaced it
      continue;
    }
    if (!told) { console.log(`waiting for .browser.lock (held by pid ${holder})`); told = true; }
    if (Date.now() - t0 > WAIT_MS) throw new Error('timed out waiting 10 minutes for .browser.lock');
    await sleep(500);
  }
}

// Returns { browser, close }. close() closes Chromium then releases the lock.
async function launch() {
  const release = await acquireLock();
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ args: ARGS });
    return { browser, close: async () => { try { await browser.close(); } finally { release(); } } };
  } catch (e) { release(); throw e; }
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve(root = ROOT) {
  const server = http.createServer((req, res) => {
    let p;
    try { p = path.join(root, decodeURIComponent(req.url.split('?')[0])); } catch { res.writeHead(400); return res.end(); }
    if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    server, base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); }),   // Chromium may hold a spare connection open, which close() alone waits minutes for
  })));
}

// Open `urlPath` (e.g. '/ui/kit.html') with the standard test query. page.errors collects
// console errors and uncaught page errors.
async function openPage(browser, base, urlPath, { width = 480, height = 270, query = STD_QUERY, timeout = 20000 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  await page.goto(`${base}${urlPath}${urlPath.includes('?') ? '&' : '?'}${query}${/[?&]menu=/.test(query) || urlPath.includes('menu=') ? '' : '&menu=0'}${/[?&]sw=/.test(query) ? '' : '&sw=0'}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout });
  return page;
}

// Waits for window.__settled when the page defines it (a page that stops drawing).
async function waitSettled(page, timeout = 20000) {
  if (await page.evaluate(() => '__settled' in window)) await page.waitForFunction(() => window.__settled === true, null, { timeout });
}

module.exports = { ROOT, STD_QUERY, lockPath, acquireLock, launch, serve, openPage, waitSettled };
