# Build strategy

How the work is shared between agents, how it is tested, and how each phase ends in a build you can try. `PLAN.md` says *what* to build; `docs/tasks.md` lists the tasks; this file says *how* the work flows.

---

## 1. The shape of the build

- **Eight phases, one try-out each.** Every phase ends with a build on the live site that you play on iPhone, iPad and desktop. The next phase starts only once you approve it.
- **Thin slices.** Each phase adds something you can play, starting with "fire and watch" in Phase 1 and ending with moving targets in Phase 8. Nothing waits for everything to be finished.
- **Straight to live.** Work is pushed to `main` as it lands, and `main` is the live site. A try-out note says what is still a placeholder.
- **Tests decide.** Each push must pass the fast tests (under 30 seconds, enforced by a hook). The slow browser and picture checks run once, at the end of each phase.

| # | Phase | You can try |
|---|---|---|
| 1 | **First shot** | A placeholder gun on the desert range. Aim, fire, watch the shell fly with real flight physics, see where it landed, and read the numbers against the range table |
| 2 | **The real gun** | The detailed 6-pounder. Serve it by hand: breech, load, handwheels, sight, fire. Spin drift, conditions panel |
| 3 | **Firing for real** | Interior ballistics, real recoil, flash, blast, smoke, tracer, failures, realism levels, shell camera, the report panel, finished materials |
| 4 | **Armour plates** | Plates at range: penetration, ricochet, sabot discard, the impact close-up and cutaway, trial layouts, the date selector, gun sounds |
| 5 | **Panzer III** | The tank by version, with component damage traced inside it |
| 6 | **HE, soft targets, structures** | HE bursts, trucks and halftracks, walls, sandbags, craters, impact sounds |
| 7 | **Keep and share** | Shot log and CSV, replays, shareable links, the tutorial, challenges, installing to the home screen |
| 8 | **Moving targets and polish** | Tanks driving routes, leading with the graticule, quality setting, accessibility |

Installing to the home screen (the PWA) waits until Phase 7 on purpose: a service worker caches the app, and during try-outs a stale cached copy would hide the newest build.

---

## 2. Roles

**The whole build runs on Sonnet.** That is a decision, so the hard work gets extra safeguards instead of a bigger model:
- **Source first.** A physics or engine task starts by writing the equations and sources it will use into `docs/physics.md` or `docs/engine.md`, and checking them against the cited source. Code follows only after that.
- **Golden tests before code.** The expected numbers come from analytic results or published tables, never from the code under test.
- **Small steps.** Hard tasks are split so each piece fits one sitting and has its own test.
- **A fresh reviewer.** Each phase-end review (`/code-review high`) runs as a separate sub-agent that did not write the code.
- **You decide the disputes.** If the lead fails twice on the same problem, or sources conflict, it stops and asks you with the evidence laid out.

| Role | Who | Does |
|---|---|---|
| **Lead** | The main Claude Code session, on Sonnet | Kicks off each phase, writes the interfaces and the failing tests, does the **[Lead]** tasks (the hard ones: physics, engine internals, cross-system work), briefs the lanes, merges their work, pushes, runs the phase-end checks and the review, writes the try-out note |
| **Research lane** | A Sonnet sub-agent, running ahead of each phase | Finds and records the data the next phase needs (`data/research.md`, `data/sources.js` only). Parallel because the web is slow and the lead isn't blocked. The one lane that is always worth it |
| **Build lanes** (optional, up to 3) | Sonnet sub-agents, each in its own git worktree | Only for independent, well-specified chunks (see the rule below). Commit in their worktree. Never push, never edit shared or protected files |
| **You** | — | Try each build, approve it or send feedback, settle data conflicts the research can't, check performance on your devices |

The lead works on its own tasks while the lanes run. It doesn't wait idle for them.

**Default: one agent builds, one research lane runs ahead.** Phase 1 showed that lanes pay off for research (slow web work) and for self-contained pieces that the lead isn't blocked on (the paperwork kit, the browser tools, the first app shell). They cost more than they save for work that builds on the previous step, because each lane needs a brief, a worktree, a report, a review and a merge, and all lanes share one machine and one browser. So the lead does sequential work itself. A build lane is started only when there are **two or more independent chunks, each over about half an hour**, with a test that says when each is done. Section 9 lists where that is likely; treat it as a menu, not a plan.

