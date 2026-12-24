# Where things live (read this instead of searching)

Find the code with `grep -n "<function name>" app.js`, then `Read` with `offset`/`limit`. `app.js` is ~1200 lines of long lines: never read it whole.

## app.js (the glue), by section comment
| Looking for | Search for |
|---|---|
| prefs, toasts, loading bar | `const prefs`, `const say`, `ldStage`, `ldDownloads`; the bar itself is `__ld` in `index.html`; the end of loading is the last lines of `app.js` |
| targets on the range (slots) | `useSlot`, `placePlates`, `addTarget`, `placeTargets`, `buildVehicle` |
| moving targets | `routeAt`, `offAt` (maths in `sim/route.js`) |
| high ground (a mission's `perch`), the road below it | `perch`, `plainY`, `onRoad` (shape in `range/heightfield.js`: `SPUR`, `ROAD`; missions in `data/campaigns.js`: `column`) |
| hit marks, knock-downs | `skinHit`, `hitNormal`, `knockDown` |
| drill, animations, breech | `// ---- the drill`, `moveBreech`, `cartAnim`, `recoilAnim` |
| coach banner, game over, End Scenario | `function coach`, `tryGameOver`, `showGameOver`, `#endscn` |
| replay | `replayShot`, `endReplay`, `replayImpact` |
| firing a shot | `function shoot`, `runStep` |
| shot report card | `showReport`, `hideReport`, `placeCard` |
| pointers (drag/pinch) | `ui/pointers.js` (`createPointers`) |
| debug hooks | `// ---- test hooks` (`__ordFire`, `__look`, `__setTarget`, `__camView`) |
| intro, briefing | `ui/intro.js` (`createIntro`) |
| shader warm-up | `ui/warmup.js` (`staged` behind the loading bar, `now` for a target placed later) |
| pausing while hidden: the game's clock and timers | `ui/clock.js` |
| lost graphics context, return from the background | `ui/lifecycle.js` (`createLifecycle`) |
| update restart | `applyUpdate` |
| distant bursts (atmosphere) | `range/battle.js`, scheduled by `fireBurst` in `app.js`; off in test browsers unless `?battle=1` |

## Folders
- `core/` pure physics (no DOM, three.js, Date or Math.random). `sim/` glue from physics to game: shots, plates, tanks, routes, shot log. `data/` numbers with sources, campaigns (`campaigns.js`), looks, environments.
- `ui/` DOM: `panel.js` (controls + ammo menu), `menu.js` (start menu), `briefing.js`, `tutorial.js`, `scenarios.js` (scenarios, GUNS), `report.js`, `shellicons.js`, CSS in `app.css`/`paperwork.css`.
- `range/` scene objects: `terrain`, `panzer3d`/`plates3d` (target + hit marks), `tank-model` (Blender tanks and vehicles; `panzer-model`/`vehicle-models` draw them in code), `grounddetail` (stones, blowing dust and what shelters it), `shotfx` (tracer, smoke, impact), `wreckfx`, `firelook` (how fire and sunlit smoke are shaded), `marks.js` (skull, scorch). `render/` engine, `assets.js` (model downloads and their progress), haze/atmosphere `passes.js`, film `lens.js`, `looks`. `views/cameras.js` camera views. `gun/` the gun model and sight.
- `index.html` shell + loading bar; `sw.js`, `precache.json`, `version.js` are written by `node tools/stamp.mjs` (run it after any file change). Models in `models/` are not precached: `sw.js` keeps each one when a mission first needs it, until its fingerprint changes.

## Common edits
- Which rounds a mission offers: gun year in `app.js` (`gunYear`), `rounds[].from` in `sim/defaults.js`, `GUNS` in `ui/scenarios.js`.
- Add or tune a mission: `data/campaigns.js`.
- Haze: `render/passes.js` defaults, `data/looks.js`. Grain/vignette: `render/lens.js`.

## Checks
- `npm test` (~4 s). Browser checks: `node tools/check.cjs --only a,b` (checks live in `tools/checks/{engine-shots,ui-dialogs,missions,envs-app}.cjs`; `grep -n "\['name'" tools/checks/*.cjs` finds one; comma-separated names). Full run ~8 min in the background, output to a file, then grep `^FAIL|all passed`. Run `node tools/stamp.mjs` first.
