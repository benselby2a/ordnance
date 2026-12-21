# New weapons: expansion plan (draft for discussion)

This plan covers indirect-fire artillery, anti-aircraft guns and naval gunnery, including an age-of-sail cannon. Nothing in it is built yet. It keeps the rules the 6-pounder follows (`PLAN.md` §1–2):
- realistic procedural models;
- every number sourced and graded;
- physics checked against period range tables;
- hand-served drill;
- a tutorial;
- campaigns of mixed missions;
- the same camera set, replays and share links;
- phone first, battery in mind;
- no asset files.

Figures marked **(to verify)** come from memory and still need a source in `data/research.md` before they go into a data file.

---

## 1. Recommended roster

One weapon per family to start, each chosen because good period documentation survives and because it plays differently from the others.

| Family | Weapon | Era | Why this one | Plays like |
|---|---|---|---|---|
| Indirect fire | **Ordnance QF 25-pounder** gun-howitzer | 1940–45 | The British field gun of the war. Range tables, gunnery manuals and the forward-observer procedure are well documented. It shares the desert and Normandy settings, and the tanks, with the game we have | Slow and thoughtful: choose a charge, lay on a bearing with the dial sight, fire at an unseen target, correct from an observer's reports |
| Anti-aircraft (light) | **Bofors 40 mm L/60** | 1939–45 | The most widely used light AA gun of the war, British service included. Clip-fed, two layers, simple sights | Fast and reflexive: lead a moving aircraft, keep the clips coming, watch the tracers |
| Naval, age of sail | **32-pounder long gun** on a ship of the line's gun deck | c. 1800–1815 | Famous actions with good records (Trafalgar 1805; *Shannon* v *Chesapeake* 1813). Treatises with range tables survive (Douglas, *Treatise on Naval Gunnery*). The muzzle-loading drill is very physical | A crew drill: sponge, load, ram, run out, prime, then fire on the roll of the ship |
| Later options | QF 3.7-inch heavy AA; a 15-inch turret (Jutland 1916); 3-inch mortar | — | Added after the first three, if wanted | Fuze setting and predictors; fire control from a rangefinder and plotting table; short, high indirect fire |

The 25-pounder could also fire armour-piercing shot directly at tanks, as it did in the desert (Sidi Rezegh, 1941; **to verify**). That gives a bridge mission between the existing game and the new one.

---

## 2. Shared groundwork (before any new weapon)

Today the app is built around one gun: `app.js` builds the 6-pounder directly, and the drill, sight and ammunition are wired to it. Every new weapon needs the following first.

| Work | What it means |
|---|---|
| **Weapon module** | Each weapon becomes a package with a data file (`data/guns/*.js`, as now), a model builder (`gun/`), a drill step list (the drill machine already reads steps from data), a sight (period reticle or dial), its ammunition, mounts and sounds. The app loads one weapon at a time. |
| **Loaded on demand** | Each weapon's code and data download only when chosen, so phones don't carry all of them. The offline cache keeps the weapons already played. |
| **Choose-your-gun menu** | A weapon and era picker above the campaigns. Tutorial, campaigns and the free range are kept per weapon. |
| **Moving platforms** | The gun can sit on something that moves: a ship that rolls, pitches and heaves. The ballistics frame (`sim/frames.js`) gains the platform's motion at the moment of firing. |
| **Many projectiles at once** | The Bofors fires 2 rounds a second. Flight, tracers and trails must handle several shells in the air together. The current flow assumes one shell at a time. |
| **Long flights** | A 25-pounder shell can be in the air for 30–40 s at long range (**to verify**). Add time acceleration with a clear on-screen marker, and a shell camera that copes with a high arc. |
| **Bigger worlds** | Indirect fire works at about 3–12 km (**to verify**). The terrain needs a far region in lower detail, plus a map. Naval needs open sea to the horizon. |
| **Physics additions** | Earth curvature and Coriolis (left out so far; they matter at 10 km and over water). Drag for round shot: spheres, no spin, with scatter from the gap between ball and bore. Time fuzes. Separate charges and charge temperature. Black-powder interior ballistics. |
| **New target families** | Aircraft (fast 3D flight paths and a component damage model). Wooden ships (oak hull, masts and rigging). Area targets for artillery (gun pits, vehicle parks, trenches as earthworks). As now, crew inside targets are not modelled; only mechanical parts count. |

---

## 3. Indirect fire: the 25-pounder

