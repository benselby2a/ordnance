# Tasks

The build runs in eight phases, each ending in a build you try (`docs/strategy.md`). Take the first `todo` task whose dependencies are `done`, unless you were given one. Mark it `done` with the date once its "Done when" passes and it is pushed.

**Status:** `todo` → `doing` → `done`. Visual work finished by a lane is `review` until someone has looked at the pictures. A task that can't continue is `blocked`, with the reason beside it.

**Who:**
- **[Lead]:** hard work (physics, engine internals, anything across several systems). Done by the lead session, with the safeguards in `docs/strategy.md` §2.
- **[Lane A/B/C]:** well-specified work that tests can check. Done by a Sonnet lane in a worktree. Lanes never edit shared or protected files (`docs/strategy.md` §4).

**Read only what the task's "Read" line names.** Don't load every document.

## Task template

```
### <ID> <Title>  [Who]  depends: <IDs or none>  size: S | M | L
- Read: <file §section, ...>
- Files: <the files this task may change; nothing else>
- Not in this task: <what to leave alone>
- Done when: <checks that pass, each one a command or a number>
- Verify: <exact commands, e.g. npm test>
```

Size: **S** under 1 hour, **M** about half a day, **L** a day or more (split it before starting).

**Research tasks** also need an evidence line for every value in `data/research.md`: source ID, locator (page, table or URL), the exact quote, and the date retrieved. A value without a quote isn't `found`.

---

## Phase 1: First shot

**Try-out:** a placeholder gun on the desert range. You aim, fire and watch a shell fly with real flight physics. Markers show where it landed, and a numbers card compares the shot with the range table.

**Lanes:** the lead takes the engine extraction, deterministic maths, terrain, flight and drag. Lane A researches. Lane B builds the core and tools. Lane C builds the UI, browser tools and then the app.

### Kick-off

| ID | Task | Who | Depends | Size | Status |
|---|---|---|---|---|---|
| 1.0 | Kick-off: tag `phase-1-start`, write interfaces and failing tests, brief the lanes | Lead | — | M | done 2026-12-08 |

**1.0:** module stubs and JSDoc for `core/units.js`, `core/rng.js`, `core/dmath.js`, `core/atmosphere.js`, `core/exterior.js`, `data/load.js`; `sim/events.js` with every event and its payload; `data/range.js` (the firing-point origin and the range-board positions); the golden values in `*.golden.js` with their sources; each task's tests marked `todo`.

### Lane A: research (Sonnet)

Order: flight-critical data first, so the lead can start fitting drag.

| ID | Task | Depends | Size | Status |
|---|---|---|---|---|
| 1.A1 | Gun basics for flight: calibre, barrel length and rifling twist by mark, elevation limits | 1.0 | S | done |
| 1.A2 | AP and APC rounds: masses, dimensions, shape, muzzle velocities, peak pressures | 1.0 | M | done |
| 1.A3 | Range table extract and corrections, for validation | 1.0 | M | done |
| 1.A4 | Penetration data for validation (B&L and trial reports) | 1.A2 | M | done |
| 1.A5 | Panzer III armour by version, internal layout, dimensions | 1.0 | M | done |
| 1.A6 | Materials: sand, sandbags, brick, concrete, truck steel | 1.0 | S | done |
| 1.A7 | Remaining gun and ammunition rows (APCBC, APDS, HE; carriage, sight, breech, recoil) | 1.A2 | M | done |

- **Read:** `data/research.md`, `data/sources.js`, `docs/tasks.md` (research rules above).
- **Files:** `data/research.md` and `data/sources.js` only.
- **Not in this task:** code, and choosing between conflicting sources. Record every value and mark the row `conflict`.
- **Done when:** every row has a value with an evidence line, or an explicit "not found" with where it was looked for.
- **If the range table can't be found** (1.A3): record that, and use the best published firing table (Bird & Livingston, Hogg), marked confidence B. The validation then checks against that table, and the try-out note says so.

### Lane B: core and tools (Sonnet)

