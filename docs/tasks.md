# Tasks

Work through these in order: take the first `todo` task whose dependencies are `done`. Each task is small enough for one session. Mark it `done` with the date when its acceptance criteria pass and it's pushed.

**Model tags:**
- **[Opus]:** hard maths, the engine's internals, or work across several systems. If you aren't Opus, tell the user before starting.
- **[Sonnet]:** well-specified work that tests or screenshots can check.
- **[Opus review]:** Sonnet may do the work, but it ends with a review by Opus (`/code-review high`) before the task counts as done.

**Phase gate:** every phase ends with an **[Opus]** review task. It checks the phase's code against `PLAN.md`, `docs/conventions.md` and the acceptance criteria, and fixes what it finds.

**Later phases:** they are listed in outline. The first task of each, **[Opus]**, breaks the phase down into tasks in this same format, before any code is written.

---

## Phase 0: Research and data

| ID | Task | Model | Depends | Status |
|---|---|---|---|---|
| 0.1 | Gun data: fill in the gun table in `data/sources.md` | Sonnet | — | todo |
| 0.2 | Ammunition data: fill in the ammunition table, for each round and barrel mark | Sonnet | — | todo |
| 0.3 | Range table extract for validation, plus corrections | Sonnet | — | todo |
| 0.4 | Penetration data for validation | Sonnet | — | todo |
| 0.5 | Panzer III armour by version, plus its internal layout | Sonnet | — | todo |
| 0.6 | Materials for structures and soft targets | Sonnet | — | todo |
| 0.7 | **Gate:** cross-check sources, settle conflicts, choose values | Opus | 0.1–0.6 | todo |

**For 0.1–0.6:**
- **What:**
  - Search published and online sources.
  - Record each value with its source ID, a confidence grade (A, B, C or E) and a status.
  - Add new sources to the source list with enough detail to find them again.
  - When sources disagree, record **every** value and mark the item `conflict`. Don't choose between them; 0.7 decides.
- **Don't invent values.** If nothing is found, leave the value blank and the status `todo`.
- **Done when:** every row has a value or an explicit "not found", and every value has a source ID.

**For 0.7:**
- **Done when:**
  - Every `conflict` is settled, with the reason written down.
  - Every value the Phase 2 and 3 physics needs is A, B or C, or explicitly accepted as E.
  - `data/required.js` is written.

---

## Phase 1: Skeleton, engine and range

| ID | Task | Model | Depends | Status |
|---|---|---|---|---|
| 1.1 | Extract the engine from `canyon/scene.js` into `render/` | Opus | — | todo |
| 1.2 | Generalise TAA for many moving objects | Opus | 1.1 | todo |
| 1.3 | App shell: `index.html`, `app.js`, import map, query params, `window.__ready` | Sonnet | 1.1 | todo |
| 1.4 | Desert range terrain generator | Opus | 1.1 | todo |
| 1.5 | Range props: range boards, flags, firing point, sandbags | Sonnet | 1.3, 1.4 | todo |
| 1.6 | Period-paperwork UI kit (CSS) | Sonnet | 1.3 | todo |
| 1.7 | Installable app: manifest, service worker, icon made by code | Sonnet | 1.3 | todo |
| 1.8 | `tools/check.cjs` and `tools/shots.cjs` for Ordnance | Sonnet | 1.3 | todo |
| 1.9 | **Gate:** Phase 1 review | Opus | 1.1–1.8 | todo |

**1.1 Extract the engine (Opus)**
- **Files:** new `render/*.js`. `canyon/` stays unchanged.
- **What:** move the scene-agnostic engine pieces into modules:
  - renderer setup and tone mapping
  - the noise texture
  - the material patch (baked light, cloud shadows, two-map shadow blend)
  - sky and clouds
  - the atmosphere pass
  - TAA
  - accumulation
  - shadows (`markShadows`, the snapping near map)
  - the render loop (`kick`/`tick`)
  - the lens pass
  - query-parameter tuning

  Leave out everything canyon-specific (the path, the ship, flight, boulders).
- **Done when:**
  - A test page `render/demo.html` shows a lit plane, a few shapes, sky, clouds, haze and shadows, and refines when still.
  - Its headless check passes and shows the page stops drawing.
  - `docs/engine.md` is updated to match the module names.

**1.2 Generalise TAA (Opus)**
- **What:** reprojection for any number of moving objects, each with its current and previous world matrices, either through a box list or a motion-vector buffer. Choose the approach and record the choice in `docs/engine.md`.
- **Done when:** a demo with a spinning, moving box shows no smearing in a screenshot under TAA, and the same shot with the fix turned off does smear. Save both screenshots for comparison.

