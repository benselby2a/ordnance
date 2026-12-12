# Campaigns, new scenery and enemies, and a performance pass: plan for review

> **Superseded in part:** the campaign sections (B to H) are replaced by `campaigns-plan-v2.md`. Part A (performance) still applies.

Status: **proposal, nothing built yet.** Two parts: (A) performance work that spends load time to save frame time and CPU, and (B) campaign structure per gun, with the scenery, enemy vehicles, menus and gun upgrades it needs. Part C sequences it all. Part D lists the decisions I need from you.

Historical details below are from memory and need checking against sources before they go into the game. The project's data gate (`docs/data-gate.md`) already requires a source for every armour and ballistics number, so each new vehicle goes through that.

---

## A. Performance: trade load time for in-game speed and lower CPU

### What costs what today

Measured in a headless browser (software GL, so the absolute numbers are inflated, but the shape holds):

- Cold load: JS generation of terrain and textures is under 1 s in total. Shader compilation and texture upload inside three.js dominate and can't be cached between visits.
- Per frame: the post-processing chain (atmosphere, depth of field accumulation, bloom, tone mapping, lens pass) and shadows. The engine already draws only when something changes.
- The biggest standing CPU cost: **ambient dust forces a redraw every frame forever**, and updates about 1,000 grains and 26 sprites on the CPU each frame.
- Hit and explosion hitches: fixed in the last commit by building and compiling everything at scenario load.

### Proposed work (all trade load time for runtime)

| # | Change | Load cost | Runtime gain |
|---|---|---|---|
| A1 | **Dust moved to the GPU.** Grains and wisps animate in a vertex shader from a time uniform, so the CPU does no per-frame work. Allow it to render at 30 fps while nothing else moves. | none | removes the largest standing CPU cost, big battery saving |
| A2 | **Bake static world data:** merge static props (rocks, palms, boards, walls) into a few draw calls or instanced meshes. Bake ambient occlusion into vertex colours at load instead of a per-frame AO pass. | +0.3–1 s | fewer draw calls, drop a screen-space pass |
| A3 | **Precompile every shader for every view** (crew, sight, target, shell, replay) at load with `renderer.compile`, behind the loading screen. | +0.5–2 s on a phone | no first-use hitch on any view change |
| A4 | **Cache expensive procedural data** (height field, noise textures, painted textures, wear lattice) in IndexedDB keyed by the build stamp. | saves 0.5–2 s on repeat loads | none per frame |
| A5 | **Pre-bake the sky and atmosphere** lookups into small textures at load, so the atmosphere pass samples instead of computing. | +0.1 s | cheaper post pass |
| A6 | **Adaptive quality governor.** Measure frame time over a rolling window; step down pixel ratio, accumulation count, bloom resolution and AO in that order, and back up when there's headroom. | none | stable frame rate on older phones |
| A7 | **Move the ballistic solve (`sim.fire`) off the main thread** into a worker, and warm it with a throw-away shot at load. | +0.1 s | no stall when firing |
| A8 | **Remove per-frame allocations** in the update hook (new `Vector3` in follow and camera code), pool particles. | none | fewer garbage-collection pauses |
| A9 | **Dev-only performance overlay** (`?perf=1`): frame time, draw calls, triangles, JS heap, long-task count. | none | lets us measure on your phone instead of guessing |

**Order:** A9 first (so every later step is measured), then A1, A3, A6, A2, A8, A7, A4, A5.

**Budget to aim for:** under 8 ms of CPU per frame on an iPhone while idle with dust on, no frame over 50 ms during a shot, hit or explosion, and a hot second load under 3 s.

**Limit:** I can only measure in a headless software renderer here. For real numbers I need you to open `?perf=1` on your phone and send a screenshot. A9 exists for that.

---

## B. Campaign structure

### B1. Shape

- A **campaign** belongs to one gun, one theatre and one year. It has **5 scenarios** that get harder, then a short debrief.
- Each gun has **3–4 campaigns**. For the 6-pounder:
  1. **North Africa, 1942–43** (gun: Mk II, 1942 loadout)
  2. **Sicily, July–August 1943** (gun: Mk II, 1943 loadout)
  3. **Normandy, June–August 1944** (gun: 1944 loadout with APDS)
  4. *Optional:* **Burma, 1944** (Kohima and Imphal: jungle, bunkers, light Japanese tanks)