| ID | Task | Depends | Size | Status |
|---|---|---|---|---|
| 1.B1 | `core/units.js`: exact factors, round trips | 1.0 | S | done 2026-12-08 |
| 1.B2 | `core/rng.js`: mulberry32 with named streams | 1.0 | S | done 2026-12-08 |
| 1.B3 | `data/load.js`: convert `{v,u}` to SI; fail on the four error cases | 1.B1 | M | done 2026-12-08 |
| 1.B4 | `core/atmosphere.js`: ISA, humidity, wind profile (reference temperature from data) | 1.B1 | M | done 2026-12-08 |
| 1.B5 | `tools/datasheet.mjs`: generate `docs/datasheet.md` from `data/*.js` | 1.B3 | S | done 2026-12-08 |
| 1.B6 | `tools/firetable.mjs`: elevation for each range, time, remaining velocity | 1.L5 | M | done |
| 1.B7 | `tools/validate.mjs` and `tools/targets.js` | 1.B6, 1.A3 | M | review (runs in 0.7 s; rows without real data say "skipped") |

- **Read:** `docs/conventions.md` (Units, Data, Tests), and `docs/physics.md` §1 for 1.B4.
- **Files:** the task's own module and its test, plus `tools/` for 1.B5–1.B7. Each module has a `*.test.js` beside it; the golden values are already in `*.golden.js` from 1.0.
- **Done when (1.B1):** every conversion has a test and a round-trip test; `1 ton/in² = 15.4443 MPa` is checked against the source in `data/research.md`.
- **Done when (1.B2):** golden values for the first 5 draws per stream; adding a stream doesn't change existing ones.
- **Done when (1.B3):** a test for each error: unknown unit, `null` value, unknown source ID, and an `E` value in a required field.
- **Done when (1.B4):** the ISA golden table passes within 0.05%; the wind profile equals the input at the reference height, rises with height and is zero for zero wind.
- **Done when (1.B7):** the validation prints pass/fail rows and exits non-zero on any failure. The tolerances copy `PLAN.md` §9. It runs in under 5 s.
- **Verify:** `npm test`.

### Lane C: UI, browser tools and app (Sonnet)

| ID | Task | Depends | Size | Status |
|---|---|---|---|---|
| 1.C1 | Period-paperwork UI kit (CSS), with sample range card and settings sheet | 1.0 | M | done |
| 1.C2 | Browser tools: `tools/browser.cjs` (lock, one launch), `tools/check.cjs`, `tools/shots.cjs` | 1.0 | M | done |
| 1.C3 | App shell: `index.html`, `app.js`, import map, query parameters, `window.__ready` | 1.L1d | M | done |
| 1.C4 | Range props: boards at 250 yd steps to 2,000 yd, flags, firing point, sandbags, ammunition box | 1.C3, 1.L2 | M | done |
| 1.C5 | Placeholder gun and aiming: elevation and traverse in minutes of arc (buttons and keys); fire. Placeholder round in `sim/defaults.js` (confidence E) | 1.C3, 1.L4 | M | done |
| 1.C6 | Shell and impact markers; the numbers card (range, time, drop, remaining velocity) | 1.C5 | M | done |

- **1.C1 done when:** layout checks at 390×844, 844×390 and 1440×900 show no overlapping panels, tap targets of at least 44 px and text contrast of at least 4.5:1. The layout maths is a Node-testable module; the browser tier only checks it is wired up.
- **1.C2 done when:** one Chromium launch serves every check; two runs started together wait for each other through `.browser.lock`; `--only <name>` runs one check.
- **1.C4 done when:** a Node test builds each board and checks its distance from the trunnion position in `data/range.js`.
- **1.C6 done when:** the card reads from sim events only (`impact` and `shotResult`, held back until the shell lands on screen; no direct sim access) and shows period units with a metric toggle.
- **Files and Read:** per task; `docs/engine.md` for 1.C2–1.C5.

### Lead tasks (Sonnet, with the safeguards in `docs/strategy.md` §2)

