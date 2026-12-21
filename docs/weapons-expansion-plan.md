# New weapons: expansion plan (draft for discussion)

This plan covers indirect-fire artillery, with the 25-pounder. A dreadnought turret stays a later option, and ideas from the dropped age-of-sail frigate are kept for it (section 4). Anti-aircraft guns and the frigate were considered and dropped (section 6). An early build of the 25-pounder is live (section 0). The plan keeps the rules the 6-pounder follows (`PLAN.md` §1–2):
- realistic procedural models;
- every number sourced and graded (a new weapon may go live on marked estimates first; section 6);
- physics checked against period range tables;
- hand-served drill;
- a tutorial;
- campaigns of mixed missions;
- the same camera set, replays and share links;
- phone first, battery in mind;
- no asset files.

Figures marked **(to verify)** come from memory and still need a source in `data/research.md` before they go into a data file.

---

## 0. Where the build stands (December 2026)

**Built.** The theatre-first menu (A1). `field.html`, the 25-pounder's own page: gun and troop models, dials, charges, ballistics with wind, scatter and lay drift, the observation post with binoculars, tap-to-correct, the map with a ruler, fire for effect, fragment damage, craters, enemy fire on a mission clock, five North Africa missions with the barrage finale, stars and reports.

**Changed from the plan.** The 25-pounder is a separate page rather than the 6-pounder app restructured (the old A2), so the existing game cannot be broken by it. The range drum is set to a range, as the period calibrating sight was, so Gunner chooses the charge and allows for wind.

**Not yet built.** A guided tutorial (the first mission only has a short note); typed-slip styling and dated briefings; the map's grid references on Expert are basic; the met message does not include temperature by height; curvature and Coriolis; time fuzes and airbursts; bursts do not yet differ by ground; incoming fire does not cut the observer's line; fly-over to the post; replays and share links; Quads are simple models; the unlock behind a 6-pounder campaign (open while testing); enemy fire for the 6-pounder (phase C).

**Figures.** All gun figures other than shell weight, calibre, maximum range and the lowest muzzle velocity are estimates; no period range table has been found on the sites reachable from the build.

---

## 1. Roster

One new weapon to start, chosen because good period documentation survives and because it plays differently from the 6-pounder.

| Family | Weapon | Era | Why this one | Plays like |
|---|---|---|---|---|
| Indirect fire | **Ordnance QF 25-pounder** gun-howitzer | 1940–45 | The British field gun of the war. Range tables, gunnery manuals and the forward-observer procedure are well documented. It shares the desert and Normandy settings, and the tanks, with the game we have | Slow and thoughtful: work out the data, set the charge and dials, fire at a target you can't see, correct from the observation post |
| Later options | A 15-inch turret (Jutland 1916); 3-inch mortar | — | Added after the 25-pounder, if wanted | Fire control from a rangefinder and plotting table; short, high indirect fire |

The 25-pounder also fired directly at tanks over open sights, as in the desert (Sidi Rezegh, 1941; **to verify**). That becomes a mission later in its campaign, not the opener.

---

## 2. Shared groundwork (before any new weapon)

Today the app is built around one gun: `app.js` builds the 6-pounder directly, and the drill, sight and ammunition are wired to it. Every new weapon needs the following first.

| Work | What it means |
|---|---|
| **Theatre-first menu** | Ships first, ahead of the restructuring. Choose the theatre (North Africa, Sicily, Normandy), then the gun. Every theatre lists both guns: the 25-pounder shows "coming soon" where it isn't built, and stays locked until one 6-pounder campaign is finished. Tutorial, campaigns and the free range are kept per weapon. |
| **Weapon module** | Each weapon becomes a package with a data file (`data/guns/*.js`, as now), a model builder (`gun/`), a drill step list (the drill machine already reads steps from data), a sight (period reticle or dial), its ammunition and sounds. The app loads one weapon at a time. |
| **Loaded on demand** | Each weapon's code and data download only when chosen, so phones don't carry all of them. The offline cache keeps the weapons already played. |
| **Many shells at once** | The troop's four guns on fire for effect, eight guns in the Alamein barrage, and enemy shells landing round the gun line. Flight, trails, impacts and sound must handle that; the current flow assumes one shell at a time. |
| **Time speed-up** | Flights of 20–40 s (**to verify**) and waits between rounds run fast on their own and slow down for the burst, with a clear on-screen marker. A setting turns it off. Sounds keep their true delays, timed to the slowed-down moment. |
| **Bigger worlds** | Indirect fire works at about 3–12 km (**to verify**). The terrain needs a far region, detailed enough round the target to read through binoculars, plus the map sheet. |
| **Physics additions** | Earth curvature and Coriolis (they matter at 10 km and over). Separate charges. Wind and temperature in height bands from the met message. Time fuzes, later. |
| **Fragments** | Each burst throws fragments with sourced sizes, speeds and spread, and what reaches a target is hit part by part. The costliest new computation, kept on every device with no simpler fallback: a fixed fragment budget per burst, spread over frames, accepting a lower frame rate while a burst is worked out. |
| **Enemy fire** | Incoming shells that walk closer and knock out guns and equipment. Built once, used by the 25-pounder and then by the 6-pounder's missions. |
| **New target families** | Area targets (gun pits, vehicle parks, trenches), bunkers and installations, and moving columns. No crew figures; only mechanical parts count. |