**Gun and drill.** The model follows the same standard as the 6-pounder: the box trail, the circular firing platform, the shield, and the dial sight with clinometer. The drill:
1. Set the charge: 1, 2, 3 or super (**to verify**). The 25-pounder used separate-loading ammunition, with the shell and the cartridge loaded separately.
2. Set the fuze: percussion, or time for an airburst.
3. Load and ram.
4. Lay for line on the dial sight, using the bearing from the command post.
5. Set the elevation on the range drum or clinometer.
6. Fire on the order.

**The troop.** You lay one gun, the ranging gun. Once the bracket is closed, "fire for effect" brings in the troop's other guns on your data, each with its own scatter (section 8).

**The observer.** You don't see the target from the gun. A forward observation officer (FOO) watches it and sends corrections in the period form ("add 200", "left 50", "fire for effect"). You can play the gun, or switch to the observer. The observer's job is to bracket, then fire for effect. **Recruit** gets the corrections already worked out; **Expert** reads the fall of shot through binoculars and orders the corrections themselves.

**Physics.**
- **High-angle flight.** The point-mass model already handles a high arc.
- **Weather by height.** The met message gives temperature and wind in height bands. The atmosphere already varies with height; we add the banded wind.
- **Charge temperature, curvature and Coriolis.** Charge temperature is already modelled; curvature and Coriolis are the additions.
- **Accuracy check.** Our calculated range table must match the published 25-pounder range table, the same way the 6-pounder's does now.

**Cameras.** The same set, plus two new ones:

| Camera | Use |
|---|---|
| Crew, dial sight | Laying the gun on its bearing |
| Shell | Rides the high arc; time acceleration if the flight is long |
| Target / impact | The fall of shot |
| **Observer's binoculars (new)** | The target area seen from the observation post (section 3.1) |
| **Map / plotting board (new)** | A 2D map with the target grid and the corrections |

### 3.1 The observer's camera

The gun can't see its target, so a new camera shows the target from the observer's position. The observer has a concealed observation post (OP) some way off. This is where you watch every shot land.

**Where the OP is**
- A concealed position with a view of the target area. Examples:
  - **North Africa:** a ridge crest or a stone sangar.
  - **Normandy:** a hedge line, a church tower or an upper window.
  - **Sicily:** a farmhouse roof.
- It stands to one side of the line from gun to target, not on it, as most real OPs did. That makes the observer's corrections differ from the gun's directions, which the difficulty levels deal with (below).
- It sits far enough from the target to be safe from your own shells (**to verify** period minimum distances).
- Each mission places the OP. Some missions offer two or three to choose from, each with ground it can't see behind ridges and trees.

**What you see**
- The landscape through **binoculars**: a round double field of view, a little vignetting, and a scale for estimating how far a burst lands off target. The exact markings of the period binoculars are to research (**to verify**).
- At high magnification the view shows a slight hand tremor. The OP edge (stone, sandbags, hedge leaves) frames it.
- **The fall of shot:** the shell's whistle on the way in, the flash, then the dust and smoke column. Sound reaches the OP at the speed of sound, so far bursts are heard after they are seen, as they are now.
- **Smoke drifts with the wind,** which is also how an Expert reads the wind.
- **A short replay** of the last burst. It slows the burst down and marks where it landed against the target.

**What you do there**
- Judge each burst as over or short, and left or right, of the target. Then send the correction ("add 200", "left 50"), or confirm a hit and order fire for effect.
- How much you do depends on the difficulty:
  - **Recruit:** each burst is marked automatically, with the correction already worked out and sent in the gun's own terms.
  - **Gunner:** you read the burst against the binocular scale, and the correction is converted for the gun for you.
  - **Expert:** you estimate the error yourself and give it along the observer's own line of sight. The command post converts it, as in period practice.
- A small inset map shows the OP, the gun line and the target. Each shot adds a pin, so you can watch the bracket close.

**How it fits the other cameras**
- **During the flight:** after you fire, the camera can cut to the OP and wait for the shell, with time acceleration if the flight is long. You can also stay at the gun, or ride the shell.
- **Camera button:** cycles crew, dial sight, OP, map, then back to crew.
- **Replays:** a replay starts at the gun and cuts to the OP for the landing.
- **Rendering:** the OP view is a fixed camera with a narrow field of view, so it can use the still-picture refinement, which suits phones.

**What it needs built**
- **Far terrain:** the region round the target must be detailed enough to read at binocular magnification several kilometres away. It needs ridge lines, hedges and buildings for both cover and dead ground.
- **A line-of-sight check from the OP:** a burst in dead ground is only heard, never seen. The report then says "unobserved", as it would have.
- **OP models for each theatre:** sangar, hedge, tower window.

