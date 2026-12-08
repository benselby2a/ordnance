# Ordnance: instructions for Claude

Ordnance is an artillery simulator that runs in the browser. You serve the gun by hand and fire it at a proving ground. The physics is accurate and checked against historical data, and damage follows from the physics. The first gun is the British QF 6-pounder. Everything is procedural, and it is rendered with the engine from Canyon Run (`canyon/`).

## Read before working

| Doing | Read first |
|---|---|
| Anything | `PLAN.md` (decisions, phases), `docs/conventions.md` (units, frames, data, determinism), `docs/tasks.md` (what to do next) |
| Physics (`core/`) | `docs/physics.md` |
| Rendering, scenes, effects | `docs/engine.md` |
| Data values (`data/`) | `data/sources.md` |

## How to work

1. **Pick the task.** Take the first task in `docs/tasks.md` marked `todo` whose dependencies are `done`, unless the user names one. Work on that task only.
2. **Check the model tag.** If the task is tagged **[Opus]** and you are not Opus, tell the user in one line before starting, and continue only if they agree.
3. **Write the tests first** where the task says so. The acceptance criteria in the task are the definition of done.
4. **Keep changes small.** Change only the files the task lists. If more is needed, say so.
5. **Run the checks** (below). All must pass.
6. **Update the docs.** Mark the task `done` in `docs/tasks.md`. Add a line to `docs/engine.md` or `docs/physics.md` under "Gotchas" if you learned something the next session needs.
7. **Commit and push to `main`.** Push only once everything passes; Pages deploys from `main`.

## Commands

The commands are added as each phase lands. Run all that exist.

```
node --test core/              # physics unit tests (Phase 2+)
node tools/validate.mjs        # accuracy against historical tables (Phase 2+)
node tools/check.cjs           # headless browser checks (Phase 1+)
node tools/shots.cjs           # reference screenshots into shots/ (Phase 1+)
node canyon/tools/check.cjs    # the canyon demo's own checks (only if canyon/ changed)
```

Headless checks use Chromium with SwiftShader and are slow. Run them one at a time, never in parallel.

## Hard rules

- **No asset files.** No models, textures, images, fonts or audio files. Everything is generated in code. System fonts only.
- **No new dependencies.** three.js r170 is vendored under `vendor/three/`. No npm packages in the shipped app, and no build step.
- **Never weaken a test to make it pass.** Don't change golden values, tolerances or the accuracy targets in `PLAN.md` §9. Don't skip or delete a test. If a target seems wrong, stop and explain why, with a source.
- **No new numbers in code without a source.** A physical value comes from `data/` with a source ID in `data/sources.md`. Mark estimates `E`.
- **`core/` is pure and deterministic.**
  - No `Math.random`, `Date`, `performance.now`, DOM or three.js imports.
  - Randomness only through `core/rng.js` streams.
  - Fixed time steps only.
- **SI units inside.** Use SI everywhere in `core/` and `sim`. Period units appear only at the edges (data loading and the UI), through `core/units.js`.
- **Stop after two failed fixes.** If the same check still fails after two attempts at a fix, stop and report what you tried. Don't keep guessing.
- **Leave `canyon/` alone** unless the user asks. It is the reference demo and still deploys at `/canyon/`.
- **Every rendered change must end drawing.** After any change, the page must stop drawing when nothing moves (`docs/engine.md` → render loop). An endless redraw drains phone batteries.
- **No model names in code, comments or commits.**

## Style

- Plain ES modules. Each file has one purpose; split modules that grow past about 600 lines.
- Comments explain *why*, and name the source of any formula (e.g. `// McCoy (1999) eq. 10.12`).
- Use plain English in user-facing text and British spelling (armour, calibre, colour).