---

## 3. Indirect fire: the 25-pounder

**The position.** One standard period troop layout reused in each theatre with the ground changed: four guns in line on their circular platforms (**to verify** the troop size), the command post behind, the Morris Quads and limbers parked as scenery. The guns are modelled to the 6-pounder's standard: box trail, platform, shield, dial sight and clinometer. No crew figures; the other guns load and recoil on their own.

**The firing data,** by difficulty:
- **Recruit:** bearing, elevation and charge arrive worked out on a typed slip.
- **Gunner:** you are given the range and read the elevation and charge from the range table.
- **Expert:** you measure bearing and range on the map sheet with a protractor, apply the met message, and work out the data yourself.

**The drill.** Each step is short, so the bracket stays the focus.
1. Choose the charge (**to verify** the charges). The first campaign fires HE with a percussion fuze only.
2. Load and ram (separate-loading: shell, then cartridge).
3. Set the bearing on the dial sight: tap and scroll the drum to the number on the slip, and the gun traverses to match.
4. Set the elevation on the range drum the same way.
5. Check the bubble. Each round shifts the gun a little on its platform, so you correct the drift before the next.
6. Fire on the order.

Misfires happen, as now, and barrel heat limits the rate of fire. Ammunition is unlimited; rounds used count only for the stars. The same controls work on phone and desktop.

**The troop.** You lay the ranging gun through the bracket. On "fire for effect" the other guns fire on your data, each with its own small scatter. A gun knocked out by enemy fire stays out for the mission. If your own gun is knocked out, the mission is lost, but the incoming fire is scripted to the mission clock, so it reaches your gun only if you are slow.

**Enemy fire.** Missions set a clock: their battery finds your range, or the advance needs its fire now. Incoming whistles and bursts land round the gun pits, walking closer, with dust and camera shake. The observer's line can be cut.

**Weather.** A period meteor telegram arrives as a slip. On Expert you apply it; on lower levels it is applied for you. Dusk is the darkest it gets; there are no night missions.

**Physics.**
- **High-angle flight.** The point-mass model already handles a high arc.
- **Weather by height.** The met message gives temperature and wind in height bands; we add the banded wind.
- **Charge temperature, curvature and Coriolis.** Charge temperature is already modelled; curvature and Coriolis are the additions.
- **Accuracy check.** Our calculated range table must match the published 25-pounder table once one is in hand. Until then the weapon runs on marked estimates (section 6).

**Cameras.** The same set, plus two new ones. The game moves you to where the next job is (the OP after each round, the gun when it is time to lay), and you can switch yourself at any time.

| Camera | Use |
|---|---|
| Gun view, dial sight | Setting the data and laying |
| Shell | Rides the high arc, with the speed-up if the flight is long |
| Target / impact | The fall of shot |
| **Observer's binoculars (new)** | The target area seen from the observation post (section 3.1) |
| **Map sheet (new)** | A 1940s map with contours, grid squares, pins and chinagraph marks |

### 3.1 The observer's camera

The gun can't see its target, so a new camera shows the target from the observer's position, a concealed observation post (OP) some way off. This is where you watch every shot land.

**Where the OP is**
- A concealed position with a view of the target area. Examples:
  - **North Africa:** a ridge crest or a stone sangar.
  - **Normandy:** a hedge line, a church tower or an upper window.
  - **Sicily:** a farmhouse roof.