**Mission types.**
- **Registration:** zero the gun on a datum point.
- **Adjust fire:** bracket a target, then fire for effect.
- **Counter-battery:** silence an enemy gun located by its flash or sound.
- **Smoke screen:** cover an advance for a set time.
- **Timed fire:** fire to a time programme, with all rounds landing on the second.
- **Defensive fire on call:** a pre-recorded target, fired as fast as possible.
- **Direct fire against tanks over open sights:** reuses the existing tanks.

**Campaigns.**
- **North Africa 1942:** the El Alamein opening barrage.
- **Normandy 1944.**

Both reuse the desert and Normandy scenery we have, extended into a far region.

---

## 4. Anti-aircraft: the Bofors 40 mm

**Gun and drill.** The model shows the four-legged mount and the twin layers' seats: one layer for elevation and one for traverse. It also has the clip feed and the cooling jacket.

The drill:
- The loader keeps 4-round clips feeding the gun.
- The layers track the target and lead it.
- The gun fires at about 120 rounds a minute (**to verify**).

The sights changed during the war, from simple ring sights to the Stiffkey stick, with a Kerrison predictor on some sites (**to verify** which units used which, and when). Each sight would be modelled as it was.

**Aircraft.** The first types, all with period markings:
- **Ju 87 Stuka:** dive-bombing.
- **Ju 88:** shallow-dive and level bombing.
- **Bf 109:** low strafing runs.

Each flies a scripted attack path with realistic speeds. The damage model counts engine, fuel, wing structure and control surfaces. A hit can cause smoke, fire, loss of control or a break-up. **Recognition** matters: some aircraft are friendly (Hurricanes, Spitfires), and firing on them costs the mission.

**Physics.**
- **Shell flight at high angles through thinning air.** The atmosphere already varies with height.
- **Tracer burn time.**
- **Self-destruct:** the shell destroys itself at a set time (**to verify**).
- **Contact fuze only.** There were no proximity fuzes on wartime Bofors ammunition, so the shell must hit.
- **Lead.** The core skill is lead: aim where the aircraft will be, not where it is. **Recruit** gets a lead marker; **Gunner** uses the period sight; **Expert** uses tracers alone.

**Cameras.**

| Camera | Use |
|---|---|
| Layer's seat, through the sight | Tracking and leading the target |
| Tracer camera | Follows a burst |
| Aircraft chase | Follows the target |
| Impact | Close-up of the hit and the damage |
| Replay | Of the whole engagement |

**Mission types.**
- **Defend a point:** a bridge, airfield or harbour, scored on bombs that miss.
- **Shoot down a number of aircraft.**
- **Survive the raid.**
- **Night raid:** searchlights pick out the targets.
- **Recognition:** hold fire on friendly aircraft.

**Campaigns.**
- **Malta 1942:** Grand Harbour under constant raids.
- **Normandy beaches 1944:** low-level fighter-bomber attacks.

---

## 5. Naval, age of sail: the 32-pounder

**Gun and drill.**
- **Gun:** the cast-iron gun on its wooden truck carriage, with breeching rope and tackles, a quoin for elevation, handspikes for training, a flintlock gunlock, and a gunport with its lid.
- **Drill:** the crew (you do every job, as now) sponge, load the cartridge and wad, load the shot and wad, ram, run out, prime, point, and fire. The gun then recoils on its breeching rope.
- **Choices:** round shot, double shot, chain or bar shot (against rigging) and grape. The size of the charge is also a choice: smaller charges were used with double shot and at close range (**to verify** the period practice).

**The ship.** The deck rolls. Gun captains timed the shot to the roll: firing on the down-roll hits the hull, and firing on the up-roll hits the rigging (**to verify** the period doctrine of each navy). Timing the roll is the core skill.
- **Recruit:** shows the roll on a gauge.
- **Expert:** you feel it only through the view.

**Targets.**
- **Ships:** French and Spanish ships of the line and frigates. Damage counts:
  - oak penetration by striking speed;
  - splinters, as a damage effect only;
  - masts and rigging, which can fall;
  - rudder and steering.
- **Shore forts.**

**Physics.**
- **Shot:** spherical, with sphere drag by Mach number. Bashforth's measurements are a candidate source (**to verify**).
- **Scatter:** comes from the windage, the gap between the ball and the bore.
- **Muzzle velocity:** from black powder.
- **Ricochet off the water:** skipping shot was a deliberate technique at long range.
- **Accuracy check:** our results must match period range tables, for example Douglas's tables for the 32-pounder at each elevation (**to verify**).

**Cameras.**

