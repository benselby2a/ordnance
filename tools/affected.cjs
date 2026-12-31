// Which browser checks a change needs: `node tools/check.cjs --changed` runs these and leaves the full suite for the weekly refactor.
// A file takes the checks of the first rule that fits it. A new file no rule names takes WIDE; tools/affected.test.js keeps the names true.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

const WIDE = ['app-loads', 'fire-shot', 'coach', 'mission-targets', 'mission-attack', 'replay-before-report-challenge', 'high-ground'];   // the whole of a game: load, fire, attack, win, replay
const TARGET = ['panzer-shot', 'soft-shot', 'he-shot', 'destructible', 'debris-stays'];
const ENVS = ['sicily-env', 'normandy-env', 'beach-env', 'high-ground'];
const NONE = [], ALL = 'all';

const RULES = [
  [/^(precache\.json|version\.js)$|\.md$|\.test\.m?js$|^docs\/|^PLAN|^icons\/|^favicon|^shots\/|^\.|^package\.json$|^tools\/baselines\//, NONE],   // written by the stamp, words, or covered by npm test
  [/^tools\/(browser\.cjs|checks\/helpers\.cjs)$/, ALL],
  [/^tools\//, ['kit-loads']],
  [/^vendor\//, ALL],
  [/^app\.js$/, WIDE],
  [/^(sw\.js|ui\/(update|restart|keepmodels)\.js)$/, ['app-loads', 'offline-update', 'update-on-menu']],
  [/^(index\.html|manifest\.webmanifest)$/, ['app-loads', 'app-layout', 'start-menu', 'loading-complete']],
  [/^audio\//, ['sound-mix', 'pause-hidden', 'fire-shot']],
  [/^core\/|^sim\/(sim|plates|frames|solve|defaults|realism|muzzle|events|recoilsys)\.js$/, ['fire-shot', 'armour-shot', 'panzer-shot', 'moving-target', 'shot-log']],
  [/^sim\/(tank|soft|burst|structure)\.js$/, [...TARGET, 'wall-shot']],
  [/^sim\/route\.js$/, ['moving-target', 'mission-attack', 'high-ground', 'debris-stays']],
  [/^sim\/shotlog\.js$|^ui\/logview\.js$/, ['shot-log', 'shot-log-share']],
  [/^data\/campaigns\.js$|^ui\/(mission|challenges)\.js$/, ['mission-intro', 'mission-attack', 'mission-targets', 'high-ground', 'campaigns-menu', 'campaign-return', 'new-badge', 'coach']],
  [/^data\/environments\/|^range\/(heightfield|terrain|scenery|scatter|oasis|backdrop|grounddetail|props)\.js$/, [...ENVS, 'destructible', 'engine-demo']],
  [/^data\/looks\.js$/, ENVS],
  [/^data\/|^gun\/|^drill\//, ['drill-flow', 'fire-shot', 'panzer-shot', 'sight-ammo']],
  [/^range\/(panzer|plates3d|tank-model|vehicle-models|wrap|lurch|marks|trackpath|paint|bake)|^models\//, [...TARGET, 'armour-shot', 'wall-shot']],
  [/^range\/(shotfx|shell3d|pacer|trail|casephys)\.js$/, ['fire-shot', 'follow-shell', 'replay-before-report', 'shot-log']],
  [/^range\/(wreckfx|firetex|firelook|sparktex|muzzlefx|dust)\.js$/, ['fire-shot', 'destructible', 'he-shot']],
  [/^range\/pit-model\.js$/, ['app-loads', 'loading-complete']],
  [/^render\//, ['engine-demo', 'fire-shot', 'battery-saver', 'beach-env', 'pause-hidden', 'loading-complete']],
  [/^views\/serveanim\.js$/, ['drill-flow', 'fire-shot', 'replay-before-report']],
  [/^views\//, ['camera-button', 'follow-shell', 'sight-pad', 'mission-intro', 'high-ground', 'replay-before-report']],
  [/^ui\/(intro|briefing)\.js$/, ['intro', 'mission-intro', 'brief-locked']],
  [/^ui\/(clock|lifecycle)\.js$/, ['pause-hidden', 'intro', 'replay-before-report', 'coach']],
  [/^ui\/(menu|startmenu|scenarios|setup|conditions)\.js$/, ['start-menu', 'menu-scroll', 'remembered', 'campaigns-menu', 'settings', 'battery-saver']],
  [/^ui\/tutorial\.js$/, ['coach']],
  [/^ui\/(numbers|report|reportcard|section|format|hitpath|hitpicture)\.js$/, ['report-short', 'report-popup', 'fire-shot', 'armour-shot', 'replay-before-report']],
  [/^ui\/(panel|aim|sightarrow|pointers|shellicons)\.js$/, ['sight-pad', 'sight-ammo', 'drill-flow', 'camera-button', 'no-truncation', 'layout']],
  [/^ui\/(dialogs|results|backup)\.js$/, ['settings', 'save-data', 'game-over', 'shot-log']],
  [/^ui\/warmup\.js$/, ['loading-complete', 'app-loads']],
  [/^ui\/.*\.(css|html)$|^ui\/(layout|palette)\.js$/, ['kit-loads', 'layout', 'no-truncation', 'app-layout', 'report-popup', 'start-menu', 'menu-scroll']],
];

/** The checks for one shipped file: a list, or 'all'. */
const checksFor = (file) => (RULES.find(([re]) => re.test(file)) ?? [null, WIDE])[1];

/** The checks in a tools/checks file that changed lines (1-based) fall in; a line before the first check belongs to them all. */
function checksAt(source, lines) {
  const starts = source.split('\n').map((l, i) => [/^ {2}\['([\w-]+)', async/.exec(l)?.[1], i + 1]).filter(([n]) => n), out = new Set();
  for (const at of lines) { const in_ = starts.filter(([, i]) => i <= at).pop(); if (in_) out.add(in_[0]); else for (const [n] of starts) out.add(n); }
  return [...out];
}

/** Everything changed since `base` (committed, not committed, or new), and the checks that covers. @returns {{files: string[], names: string[] | 'all'}} */
function affected(base = 'origin/main') {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }), from = git('merge-base', base, 'HEAD').trim();
  const files = [...new Set([...git('diff', '--name-only', from).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')])].filter(Boolean), names = new Set();
  for (const f of files) {
    let list = checksFor(f);
    if (f === 'sw.js' && git('diff', '-U0', from, '--', f).split('\n').filter((l) => /^[-+](?![-+])/.test(l)).every((l) => /^.const BUILD = \d+;/.test(l))) list = NONE;   // only the stamp has touched it
    if (/^tools\/checks\/(?!helpers).*\.cjs$/.test(f) && fs.existsSync(path.join(ROOT, f))) {
      const lines = [...git('diff', '-U0', from, '--', f).matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)].flatMap(([, a, n]) => Array.from({ length: Math.max(1, Number(n ?? 1)) }, (_, k) => Number(a) + k));
      list = checksAt(fs.readFileSync(path.join(ROOT, f), 'utf8'), lines);
    }
    if (list === ALL) return { files, names: ALL };
    for (const n of list) names.add(n);
  }
  return { files, names: [...names] };
}

module.exports = { RULES, WIDE, checksFor, checksAt, affected };
