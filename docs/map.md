# Where things live (read this instead of searching)

Find the code with `grep -n "<function name>" app.js`, then `Read` with `offset`/`limit`. `app.js` is ~1150 lines: never read it whole.

## app.js (the glue)
| Looking for | Search for |
|---|---|
| prefs, toasts, loading bar | `const prefs`, `const say`, `ldStage`, `ldDownloads`; the bar itself is `__ld` in `index.html`; the end of loading is the last lines of `app.js` |
| targets on the range (slots) | `useSlot`, `placePlates`, `addTarget`, `placeTargets`, `buildVehicle` |
| moving targets | `routeAt`, `offAt` (maths in `sim/route.js`) |
| high ground (a mission's `perch`), the road below it | `perch`, `plainY`, `onRoad` (shape in `range/heightfield.js`: `SPUR`, `ROAD`; missions in `data/campaigns.js`: `column`) |
| marks that follow a vehicle's skin | `gatherSkin`, `cutMark` in `range/wrap.js`; laid by `wear` in `range/plates3d.js` |
| hit marks, knock-downs | `skinHit`, `hitNormal`, `knockDown` |
| drill | `// ---- the drill`, `runStep` |
| what moves as the gun is served and fired (breech, round, spent cases, recoil) | `views/serveanim.js` |
| replay | `replayShot`, `endReplay`, `replayImpact` |
| firing a shot | `function shoot`, `runStep` |
| the frame loop | `const hooks` |
| debug hooks | `// ---- test hooks` (`__ordFire`, `__look`, `__setTarget`, `__camView`) |

## Parts of the app in their own modules
Each is a `createX(deps)` that `app.js` calls once; `deps` getters read what changes during play.

| Looking for | File |
|---|---|
| coach banner, challenge shots and stars, game over, kill camera, End Scenario | `ui/mission.js` |
| shot report card and its picture (the hit close up with the shell's path) | `ui/reportcard.js`, `ui/hitpicture.js`, `ui/hitpath.js` |
| start menu and the camera circling behind it | `ui/startmenu.js` |
| shot log, settings dialog, shared-shot pop-up | `ui/dialogs.js` |
| camera response to a shot, heat shimmer | `views/camfx.js` |
| restart for a new version | `ui/restart.js` |
| pointers (drag/pinch) | `ui/pointers.js` |
| intro, briefing | `ui/intro.js` |
| shader warm-up | `ui/warmup.js` (`staged` behind the loading bar, `now` for a target placed later) |
| pausing while hidden: the game's clock and timers | `ui/clock.js` |
| lost graphics context, return from the background | `ui/lifecycle.js` |

## Folders
- `core/` pure physics (no DOM, three.js, Date or Math.random). `sim/` glue from physics to game: shots, plates, tanks, routes, shot log. `data/` numbers with sources, campaigns (`campaigns.js`), looks, environments.
- `ui/` DOM: `panel.js` (controls + ammo menu), `menu.js` (start menu), `briefing.js`, `tutorial.js`, `scenarios.js` (scenarios, GUNS), `report.js`, `shellicons.js`, `sightarrow.js` (the way to a target out of the sight's picture), CSS in `app.css`/`paperwork.css`.
- `range/` scene objects: `terrain`, `panzer3d`/`plates3d` (target + hit marks), `tank-model` (Blender tanks and vehicles; `panzer-model`/`vehicle-models` draw them in code), `grounddetail` (stones, blowing dust and what shelters it), `shotfx` (tracer, smoke, impact), `wreckfx`, `firelook` (how fire and sunlit smoke are shaded), `marks.js` (skull, scorch). `render/` engine, `assets.js` (model downloads and their progress), haze/atmosphere `passes.js`, film `lens.js`, `looks`. `views/cameras.js` camera views. `gun/` the gun model and sight.
- `index.html` shell + loading bar; `sw.js`, `precache.json`, `version.js` are written by `node tools/stamp.mjs` (run it after any file change). Models in `models/` are not precached: `sw.js` keeps each one when a mission first needs it, until its fingerprint changes, and `ui/keepmodels.js` asks for the rest in the background so every mission works offline.

## Common edits
- Which rounds a mission offers: gun year in `app.js` (`gunYear`), `rounds[].from` in `sim/defaults.js`, `GUNS` in `ui/scenarios.js`.
- Add or tune a mission: `data/campaigns.js`.
- Haze: `render/passes.js` defaults, `data/looks.js`. Grain/vignette: `render/lens.js`.

## Checks
- **Before a push:** `node tools/stamp.mjs`, `npm test` (~7 s), then `node tools/check.cjs --changed`: only the browser checks that cover the files changed since `origin/main` (in the background, output to a file, then grep `^FAIL|all passed`). `tools/affected.cjs` says which checks cover which files: add a rule there with a new kind of file, and add a check by name if a change needs one it does not pick.
- **Do not run the full suite for an ordinary change** (`node tools/check.cjs`, 10-20 min): the weekly refactor routine runs it. `--changed` runs everything by itself when the checks' own shared tools or three.js change.
- One check: `node tools/check.cjs --only a,b` (comma-separated names; they live in `tools/checks/{engine-shots,ui-dialogs,missions,envs-app,audio}.cjs`; `grep -n "\['name'" tools/checks/*.cjs` finds one).