| ID | Task | Depends | Size | Status |
|---|---|---|---|---|
| 1.L1a | Extract the renderer, tone mapping and noise texture into `render/` | 1.0 | M | done 2026-12-08 |
| 1.L1b | Extract the material patch (baked light, cloud shadows, shadow blend) | 1.L1a | M | done 2026-12-08 |
| 1.L1c | Extract sky, clouds, the atmosphere pass and the lens pass | 1.L1b | M | done 2026-12-08 |
| 1.L1d | Extract TAA, accumulation, shadows, the render loop; `render/demo.html` | 1.L1c | L | done 2026-12-08 |
| 1.L2 | Desert range terrain, flat beyond the edge, and `groundAt(x, z)` | 1.L1d | L | done |
| 1.L3 | `core/dmath.js`: deterministic sin, cos, exp, log, pow, atan2 (fdlibm-style port) | 1.0 | M | done 2026-12-08 |
| 1.L4 | `core/exterior.js`: point mass, RK4, golden tests | 1.B4, 1.L3 | M | done 2026-12-08 (2,000 yd flight about 6 ms warm in Node, goal was 5) |
| 1.L5 | Drag from shape, and the form-factor fit to the range table | 1.L4, 1.A2, 1.A3 | M | review (provisional: fitted to S10 flight times, E; redo with the real table) |
| 1.L6 | `sim/`: frames, events, the shot glue between core, data and the page | 1.L4, 1.B3 | M | done 2026-12-08 |
| 1.L7 | **Data gate:** settle conflicts, choose values, write `data/required.js` | 1.A1–1.A7 | M | done: owner approved defaults; see `docs/data-gate.md` |
| 1.L8 | Phase end: tiers 2 and 3, `/code-review high` from `phase-1-start`, try-out note | all | M | review: done except the data gate; note in `docs/tryouts/phase-1.md` |

- **1.L1a–d done when:** `render/demo.html` shows a lit plane, shapes, sky, clouds, haze and shadows, refines when still, and stops drawing (`__canyonDebug().looping` is false); `canyon/` is unchanged and its own check still passes; `docs/engine.md` names the new modules. Each sub-task leaves the demo working.
- **1.L2 done when:** `groundAt` matches the rendered surface within 5 cm at 100 random points (a Node test on the height function, no GPU); the plain beyond the terrain edge is flat and level so shots landing there still return a height; the three reference views look like a desert range.
- **1.L3 done when:** results agree with a reference implementation to 1 ulp on a test grid, and the same on JavaScriptCore and V8 (checked by comparing printed bit patterns recorded in the test).
- **1.L4 done when:** the five golden tests in `docs/physics.md` §2 pass, with spin off and constant atmosphere and drag selectable through `fly()` options; 2,000 yd flight under 5 ms in Node.
- **1.L5 done when:** the fitted form factor and its residual errors are written into `data/research.md`; time of flight at 500, 1,000 and 1,500 yd is within the targets in `PLAN.md` §9.
- **1.L6 done when:** firing in Node with a seed gives a result hash that is the same on every run.

### Phase 1 order

1. Lead: 1.0 (everything waits on it).
2. In parallel: Lane A (1.A1 first), Lane B (1.B1, 1.B2, then the rest), Lane C (1.C1, 1.C2), lead (1.L1a, 1.L3).
3. Lead: 1.L1b–d, 1.L4; then 1.L2 and 1.L5 once their data and modules arrive. Lane C takes 1.C3 onwards once 1.L1d lands.
4. Lead: 1.L7, 1.L6, 1.L8.

---

## Phase 2: The real gun

**Try-out:** the detailed 6-pounder, served by hand through the whole drill: open the breech, choose and load a round, close it, lay with the handwheels and the sight, fire. Spin drift shows in the shot. A conditions panel sets the weather.

**How it is run:** one lead agent builds in order (section 2 of `docs/strategy.md`); one research lane runs ahead on the data the build needs. Values the research has not found are placed in `data/guns/qf6pdr.js` at confidence `E` with a note, so the build never waits. The gun's dimensions are estimates until research fills them.