- It stands to one side of the line from gun to target, as most real OPs did, so the observer's corrections differ from the gun's directions.
- It sits far enough from the target to be safe from your own shells (**to verify** period minimum distances).
- Each mission places the OP. A short fly-over takes you there from the gun line, showing the ground between gun and target. The OP does not move during the mission.

**What you see and hear**
- The landscape through **binoculars**: a round double field of view, a little vignetting and hand tremor, the OP's edge framing it, and a scale for judging how far a burst lands off target (**to verify** the period markings).
- **The full sound chain at true delays:** the distant thud of your guns, the shell's whistle overhead, then the burst.
- **The burst:** shaped by the ground (sand and dust, earth and turf, rock), leaving a crater that stays for the whole mission, so the ground shows the bracket. Smoke drifts with the wind.
- **A short replay** of the last burst, slowed down, marking where it landed against the target.

**What you do there**
- **Recruit:** each burst is marked, and the correction is worked out and sent for you.
- **Gunner:** you tap the burst in the binocular view; the game reads its offset against the scale and writes the slip in the gun's terms for you to send.
- **Expert:** you tap the burst, and the correction is given along the observer's own line; the command post converts it, as in period practice.
- When the burst is on target, you order fire for effect.
- A small inset map shows the OP, the gun line and the target, with a pin for each round, so you watch the bracket close.

**Dead ground.** A burst the OP can't see is heard, not seen, and reported "unobserved". You can still fire on map data, but get no correction from it. This needs a line-of-sight check from the OP and far terrain with ridges, hedges and buildings.

**What it needs built:** far terrain readable at binocular magnification, the line-of-sight check, and OP models for each theatre (sangar, hedge, tower window).

**Missions.** Each mission states its own goal: knock out the target, deny the ground, screen for so many minutes, register within so many rounds. Short, 3–5 minutes with the speed-up on Recruit and Gunner; Expert missions can run longer for the map work.
- **Registration:** zero the gun on a datum point. The campaign opens with this.
- **Adjust fire:** bracket a target, then fire for effect.
- **Moving targets:** slow movers early on; later, predict a point ahead of a column (a junction, a bridge) and time the shells to arrive with it.
- **Bunkers and installations.**
- **Timed fire:** a fire plan with every round landing on the second.
- **Direct fire against tanks over open sights,** later in the campaign; reuses the existing tanks.
- Later campaigns: smoke screens for advancing troops (smoke shell), airbursts (time fuze), counter-battery (a candidate).

**The first campaign: North Africa 1942.** Five missions unlocking in turn, each with a dated briefing in the period style set in a real action, and no running characters. It reuses the desert scenery and tanks, extended into a far region. The finale is the Alamein opening barrage of 23 October 1942 at dusk: a timed fire plan with your battery of eight guns modelled and the rest shown as flashes along the horizon. Normandy 1944 follows later.

**Tutorial, report, stars and replay.** A guided first run like the 6-pounder's, with tips only and no handbook. One report per mission: the bracket on the map, each round's fall, the damage and the rounds used. Stars for few rounds to bracket and speed of fire. The replay and share link show the decisive round, cutting from the gun to the OP for the landing.

---

## 4. Later option: dreadnought fire control (Jutland 1916)

This would be a 15-inch turret on a *Queen Elizabeth*-class battleship (**to verify** the choice). The play is fire control, not hand drill:
1. Take ranges from the rangefinder.
2. Feed them into a plotting table, the Dreyer table.
3. Fire salvos.
4. Spot the splashes and correct until the salvos straddle the target.

It reuses the physics additions (curvature and Coriolis over 15+ km), the many-shells-at-once work, and the plotting-board camera and bracket from the artillery work.