---

## 3. The phase cycle

1. **Kick-off** (lead):
   - Tag the start: `git tag phase-N-start && git push origin phase-N-start`.
   - Break the phase into tasks in `docs/tasks.md`, using the task template there, if the outline isn't already detailed.
   - **Write the interfaces first:**
     - module files with their exported functions, JSDoc types and bodies that throw `not implemented`;
     - event names and payload types in `sim/events.js`;
     - golden values in `*.golden.js` files, with their sources;
     - the tests for each task, marked `{ todo: 'task 1.B4' }` so they report as "todo" rather than failing the push.
   - Commit and push. The lanes branch from this commit, so it must be committed first.
2. **Lanes** start, up to three at a time (section 4). Each takes the tasks in its brief, in order.
3. **Merge** as each lane reports (section 5). The lead merges one lane at a time and pushes.
4. **Phase end** (lead):
   - Run the browser checks and the pictures (tiers 2 and 3, section 6).
   - Review everything since the start tag: `/code-review high` on `phase-N-start..HEAD`. Fix what it finds.
   - Write `docs/tryouts/phase-N.md` (section 7) and send you the screenshots.
5. **Try-out** (you). Feedback becomes fix tasks. Approval means the lead tags `phase-N-done` and kicks off the next phase.

---

## 4. Running the lanes

A lane is started with the Agent tool:

| Parameter | Value |
|---|---|
| `subagent_type` | `general-purpose` |
| `model` | `sonnet` (the whole build runs on Sonnet; there is no Opus tier) |
| `isolation` | `worktree` |
| `run_in_background` | `true` |
| `description` | e.g. `Lane B: core and tools` |
| `prompt` | the lane brief below, filled in |

- `.claude/settings.json` sets `"worktree": { "baseRef": "head" }`, so each lane's worktree starts from the lead's current commit (with the kick-off stubs and tests), not from the remote.
- A lane runs in the background and can't ask you anything. If it tries to edit a protected file, the permission rule asks for approval it can't get, so the edit fails. The brief tells it to stop and report instead.
- **Don't start a lane for less than about half an hour of work.** The lead does small tasks itself; a lane has to read its way in from cold, which costs more than the task.
- To send a lane a follow-up (for example, "rebase on main and rerun the tests"), use `SendMessage` to the lane's agent.

### Lane brief template

```
You are Lane <X> for Ordnance, Phase <N>. You are a sub-agent working in your own git worktree.

Read CLAUDE.md first. Then read only the documents and sections your tasks name in their "Read" line.

Your tasks, in order (full text in docs/tasks.md):
- <ID> <title>
- <ID> <title>

Rules:
- Change only the files each task lists. Never edit shared files: index.html, app.js, package.json,
  sim/events.js, docs/tasks.md, PLAN.md, CLAUDE.md, docs/conventions.md, docs/strategy.md,
  .claude/settings.json, tools/test-fast.mjs, tools/lint.mjs, tools/hooks/, tools/targets.js,
  data/validation/, any *.golden.js. If one of them needs a change, describe it in your report.
- Tests first. Remove a test's `todo` marker when you implement it; never change a golden value,
  a tolerance or an assertion.
- Run `npm test` after each task. It must pass before you commit.
- Commit each task separately in your worktree, with a message starting with the task ID.
  Do not push. Do not merge.
- Browser checks: run at most one targeted check (`npm run check -- --only <name>`) when your task
  needs it. The browser lock makes you wait if another lane is using it.
- Stop after two failed attempts at the same fix, or if a task needs something outside its files.
  Report instead of guessing.

When you finish or stop, report:
1. Your branch name and worktree path.
2. Each task: done, review (visual, needs a look), or blocked, with why.
3. The `npm test` summary lines.
4. Changes needed in shared files, written out exactly.
5. Anything the next session needs to know (a Gotchas line).
```

---

## 5. Merging

For each lane report, the lead:

