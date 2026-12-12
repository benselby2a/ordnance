# Campaigns: revised plan (three campaigns, few vehicle types)

This replaces parts B to H of `campaigns-plan.md`. Part A (performance) is unchanged and is being done separately.

Decisions made so far:
- **Three campaigns:** North Africa 1942–43, Sicily 1943, Normandy 1944.
- **At most two tank types per campaign:** one already built or reused, one new. Variety comes from range, weather, light, terrain, movement and ammunition, not from new models.
- **Five missions per campaign.** Each unlocks the next; a campaign opens when 3 of 5 are done in the one before.
- **One Mk II gun model.** The round list changes by year (AP and APCBC 1942, HE 1943, APDS 1944).

---

## 1. Vehicle roster

| Campaign | Tank types | New to build | Non-tank targets (already in the game) |
|---|---|---|---|
| North Africa | Panzer III (built), Italian M13/40 | **M13/40** | Halftrack, truck |
| Sicily | Panzer III, Panzer IV | **Panzer IV** | Halftrack, truck, stone walls, sandbag emplacements |
| Normandy | Panzer IV, Panther | **Panther** | Halftrack, truck, brick and sandbag bunkers |

Three new models in total. Panzer IV reuses most of the Panzer III builder (bigger turret, long 75 mm). The Panther is the one large job (sloped front, thick plate, the data gate for armour sources). The M13/40 is a medium job (thin riveted plates).

Historical liberty to accept: Tigers fought in all three theatres, but dropping them keeps the roster small. The Panther stands in as the "hard front" tank in Normandy. If you want a Tiger later, it is an add-on, not a rework.

## 2. Difficulty ladder (same in each campaign)

| Slot | New skill | How variety is made with only two tank types |
|---|---|---|
| 1 | Basics in context | Stationary target, short range, clear. |
| 2 | Range and wind | Longer range, crosswind, haze. |
| 3 | Moving targets | Lead, shorter window. Speed and direction vary per mission. |
| 4 | Choosing ammunition | A target that needs a particular round (see table below). |
| 5 | Everything at once | Mixed targets, weather or poor light, limited shots. |

## 3. Missions

### Campaign 1: North Africa 1942–43 (Mk II, AP and APCBC)
Scenery: desert, rocky ground, wadis. Existing desert range with sand variants and heat haze.

| # | Mission | Setting | Targets | Conditions | Teaches |
|---|---|---|---|---|---|
| 1 | First Contact | Gazala, May 1942 | M13/40 (stationary) | 300–500 yd, clear | Laying and the drill against thin armour |
| 2 | Knightsbridge | Gazala, June 1942 | Panzer III, column | 600–800 yd, crosswind, shimmer | Range and wind |
| 3 | Snipe | Kidney Ridge, Oct 1942 | Panzer III and M13/40 advancing | 200–500 yd, dusk glare | Closing targets, lead |
| 4 | Medenine | March 1943 | Panzer III plus halftracks | 500–900 yd, ground haze | AP against APCBC, side shots |
| 5 | Mareth | March–April 1943 | Panzer IIIs (thicker armour variants), M13/40 | 400–1,100 yd, sandstorm, limited shots | Everything |

Note: the 1943 Panzer III variants (up-armoured) give the "harder front" case without a new model.

### Campaign 2: Sicily 1943 (Mk II, HE introduced)
Scenery: terraced hills, stone walls, olive groves, farmhouses, golden-hour light. New scenery set (see 5).

| # | Mission | Setting | Targets | Conditions | Teaches |
|---|---|---|---|---|---|
| 1 | Ponte Grande | 9–10 July | Halftracks and trucks | 150–400 yd, dawn | Short range, first HE round on soft targets |
| 2 | Gela plain | 10–11 July | Panzer III, Panzer IV | 500–900 yd, hazy, walls in the line of sight | Range and wind with obstacles |
| 3 | Primosole Bridge | 14–16 July | Panzer IV crossing, halftracks | 300–700 yd, crossing movement | Lead on a moving target |
| 4 | Catania plain | late July | Walls and emplacements (HE), Panzer IV (AP) | 200–600 yd | Choosing HE or AP for each target |
| 5 | Centuripe ridge | 1–3 Aug | Panzer IV, Panzer III, emplacements | 300–1,000 yd, uphill, dusk, limited shots | Everything |