**Ideas kept from the dropped frigate plan.** The age-of-sail 18-pounder was dropped in December 2026. These parts of it carry over to the dreadnought:
- **A moving platform.** The ship rolls, pitches and heaves, and the ballistics frame (`sim/frames.js`) gains the ship's motion at the moment of firing. Firing on the roll becomes the director layer's job, with a gauge for Recruit.
- **Open sea to the horizon,** with waves as on the Normandy beach but far larger, and ship motion from the sea state. Draw at a lower rate while only waiting, for battery.
- **Scripted manoeuvres.** Each mission scripts how the fleets close and turn; you fight the guns, nobody steers the ship.
- **The salvo as the reward.** The other turrets fire with yours, as the troop does on fire for effect.
- **Enemy ship damage, all of it:** holes and splinters, fires and smoke, turrets and masts knocked out, and the enemy turning away or sinking.
- **Your own ship hit back:** other turrets can be knocked out so the salvo weakens; the turret you serve keeps firing.
- **Mission ideas:** a gunnery duel, a rate-of-fire drill, a long-range straddle, a short single action.
- **Cameras:** a view from the turret, the shell, the impact on the enemy hull, and the bridge watching both ships manoeuvre.

---

## 5. Order of work

Each phase ends with a live build you try on the iPhone, iPad and desktop, as now.

| Phase | Content | Why in this order |
|---|---|---|
| A1 | **Theatre-first menu,** with the 25-pounder shown as "coming soon" | Decided to ship first; small and visible |
| A2 | Weapon module and on-demand loading. The 6-pounder moves onto the new structure with no change in behaviour | Everything else depends on it |
| B1 | **25-pounder gun and drill:** model, troop position, dials, lay drift, charges, firing data by difficulty, range table, curvature and Coriolis | The gun must work on its own first |
| B2 | **Observer:** far terrain, OP, binoculars, fly-over, tapping the burst, line of sight, map sheet, automatic camera moves, speed-up | The heart of indirect fire: the bracket closing in |
| B3 | **Effect:** ground-shaped bursts, lasting craters, fragments, many shells at once, fire for effect with the troop | Makes the shooting pay off |
| B4 | **Enemy fire, tutorial and campaign:** incoming shells and losses, met message, five North Africa missions, the Alamein barrage | Turns it into a game; unlocks after a 6-pounder campaign |
| C | **Enemy fire for the 6-pounder:** time pressure and damage to the position, reusing B4 | Decided for the existing game too |
| D | Options: dreadnought fire control, mortar | Built on A–B; the dreadnought brings the sea, the rolling platform and ship damage |

Scale: B is a project of about the same size as the 6-pounder work so far.

**Open points.** Every **(to verify)** figure above, notably the troop size, charges, flight times and binocular markings. The search for a period 25-pounder range table starts first thing in B1.

---

## 6. Decided (interview, December 2026)