1. Looks at the diff: `git diff --stat main...<branch>`, then the full diff.
   - Every changed file is in its task's "Files" line.
   - No shared or protected file was touched.
   - No golden value, tolerance or assertion changed; no test was skipped or deleted.
2. Merges: `git merge --no-ff <branch>`. One lane at a time.
3. Applies the shared-file changes the lane asked for, as a separate commit.
4. Runs `npm test`, then pushes. The push hook runs the tests again.
5. Marks the lane's tasks in `docs/tasks.md` (`done`, or `review` for visual work still to be looked at).
6. Removes the worktree once merged: `git worktree remove <path>` and `git branch -d <branch>`.

**Conflicts** should be rare, because lanes own separate folders and shared files belong to the lead. If one happens, the lead resolves it if it is small, or asks the lane (by `SendMessage`) to rebase on `main` and rerun its tests.

---

## 6. Test tiers

Headless Chromium has no GPU here: it renders on the CPU with SwiftShader. Starting the canyon demo that way takes about **12.7 seconds** before the first frame, so browser checks are expensive. The tiers keep the routine checks fast and run the expensive ones once per phase.

| Tier | Command | When | Budget | What it covers |
|---|---|---|---|---|
| **1. Fast** | `npm test` | Before every commit and push. The push hook enforces it. Lanes run it after each task | **Under 30 s**, enforced | Syntax of every file; rule checks (no asset files, `core/` purity, `data/` imports); unit tests in Node, including three.js geometry without WebGL; `tools/validate.mjs` against the historical tables |
| **2. Browser** | `npm run check` | Phase end. A lane may run one targeted check (`-- --only <name>`) | About 5 min | The page loads without errors; gestures and controls work through fixed-step hooks; the page stops drawing after each action; layout checks |
| **3. Pictures** | `npm run shots` | Phase end, and for visual tasks | About 3 min | About 10 baseline views at 480×270, compared pixel by pixel with `tools/baselines/`; up to 6 full-size hero shots for the try-out note |
| **Device** | `?stats`, `?bench` | Try-out | You | Frame times and memory on iPhone, iPad and desktop |

**Rules that keep the tiers fast:**
- **Nothing in tier 1 launches a browser.** If a test needs one, it belongs in tier 2.
- **Put logic where Node can test it.** Gun-part dimensions, terrain heights, the drill state machine, gesture recognisers fed with synthetic pointer events, the layout maths of the paperwork UI: all of these are plain modules with Node tests. The browser tier then only has to prove they're wired up.
- **One browser at a time.** Every browser tool takes the lock `.browser.lock` (in `tools/browser.cjs`) and waits if another process holds it. Lanes share one machine.
- **One launch per run.** `tools/check.cjs` launches Chromium once, loads the page once, and resets state through hooks between checks instead of reloading.
- **Small and fixed.** Viewport 480×270, `?dpr=0.25&accum=3`, and fixed-step hooks (`window.__ordStep(n)`) instead of waiting on the wall clock.

**Objective visual checks.** "Looks right" needs something a lane can check:
- **Dimensions in Node:** each gun part and target is built in Node and its bounding box and key points are compared with the data file.
- **Pixel baselines:** tier 3 compares each view with its baseline image. A change beyond the threshold fails until the lead (or you, at the try-out) accepts the new picture and its baseline is updated in the same commit.
- **Layout checks** in the browser tier: panels don't overlap, tap targets are at least 44 px, and paperwork text has a contrast ratio of at least 4.5:1.
- **`review` status:** visual tasks finished by a lane are marked `review`, not `done`, until someone has looked at the pictures.

---

## 7. Try-outs

At the end of each phase the lead writes `docs/tryouts/phase-N.md`:
- **Link** to the live site.
- **What to try**, as short steps.
- **What is a placeholder**, so it isn't mistaken for a bug.
- **Known issues.**
- **Device checks:** what to look at with `?stats`.
- **Screenshots**, sent to you as well.

Your feedback becomes tasks: fixes before the tag, or work for a later phase. Approval means the lead tags `phase-N-done`.

---

## 8. Safety