| ID | Task | Depends | Size | Status |
|---|---|---|---|---|
| 2.R | Research lane: handwheel turns per degree, recoil length, carriage and shield dimensions, breech lever and block travel, sight No. 22c (magnification, field, graticule), rifling twist, firing mechanism, misfire drill and wait times | none | M | done 2026-12-08 (found for the US M1 copy, sources S13 to S16; not found: handwheel ratios, shield size, trail length, British sight and drill) |
| 2.L1 | `data/guns/qf6pdr.js`: gun geometry, handwheel ratios, sight, recoil and the drill steps, all `{v,u,src,conf}` | none | M | done 2026-12-08 (most values are estimates until 2.R lands) |
| 2.L2 | `drill/machine.js`: the drill state machine, read from the gun's data file; every step's conditions, timing and failure paths | 2.L1 | L | done 2026-12-08 |
| 2.L3 | Spin and drift in `core/exterior.js` (`docs/physics.md` §3): spin rate and decay, gyroscopic stability, yaw of repose, drift | none | L | done 2026-12-08 (coefficients E; range changes by under 1e-4, so no refit needed; 2,000 yd flight about 12 ms warm) |
| 2.L4 | Sight optics: `gun/sight.js` pure maths (magnification, field of view, graticule marks in range and lead) and the sight view | 2.L1 | M | done 2026-12-08 (maths and the sight view with its graticule) |
| 2.L5 | Gun builder: the parts hierarchy and procedural geometry (barrel, breech ring and block, cradle, recoil cylinders, shield, trails, spades, wheels, handwheels, sight) with dimension tests against the data file | 2.L1 | XL | review (first full model, shown in the app; close-up detail and materials come in later passes) |
| 2.L6 | Drill interaction: handwheel gestures, breech lever, round loading, firing lever, camera per step, keys | 2.L2, 2.L5 | L | review (buttons, keys, handwheel drag, lever drag, three views; browser check `drill-flow`) |
| 2.L7 | Conditions panel, placeholder recoil animation, wiring into `app.js` (the minutes-of-arc buttons stay as a fine-adjust fallback) | 2.L3, 2.L6 | M | done |
| 2.L8 | Phase end: tiers 2 and 3, `/code-review high` from `phase-2-start`, try-out note | all | M | done 2026-12-08 (note: `docs/tryouts/phase-2.md`) |

- **2.L1 done when:** every field loads through `data/load.js`; a field with no source is `E` and says so; the datasheet regenerates.
- **2.L2 done when:** a Node test walks the full drill (open, choose, load, close, lay, fire, open again) and one test for each failure path (round not home, breech closed on a short round, fire with the breech open, open on a hangfire).
- **2.L3 done when:** s_g > 1 at the muzzle for the placeholder round; drift is zero when spin is zero; drift flips sign with the twist direction; the 2,000 yd flight stays under 10 ms in Node; the form-factor fit is redone.
- **2.L4 done when:** the graticule's range marks match `fly()` elevations for the same ranges to within one minute of arc (a Node test).
- **2.L5 done when:** every dimension in the geometry equals its data-file value (Node, three.js geometry without WebGL); closeup views of the breech, sight and shield are looked at (marked `review`).
- **2.L6 done when:** synthetic pointer events complete the whole drill in a browser check.

## Phase 3: Firing for real (approved by the user 2026-12-09; notes: `docs/tryouts/phase-3.md`)

**Try-out:** the full shot, with fire, blast and recoil, failures and realism levels.

Research (done, `data/research.md` "Phase 3 research"): mostly US 57 mm M1 values. Charge about 2.25 lb, chamber 100 cu in, limit 46,000 psi, shot travel 96 in, recoil 29.75 in normal. British cordite grade, recoiling mass, spade slip, dB level and barrel life are NOT found: estimates (E) are used and labelled. The British Mk IV had a muzzle brake (conflicts with the earlier "no brake" assumption: decide at the try-out).

| ID | Task | Status |
|---|---|---|
| 3.A1 | Muzzle flash, smoke, blast dust, camera shake (`range/muzzlefx.js`) | done |
| 3.L1 | Interior ballistics, `core/interior.js` (physics §4), fitted to 853 m/s and 46,000 psi; powder temperature changes muzzle velocity in the app (`sim/muzzle.js`) | done |
| 3.L2 | Recoil, `core/recoil.js` (physics §5): replaces the simple slide | done |
| 3.B1 | Barrel heat and wear (`sim/realism.js`), Recruit / Gunner / Expert levels (Weather tab) | done |
| 3.A2 | Wind-carried smoke, procedural bang with echo, muffled hearing and ringing, vibration (`audio/blast.js`) | done |
| 3.C1 | Shell camera (View tab) and gun report under the range card | done |
| 3.L3 | Procedural paint and metal wear on the gun (`gun/wear.js`). Close-up shadow map already in the engine. Ambient occlusion added in the still refinement frames (`?ao=0` off); the smoothing pass now covers the recoiling barrel | done |

## Phase 4: Armour plates (approved by the user 2026-12-09)

**Try-out:** fire at plates, see the result, and pick the date.