| Camera | Use |
|---|---|
| Gun deck through the port | Pointing the gun |
| Along the barrel | The period way of aiming, with no sight |
| Shot | Follows the ball |
| Impact on the enemy hull | Close-up of the hit and the damage |
| Quarterdeck | Watches both ships manoeuvre |
| Replay | Of the action |

**Mission types.**
- **Broadside duel:** the enemy strikes its colours, or loses.
- **Rate-of-fire drill:** well-drilled British crews were known for speed (**to verify** figures).
- **Dismasting with chain shot.**
- **Raking:** fire down the length of an enemy ship across its stern or bow.
- **Bombard a shore fort.**
- **Single-ship action:** for example *Shannon* v *Chesapeake*, which lasted minutes (**to verify** the duration).

**Campaign.** Napoleonic Wars, about 1805–1813: a few single-ship actions, then Trafalgar.

**New world.** Open sea to the horizon with waves, as on the Normandy beach but far larger. The ships' motion comes from the sea state. There is no land except for fort missions. A rolling deck means the picture moves all the time, so battery needs care: draw at a lower rate while you are only waiting for the roll.

---

## 6. Later option: dreadnought fire control (Jutland 1916)

This would be a 15-inch turret on a *Queen Elizabeth*-class battleship (**to verify** the choice). The play is fire control, not hand drill:
1. Take ranges from the rangefinder.
2. Feed them into a plotting table, the Dreyer table.
3. Fire salvos.
4. Spot the splashes and correct until the salvos straddle the target.

It reuses the naval world, the physics additions (curvature and Coriolis over 15+ km) and the plotting-board camera from the artillery work. It is a good fourth weapon once the other three exist.

---

## 7. Order of work

Each phase ends with a live build you try on the iPhone, iPad and desktop, as now.

| Phase | Content | Why in this order |
|---|---|---|
| A | Weapon module, on-demand loading, choose-your-gun menu. The 6-pounder is moved onto the new structure with no change in behaviour | Everything else depends on it |
| B | **25-pounder:** gun, drill, dial sight, range-table validation, observer, map, far terrain, tutorial, first campaign | Closest to what exists (same era, scenery and tanks); adds the biggest physics features (curvature, Coriolis, charges, fuzes) |
| C | **Bofors:** gun, aircraft and their flight paths, many shells at once, tracers, tutorial, Malta campaign | Needs the most new target work (aircraft); a very different feel |
| D | **32-pounder:** ship, sea, rolling platform, black powder, round shot, wooden-ship damage, tutorial, campaign | The largest new world (open sea, ships), so it comes last |
| E | Options: 3.7-inch HAA, dreadnought fire control, mortar | Built on A–D |

Scale: each of B, C and D is a project of about the same size as the 6-pounder work so far.

---

## 8. Decided (interview, December 2026)

| Question | Decision | What it means for the build |
|---|---|---|
| The payoff of indirect fire | **The bracket closing in** | The observer's view and the map pins are the heart of it. Each correction must visibly move the next burst, and the report shows the bracket shot by shot |
| Crew work or puzzle | **An even mix** | You lay the gun by hand for every shot (dial sight, range drum, bubble), but each step is short, so the bracket stays the focus |
| Which family matters most | **All equally** | The order of work follows technical sense: groundwork, then the 25-pounder, the Bofors and the 32-pounder |
| Naval role | **Your gun, then the broadside** | You serve one 32-pounder by hand. The rest of the gun deck fires with you, so your timing on the roll sets off the broadside |
| 25-pounder role | **Your gun leads the troop** | The same idea: you lay one gun, the ranging gun, through the bracket. On "fire for effect" the troop's other guns (3–4 in all; **to verify** the period troop size) fire on your data. Each gun has its own small scatter |
| Slow or awkward history | **True, with speed-up** | Real timings and real odds. The player can speed up or skip the waits: flight time, the rest of the crew reloading, ships closing |
| People | **Keep the current rule** | Crew are not modelled. Aircraft are downed by mechanical damage (engine, fuel, structure); ships by hull, rigging and steering damage |
| How the weapons connect | **Separate, then mixed** | Each weapon has its own tutorial and campaign first. Mixed theatre campaigns unlock once you have learnt several weapons, for example North Africa 1942 with the 6-pounder, the 25-pounder and a Bofors |

Still open:
1. **Naval era:** age of sail first and the dreadnought later, as proposed?
2. **Roster:** British only, or the other side as well (for example the German 88)?
3. **The observer:** play the observer as well as the gun? The camera is planned (section 3.1); the question is whether you also send the corrections.
