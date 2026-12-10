# Ordnance: design and execution plan

Ordnance is an artillery simulator. You serve the gun by hand and fire it at a proving ground. The physics is accurate and checked against historical data, and hits damage targets according to that physics. It starts with the British **Ordnance, QF 6-pounder 7 cwt** anti-tank gun. More guns from other eras come later.

The project reuses the engine and graphics built for Canyon Run (an earlier project; its code was extracted into `render/` and the original folder is no longer in this repo) and stays **fully procedural**: no model, texture or audio files.

---

## 1. Decisions

| Area | Decision |
|---|---|
| Experience | Proving-ground sandbox: choose ammunition, conditions and targets, fire, then study the results |
| Setting | Desert range: a wide plain with range boards and low ridges, reusing the canyon's terrain, sky, lighting, dust and renderer |
| Era | Date selector. **1942:** Mk II barrel, AP and APC. **1944:** Mk IV barrel with muzzle brake, APCBC and APDS. The date also sets which ammunition and targets are available |
| Breech | You open it by hand **every shot**. The real gun was semi-automatic (it opened itself on run-out after a shot); the tutorial and notes explain this |
| Crew | You do every job. The camera moves to each station for each drill step |
| Platform | Phones first, with desktop just as good. Swipes are the main controls; mouse and keyboard do the same things |
| Units | Period units by default (yards, ft/s, inches, the period sight markings), with a metric switch for readouts |
| Targets | Armour plates, Panzer III, trucks and halftracks, walls, sandbags and earth. Static at first, moving in a later phase |
| Damage | Component level: penetration per hit, fragments traced inside the target, parts knocked out, damage shown on the model. Small debris uses simple physics; large parts stay attached |
| Failures | Misfires and hangfires, loading errors, barrel wear and heat |
| Realism levels | **Recruit:** range readout and predicted shell path. **Gunner:** period sight only; range judged by eye. **Expert:** no readouts; wind read from dust and smoke |
| Conditions | Wind (gusts, changes with height), air temperature, pressure and altitude, cordite temperature, time of day |
| Target setup | Ready-made trial layouts; targets are placed by the layout, not by hand |
| Saving | Settings and layouts kept on the device, a shot log you can download as CSV, replays of any shot from any camera, and shareable links that recreate a setup and shot exactly |
| Learning | A guided first-run tutorial covering the drill and the physics |
| Shot views | Through the sight, a slow-motion shell camera, an impact close-up with a cutaway, and a side view of the whole flight in the report |
| Physics extras | Spin and drift, APDS sabot discard, ricochets that continue and can hit something else. Coriolis left out |
| After each shot | A full report panel |
| Goals | Optional challenges with best times kept; the sandbox stays free |
| Sound | Synthesised in the browser and driven by the physics, with sound arriving later than the flash over distance |
| Performance | Quality first, even if phones drop below 30 fps during action. A manual quality setting gives slow phones a fallback; it never switches on by itself |
| Offline | Installable to the home screen and playable without a connection (a PWA) |
| Build and try-outs | Eight phases, each ending in a live build you try on iPhone, iPad and desktop before the next starts. Phase 1 is "fire and watch": a placeholder gun with real flight physics. Work goes straight to `main`, which is the live site. The whole build runs on Sonnet, with a lead session and up to three lane sub-agents (`docs/strategy.md`) |
| Test budget | Routine checks under 30 s and physics-only, enforced before every push. Browser and picture checks run once per phase |
| Next gun | Decided after the 6-pounder is finished |
| Crew inside targets | Not modelled. Only mechanical parts are tracked (engine, fuel, ammunition, gun, radio, tracks and running gear) |
| UI style | Period documents: manila card, typewriter text, stencilled labels, range cards and trial report forms in the style of 1940s War Office paperwork |
| Handwheels | Circular drag on the wheel; one circle is one turn of the real wheel, capped at a realistic cranking speed |
| Ammunition | Unlimited; the ready box refills itself |
| Gun position | One fixed, prepared firing point facing down the range |
| Firing feedback | Vibration (Android only: Safari on iPhone and iPad doesn't allow web pages to vibrate), camera shake scaled to distance from the muzzle, blast dust and smoke briefly hiding the target, hearing muffled briefly after each shot at the gun |
| Tank versions | Matched to the date: 1942 gives Panzer III Ausf. G/H/J; 1944 gives Ausf. L/M with spaced armour and skirts. By mid-1944 the Panzer III was largely out of front-line service; the notes say so |
| Test devices | iPhone (Safari), iPad, desktop/laptop. WebKit's limits set the performance and memory budget |

---

## 2. Principles

1. **The physics is separate from the graphics.** The ballistics core in `/core` is plain JavaScript: no three.js, no DOM, and it runs in Node. The graphics only display what the core calculates.
2. **The same inputs always give the same shot.** The core uses fixed steps and a seeded random number generator, so a seed and a setup replay bit for bit. Replays and shareable links depend on this.
3. **"Accurate" is checked against history.** The firing table we calculate must match a period range table within set limits (section 9), and an automated check enforces them.
4. **Guns, ammunition and targets are data files.** Adding a gun from another era should mean a new data file, not new code.
5. **Every number has a source.** Each value lives in `data/*.js` with a source ID from `data/sources.js` and a confidence grade. The evidence (exact quotes, page numbers, conflicts) is in `data/research.md`. Estimates are marked as estimates.
6. **No asset files.** Geometry, materials, textures and sound are all generated in code. The only image files are icons generated by code (`icons/`) and screenshot baselines (`tools/baselines/`).
7. **The same on every device.** The core avoids maths functions that differ between Chrome and Safari (`core/dmath.js`), and a shared link carries a hash of the result, so a replay that differs is detected.

---

## 3. What we reuse from Canyon Run

| Reused from Canyon Run | New or changed |
|---|---|
| three.js r170 vendored with an import map, no build step | — |
| Renderer: TAA, two shadow maps (wide sun map plus a sharp close-up map), still-frame refinement, drawing only when needed | Continuous drawing while a shell is in flight or anything is moving |
| Procedural terrain, sky, haze, clouds and cloud shadows, the atmosphere pass | A flatter desert plain with range boards, ridges and a firing point |
| Rock, sand and plant shaders | Steel, paint, brass, canvas and wood materials for the gun and targets |
| World-fixed dust trails | Muzzle-blast dust, smoke, impact debris |
| Headless test harness (`tools/check.cjs`) and `window.__…` test hooks | Physics tests in Node, firing-table check |
| GitHub Pages deploy | Same, plus a service worker for offline play |

---

## 4. Architecture

```
/index.html, /app.js          page and app shell
/vendor/three/                three.js r170 (from Canyon Run)
/core/                        physics only: runs in Node, no three.js
  units.js                    period and SI units, conversions
  dmath.js                    deterministic sin, cos, exp, log, pow
  rng.js                      seeded random numbers with named streams
  atmosphere.js               standard atmosphere, wind, humidity, speed of sound
  interior.js                 inside the barrel: propellant burn, pressure, muzzle velocity
  exterior.js                 flight through the air (modified point-mass model)
  recoil.js                   recoil, run-out, carriage response
  dispersion.js               round-to-round scatter
  terminal/
    armour.js                 penetration, angle effects, shatter gap, ricochet
    behind.js                 spall and fragments traced inside the target
    he.js                     HE burst and fragments (Gurney/Mott)
    materials.js              earth, sand, sandbags, brick, concrete
/sim/                         glue (not physics): the world clock, events, frames
  frames.js                   ballistic <-> render conversion, in one place
  events.js                   every event and its payload
  sim.js                      ties core and data together
/data/
  sources.js                  the source list
  research.md                 evidence worksheet: quotes, conflicts
  range.js                    firing-point origin and range-board positions
  guns/qf6pdr.js              geometry, barrels by mark, sights, recoil, drill steps
  ammo/qf6pdr/*.js            AP, APC, APCBC, APCR, APDS, HE
  targets/*.js                plates, Panzer III (by version), trucks, walls
  layouts/*.js                ready-made trial layouts
  validation/                 historical tables for the checks (protected)
/render/                      engine pieces from Canyon Run
/gun/ /targets/ /drill/ /views/ /audio/ /ui/    features, built on sim/ and render/
/docs/datasheet.md            generated from data/*.js
/tools/
  test-fast.mjs               `npm test`: the fast tier
  lint.mjs                    rule checks (asset files, core purity)
  node-three.mjs              lets Node import three.js for logic tests
  hooks/guard-push.mjs        blocks a push that fails the fast tests
  check.cjs, shots.cjs        browser and picture tiers
  firetable.mjs               writes a firing table CSV from the core
  validate.mjs                compares against historical tables, fails on misses
  targets.js                  accuracy tolerances (protected)
```

---

## 5. Physics model

### 5.1 Atmosphere
- ICAO standard atmosphere, with settings for temperature, pressure, altitude and humidity.
- Wind has a speed and a direction, changes with height (power-law profile), and gusts from a seeded noise function.
- Outputs air density and speed of sound wherever drag is calculated.

### 5.2 Inside the barrel
Uses the standard single-chamber model of a gun firing:
- **Gas pressure:** the Noble-Abel equation of state, with a covolume term.
- **Burn rate:** Vieille's law, r = a·pⁿ, with a form function for the shape of the cordite (tubular sticks).
- **Pressure along the bore:** Lagrange / Pidduck-Kent correction between breech and shot base.
- **Losses:** shot-start pressure, bore friction and engraving, heat lost to the barrel.

Outputs the pressure–time curve, the pressure–travel curve, muzzle velocity and time in the barrel. We tune it to published muzzle velocities and peak pressures for each round and barrel.

This model also gives:
- **Charge temperature:** cold cordite gives a lower muzzle velocity.
- **Barrel wear:** tracked in effective full charges (EFC). Muzzle velocity falls as wear grows.
- **Barrel heat:** the barrel heats with each shot and cools over time. Heat changes muzzle velocity and scatter.

### 5.3 Flight through the air
A **modified point-mass** model (the STANAG 4355 approach), integrated with fixed-step RK4 at about 1 ms:
- Drag from a Cd(Mach) curve for each projectile. The curve is first estimated from the projectile's shape (a McDrag-style method), then tuned to historical time-of-flight data.
- Spin from the rifling, decaying over the flight.
- Yaw of repose (the steady tilt of the shell's nose off its path) and the spin drift it causes.
- Wind, gusts and wind changing with height.
- **APDS:** the sabot separates shortly after the muzzle. The core then flies with its own drag and mass, and the sabot petals become separate projectiles.
- **Ricochet:** when a shot glances off a plate or the ground, it continues on a new path with energy loss, deformation and tumbling, and can hit something else.

### 5.4 Gun dynamics
- **Recoil:** a recoil mass on a hydraulic buffer (force proportional to velocity squared through the throttling orifice) and a recuperator spring.
- **Forces included:** momentum from the propellant gas, and the Mk IV's muzzle brake.
- **Outputs:** the recoil length and curve, run-out, and the jump of the carriage.

The recoil and run-out curves drive the animation.

### 5.5 Scatter (dispersion)
Every source is seeded and replayable:
- muzzle velocity variation, round to round and between ammunition lots
- barrel jump
- sight alignment error
- layer error, which grows with how quickly the gun was laid
- barrel heat

### 5.6 Damage (terminal ballistics)

**Armour**
- Each target has armour **panels**, each with thickness, angle, hardness (BHN), and whether it is homogeneous or face-hardened.
- Penetration uses formulas fitted to trial data (de Marre and Thompson types), tuned to WW2 firing trials. It accounts for:
  - the shot's velocity and angle on impact;
  - the plate's effective thickness at that angle;
  - the shot turning into the plate as it bites (normalisation), helped by a cap where the round has one;
  - **shatter gap** against face-hardened plate;
  - shot breaking up;
  - ricochet when the angle is too steep.
- **Layered plates** (the Panzer III's bolted-on plates) are solved one layer at a time.
- Outputs: penetrated or not, the residual velocity and mass of the shot, and the armour the round could have beaten.

**Behind the armour**
- Spall and fragments leave in a cone. Their number and energy depend on how much energy the shot had left.
- Each fragment is traced against the internal parts, which are boxes and cylinders, each with a toughness and an effect when hit:
  - engine
  - fuel
  - ammunition: fire, then possibly explosion
  - gun
  - radio
  - tracks and running gear
- The target's state follows from what was hit: mobility kill, firepower kill, fire, or catastrophic loss.

**HE**
- Burst at the fuze point.
- Fragment speed from the Gurney equation; fragment sizes from the Mott distribution.
- Fragments are traced against everything nearby.
- Blast effect falls with distance (scaled distance).

**Soft targets and structures**
- **Trucks and halftracks:** thin steel, fuel tanks, tyres and engine blocks.
- **Earth, sand and sandbags:** how deep a shot goes into soil (Poncelet-type formula).
- **Brick and concrete:** how deep a shot goes into concrete (Petry or NDRC formulas).
- Results: a crater, a breach or loose debris. Damaged material is removed from the procedural shape.

**Shown on the model**
- Holes sized to the shot, gouges, dents, cracks, scorching, smoke and fire.
- Small debris and fragments fly under simple physics.
- Damage stays until the range is reset.

**Honesty:** penetration and damage behind armour are statistical in the real world. The report shows the range of likely outcomes alongside the one this shot got.

---

## 6. The 6-pounder model (procedural)

The gun is built from parameters in `data/guns/qf6pdr.js`, in the same no-asset-files style as the canyon:

- **Lathe shapes:** barrel by mark (Mk II, Mk IV with brake), breech ring, recoil cylinders, wheel hubs.
- **Extruded shapes:** shield plates (with bevels and the sight aperture), cradle, split trails, spades.
- **Tubes:** handles, levers, handwheel spokes.

**Moving parts:**
- traverse
- elevation
- the recoiling mass
- the breech block, its lever and the extractors
- the firing mechanism
- the trails and spades
- the wheels

**Materials:** painted steel with wear, chipping and dust; bare metal on wearing surfaces; brass cases; canvas covers.

We check proportions against side-on photos and drawings before building materials.

**Starting figures** (approximate, to confirm by research in Phase 1):
- 57 mm calibre.
- Mk II barrel about 43 calibres long; Mk IV about 50 calibres with a muzzle brake.
- Elevation about −5° to +15°; traverse about 90°.
- Weight in action about 1.1 t.
- AP shot about 2.85 kg at roughly 820–850 m/s. APDS (1944) at about 1,200 m/s or more.

---

## 7. Drill and controls

The drill is a **state machine read from the gun's data file**. Each step lists:
- the gestures that trigger it;
- what must be true first;
- how long it takes;
- how it can go wrong.

Other guns add steps (charge choice, ramming, sponging, priming) without changes to the core.

### 7.1 6-pounder drill

| Step | Touch / mouse | Keys | Simulated |
|---|---|---|---|
| Open breech | Swipe the lever down and back | O | Lever travel; the block drops; extractors set; an empty case is thrown out if one is in the chamber |
| Choose round | Tap a round in the ready box | 1–6 | Only rounds available on the chosen date |
| Load | Drag the round to the chamber, then flick it forward | L | A round fully home closes the breech; a round pushed in short stops it closing |
| Close breech | Swipe the lever up, if the breech didn't close by itself | C | — |
| Traverse | Drag the traverse handwheel | ← → (Shift for fine) | Handwheel turns per degree from the data file |
| Elevate | Drag the elevation handwheel | ↑ ↓ (Shift for fine) | Same |
| Lay through the sight | In the sight view, drag for fine laying; use the graticule's range and lead marks | — | Graticule drawn from the data file |
| Fire | Press and hold the firing lever | Space | Misfire or hangfire chance |
| After the shot | Automatic | — | Recoil, run-out, the barrel heats; the empty case stays in until you open the breech |

### 7.2 Failures
- **Misfire:** wait the set time, recock and fire again. If it still fails, unload by hand and set the round aside.
- **Hangfire:** the round fires late. Opening the breech too soon is a dangerous mistake, and the sim reports it.
- **Loading error:** a round not fully home, or a round loaded roughly, can jam or be damaged.
- **Wear and heat:** shown in the report, and they change muzzle velocity and scatter.

### 7.3 Gestures and camera
- A gesture that starts on a gun part takes control of the pointer. A drag anywhere else moves the camera.
- The camera moves to the right position for each step (breech close-up, ready box, sight view). You can still drag to look around.

---

## 8. Views, report and sound

- **Views:**
  - crew view
  - through the sight, with the period graticule
  - observer with binoculars
  - shell camera in slow motion, with the time scale shown
  - impact close-up with a cutaway of the shot's path
- **Report panel:**
  - side view of the flight, with drop and peak height
  - time of flight
  - velocity at the muzzle and at impact
  - pressure curves
  - the armour the shot faced against what the round could penetrate
  - the cutaway of the path through each layer
  - parts knocked out
  - the range of likely outcomes
- **Firing feedback:**
  - camera shake, scaled to the camera's distance from the muzzle;
  - blast dust and smoke briefly hiding the target;
  - hearing muffled briefly after each shot at the gun;
  - vibration where the device allows it (not on iPhone or iPad).
- **UI style:** menus, HUD, range cards, the report panel and the tutorial are styled as 1940s War Office paperwork (manila card, typewriter text, stencilled labels), drawn in CSS and canvas with no image files. The 3D views stay clean.
- **Sound** is synthesised and driven by the sim, and delayed by distance:
  - muzzle blast;
  - the supersonic crack of the shell;
  - the strike on steel, earth or brick;
  - the breech, brass and handwheels.

---

## 8a. Visual quality

The visual target is **close-up detail that holds up at a few centimetres from the breech, and a range that holds up at 1,500 yd through the sight**, with lighting at least as good as the canyon's. Everything is still generated in code.

### Gun (the hero object)
- **Geometry detail:**
  - breech ring and block with machined faces and chamfers;
  - bolts, nuts and split pins;
  - weld beads on the shield and trails;
  - the rough, softly rounded surface of cast parts (made with noise displacement);
  - hinge pins, chains, handwheel spokes and grips;
  - stencilled markings.
- **Levels of detail:** close-up meshes for the breech and sight; simpler versions further away.
- **Materials** are physically based (PBR) and built at load time into canvas or render-target textures:
  - paint over primer over steel, with chipping on edges, scratches where hands and tools touch, and dust in crevices;
  - bare, oiled metal in the bore and on the sliding faces;
  - brass that tarnishes, with fingerprints;
  - canvas and wood grain.
  - Wear follows curvature and ambient occlusion, which are baked from the procedural mesh, so edges and handles wear the way real ones do.
- **Light:** ambient occlusion baked onto the gun; contact shadows under the wheels and spades.

### Range and desert
- **Terrain** from the canyon generator, re-tuned for a wide plain:
  - sand ripples close up, gravel and scrub further out, low ridges on the horizon;
  - finer close-up detail around the firing point: footprints, spent cases, scuffs where the spades dug in;
  - levels of detail so that 1,500 yd stays sharp through the sight.
- **Props:** range boards, flags, sandbags, an ammunition box and limber, each with the same material quality as the gun.

### Targets
- **Panzer III:**
  - built as a set of panels that match the armour data;
  - welds, bolts, hatches, vision ports, track links, road wheels, tools and spare track;
  - period paint with dust and weathering.
- **Damage:**
  - holes that cut through the actual geometry;
  - spall marks inside;
  - scorching that heats and then cools;
  - smoke and fire;
  - pieces of track and kit thrown off.
- **Plates:** mill scale, the pattern of each hit, and the bulge on the back face.

### Effects
- **Muzzle flash:** scaled to the propellant and the muzzle brake, with light that falls on the gun and the ground for one frame.
- **Muzzle blast:** blast dust rolling out along the ground; smoke that drifts with the wind and is lit by the sun (volumetric).
- **Heat haze:** shimmer from the muzzle blast and, after firing, from the hot barrel. This is a visual effect only; heat haze as a range condition was left out.
- **Tracer:** glows with bloom and fades with burn time.
- **Impact:** sparks and spall on steel, dust and earth on ground hits.
- **Fire and smoke:** from damaged targets.

### Camera and optics
- **Sight view:** the period telescope's field of view, darkening at the edges, the graticule, and blur when the eye isn't centred.
- **Binoculars:** binocular overlap, slight shake.
- **Shell camera:** motion blur; time slows near the impact.
- **Depth of field:** in close-ups and the impact view.

### Rendering (from the canyon, extended)
- **Kept from the canyon:** TAA, two shadow maps, still-frame refinement, bloom, AgX tone mapping, the atmosphere pass with light shafts, clouds and cloud shadows, baked sky light and bounce light.
- **Added:**
  - screen-space ambient occlusion (GTAO) for moving parts;
  - a third, very sharp shadow map for close-ups of the breech;
  - reflections from the sky and environment on metal;
  - motion blur;
  - depth of field.

### How we check it
- **Reference photos:** each visual phase is compared against photos of surviving 6-pounders and Panzer IIIs at matching angles and lighting.
- **Screenshots in the checks:** the headless checks save screenshots from a fixed set of cameras, so we can see whether the look got better or worse with each change.
- **Mid-action frames:** quality comes first, so we accept lower frame rates during action (section 1). Each phase records how it runs on an iPhone and an iPad.

---

## 9. Accuracy targets (checked automatically)

| Check | Target |
|---|---|
| Muzzle velocity for each round, standard conditions | ±1% of the published value |
| Peak chamber pressure | ±3% of the published value |
| Time of flight at 500 / 1,000 / 1,500 yd | ±2% of the range table |
| Elevation needed at 1,000 yd | ±3 minutes of arc |
| Correction for charge temperature | Right direction, within ±25% of the table's correction |
| Penetration at 30°, 500 and 1,000 yd | Inside the spread of published trial results |
| Repeatability | The same seed and inputs give bit-identical results |
| Vacuum and textbook test cases | Match the analytic answers to 1e-6 |

---

## 10. Phases

Eight phases, one try-out each. A phase ends when you have tried the live build and approved it. Details of who does what are in `docs/strategy.md`; the tasks are in `docs/tasks.md`.

| # | Phase | You can try | Done when |
|---|---|---|---|
| 1 | **First shot** | A placeholder gun on the desert range. Aim, fire, watch the shell fly with real flight physics, see where it lands and the numbers against the range table. Research runs alongside | Time of flight within the targets against the range table; the page stops drawing when still; fast tests under 30 s |
| 2 | **The real gun** | The detailed 6-pounder served by hand: breech, load, circular handwheels, sight, fire. Camera per step. Conditions panel, spin and drift | The full load-and-fire loop on phone and desktop |
| 3 | **Firing for real** | Interior ballistics and recoil, flash, blast, smoke, tracer, failures, realism levels, shell camera, report panel, finished materials, close-up shadow map, GTAO | Muzzle velocity and pressure within the targets; looks right at the breech |
| 4 | **Armour plates** | Penetration, ricochet, sabot discard, plates, the impact close-up and cutaway, trial layouts, the date selector, gun sounds | Penetration within the targets |
| 5 | **Panzer III** | The tank by version, with component damage traced inside | Results match expected outcomes per area and range |
| 6 | **HE, soft targets, structures** | HE bursts, trucks and halftracks, walls, sandbags, craters, impact sounds | Results believable and documented |
| 7 | **Keep and share** | Shot log and CSV, replays, shareable links, tutorial, challenges, installable offline app | A shared link replays the same shot exactly, on another browser too |
| 8 | **Moving targets and polish** | Tanks driving routes, leading with the graticule, quality setting, accessibility | Leading a moving target works; a final visual pass against reference photos |

The installable app waits for Phase 7 so that a cached old copy never hides a new try-out build.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Primary sources (range tables, handbooks, trial reports) may only be in archives (The National Archives WO files, the Tank Museum, Royal Artillery collections) | Use published compilations first (e.g. Bird & Livingston, *WWII Ballistics: Armor and Gunnery*; Hogg); mark their confidence; replace with primary data when found |
| Penetration figures disagree between nations and sources | Model the British acceptance standard; show the spread |
| Drag curves are estimated from shape | Tune them to time-of-flight tables; record any remaining error in the report |
| Phone performance with quality first | A manual quality setting; measure on real phones each phase |
| Gestures fighting the camera | Gestures on gun parts take control first; tested on touch devices |
| Synthesised sound may not convince | Physically based synthesis, tuned by ear against reference recordings (used only for listening, never shipped) |

---

## 12. Building safely with Sonnet

The whole build runs on Sonnet. That works because the repository carries the context and the checks catch mistakes, not because the model never errs.

1. **The repo carries its own context.** `CLAUDE.md` loads at the start of every session and points to `docs/conventions.md`, `docs/physics.md`, `docs/engine.md`, `docs/strategy.md` and `docs/tasks.md`. A session reads only the sections its task names.
2. **Small tasks with exact acceptance criteria.** Each task lists the files it may change, what it must not touch, and the commands that prove it is done (`docs/tasks.md`, task template).
3. **Interfaces and tests first.** At the start of each phase the lead writes the module stubs, the event payloads (`sim/events.js`) and the failing tests. Lanes fill in the code.
4. **Tests decide, not judgement.** Golden tests from analytic and published values; `validate.mjs` against history; rule checks (no asset files, `core/` purity, deterministic maths); browser checks; pixel baselines.
5. **Enforced, not just asked.**
   - A hook runs `npm test` before every `git push` and blocks it if the tests fail or tracked files are uncommitted.
   - Permission rules ask before the protected files change: golden values, tolerances, validation data, `CLAUDE.md`, `PLAN.md`, `docs/conventions.md`, the test runner, the hooks and the settings. A background lane can't answer, so it can't change them.
6. **Extra safeguards for hard tasks.** A physics or engine task writes down its equations and checks them against the cited source before coding, splits into small tested pieces, and is reviewed at phase end by a separate reviewer sub-agent. After two failed fixes it stops and reports; you decide disputed values.
7. **Revert first.** If the live site breaks, revert the commit that broke it and push, then fix properly.

---

## 13. Working practice

- **Branches:** commit and push straight to `main` after each finished change once `npm test` passes. Pages deploys from `main`. Lanes commit in worktrees and the lead merges them.
- **Tags:** `phase-N-start` at kick-off, `phase-N-done` at your approval.
- **Checks:** fast tier before every push; browser and picture tiers at the end of each phase. A change that misses an accuracy target doesn't merge.
- **Tasks:** `docs/tasks.md`; mark one `done` when its "Done when" passes.
- **Sources:** a change to a data value includes its evidence in `data/research.md`.