### Campaign 3: Normandy 1944 (Mk II, APDS introduced)
Scenery: bocage hedgerows, sunken lanes, stone village, rain and mist. New scenery set (see 5).

| # | Mission | Setting | Targets | Conditions | Teaches |
|---|---|---|---|---|---|
| 1 | Beach exit | D-Day, Sword | Bunkers (HE), Panzer IV | 150–500 yd, dawn | HE on bunkers, AP on a tank |
| 2 | Villers-Bocage | 13 June | Panzer IV, side and rear shots in a street | 100–400 yd | Side and rear shots |
| 3 | Hedgerow | late June | Panzer IV hidden in hedges | 100–350 yd, mist | Spotting a hidden target, limited line of fire |
| 4 | Hill 112 | July | Panther on high ground | 600–1,000 yd, rain | APDS against the Panther's front |
| 5 | Falaise | August | Panther, Panzer IV, trucks, halftracks | 300–1,100 yd, moving, sunset | Everything: priority targets, mixed ammunition |

## 4. Systems to build

1. **Campaign data** (`data/campaigns.js`): campaign, gun year, ordered missions, each with a scenario reference, briefing, objective, ammunition list, weather and star rule.
2. **Menus:** a Campaign entry on the start menu, a campaign screen (three campaigns, progress, locks), a mission list with stars, and a debrief at the end of a mission. Practice, Challenges and Tutorial stay as they are.
3. **Progress:** stars per mission stored in localStorage and included in the backup and export. Unlock rules as above.
4. **What's new card:** shown when a campaign starts, listing the gun changes (HE in Sicily, APDS in Normandy), a NEW badge in the ammunition menu until the round is fired, and one coach step in the first mission that needs it.
5. **Success rules:** destroy N vehicles, a named target, a shot limit, and a required round (a target that cannot be beaten with the wrong ammunition).

## 5. Scenery (small, reusing the existing range)

- **Sicily:** terraced ground, stone walls (reskin of the brick wall), olive trees (reuse palm builder with new crown), farmhouse block, warmer light.
- **Normandy:** hedgerow rows as breakable bushes, sunken lane, stone building, bunker (extend the brick and sandbag structures), rain and mist, overcast light.

## 6. Delivery order

Each step is pushed and tested separately.

1. **Campaign framework** with the existing Panzer III and a placeholder mission list: data, menus, progress, unlocks, tests.
2. **Campaign 1:** M13/40 model and data, the five missions, What's new for 1942.
3. **Campaign 2:** Panzer IV, Sicily scenery, HE emphasis, five missions.
4. **Campaign 3:** Panther, Normandy scenery and weather, bunker, APDS emphasis, five missions.
5. Rolling polish: screenshots, tests, balancing the star rules.

Size: framework is one session. Campaign 1 is one to two sessions (one model). Campaign 2 is one to two (one model, new scenery). Campaign 3 is two to three (the Panther plus the biggest scenery and weather work).

## 7. Still open, with my defaults

1. **Difficulty:** campaigns use your existing difficulty level (the player chooses). Missions set conditions only. Default: yes.
2. **Second gun:** the campaign data is written without a hard link to the 6-pounder so a 17-pounder or other gun could be added later, but I do not build it now. Default: yes.
3. **Names and years:** keep the historical mission names above, or use shorter generic names? Default: historical.
4. **Optional later campaign:** Burma is out for now. Tell me if you want to reserve a slot.
5. **Performance:** continues in parallel. Battery stays the priority; the remaining items are the worker for the shot simulation, caching the height field and textures, and baking the sky.