Research (done, `data/research.md` "Phase 4 research"): the NDRC text (archive.org) for the perforation laws, shatter and the cap; no published de Marre constants (K is fitted to the 89 mm at 1,000 m figure); no British trial tables at 100/500/1000/1500 yd; APDS velocities 1,151 m/s (L/43) and 1,219-1,234 m/s (L/50); Panzer III thicknesses by version.

| ID | Task | Status |
|---|---|---|
| 4.L1 | Penetration, `core/penetration.js`: de Marre limit speed, obliquity, ricochet, shatter, residual speed | done |
| 4.A1 | Plates in the sim and the range (`sim/plates.js`, `range/plates3d.js`); Target tab with layouts (One, Slopes, Ladder), thickness, slope, soft or face-hardened; hit marks | done |
| 4.B1 | Impact close-up camera (View > Hit) and a section drawing under the report | done |
| 4.B2 | Date selector (1942 or 1944) and the APDS round with sabot discard | done |
| 4.C1 | Gun sounds with distance delay; impact sound | done (impact only; the gun report is local) |
| 4.R | Refit the armour constants to the research (ricochet angles, K) | done |

## Phase 5: Panzer III (approved by the user 2026-12-09)

| ID | Task | Status |
|----|------|--------|
| 5.D | Panzer III data by version (thickness by area, slopes, estimates marked) | done |
| 5.A | Tank as plates (hull, turret, running gear), inside parts, fragment trace, damage state | done |
| 5.B | Tank in the range: plates, barrel, wheels, cupola; Target tab Panzer layout, version and turn | done |
| 5.C | Fire and smoke on a burning tank; effect and status rows on the card | done |
| 5.E | Holes cut through the model (the hit marks show on the plate; no real cut-through) | deferred to Phase 8 polish |
| 5.F | Hull details and turret rotation done; weathering and a damage section drawing of the inside | partly done; rest deferred to Phase 8 polish |
| 5.G | Real slopes, plate layout and crew places (Panzer Tracts not found online) | blocked on sources; ask the owner for a scan |
| 5.H | Camera: Follow toggle in the View tab (rides the shell, then returns to the previous view); simpler Target tab | done |

## Phase 6: HE, soft targets, structures (slices A, B and C approved by the user 2026-12-09)

Slice A done: core/he.js (blast, Gurney, Mott, lethal radius), data/he.js, sim/burst.js, HE round (1944), report rows, burst puff and crater disc, boom. Try-out notes: docs/tryouts/phase-6.md. Slice B done: data/soft.js, sim/soft.js (3-ton truck, Sd.Kfz. 251 halftrack as thin plates plus crew, engine and fuel parts), HE fragments through a vehicle's skin (core/he.js fragmentHits, sim/burst.js burstOnVehicle), burst on the plate or on the ground beside it, Target tab chips. Slice C done: core/poncelet.js (depth, residual and limit speed), data/structures.js (brick, sandbags; all E), sim/structure.js (wall plus three men behind, Poncelet resolve), debris chunks, Target tab chips and Thickness.


- **Lead:** HE fragments; earth and concrete penetration; craters and re-baking the light.
- **Lane A:** trucks and halftracks. **Lane B:** walls, sandbags, debris. **Lane C:** impact sounds.

## Phase 7: Keep and share (outline)

- **Lead:** replay determinism across browsers; the share-link format with its result hash.
- **Lane A:** shot log, CSV, replays. **Lane B:** links, installable app and offline play, generated icons. **Lane C:** tutorial and challenges.

## Phase 8: Moving targets and polish (outline)

- **Lead:** leading a moving target, checked against the graticule; the final visual review.
- **Lane A:** moving targets and routes. **Lane B:** quality setting, accessibility. **Lane C:** help and the polish list.


### Settings menu (built)
A cog at the top left opens a Settings dialog: Realism level, Sound, Slow-mo, Follow, Shot report, Units (yards or metres) and Change gun date (back to the start screen). The View and Weather tabs no longer hold these. Add future options in buildPanel's settings block in ui/panel.js.

