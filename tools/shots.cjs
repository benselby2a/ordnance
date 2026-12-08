// Tier 3: pictures. Renders the fixed views from tools/views.js into shots/ and compares
// each with tools/baselines/<name>.png (per-pixel diff done in the page on a canvas, so no
// npm packages). A failing view also writes shots/<name>.diff.png.
// usage: node tools/shots.cjs [--update] [--hero] [--only <name>]
const fs = require('fs'), path = require('path');
const B = require('./browser.cjs');

const SHOTS = path.join(B.ROOT, 'shots'), BASE = path.join(B.ROOT, 'tools', 'baselines');
const CHANNEL_TOL = 24;      // a pixel differs when any channel differs by more than this
const MAX_BAD = 0.005;       // fail when more than 0.5 % of pixels differ

// Runs in the page: draws both PNGs on canvases, counts differing pixels, builds a diff image.
function diffInPage([aUrl, bUrl, tol]) {
  const load = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('bad png')); i.src = u; });
  return Promise.all([load(aUrl), load(bUrl)]).then(([a, b]) => {
    if (a.width !== b.width || a.height !== b.height) return { sizeMismatch: [a.width, a.height, b.width, b.height] };
    const w = a.width, h = a.height;
    const px = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h); };
    const A = px(a), Bm = px(b), out = new ImageData(w, h);
    let bad = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      const d = Math.max(Math.abs(A.data[i] - Bm.data[i]), Math.abs(A.data[i + 1] - Bm.data[i + 1]), Math.abs(A.data[i + 2] - Bm.data[i + 2]));
      const hit = d > tol; if (hit) bad++;
      const g = (A.data[i] + A.data[i + 1] + A.data[i + 2]) / 3 * 0.4;       // dimmed baseline, differences in red
      out.data[i] = hit ? 255 : g; out.data[i + 1] = hit ? 0 : g; out.data[i + 2] = hit ? 0 : g; out.data[i + 3] = 255;
    }
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(out, 0, 0);
    return { bad, total: w * h, diff: c.toDataURL('image/png') };
  });
}

(async () => {
  const t0 = Date.now();
  const args = process.argv.slice(2);
  const update = args.includes('--update'), hero = args.includes('--hero');
  const oi = args.indexOf('--only'), only = oi >= 0 ? args[oi + 1] : null;
  const views = (await import('./views.js')).default.filter((v) => !only || v.name === only);
  if (only && !views.length) { console.log(`FAIL  unknown view "${only}"`); process.exit(1); }
  fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(BASE, { recursive: true });
  let failed = 0;
  const { browser, close } = await B.launch();
  const srv = await B.serve();
  const cmp = await (await browser.newContext()).newPage();
  try {
    for (const v of views) {
      const t = Date.now();
      const sizes = [[...(v.size || [480, 270])]];
      if (hero && v.hero) sizes.push([...v.hero, '-hero']);
      for (const [width, height, suffix = ''] of sizes) {
        const name = v.name + suffix;
        let line;
        try {
          const page = await B.openPage(browser, srv.base, v.path, { width, height });
          await B.waitSettled(page);
          const png = await page.screenshot();
          const errs = page.errors; await page.context().close();
          fs.writeFileSync(path.join(SHOTS, name + '.png'), png);
          const basePng = path.join(BASE, name + '.png');
          if (errs.length) { failed++; line = `FAIL  ${name}  page errors: ${errs.join('; ')}`; }
          else if (suffix) line = `pass  ${name}  (hero, not compared)`;
          else if (update) { fs.writeFileSync(basePng, png); line = `pass  ${name}  baseline written`; }
          else if (!fs.existsSync(basePng)) { failed++; line = `FAIL  ${name}  no baseline (run with --update)`; }
          else {
            const url = (b) => 'data:image/png;base64,' + b.toString('base64');
            const r = await cmp.evaluate(diffInPage, [url(fs.readFileSync(basePng)), url(png), CHANNEL_TOL]);
            if (r.sizeMismatch) { failed++; line = `FAIL  ${name}  size differs ${r.sizeMismatch}`; }
            else {
              const frac = r.bad / r.total;
              if (frac > MAX_BAD) { failed++; fs.writeFileSync(path.join(SHOTS, name + '.diff.png'), Buffer.from(r.diff.split(',')[1], 'base64')); }
              line = `${frac > MAX_BAD ? 'FAIL' : 'pass'}  ${name}  ${(frac * 100).toFixed(3)} % of pixels differ (limit ${MAX_BAD * 100} %)${frac > MAX_BAD ? '  see shots/' + name + '.diff.png' : ''}`;
            }
          }
        } catch (e) { failed++; line = `FAIL  ${name}  threw: ${e.message}`; }
        console.log(`${line}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
      }
    }
  } finally { await srv.close(); await close(); }
  console.log(`${failed ? 'FAILED ' + failed : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