- **Progression:** a campaign unlocks when the previous one has at least 3 of 5 scenarios completed. Inside a campaign, scenario *n+1* unlocks when *n* is completed with 1 star or more. Stars come from the existing result system (shots used, hits, time).
- **Practice, Challenges and the Tutorial stay as they are.** The campaign is a new way into the same scenario engine, not a replacement.
- **Each scenario** has: a historical briefing (1 paragraph, the same briefing card we already show), an objective, an ammunition loadout, weather and time of day, and a star rule.

### B2. Difficulty ladder used in all campaigns

Each campaign introduces one new skill per scenario, so the player learns as they go:

| Slot | Skill introduced |
|---|---|
| 1 | Basics in context: stationary target, short range, clear weather |
| 2 | Range and wind: longer range, crosswind, range tables |
| 3 | Moving targets: lead, and shorter time windows |
| 4 | Ammunition choice: a target that needs a specific round (HE, APCBC or APDS) |
| 5 | Everything at once: several targets, bad weather or light, limited shots |

### B3. Campaign 1: North Africa, 1942–43 (Mk II, AP and APCBC)

Environment: desert, rocky hammada, wadis, salt flats. Sand-coloured palette, hard midday light, haze and dust.

| # | Mission | Historical setting | Enemy | Range, conditions | Teaches |
|---|---|---|---|---|---|
| 1 | **First Contact** | Gazala line, May 1942: the 6-pdr's first action | Italian M13/40 tanks (thin armour), one Panzer III | 300–500 yd, stationary, clear | Laying and the drill against soft-ish armour |
| 2 | **Knightsbridge box** | Gazala, late May–June 1942 | Panzer III G/J in column | 600–800 yd, crosswind, heat shimmer | Range and wind |
| 3 | **Snipe** | Kidney Ridge, Alamein, 27 Oct 1942: a rifle battalion's 6-pdrs hold a ridge against a tank attack | Panzer III and IV charging | 200–500 yd, advancing targets, dusk glare | Moving and closing targets |
| 4 | **Medenine** | 6 March 1943: Rommel's last attack, dug-in 6-pdrs | Mixed Panzer III, IV and halftracks | 500–900 yd, ground haze | Choosing AP against APCBC, and side shots |
| 5 | **Mareth and Tunisia** | March–April 1943: the first Tigers appear | Panzer IV F2/G, a Tiger I, armoured cars | 400–1,100 yd, sandstorm, a Tiger you can only hurt from the side or rear | Everything: hit the weak points because front plates stop AP |

### B4. Campaign 2: Sicily, July–August 1943 (Mk II, 1943 loadout)

Environment: terraced hills, stone walls, olive and orange groves, farmhouses, Etna in the distance, golden-hour light, dry dust. Tighter lines of sight than the desert, with more cover for both sides.

| # | Mission | Historical setting | Enemy | Range, conditions | Teaches |
|---|---|---|---|---|---|
| 1 | **Ponte Grande** | 9–10 July 1943: glider-borne airborne anti-tank guns hold a bridge | Italian light tanks and armoured cars | 150–400 yd, dawn | Short range, first HE rounds against soft targets |
| 2 | **Gela plain** | 10–11 July: German counter-attack with Tigers and Panzer IIIs against the landings | Panzer III N, Panzer IV, Tigers on the road | 500–900 yd, hazy | Range and wind again, with obstacles in the line of sight |
| 3 | **Primosole Bridge** | 14–16 July: paratroops and 6-pdrs against a German counter-attack | Panzer IV G, StuG III, halftracks | 300–700 yd, crossing targets | Lead on a moving target |
| 4 | **Catania plain** | late July: infantry support, mixed targets | Pillboxes and walls (HE), self-propelled guns (AP) | 200–600 yd | Choosing HE or AP per target: the HE round matters |
| 5 | **Centuripe ridge** | 1–3 Aug: a hill town with a defended road | StuG, Panzer IV, an 88 mm in the road, infantry in walls | 300–1,000 yd, uphill, dusk | Everything; limited shots |