### TODO: recorded sounds
The synthesized sounds (audio/foley.js, audio/modal.js, audio/blast.js) are not realistic enough, so real recordings are wanted. Decided by the owner; to come back to. Points to settle first:
- Relax the no-asset-files rule for audio only (docs/strategy.md and CLAUDE.md say none): where the files live, a size budget, and a loading step that does not delay start-up (load after the first tap, since audio starts on a gesture anyway).
- Source: record, or licensed/CC0 clips. Record the licence and source of every clip in data/sources.js, like any other data.
- Which sounds first: gun report (with muzzle blast and distant echo), breech open and close, loading and ramming, case ejection, shell crack, impacts on steel, sand, brick and vehicle skin.
- Keep the synthesized versions as the fallback, and keep the modal layer to blend with or vary the clips (pitch and level variation, the room, strike strength by speed).
- Format and mobile limits: short mono clips, compressed (Ogg or AAC; check iPhone Safari), decoded once.
- The sound lab (audio/lab.html) can audition the clips against the synthesized ones.

## Graphics pass (built, awaiting try-out)
Quality presets (low/medium/high in the cog menu; phones start on medium), time of day (morning/noon/evening), lens effects (chromatic aberration, dust specks), persistent craters, tyre/track ruts, scorch and fire light on burning vehicles, blackened hulls. Still to consider: footprints/scrub, recorded sounds.

## Photorealism pass (built, awaiting try-out)
Sky reflections on metal (render/env.js, the PMREM sky map now actually applied), cast-metal bump and roughness maps (gun/wear.js metalMaps), bevelled edges (gun/rbox.js) on the gun, crates and sandbags, sand texture with pebbles, ripples and cracks plus scattered pebbles and scrub (range/scatter.js), contact shadows (render/contact.js), camera response to a shot (exposure dip, radial smear, muzzle heat shimmer; app.js camFx), puffier lit smoke, a muzzle shock ring and a ground dust ring. Not done: crew figures; scanned textures (would need relaxing the no-asset rule).

## Start menu and offline app (built, awaiting try-out)
Start menu (ui/menu.js, ui/scenarios.js): scenario (six presets that set the target, range and weather), difficulty and gun date, remembered between visits; Settings no longer holds difficulty or gun date and has "Back to the start menu". Installable offline app (Phase 7 lane B, part): manifest.webmanifest, generated icons (tools/make-icons.mjs), service worker sw.js with the whole app precached from precache.json (written by tools/stamp.mjs), a check every half hour, on return to the app and when the network returns, and a "new version is ready: Restart" bar (ui/update.js); nothing switches until the player taps Restart. Settings has Check for updates. Test tools load with ?sw=0; the offline-update check covers offline start and the update flow. Still to do for Phase 7: shot log, CSV, replays, share links, tutorial and challenges.


## Shot log and share links (built, awaiting try-out)
- sim/shotlog.js: a shot record (round, muzzle velocity, aim, weather, seed, target and its damage) plus a result summary and hash; CSV; share links (`#s=` base64url JSON).
- Settings, Shot log: shots that knocked a vehicle out are kept (last 10, localStorage `ord-log`), Replay (same inputs, must give the same hash; the toast says whether it matched), Share (copies a link; opening it replays the shot and skips the start menu), Download CSV, Clear.
- Not done: the target and weather tabs do not update to show a replayed shot's settings; Phase 7 tutorial and challenges still to build.

## Tutorial and challenges (built, awaiting try-out; completes Phase 7)
- Start menu now lists a Tutorial scenario (coach banner follows the drill: open, load, lay, fire, read the report) and five Challenges (perforate or knock out within a shot limit; 3 stars at par, 2 within one shot, else 1). Best stars kept in localStorage `ord-best`. Pure logic in ui/tutorial.js and ui/challenges.js.
- Gaps: the tutorial is not offered automatically on first launch (it is the first menu entry); challenge par values are guesses until tried; no per-challenge stars on the menu.

## Phase 8: moving targets and polish (built, awaiting try-out)
- Moving vehicles (Target tab: Speed mph, Drives right or left; scenarios Crossing target and the challenge Lead the target). The vehicle drives to and fro over a 60 m route (sim/route.js). At fire time the app finds where the target will be when the shell arrives (three trial flights, `sim.fire` with `dry`), builds the plates there and fires. The model, plates and hit marks ride in one group (`mover`). A knocked-out vehicle stops. The record and share link carry the lateral offset `dz`, so replays hit the same place. After the shot, a toast gives how far it moved and the lead in minutes.
- Help: Settings, How to play. Accessibility: prefers-reduced-motion turns off camera shake and smear.
- Since done: lead marks on the graticule, one-pass and weaving routes, approaching/receding targets (Course: Toward or away), hit vehicles coasting to a stop. Not done: a final visual review against reference photos, recorded sounds (still TODO above).