**1.3 App shell (Sonnet)**
- **Files:** `index.html`, `app.js`, `ui/`.
- **What:**
  - One full-screen canvas from `render/`.
  - A camera on the firing point, looking downrange.
  - The import map for `vendor/three`.
  - `num()` query parameters as in the canyon.
  - `window.__ready` once the first frame is drawn.
  - A link to `/canyon/` in the corner.
- **Done when:** the page loads with no console errors, and `tools/check.cjs` (task 1.8) passes its load test.

**1.4 Desert range terrain (Opus)**
- **What:**
  - A wide plain, at least 2.5 km downrange by 1 km across, with low ridges at the far end.
  - Generated from a seed, reusing the canyon's rock and sand shaders and baked light.
  - A flat, level area for the firing point.
  - Level of detail, so that distant ground stays sharp at the sight's magnification (`PLAN.md` §8a).
  - A height query `groundAt(x, z)` that the sim can use for impacts.
- **Done when:**
  - Reference screenshots from the firing point, from 1,000 yd and from above look like a desert range.
  - `groundAt` matches the rendered surface to within 5 cm, checked at 100 random points.

**1.5 Range props (Sonnet)**
- **What:**
  - Range boards at 250-yard intervals out to 2,000 yd, with stencilled distances drawn in canvas, not image files.
  - Flags.
  - A firing point with sandbags and a ready-ammunition box.
  - Each is a function in `targets/props.js` that returns a three.js group.
- **Done when:**
  - Each board stands at its exact range from the trunnion position. The test computes the distance.
  - The reference screenshots show them.

**1.6 Period-paperwork UI kit (Sonnet)**
- **What:**
  - CSS variables and classes for manila card, typewriter text (system monospace), stencilled headings, form rules and a rubber-stamp effect, all drawn in CSS.
  - A sample "range card" panel and a settings sheet.
  - Must work at phone width and in landscape.
- **Done when:** screenshots at 390×844, 844×390 and 1440×900 show readable panels that don't overlap.

**1.7 Installable app (Sonnet)**
- **What:**
  - `manifest.webmanifest`.
  - `sw.js`, cache-first for the app's files, with a version constant.
  - The icon is drawn by `tools/make-icon.mjs` (canvas in headless Chromium) and its PNG output is committed. This is generated by code, so it is allowed.
  - The iOS meta tags.
- **Done when:** the app installs from Chrome, and the service worker serves the app offline. The check loads the page, goes offline and reloads.

**1.8 Checks and screenshots (Sonnet)**
- **What:**
  - `tools/check.cjs`, following the canyon's pattern (`docs/conventions.md` → Tests).
  - `tools/shots.cjs` renders the fixed list of views in `tools/views.js` into `shots/`, waiting for `__settled`.
  - Add `shots/` to `.gitignore`.
- **Done when:** both run cleanly, and the check reports that the page settles after a camera drag.

---

## Phase 2: Flight physics

| ID | Task | Model | Depends | Status |
|---|---|---|---|---|
| 2.1 | `core/units.js` and its tests | Sonnet | — | todo |
| 2.2 | `core/rng.js`: mulberry32 with named streams, and tests | Sonnet | — | todo |
| 2.3 | `data/schema.js`, `data/load.js` and tests | Sonnet | 2.1, 0.7 | todo |
| 2.4 | `core/atmosphere.js` and tests | Sonnet + Opus review | 2.1 | todo |
| 2.5 | `core/exterior.js`: point mass with RK4, and tests | Opus | 2.4 | todo |
| 2.6 | Spin, yaw of repose and drift (modified point mass) | Opus | 2.5 | todo |
| 2.7 | Drag curves from projectile shape, plus a fitting tool | Opus | 2.5, 0.7 | todo |
| 2.8 | `tools/firetable.mjs` (CSV output) | Sonnet | 2.5 | todo |
| 2.9 | `tools/validate.mjs` and `tools/targets.js` | Sonnet | 2.8, 0.3 | todo |
| 2.10 | **Gate:** Phase 2 review; mark `docs/physics.md` §1–3 verified | Opus | 2.1–2.9 | todo |

**2.1 units:**
- Exact factors from `docs/conventions.md`.
- Every conversion has a test, and so does its round trip.

**2.2 rng:**
- `stream(seed, name)` returns a generator.
- Different names give independent sequences.
- The same seed and name always give the same sequence (golden values for the first 5 draws).
- Adding a new stream doesn't change existing ones.

**2.3 schema and loader:**
- The loader converts `{ v, u }` values to SI.
- It throws on an unknown unit, a null value, an unknown source ID, or an `E` value in a required field.
- Each of those error cases has a test.

