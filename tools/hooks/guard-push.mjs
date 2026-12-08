// Claude Code PreToolUse hook for Bash (wired up in .claude/settings.json).
// Before any `git push` from this repo, it runs the fast tests (npm test) and
// blocks the push if they fail, so main only ever receives code that passes.
//
// It also blocks a push while tracked files have uncommitted changes, because
// the tests would then have run on files that are not in the commits being
// pushed.
//
// Hook protocol: the tool call arrives as JSON on stdin. Exit 0 lets the call
// run; exit 2 blocks it and shows stderr to Claude.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

let input = '';
for await (const chunk of process.stdin) input += chunk;

let cmd = '';
let cwd = process.cwd();
try {
  const data = JSON.parse(input);
  cmd = data?.tool_input?.command ?? '';
  if (data?.cwd) cwd = data.cwd;
} catch {
  process.exit(0); // Not a tool call we understand: never block on our own parsing error.
}

// Is any part of the command a git push? Split on shell separators first.
const parts = cmd.split(/&&|\|\||;|\n|\|/).map((s) => s.trim());
const push = parts.find((p) => /^(?:\S+=\S+\s+)*git\b(?:\s+(?:-C\s+\S+|-c\s+\S+|--\S+))*\s+push\b/.test(p));
if (!push) process.exit(0);

// Which repo is it pushing from? `git -C <dir>`, else a preceding `cd <dir>`, else the hook's cwd.
const unquote = (s) => s.replace(/^['"]|['"]$/g, '');
let dir = cwd;
const cdPart = parts.slice(0, parts.indexOf(push)).reverse().find((p) => /^cd\s+\S+/.test(p));
if (cdPart) dir = resolve(cwd, unquote(cdPart.split(/\s+/)[1]));
const dashC = push.match(/\bgit\b.*?\s-C\s+(\S+)/);
if (dashC) dir = resolve(dir, unquote(dashC[1]));

let top;
try {
  top = execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
} catch {
  process.exit(0); // Not a git repo: nothing to guard.
}
const runner = join(top, 'tools', 'test-fast.mjs');
if (!existsSync(runner)) process.exit(0); // Some other repo.

const dirty = execFileSync('git', ['-C', top, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim();
if (dirty) {
  process.stderr.write(
    'Push blocked: tracked files have uncommitted changes, so the tests would not match what is pushed.\n' +
    'Commit or stash them, then push again.\n' + dirty + '\n',
  );
  process.exit(2);
}

const r = spawnSync(process.execPath, [runner], { cwd: top, encoding: 'utf8' });
if (r.status !== 0) {
  process.stderr.write('Push blocked: npm test failed. Fix the failures (never weaken a test), commit, and push again.\n\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(2);
}
process.exit(0);