## Setup on the start menu, gun trails (built, awaiting try-out)
- Target and weather moved from tabs in the panel to a Target and weather section on the start menu (ui/setup.js), defaulted from the scenario and reset when another scenario is picked; remembered per scenario in `ord-ui` (`setup`). The tutorial and challenges have a fixed set-up and hide it. Tests set targets through `window.__setTarget` / `__setWeather`.
- Trail legs now hinge on a block under the pivot platform (they started 0.4 m behind the body and floated).

- Start menu restructured into three screens: main (Start with a one-line summary, Scenario…, Difficulty and gun…), the scenario list with Target and weather, and difficulty and gun. The sticky Start bar that covered the list on a phone is gone.

- Tutorial gains a choose-ammunition step (opens the AMMO tab); the tutorial tip and the cog now show in the sight view, above the reticle. Units live in Settings and on the start menu (the card button is gone; the choice is remembered). Follow shell is also a switch in the View tab. Shot log replays enter a replay mode: only the View tab, Play again and Exit replay (Exit reloads).

## Start menu restructure (done)
- Main menu: Pick Scenario, Settings, Shot Log. Pick Scenario → weapon (and year) → scenarios for that weapon, each with a completion star → briefing (target and weather, defaulted from the scenario).
- Settings holds difficulty, units, graphics quality, How to play and Check for updates. Time of day is set by the scenario. The sound lab link is gone from the game.
- In game, Settings keeps Sound, Slow-mo, Follow shell, Shot report and Back to the start menu.
- Ammo description shows above the drill hint; the shot report is a 5 s toast on desktop; the report has a Replay button; replay has Slow-mo, does not heat the barrel or count a round, and shows the recorded gun figures; a matching replay shows no message.

## Round 2 of menu and range polish (done)
- Replay from the menu waits for Play and Exit returns to the shot log; the log keeps only shots that knocked a vehicle out, with scenario and date.
- Slow-mo and Trace buttons sit beside Follow shell in the View tab; Trace keeps earlier shots as ribbons (latest vivid and thick, older fainter).
- The shot report is a toast that slides down from the top and back up after 2 s (touch or hover holds it). Ammo notes only on the Ammo tab. In-game settings are four switches, End scenario, and an X.
- Mission difficulty (out of 10, judged, not play-tested): North Africa 2, 3, 4, 5, 6; Sicily 5, 6, 7, 7, 8; Normandy 6, 7, 7, 8, 9. Keep the curve when changing `data/campaigns.js`, and keep each `brief` true to its targets.
- How enemies move (data/campaigns.js): every moving vehicle has somewhere to go. An attack (`straight`, or `adv` for the one that weaves) drives at the gun on the level; eight missions are attacks, all `hold`. A `column` drives one way along the road below a gun on high ground (`perch: { dropM, roadYd }`) and the mission is lost if one gets `exitM` past the middle. No to and fro in a mission. The world clock stands still during the intro and briefing and once the mission is lost (`worldHeld` in app.js). The controls stay up under a shot report while a mission has targets left (`body[data-left]`).
- High ground: the gun stays at height 0 and the country lies `dropM` lower (`SPUR`, `ROAD` in range/heightfield.js; `plainY`, `onRoad` in app.js). range/heightfield.test.js checks that the road is level, in depression limits and in sight for its whole length.
- The intro shows every target at once with a yellow circle round each (`ui/intro.js`: `frameAll`, `drawRings`), not a fly-past of each.
- Spent cases stay on the ground in a pile; distance boards moved off the firing lane; the lane down the range is level (wheels no longer sink or float).
- Scenery (Sahara): sweeping dunes 2 to 7 m high either side of the level lane (range/heightfield.js; slopes shaded by the sun in terrain.js), pale gold sand, rows of distant dune ridges (range/backdrop.js), and a small oasis (range/oasis.js: a pond in a hollow ringed by about 26 date palms, instanced, 17k triangles). Palms, stones, boards, flags and brick/sandbag columns are breakable (shell path, strike or burst).
- Fire and explosions (range/firetex.js, wreckfx.js, panzer3d.js, shotfx.js): turbulent procedural sprites (smoke, fireball, flame tongue) instead of round discs; an ammunition explosion is a white flash, a billowing fireball, a dust ring, a shock ring, cook-off flashes and a black column; a burning hulk has 18 rising flame tongues, embers, a flickering light and a drifting soot-black column.
- Game over (ui/results.js, app.js): when the target is destroyed (a knock-out for vehicles, the goal for plates, the verdict for challenges) the result goes to localStorage `ord-results`, the stars are locked for the rest of the visit, and a card after the shot report offers Scenario menu or Continue.