- **Tags.** `phase-N-start` at kick-off, `phase-N-done` at approval. Reviews and diffs use `phase-N-start..HEAD`.
- **Revert first.** If the live site breaks (it won't load, it never stops drawing, the physics is visibly wrong), `git revert` the commit that broke it and push at once. Then fix it properly on top. Never force-push `main`.
- **Enforcement:**
  - The push hook (`tools/hooks/guard-push.mjs`) runs `npm test` before any `git push`, and blocks the push if it fails or if tracked files have uncommitted changes.
  - Permission rules in `.claude/settings.json` ask before anyone edits the protected files: `tools/targets.js`, `data/validation/`, `*.golden.js`, `CLAUDE.md`, `PLAN.md`, `docs/conventions.md`, the test runner, the lint, the hooks and the settings themselves. A background lane can't get that approval, so it can't change them.
  - The rule checks in `npm test` catch asset files, impure `core/` code and engine-dependent maths.
- **Escalation.** A lane stops after two failed fixes and reports. The lead takes the task on or rewrites it. If an accuracy target or a data value seems wrong, you decide, with the sources in front of you.

---

## 9. Lanes by phase

The lead's column includes the kick-off, merges, phase-end checks and review in every phase. **Lane columns are a menu:** by default the lead does the build work and only a research lane runs (see section 2). Start a build lane only when the rule in section 2 is met. Phase 1 above is how it was actually run.

| Phase | Lead | Lane A | Lane B | Lane C |
|---|---|---|---|---|
| **1. First shot** | Engine extraction; deterministic maths (`dmath`); desert terrain and `groundAt`; point-mass flight; drag fitting; the data gate; the shot glue in `sim/` | **Research:** flight data first (gun, AP and APC rounds, range table), then the rest | **Core and tools:** units, random streams, data loader, atmosphere, datasheet generator, firing table, validation | **App:** paperwork UI kit, browser tools; then, once the engine is out: app shell, range props, placeholder gun and aiming, shell and impact markers, shot card |
| **2. The real gun** | Gun builder framework and parts hierarchy; drill state-machine format; spin and drift; sight optics | **Research** (if anything is left), then **gun parts** with Lane B | **Gun parts:** barrels, breech, cradle, shield, trails, wheels, handwheels, sight | **Drill:** state machine, gestures, handwheels, camera per step, keys; conditions panel; placeholder recoil |
| **3. Firing for real** | Interior ballistics; recoil; TAA for moving parts; close-up shadow map; GTAO; material system | **Effects:** flash, blast, smoke, tracer, shake, blast hiding the target, muffled hearing, vibration | **Failures and realism:** misfires, hangfires, loading errors, wear and heat; realism levels | **Views:** shell camera, report panel; applying materials to the gun |
| **4. Armour plates** | Penetration, ricochet, sabot discard; sound synthesis core | **Plates:** plates, hit marks, back-face bulge; trial layouts | **Close-up:** impact view and cutaway; date selector | **Sound:** gun sounds with distance delay |
| **5. Panzer III** | Internal parts and fragment tracing; holes cut through the model; damage states | **Hull** areas by version | **Turret**, running gear and tracks | **Detail:** weathering, fire and smoke, the damage section of the report |
| **6. HE and structures** | HE fragments; earth and concrete penetration; craters and re-baking the light | **Trucks and halftracks** | **Walls and sandbags**, debris | **Impact sounds** |
| **7. Keep and share** | Replay determinism across browsers; share-link format | **Log:** shot log, CSV, replays from any camera | **Share and install:** links, PWA, generated icons | **Learning:** tutorial, challenges |
| **8. Moving targets and polish** | Leading checked against the graticule; final visual review | **Moving targets:** routes | **Quality setting**, accessibility | **Help**, polish list |

---

## 10. Keeping it efficient

- The lead does the work that sets direction (interfaces, physics derivations, engine internals) and the lanes do the well-specified work that tests can check.
- Lanes read only the sections their tasks name, not every document.
- Lanes run in the background; the lead carries on with its own tasks. Prefer fewer lanes: no lane for a step that builds on the one before.
- The slow checks run once per phase, not once per change.
- A task that fails review goes back to the same lane with the review notes, rather than to a fresh agent that has to start from cold.