| Question | Decision | What it means for the build |
|---|---|---|
| The payoff of indirect fire | **The bracket closing in** | The observer's view and the map pins are the heart of it. Each correction must visibly move the next burst, and the report shows the bracket shot by shot |
| Crew work or puzzle | **An even mix** | You set the data and lay the gun for every shot (dial sight, range drum, bubble), but each step is short, so the bracket stays the focus |
| Which family matters most | **All equally** | The order of work follows technical sense: groundwork, then the 25-pounder. Later options follow |
| 25-pounder role | **Your gun leads the troop** | The same idea: you lay one gun, the ranging gun, through the bracket. On "fire for effect" the troop's other guns (3–4 in all; **to verify** the period troop size) fire on your data. Each gun has its own small scatter |
| Slow or awkward history | **True, with speed-up** | Real timings and real odds. The player can speed up or skip the waits: flight time and waits between rounds |
| People | **No crew modelled** | No crew figures anywhere: not at your gun or the troop's guns, not in vehicles, not at the observation post. Guns load and recoil on their own |
| How the weapons connect | **Separate, then mixed** | Each weapon has its own tutorial and campaign first. Mixed theatre campaigns unlock once you have learnt several weapons, for example North Africa 1942 with the 6-pounder and the 25-pounder |
| Roster | **British only** | The 25-pounder (and the Royal Navy, if the dreadnought follows); one viewpoint and the period paperwork style throughout |
| The observer | **Played, by difficulty** | You judge each burst from the observation post and send the correction. Recruit: worked out and sent for you. Gunner: you tap the burst and the correction is written for you. Expert: you give it along the observer's own line |
| Anti-aircraft | **Dropped** | No Bofors and no heavy AA; no aircraft targets |
| Sea and weather (kept for the dreadnought) | **Varied by mission** | Calm to rough seas and changing wind. A heavier sea means more roll, so the timing is harder; spray and rain in some missions |
| The 25-pounder's map | **A period map sheet** | The look of a 1940s military map: contours, grid squares and references, pins and chinagraph marks, in the paperwork style |
| 25-pounder targets | **A wide variety** | Static and moving vehicles; smoke screens for advancing troops; bunkers and installations. Counter-battery against enemy guns stays a candidate mission type |
| Moving targets for indirect fire | **Both kinds** | Slow movers early in a campaign, so ordinary bracketing works; later, predict a point ahead of a column (a junction, a bridge) and time the shells to arrive with it |
| Return fire | **A clock and damage** | Enemy action sets time limits (their battery finds your range; the advance needs its smoke now). Their shells can also do damage |
| What can be damaged | **Guns and equipment** | 25-pounder: guns of the troop knocked out, leaving fewer for fire for effect; the observer's line cut. Crew are not modelled |
| Night | **Dusk only** | Low light and evening haze; no full night missions, so no star shell |
| Free range | **Same as now** | For each weapon: choose ammunition, conditions and targets, fire, and study the results |
| Delivering the groundwork | **Menu first** | The theatre-first menu ships early, with the 25-pounder shown as "coming soon"; the restructuring follows behind it |
| Mission length | **3–5 minutes** | Short, phone-sized missions. With true timings this relies on the speed-up: a bracket of several shells with 20–40 s flights must not mean waiting |
| Missions per first campaign | **5, as now** | Five missions each, unlocking in turn |
| The 25-pounder's first campaign | **North Africa 1942** | Desert ranges and ridges, reusing the desert scenery and tanks, ending with the Alamein opening at dusk |
| How the speed-up works | **Automatic, with control** | Waits with nothing to do run fast on their own and slow down for the moment that matters (the burst, the enemy coming into range). A setting turns this off to play every second in real time |
| The rest of the troop | **Seen and firing** | The other 25-pounders stand beside yours in their pits, they load and recoil on their own with no crews shown, and they fire with you on fire for effect |
| 25-pounder ammunition (first campaign) | **HE only** | High explosive with a percussion fuze. Smoke shell and smoke-screen missions come in a later campaign |
| Stars | **Few rounds to bracket; speed of fire** | Rounds used before fire for effect, and a quick rate of fire |
| Orders and corrections | **Typed slips** | Fire orders and the observer's corrections arrive as typed slips in the paperwork style; no spoken voice |
| Tutorials | **Like the 6-pounder** | A guided first run for each weapon with tips at each step, done once and repeatable from the menu |
| The report | **One per shoot or action** | A single report at the end: the bracket drawn on the map, each round's fall, the damage done and the rounds used |
| Replays and share links | **The best moment** | The replay shows the decisive round, from gun to impact: the hit or the fire for effect |
| Battery | **Quality first** | As in the original plan: quality comes first even if phones drop frames, and Battery saver is the fallback. Still-frame refinement and drawing only when needed stay in use |
| Period failures | **Misfires; heat and wear** | Misfires, as now. Barrel heat limits the rate of fire. No burst guns and no loading errors |
| Getting to the observation post | **A fly-over** | A short camera flight from the gun line over the ground to the OP, which shows the geography between gun and target |
| Research before release | **Playable on estimates** | A weapon can go live with marked estimates and be tightened to sources as research arrives. This relaxes `PLAN.md` principle 5 for the new weapons only: estimates stay marked (src EST, conf E), and the range-table check is added once a period table is in hand |
| In-game reference | **Tips only** | The tutorial and mission briefings; no separate handbook |
| Back to the 6-pounder | **Enemy fire back** | 6-pounder missions also get time pressure and damage to your position from enemy fire (guns and equipment, not crew) |
| Naval | **Frigate dropped** | The age-of-sail 18-pounder is no longer planned; the work is indirect fire. Its decisions that fit a dreadnought (rolling platform, open sea, scripted manoeuvres, ship damage, your own guns knocked out) are kept in section 4 |
| Who works out the firing data | **You, by difficulty** | Recruit: bearing, elevation and charge arrive worked out on a slip. Gunner: you read the elevation from the range table for a given range. Expert: you measure bearing and range on the map sheet with a protractor and work out the data yourself |
| The 25-pounder's first mission | **Straight to indirect** | The campaign opens with a registration shoot on a datum point. Direct fire against tanks comes later in the campaign |
| Moving between gun and OP | **Automatic, with override** | After each round you are taken to the OP to watch the fall of shot, and back to the gun when it is time to lay. You can switch yourself at any time |
| Enemy fire at the gun line | **Shells land nearby** | Incoming whistles and bursts around the gun pits, walking closer; dust and camera shake. Hits damage guns and equipment |
| How a shoot is won | **Mission-specific** | Each mission states its own goal, for example knock out the target, deny the ground, screen for so many minutes, or register within so many rounds |
| Laying the dial sight on a phone | **Set the dials directly** | Tap and scroll the bearing and range drums to the numbers on the slip; the gun traverses and elevates to match. No handwheel dragging |
| Campaign story | **A loose period frame** | Each mission has a dated briefing in the period style, set in a real action (for example Alamein), with no running characters |
| The 25-pounder burst | **New, plus airbursts** | A new burst shaped by the ground: sand and dust in the desert, earth and turf in Normandy, rock in Sicily, leaving a crater. When time fuzes come, a black puff in the air with dust kicked up below |
| Damage from near misses | **Fragments simulated** | Each burst throws fragments with sourced sizes, speeds and spread; what they reach on a target is hit part by part. Costly to compute, so it must be budgeted for phones |
| Craters and scorch marks | **Whole mission** | Every crater stays until the mission ends, so the ground shows the whole bracket alongside the map pins |
| Tractor and limber | **Scenery only** | The Morris Quad and its limber stand parked behind the gun pits, modelled to the same standard, but take no part in play |
| Lay disturbed by firing | **Yes, a small drift** | Each round shifts the gun a little on its platform. The bubble and dial show it, and you correct before the next round |
| The campaign's finale | **The Alamein barrage** | The fifth mission is the opening barrage of 23 October 1942: a timed fire plan, every round landing on the second |
| Guns seen in the barrage | **Your battery modelled** | Eight guns modelled around you, firing; the rest of the barrage shown as flashes along the horizon and a continuous roar |
| Giving the correction at the OP | **Tap where it landed** | On Gunner and Expert you tap the burst in the binocular view; the game reads its offset against the binocular scale and writes the slip for you to send |
| Ammunition on 25-pounder missions | **Unlimited** | Rounds used affect only the stars |
| Targets in dead ground | **Sound and map only** | A burst the OP can't see is reported "unobserved". You can still fire on map data, but get no correction from it |
| Weather | **A met message slip** | A period meteor telegram arrives as a slip. On Expert you apply it to the firing data yourself; on lower levels it is applied for you |
| The main menu with several guns | **Theatre first** | Choose the theatre (North Africa, Sicily, Normandy), then the gun. This sits naturally with the mixed theatre campaigns that come later |
| Theatres the 25-pounder hasn't reached | **Always show the guns** | Every theatre lists both guns; where the 25-pounder isn't built yet it is shown as "coming soon" |
| Sound at the OP | **The full chain, true delays** | The distant gun thud arrives seconds after firing, then the shell's whistle overhead, then the burst, each at its true sound delay. When the speed-up is running, the sounds are timed to the slowed-down moment of the burst, not compressed |
| Desktop controls | **Same as the phone** | Click and scroll the dials, click the burst at the OP; one control scheme on every device |
| Unlocking the 25-pounder | **After a 6-pounder campaign** | Finishing one 6-pounder campaign unlocks the 25-pounder, so new players learn the basics first. Its own tutorial then opens its campaign |
| The gun position | **A standard troop layout** | One period troop layout (guns in line, command post behind, the Quads parked) reused in each theatre, with the ground changed |
| Guns knocked out by enemy fire | **Out for the mission** | A damaged gun stays out until the mission ends; the troop fires for effect with fewer guns |
| Your own gun knocked out | **Mission lost** | Losing the ranging gun ends the mission |
| Losing your own gun by luck | **Scripted to the clock** | Incoming fire follows the mission timer and reaches your gun only if you are slow; other guns can be hit along the way |
| If fragments are slow on phones | **Fragments everywhere** | No simpler fallback: every device simulates fragments, accepting a lower frame rate while a burst is worked out |
| Expert and mission length | **Expert can run longer** | 3–5 minutes stays the target for Recruit and Gunner; Expert missions may take longer for the map work |
| Finding the range table | **Start of B1** | Search the archives first thing in the gun phase; build on estimates meanwhile and add the accuracy check when the table is found |