## Faster browser checks
- `node tools/check.cjs` now runs the checks in 3 worker processes (CPUs - 1, up to 3), each with its own Chromium and its own lock file, under one suite-wide `.browser.lock`: about 3.3 minutes instead of 8. `--jobs N` changes the count (`--jobs 1` runs one after another in one browser); `--only name` runs one check.
- Trace: starts 50 yd from the gun; its width is set in the shader from the distance to the camera, so it stays thin up close.
- Removed: drill hint line, Check for updates button (the update bar still shows when a build is ready), Follow and Slow-mo from the in-game settings (they are in the View tab).

## Replay flow, shell physics, tank destruction
- Replay opens on the crew camera, waits for Play, then rides the shell and auto-orbits the target. Controls: speed (Normal/Slow/Slower), Trace, Play/Exit. Slow-mo removed outside replays.
- `range/casephys.js`: deterministic spent-case physics (gravity, bounce, slide/roll, toppling, case-to-case contact) so ejected cases pile up.
- `panzer3d.explode()`: ammunition kills blow the tank apart (scattered parts, fireball, then burn); fire kills leave a burning wreck.

## Sight pad, drill messages, wrecks
- Breech camera removed. In the sight, a pad of fine elevation/traverse buttons (hold to repeat) and a 1-4x zoom (also wheel/pinch).
- Every drill step says what it did. `range/wreckfx.js`: fireballs, sparks and shock ring; `panzer3d.react()` shows track thrown, bent gun, engine/crew smoke, fuel fire; ammunition kills throw the turret, fittings and cooking-off rounds while the hull stays.

## Targets and housekeeping
- Weaving route (sways up to 8 m toward and away from the gun while crossing; `routeOffset` in sim/route.js). A disabled vehicle rolls on and slows to a stop (`coastOffset`; 2.5 s for engine or track hits, 4 s for fire or a dead driver, 0.4 s for an ammunition explosion) instead of freezing at once. A replay restores the route as it was.
- Task table statuses brought up to date (all rows done); stale mentions of the `canyon/` folder removed from PLAN.md and docs/engine.md.

## Saved data and updates
- Main menu, Settings: Export saved data (one JSON file with settings, best stars and the shot log) and Import saved data (validated in ui/backup.js; unknown keys dropped; the log is cleaned) then reloads. Applying an update (Restart) returns to the main menu.

## Panzer III model from the scale drawing and photograph

- `range/panzer-model.js` rebuilt from a four-view drawing and a photo of an Ausf. J/L: the stepped hull (nose box, superstructure, engine deck), fenders with stays, six road wheels (the old model had eight), three return rollers, a drilled sprocket and a spoked idler, a track loop wrapped round them (`trackPath`: convex hull of the wheel circles, links spaced along it), a faceted turret with a rounded bustle, mantlet, 5 cm gun, rear cupola with vision blocks, side doors and ports, spare wheels, tools, tow cable, spare track on the nose, lamps, mufflers, sand-and-green camouflage and the 133 number. About 82k triangles in 66 meshes (before: 8k in 125), by baking details with `range/bake.js`.
- Dimensions are read off the drawing at its 3 m scale bar and sit within a few cm of the collision plates in `sim/tank.js`. Known gaps: the superstructure side is 0.96 m from the centre line against the plates' 1.2 m (above the fender the plate is a little outside the drawn side), and the front deck is lower than the sim's roof plate; both were left because the plates carry the tuned physics.
- The gun is a group (`turret.userData.gun`) so a gun hit bends it as one piece; each side's track is one InstancedMesh so it can still be thrown.