### B5. Campaign 3: Normandy, June–August 1944 (gun with APDS)

Environment: bocage (small fields with hedgerows and sunken lanes), orchards, stone villages, overcast and drizzle, morning mist, beach and dunes for the first mission. Short lines of sight and heavy cover, which changes how the guns are used.

| # | Mission | Historical setting | Enemy | Range, conditions | Teaches |
|---|---|---|---|---|---|
| 1 | **Beach exit** | D-Day, Sword and Juno: bunkers and a first armoured counter-attack | Bunker embrasures, StuG, Panzer IV | 150–500 yd, dawn | HE against bunkers, AP against tanks |
| 2 | **Villers-Bocage** | 13 June: a Tiger ambush in a village street | Tiger I, Panzer IV | 100–400 yd, street canyon | Side and rear shots; **APDS needed for the front** |
| 3 | **Hedgerow** | late June, Epsom area: close fighting in the bocage | Panzer IV H, StuG, Marder, in hedges | 100–350 yd, mist | Spotting a hidden target, a limited line of fire |
| 4 | **Hill 112** | July: Panther and Tiger on high ground | Panther, Tiger I | 600–1,000 yd, rain | APDS against Panther armour at range |
| 5 | **Falaise pocket** | August: the German retreat in the open | Mixed column: Panther, Panzer IV, trucks, halftracks | 300–1,100 yd, moving, sunset | Everything: priority targets, moving, mixed ammo |

### B6. Optional campaign 4: Burma, 1944 (Kohima, Imphal)

Environment: hill jungle, monsoon, bunkers. Enemy: Type 95 Ha-Go and Type 97 Chi-Ha tanks (light armour, so AP overpenetrates and HE matters), bunkers and gun positions. This is the "HE against fortifications" campaign and a good second use for the brick and sandbag targets we already have. Treat it as a stretch goal.

### B7. Scenario success rules

