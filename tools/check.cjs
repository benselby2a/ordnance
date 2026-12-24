// Tier 2: browser checks. One Chromium launch, named checks run in order, pass/FAIL lines,
// and a final no-page-errors check.   usage: node tools/check.cjs [--only <name>[,<name>]] [--changed [<ref>]]
// --changed runs only the checks that cover what differs from origin/main (or <ref>): tools/affected.cjs says which. Run it before a push.
const B = require('./browser.cjs');
const checks = ['engine-shots', 'ui-dialogs', 'missions', 'envs-app', 'audio'].flatMap((f) => require('./checks/' + f + '.cjs'));   // the checks live in tools/checks/, in this order
// Each check: async (ctx) => true | string (failure detail). ctx = { browser, base, page }.

(async () => {
  const t0 = Date.now();
  const i = process.argv.indexOf('--only');
  const only = i > 0 ? process.argv[i + 1] : null, onlySet = only ? new Set(only.split(',')) : null;   // --only a,b runs just those
  const unknown = onlySet ? [...onlySet].filter((o) => !checks.some(([n]) => n === o)) : [];
  if (unknown.length) { console.log(`FAIL  unknown check "${unknown[0]}" (have: ${checks.map(([n]) => n).join(', ')})`); process.exit(1); }
  let failed = 0, picked = null;
  const ci = process.argv.indexOf('--changed');
  if (ci > 0) {
    const ref = process.argv[ci + 1], { files, names } = require('./affected.cjs').affected(ref && !ref.startsWith('--') ? ref : undefined);
    if (names === 'all') console.log(`${files.length} files changed, one of them behind every check: running them all`);
    else if (!names.length) { console.log(`all passed: no browser check covers the ${files.length} files changed`); process.exit(0); }
    else { picked = new Set(names); console.log(`${files.length} files changed: running ${names.length} of ${checks.length} checks (${names.join(', ')})`); }
  }
  // Without --only the checks run in worker processes, each with its own Chromium (jobs = CPUs - 1 up to 3; --jobs N to change, --jobs 1 for one after another).
  const ji = process.argv.indexOf('--jobs'), jobs = ji > 0 ? Math.max(1, Number(process.argv[ji + 1]) || 1) : Math.min(3, Math.max(1, require('os').cpus().length - 1));
  if (!only && (jobs > 1 || picked)) {
    const { spawn } = require('child_process'), os = require('os'), path = require('path');
    const release = await B.acquireLock();   // one suite at a time on this machine; the workers use locks of their own
    const names = checks.map(([n]) => n).filter((n) => n !== 'kit-loads' && n !== 'layout');
    // longest first (times measured with 3 workers), so the end of the run is not one long straggler
    const slow = ['shot-log-share', 'shot-log', 'no-truncation', 'campaign-return', 'drill-flow', 'fire-shot', 'remembered', 'mission-targets', 'soft-shot', 'coach', 'sight-pad', 'game-over',
      'follow-shell', 'replay-before-report-challenge', 'update-on-menu', 'offline-update', 'destructible', 'report-popup', 'intro', 'loading-complete', 'armour-shot'];
    const queue = [...slow.filter((n) => names.includes(n)), ...names.filter((n) => !slow.includes(n)), 'kit-loads', 'layout'].filter((n) => !picked || picked.has(n));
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