**2.4 atmosphere:**
- Implement `docs/physics.md` §1.
- Golden ISA table within 0.05%.
- Wind profile tests: at the reference height the result equals the input; it increases with height; zero wind gives zero.

**2.5 exterior:**
- Implement `docs/physics.md` §2.
- All five golden tests.
- API: `fly(projectile, muzzleState, atmosphere, opts)` returns `{ t, r, v }` as typed arrays plus an impact record.
- Pure: no DOM, no three.js.
- Speed: a 2,000-yd flight takes under 5 ms in Node.

**2.6 modified point mass:**
- Implement `docs/physics.md` §3, transcribed from [McCoy] and [STANAG 4355].
- Mark §3 verified in `docs/physics.md`.
- Golden tests as listed there.

**2.7 drag:**
- Estimate C_D(M) from shape, recording the method in `docs/physics.md`.
- A fitting tool solves for the form factor i against the time-of-flight data.
- Record the fitted i and the residual errors in `data/sources.md`.

**2.8 firetable:**
- For each round, a CSV of range in yards, elevation in minutes, time of flight, remaining velocity in ft/s and drift.
- Ranges every 100 yd up to the gun's maximum elevation.
- Each row must solve for the elevation that hits that range (a bisection on elevation).

**2.9 validate:**
- Compare the firetable output with `data/validation/*.json`.
- Tolerances live in `tools/targets.js` and copy `PLAN.md` §9.
- Print a table of pass/fail rows; exit with a non-zero code on any failure.

---

## Phase 3: Inside the barrel and recoil (outline)

- **3.0** [Opus] Break this phase down into tasks.
- **Inside the barrel** [Opus]: `docs/physics.md` §4, with its golden tests.
- **Recoil** [Opus]: §5.
- **Charge temperature, wear and heat** [Sonnet + Opus review], with tests and validation targets.
- **Gate** [Opus].

## Phase 4: The gun model (outline)

- **4.0** [Opus] Break this phase down; write the gun builder framework (`gun/build.js`) and the specification for the moving-parts hierarchy.
- **Parts** [Sonnet], one task each, built from the data file:
  - barrel by mark (Mk II; Mk IV with muzzle brake)
  - breech ring and block
  - cradle and recoil cylinders
  - shield
  - trails and spades
  - wheels
  - handwheels
  - sight

  Each part is done when it matches the reference photos in screenshots.
- **Materials** [Opus]: baked wear, curvature and ambient-occlusion masks; paint-primer-steel layers.
- **Close-up shadow map and GTAO** [Opus].
- **Gate** [Opus].

## Phase 5: Drill and controls (outline)

All [Sonnet] unless marked otherwise:
- **5.0** [Opus] Break this phase down; design the drill state machine format in the data file.
- The drill state machine and its tests: every step's conditions, every failure path, and a test for each.
- Gesture recognition: swipe on the lever, drag-and-flick to load, circular drag on the handwheels.
- The camera moving to each step.
- Keyboard controls.
- The realism levels (Recruit, Gunner, Expert).
- Misfire and hangfire drills.
- The sight view and its graticule.
- **Gate** [Opus].

## Phase 6: Firing effects and shot views (outline)

- Muzzle flash with its one-frame light; volumetric smoke [Opus].
- Blast dust, tracer, camera shake, the blast hiding the target, vibration [Sonnet].
- The shell camera with motion blur [Sonnet + Opus review].
- The report panel with the side view of the flight [Sonnet].
- **Gate** [Opus]. This is the **first playable version**.

## Phase 7: Damage (outline)

- **7a** Penetration, angle effects, shatter gap and ricochet [Opus]. Plates and their hit marks [Sonnet]. The impact close-up and cutaway [Sonnet + Opus review].
- **7b** Panzer III geometry, built from the armour data [Sonnet, one area per task]. The internal parts and fragment tracing [Opus]. Holes cut through the model [Opus]. Fire and smoke [Sonnet].
- **7c** HE fragments [Opus]. Trucks and walls [Sonnet]. Craters and re-baking the light [Opus].
- **Gate** after each of 7a, 7b and 7c [Opus].

## Phases 8–12 (outline)

| Phase | Work | Model |
|---|---|---|
| 8 | Sound synthesis core | Opus |
| 8 | Each sound | Sonnet |
| 9 | Saving, CSV export, replays, shareable links | Sonnet (the determinism checks are already in place) |
| 10 | Tutorial and challenges | Sonnet |
| 11 | Moving targets: route following | Sonnet |
| 11 | Leading the target, checked against the graticule | Opus review |
| 12 | Polish | Sonnet, with a final visual review by Opus |