Beyond the current stars, a scenario can require:
- **Objective:** destroy N vehicles, knock out a named target, or hold for a number of rounds.
- **Limited shots** per scenario.
- **Required round:** a target that cannot be beaten with the wrong ammunition (a Tiger's front against AP).
- **Time of day and weather,** set per scenario.

---

## C. Gun model changes across campaigns

The gun changes year by year, and the game highlights what's new.

| Campaign | Gun | New |
|---|---|---|
| North Africa 1942–43 | Mk II, 1942 | AP, APCBC (already modelled) |
| Sicily 1943 | Mk II, 1943 | HE round introduced (already in the 1944 data, so mark it available from here) |
| Normandy 1944 | Mk II or Mk IV, 1944 | **APDS** (discarding sabot, already modelled). Mk IV's longer barrel needs a decision (see D) |

How new features are shown:
- A **"What's new" card** when the campaign starts: the gun picture, a short list of changes ("New: HE round, for soft targets and bunkers"), and a link to the ammunition button.
- A **NEW badge** on the new round in the ammunition menu until it has been fired once.
- The **first scenario that needs the new feature** has a short coach step teaching it (reusing the existing coach and tutorial system).
- **Scenarios that require it** are marked with the required round.

---

## D. Menu changes

1. Start menu gets a **Campaigns** entry beside Practice and Challenges.
2. **Campaign list:** a card per campaign (year, theatre, gun, progress as filled stars, locked or open).
3. **Campaign screen:** a paper-style map with five numbered nodes, each showing its title, stars and a lock, and a "gun upgrade" strip at the top when the campaign introduces new equipment.
4. **Briefing card** (existing) gets a historical paragraph and a loadout line.
5. **Result card** (existing) gets "Next mission" and "Back to campaign" buttons.
6. **Saved data:** results are already stored per scenario id. A campaign's progress is derived from them, so no migration is needed.

---

## E. New scenery

An **environment** becomes a data-driven unit (terrain shape, palette, sky and haze, prop sets, default weather) so each campaign is a new data file and a few new prop generators, not new engine code.

| Environment | New work |
|---|---|
| Desert (exists) | Rocky hammada ground, wadi and salt-flat variants, minefield marker posts, dug-in gun pits, ridgeline for Alamein |
| Sicily | Terraced slopes, dry-stone walls, olive and orange groves, farm buildings, a bridge, Etna backdrop, warm dusty light |
| Normandy | Bocage field grid with hedgerow walls, sunken lanes, apple orchards, Norman stone houses, village street, beach and dunes with bunkers, overcast sky, rain and mist |
| Burma (optional) | Hill jungle, bamboo, paddies, bunkers, monsoon rain |

Shared new systems: **rain and mist** (particles plus fog), a **hedge and wall** prop with plate geometry so shells can be stopped by them, and **time-of-day presets** per environment. Because everything is procedural, there are no asset files.

---

## F. New enemy vehicles

Each needs armour data with sources (data gate), a plate layout in `sim/`, a 3D model in the procedural style, and crew and internal part positions for the damage model.

| Vehicle | Used in | Effort | Notes |
|---|---|---|---|
| Panzer III E, G, H, J, L | existing | none | already in the game |
| **Panzer IV F2, G, H** | NA, Sicily, Normandy | medium | reuse most of the Panzer III builder; larger turret, long 75 mm |
| **Italian M13/40** | NA, Sicily | medium | thin riveted armour; teaches that the 6-pdr over-penetrates light targets |
| **Sd.Kfz 222 or 231 armoured car** | NA, Sicily | small | quick, mostly thin plates |
| **Sd.Kfz 251 halftrack** | NA, Sicily, Normandy | exists (halftrack) | reskin |
| **StuG III G** | Sicily, Normandy | medium | no turret, low, hard to spot |
| **Tiger I** | Tunisia, Sicily, Normandy | large | thick vertical plate; the "only side and rear unless APDS" case |
| **Panther** | Normandy | large | sloped front, the hardest target, rewards APDS |
| **Marder or Jagdpanzer IV** | Normandy | medium | tank-destroyer silhouettes in hedges |
| Bunker embrasure | Normandy, Burma | small | extend the existing brick and sandbag structures |
| Japanese Type 95, Type 97 | Burma | medium | optional |

**Order of build:** Panzer IV, M13/40 and armoured car (campaign 1); StuG III (campaign 2); Tiger I, Panther, tank destroyer, bunker (campaign 3).

---

## G. Delivery order

Each step is a separate, testable, pushed piece of work.

1. **Performance step 1:** A9 overlay, A1 (GPU dust), A3 (precompile every view). Measure on your phone.
2. **Campaign framework, no new content:** `data/campaigns.js`, campaign list and map screens, progression, results and unlocks, using the existing scenarios and a placeholder for campaign 1. Tests in the existing style.
3. **Campaign 1 content:** Panzer IV, M13/40, armoured car, desert variants, the five missions, "What's new" card for the 1942 gun.
4. **Performance step 2:** A6 governor, A2 bake, A8 allocations.
5. **Campaign 2:** Sicily environment, StuG, HE emphasis, the five missions.
6. **Campaign 3:** Normandy environment with rain and mist, Tiger, Panther, tank destroyer, bunker, APDS emphasis.
7. **Performance step 3:** A7, A4, A5.
8. **Burma** if wanted.

Rough size: framework is one focused session; each campaign is several sessions (environment, two to four vehicles, five missions, tests, screenshot baselines); each large vehicle (Tiger, Panther) is about a session on its own because of the data gate.

---

## H. Decisions I need from you

1. **Campaign names and the optional fourth campaign.** Include Burma, or something else (a Netherlands winter 1944–45)?
2. **Mk IV barrel.** The longer 6-pdr barrel arrived later and would need a new gun model. Keep one Mk II model across all campaigns, or add a Mk IV for Normandy?
3. **Ammunition by year.** I've assumed AP and APCBC from 1942, HE from 1943, APDS from 1944. Is that the history you want, or should HE stay a 1944 feature as in the game today?
4. **Locking.** Hard-locked missions (as proposed) or all open from the start with stars as a score?
5. **Difficulty.** Do campaigns use the existing difficulty levels (recruit, gunner and so on) or have their own fixed settings per mission?
6. **Second gun.** Should the framework plan for a second weapon (for example the 17-pounder) so the campaign data isn't specific to the 6-pdr?
7. **Performance priority.** Is battery life, frame rate on older phones, or load time your main worry? That changes the order in part A.
