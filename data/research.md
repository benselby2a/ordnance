# Research worksheet

This is the **evidence worksheet**: where researched values are gathered, each with its source, an exact quote and a confidence grade. It is not what the code reads.

- **The code reads `data/*.js`** (one source of truth). When a value is chosen, it is written there with its source ID, and `tools/datasheet.mjs` generates `docs/datasheet.md` from those files.
- **The source list is `data/sources.js`** (IDs S1–S6 and later ones). The loader fails on an ID not in that file.
- **Every value needs an evidence line** in the log below: source ID, locator (page, table or URL), the exact quote, and the date retrieved. A value without a quote is not `found`.

**Confidence:**
- **A:** primary source (handbook, range table, trial report).
- **B:** reputable secondary source (published compilation, museum).
- **C:** derived or calculated from A or B.
- **E:** estimate, to be replaced.

**Status:** `todo`, `found`, `checked` (two sources agree), `conflict` (sources disagree; see the notes).

---

## Source list

| ID | Source | Type | Where to find it |
|---|---|---|---|
| S1 | Handbook for the Ordnance, QF 6-pr 7 cwt (all marks) | Primary | The National Archives / Royal Artillery collections |
| S2 | Range table for the QF 6-pr 7 cwt | Primary | The National Archives (WO) |
| S3 | Bird & Livingston, *WWII Ballistics: Armor and Gunnery* | Secondary | Published |
| S4 | I. V. Hogg, *British and American Artillery of World War Two* | Secondary | Published |
| S5 | Panzer III armour data by version | Secondary | Tank Museum, Jentz & Doyle *Panzer Tracts* |
| S6 | Text of Ammunition Pamphlets / Ammunition Notes for 6-pr rounds | Primary | The National Archives |
| S7 | Wikipedia, Ordnance QF 6-pounder, wikitext (tertiary). Cites Foss, Jane's Pocket Book of Towed Artillery p.17; Bird & Livingston pp.60, 62 (penetration table); Hogg, Allied Artillery of WWII (1998); an RA pamphlet | Tertiary | https://en.wikipedia.org/w/index.php?title=Ordnance_QF_6-pounder&action=raw |
| S8 | Wikipedia Talk:Ordnance QF 6-pounder, user post citing Hunnicutt (not reliable) | Tertiary | https://en.wikipedia.com/wiki/Talk:Ordnance_QF_6-pounder |
| S11 | Wikipedia, Panzer III, wikitext (tertiary), citing Caruthers 2013 | Tertiary | https://en.wikipedia.org/w/index.php?title=Panzer_III&action=raw |
| S12 | US War Department TM 30-410, Handbook on the British Army (30 Sep 1942) | Secondary (period US intelligence handbook) | https://archive.org/stream/TM30-410HandbookOnTheBritishArmy1942/TM30-410HandbookOnTheBritishArmy1942_djvu.txt (para b. 6-pounder, with fig. 71) |
| S9 | canadiansoldiers.com, 6-pounder Anti-Tank Gun page (data from Illustrated Encyclopedia of 20th Century Weapons and Warfare, 1978, p.1117; Henry, Osprey, p.41) | Secondary | https://canadiansoldiers.com/weapons/ordnance/6pounder.htm |
| S10 | wwiitanks.co.uk, Ordnance Q.F. 6pdr 7cwt MKIV-V gun data (flight times and penetration are the site's own calculation from calibre, mass and MV) | Tertiary / calculated | https://wwiitanks.co.uk/FORM-Gun_Data.php?I=376 |
| S13 | US War Department FM 23-75, 57-mm Gun, M1 (1944), field manual with crew drill, immediate action and sight reticles. US copy of the British gun: a different source, not British data | Secondary (period US training manual) | https://archive.org/stream/FM23-75_1944/FM23-75_1944_djvu.txt (also item fm-23-75-57mm-gun-m-1-1944) |
| S14 | Office, Chief of Ordnance, Catalog of Standard Ordnance Items, Volume 2 (1944): 57 mm Antitank Gun M1 on Carriage M1A3 (15 Jan 1944, pp. 157-158) and Direct-Sighting Telescopes and Mounts for Antitank Guns (1 Aug 1944, pp. 286, 286A). US copy of the British gun | Secondary (period US ordnance catalogue) | https://archive.org/stream/CatalogOfStandardOrdnanceItemsVolume2/Catalog%20of%20Standard%20Ordnance%20Items%2C%20Volume%202_djvu.txt |
| S15 | Office, Chief of Ordnance, Research and Development Division, Antitank Artillery (S. L. Stahr, ed.), chapter 57-mm Antitank Guns: British 2.244-inch Antitank Gun (6 Pounder), Ml Carriage Series, 57-mm Carriage M2 (war history, c.1945) | Secondary (US ordnance history, formerly confidential) | https://archive.org/stream/AntitankArtileryDevelopment/Antitank%20artilery%20development_djvu.txt |
| S16 | US War Department, Antitank Weapons (July 1944; archive file named 'Antitank Weapon June 1944'), page 57 MM GUN M1 ON CARRIAGE M1A3 | Secondary (period US training handout) | https://archive.org/stream/AntitankWeaponJune1944/Antitank%20Weapon%20June%201944_djvu.txt |

---

## Gun: Ordnance, QF 6-pr 7 cwt

| Item | Value | Units | Mark | Source | Confidence | Status | Notes |
|---|---|---|---|---|---|---|---|
| Calibre | 57 | mm | all | S7 | C | found | Single tertiary source; confirm with S1/S4 |
| Barrel length | 43 | calibres | Mk II | S7 | C | conflict | S7 infobox 43 cal (8 ft 4 in, 2.54 m). S8 (citing Hunnicutt) gives bore 42.9 cal / 96.2 in / 2443 mm and overall 45 cal / 100.95 in / 2564 mm. Probably bore vs overall, but unresolved; check S3/S4 |
| Barrel length | 50 | calibres | Mk IV | S7 | C | conflict | S7 infobox 50 cal (9 ft 3 in, 2.82 m). S8 gives bore 50 cal / 112.2 in, overall 52.1 cal. Muzzle brake |
| Rifling: grooves, twist, profile | twist: right-hand, 1 turn in 30 calibres (US M1 gun, S14); groove count, depth, profile not found | | US M1 (L/50) | S14; S15 | B (US copy, not British) | found, partial | S15 says US drawings kept the British rifling 'as closely as possible', so not identical by claim. British twist not found (S1 not online) |
| Chamber volume | 100 cu in (1639 cm³, derived) | cm³ | US M1 | S14 | B (US copy) | found | Catalogue figure; British figure not found |
| Shot travel in bore | 96 in (2438 mm, derived) | mm | US M1 (L/50) | S14 | B (US copy) | found | Catalogue 'Travel of projectile in bore'. Equals S8 Mk II 'bore length 96.2 in' by coincidence of figure only: S14 gun is L/50 (bore 50 cals). Unresolved how the two measures relate |
| Recoiling mass | not found; recoil mechanism with slipper 373 lb (169 kg, derived); gun 755 lb (342 kg) | kg | US M1 | S14 | B (US copy) | partial | 373 lb is the recoil mechanism with slipper (sleigh), not the whole recoiling mass. Whole recoiling mass (barrel + breech + sleigh + parts) not given |
| Recoil length (normal / max) | normal 29 3/4 in (756 mm), max 31 1/2 in (800 mm) | mm | US M1 carriage M1A3 | S14 | B (US copy); C for the OCR reading | found | OCR text reads '293,4 ins.' and '31 l /z ins.'; reading as 29 3/4 and 31 1/2 is mine, check against the page image. Tolerance -1 in, +1/2 in on normal. Hydrospring system. British figure not found |
| Muzzle brake efficiency | | % | Mk IV | | | todo | |
| Elevation range | −5 to +15 | deg | | S7; S14; S16 | C (S7); B (S14, S16, US copy) | checked | Three sources agree (S14, S16 are the US M1 on carriage M1A3) |
| Traverse | 90 (45 right, 45 left; free traverse by shoulder piece on US M1A2/M1A3) | deg total | | S7; S14; S16 | C; B | checked | Gear traverse existed on the first US M1 carriage, replaced by free traverse (S14, S15). British Mk II carriage traverse mechanism not found |
| Handwheel turns per degree (elevation / traverse) | not found | | | | | not found | Elevation by one handwheel on the left (US drill S13); traverse by shoulder piece (free traverse), so no traverse handwheel on the US M1A2/M1A3. Elevating gear type: rack and worm (S15 table, carriage M2). Gear ratio not stated. See Search notes (Lane R2) |
| Weight in action | 1145 (field gun total); 350 (gun with breech); Mk IV/M1 2679 lb | kg | Mk II; Mk IV | S7 | C | found | Mk II figures cited to Juno Beach Centre; S9 gives weight in action 3521 lb (1597 kg) for the same gun: unresolved difference, see log |
| Track width, wheel size, trail length | track (c/l to c/l of wheels) 57.7 in (1466 mm); width over hub caps 75 in (1905 mm); tyres 8.00-16; trail spread 90 deg; length muzzle to lunette 200 1/2 in (5093 mm); height travelling 50 in (1270 mm); lunette height 22 in (559 mm); carriage weight without gun 1,945 lb (882 kg) | mm | US carriage M1A3 | S14; S15 | B (US copy) | found, partial | Trail length alone, wheel outside diameter, shield size and thickness, trunnion height: not found. British Mk II/Mk III carriage figures not found |
| Shield dimensions and thickness | not found | mm | | S15 | | not found | S15 only says the side shields were retained on the M2 carriage and that 'their value was purely psychological'. Shield apron exists (S13: 'raises the apron'). No sizes |
| Breech mechanism: block travel, lever arc | semi-automatic vertical sliding (drop-type) block; opens by hand lever or by the semi-automatic gear on recoil; closes automatically when the round's rim trips the extractors; block travel and lever arc not found | mm / deg | US M1 | S13; S14 | B (US copy) | found, partial | Closing: lever (breechblock actuating lever) raised to latched position when closing by hand (S13 note). Catalogue: 'Vertical sliding wedge' (S14) |
| Firing mechanism type and position | not found (breech: vertical sliding block; recoil: hydro-pneumatic; sight No.22c). US M1: trip lever under the cradle, gunner's right hand; firing pin cocked and fired by a striker (firing) case assembly with safety catch (SAFE/FIRE) | | | S7; S13 | C; B (US copy) | found, partial | S13 para 41b: gunner's right hand grasps the trip lever underneath the cradle; to fire, pull to the rear and release. British firing lever position not found |
| Sighting telescope model, magnification, field of view | US copy: Telescope M18, 1x, 10 deg 52 min; Telescope M69C, 3x, 10 deg 27 min (exit pupil 0.6 in, eye distance 4.384 in). British No. 22c / No. 33 / No. 39 not found | | US M1 | S14; S13 | B (US copy) | found, partial | Table columns are scrambled by OCR; assignment of 3x/10 deg 27 min to M69C and 1x/10 deg 52 min to M18 follows the page text (S14 says the M18 is a '1-power fixed-focus instrument'). Different instruments from the British ones |
| Graticule pattern (range and lead marks) | US M18: horizontal and vertical crosslines; lead scale on the horizontal line, six 8.9 mil (30 minute) units, three each side; four vertical lines above intersect it; range changes up to 400 yd by interpolating on the vertical lines. US M69C: small cross at top = 0 yd; vertical lines each 200 yd; spaces 200 yd; bottom of lowest vertical line = 3,400 yd; horizontal lead bars 5 mil long, 5 mil apart; 'one lead' = 5 mil. British pattern not found | | US M1 | S13 | B (US copy) | found, partial | See log. Range quadrant on the telescope mount (M24A1) graduated 100-yd units from 1,300 to 2,500 yd; settings 300/500/700/900/1,100/1,300 yd |
| Rate of fire (practical) | 15 (S7); 30 approx (S14); 20-30 (S16) | rds/min | | S7; S14; S16 | C; B | conflict | S7 cites Foss p.17. US figures are for the US M1; not chosen |
| Barrel life | | EFC | | | | todo | Wear |
| Misfire / hangfire drill and wait times | US drill: No. 2 recocks, No. 1 fires again; if it still fails No. 2 ejects the round and examines the primer; immediate action must eject the round within 45 s of the original attempt to fire | s | US M1 | S13 | B (US copy) | found, partial | British wait times not found; no hangfire wait given in S13 beyond the 45 s |

## Ammunition

Fill in one row for each round and each barrel mark.

| Round | Introduced | Total mass | Projectile mass | Projectile length and shape | Cap / ballistic cap | Filling | Propellant type and mass | MV (Mk II) | MV (Mk IV) | Peak pressure | Tracer burn time | Source | Confidence | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AP shot (Shot, AP, Mks 1 to 7) | not found | not found | 2.86 kg (S7, S10); 6 lb (S9, rounded); M70 US 2.85 kg (S7) | not found | No | — | cordite or NH, mass not found (S7) | L/43: 853 m/s (S7, S10); S9 2693 fps = 820.8 m/s, barrel not stated | L/50: 892 m/s (S7); S10 lists 853 m/s for the L/50 gun | not found | not found | S7, S9, S10 | B | conflict |
| APC (Shot, APC, Mk 8T, from Sept 1942) | Sept 1942 (S7) | not found | 2.86 kg (S7) | not found | Yes | — | not found | 846 m/s (S7) | 884 m/s (S7) | not found | not found | S7 | C | found |
| APCBC (Shot, APCBC, Mk 9T, from Jan 1943) | Jan 1943 (S7) | not found | 3.23 kg (S7); 7 lb (S9) | not found | Yes / Yes | — | not found | 792 m/s (S7) | 831 m/s (S7); S9 2775 fps = 845.8 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| APCR (Shot, APCR, Mk 1T, from Oct 1943) | Oct 1943 (S7) | not found | 1.90 kg (S7); 4 lb (S9) | not found | n/a | — | not found | blank in S7 | 1082 m/s (S7); S9 3528 fps = 1075.3 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| APDS (Shot, APDS, Mk 1T, from Mar 1944) | Mar 1944 (S7) | not found | 1.42 kg (S7); 3.2 lb (S9) | not found | n/a | — | not found | 1151 m/s (S7) | 1219 m/s (S7); S9 4050 fps = 1234.4 m/s, barrel not stated | not found | not found | S7, S9 | B | conflict |
| HE (Shell, HE, Mk 10T) | not found | not found | approx. 3 kg (S7, S10); 6 lb (S9) | not found | n/a | about 0.45 kg explosive (S10, calculated site) | not found | blank in S7 | 820 m/s (S7, S10); S9 2700 fps = 823 m/s | not found | not found | S7, S9, S10 | B | found |

**US M70 round (S14, S15, S16), different source, US copy of the gun:** complete round 12.56 lb (5.70 kg), projectile 6.28 lb (2.85 kg), powder charge about 2.25 lb (1.02 kg), peak pressure 46,000 lb/sq in (317 MPa) limit, fixed ammunition. S15 shows the specified pressure moved: originally 46,000 (M70 at 2,800 ft/s), British proposal 50,000 at 3,000 ft/s, then 44,000 at 2,950 ft/s rated maximum, with proof rounds to 51,400. Projectile length and shape: not found. British peak pressure: not found. See the log.

**APDS extras:** sabot mass, core mass and diameter, separation distance and time, how the petals break up.

## Range table extract (for validation)

| Round | Range (yd) | Elevation (mils or min) | Time of flight (s) | Remaining velocity (ft/s) | Drift | Source |
|---|---|---|---|---|---|---|
| | 500 | | | | | |
| | 1,000 | | | | | |
| | 1,500 | | | | | |
| | 2,000 | | | | | |

Range table S2 not found online. Best published figures, S10 (site's own calculation, not a firing table, confidence E): AP shot, flight times in seconds at 100/200/400/800/1200/1600/2000/2400 m: 0.12, 0.24, 0.49, 1.03, 1.61, 2.24, 2.91, 3.62. HE: 0.12, 0.25, 0.51, 1.08, 1.69, 2.36, 3.07, 3.82. No elevation or remaining velocity found. Status: todo (no real table figures).

**Corrections:** for charge temperature, air temperature and pressure, and wind (from the table's correction columns).

## Penetration data (for validation)

| Round | Barrel | Range (yd) | Plate angle | Plate type | Penetration (mm) | Criterion (e.g. W.O., 50%) | Source |
|---|---|---|---|---|---|---|---|
| AP | L/50 | 100 m | 0° (vertical armour) | not stated | 135 | not stated | S7 (citing S3 pp.60, 62) |
| AP | L/50 | 500 m | 0° | not stated | 112 | not stated | S7 (citing S3) |
| AP | L/50 | 1000 m | 0° | not stated | 89 | not stated | S7 (citing S3) |
| AP | L/50 | 1500 m | 0° | not stated | 70 | not stated | S7 (citing S3) |
| AP | L/50 | 2000 m | 0° | not stated | 55 | not stated | S7 (citing S3) |
| APCBC | L/50 | 100/500/1000/1500/2000 m | 0° | not stated | 115/103/90/78/68 | not stated | S7 (citing S3) |
| APDS | probably L/50 | 100/500/1000/1500/2000 m | 0° | not stated | 177/160/140/123/108 | not stated | S7 (citing S3) |
| AP | not stated | 1000 m | 30° | homogenous | 74 | not stated | S9 |
| APCBC | not stated | 1000 m | 30° | homogenous | 88 | not stated | S9 |
| APCR | not stated | 1000 m | 30° | homogenous | 90 | not stated | S9 |
| APDS | not stated | 1000 m | 30° | homogenous | 146 | not stated | S9 |
| AP | L/50 | 100/200/400/800/1200/1600/2000/2400 m | 30° | n/a | 95/92/85/74/64/56/48/42 | calculated by site | S10 (E) |
| AP | L/50 | same ranges | 0° | n/a | 110/106/99/86/75/65/56/49 | calculated by site | S10 (E) |
| AP | not stated | 500 yd | 30° | | 81 (Mark 3 gun), 83 (Mark 5) | tank gun | S7 citing Chamberlain & Ellis p.203 |

Conflict: AP at 1000 m, S7 (0°) 89 mm, S10 (0°, 800 m 86) and S9 (30°) 74 mm; angles differ, so not directly comparable. Status: found, conflict between sources unresolved.

## Panzer III armour (targets)

Fill in one table for each version used (for 1942: Ausf. G, H, J, L).

| Area | Base plate (mm) | Added plate (mm) | Angle from vertical | Type (homogeneous / face-hardened) | Hardness (BHN) | Source | Status |
|---|---|---|---|---|---|---|---|
| Hull front upper | | | | | | | todo |
| Hull front lower | | | | | | | todo |
| Superstructure front | | | | | | | todo |
| Turret front / mantlet | | | | | | | todo |
| Hull side | | | | | | | todo |
| Superstructure side | | | | | | | todo |
| Turret side | | | | | | | todo |
| Rear | | | | | | | todo |
| Roof / belly | | | | | | | todo |

Findings so far (S11, Wikipedia Panzer III wikitext, citing Caruthers (2013) pp.58-59; tertiary, confidence C). Thicknesses only; angles, hardness and per-area detail not found.

| Version | Front (hull/turret) | Notes | Status |
|---|---|---|---|
| Ausf. G | 30 mm front, sides, rear (Ausf. D to G) | late G: extra armour on gun mantlet | found, partial |
| Ausf. H | 30 mm + second 30 mm layer of face-hardened steel on front and rear hull | | found, partial |
| Ausf. J | solid 50 mm plate on front and rear | Hull and turret front 50 mm | found, partial |
| Ausf. L | additional layer of offset 20 mm homogeneous steel plate on front hull and turret (also J1, M) | base thickness per S11 J: 50 mm | found, partial |
| All | Ausf. A-C: 15 mm all sides, 10 mm top, 5 mm bottom | | found |

Side, rear, roof, angles, BHN, type per area, internal layout: not found (only Wikipedia fetched; Panzer Tracts and Tank Museum not found online).

**Internal layout:** positions of the engine, fuel tanks, ammunition stowage, gun and radio, plus overall dimensions.

## Materials (structures)

| Material | Density | Strength | Penetration model and constants | Source | Status |
|---|---|---|---|---|---|
| Desert sand / earth | | | | | todo |
| Sandbags | | | | | todo |
| Brick masonry | | | | | todo |
| Reinforced concrete | | | | | todo |
| Truck body steel | | | | | todo |

---

## Evidence log

One line per value. Quote the source exactly; don't paraphrase.

| Item | Source | Locator (page / table / URL) | Exact quote | Retrieved |
|---|---|---|---|---|
| Calibre | S7 | search-tool excerpt of Wikipedia article | a British 57 mm gun, serving during the Second World War as a primary anti-tank gun of both the British and United States Army | 2026-12-08 |
| Barrel length Mk II | S7 | infobox | Mk II, III: 8 ft 4 in (2.54 m) 43 calibres | 2026-12-08 |
| Barrel length Mk IV | S7 | infobox | Mk IV, V and M1: 9 ft 3 in (2.82 m) 50 calibres | 2026-12-08 |
| Barrel length Mk II (conflict) | S8 | Talk page, Hunnicutt post | Mk II barrel: bore length 42.9 cal / 96.2 in / 2443 mm; overall length 45 cal / 100.95 in / 2564 mm. | 2026-12-08 |
| Elevation | S7 | wikitext infobox | \| elevation          = -5° / +15° | 2026-12-08 |
| Traverse | S7 | wikitext infobox | \| traverse           = 90° | 2026-12-08 |
| Rate of fire | S7 | wikitext infobox | \| rate               = 15 rounds/min<ref name=":0">{{Cite book\|title=Jane's pocket book of towed artillery\|last=Foss | 2026-12-08 |
| Weight Mk II | S7 | wikitext infobox | {{convert\|1145\|kg\|lb\|lk=on\|-1}} (field gun total)<br>{{convert\|350\|kg\|lb\|lk=on\|-1}} (gun with breech) | 2026-12-08 |
| Weight Mk IV / M1 | S7 | wikitext infobox | title = Mk IV gun (L/50) / {{convert\|2679\|lb\|kg\|abbr=on}} | 2026-12-08 |
| Weight in action | S9 | ammunition table, Weight in Action column | 3521 | 2026-12-08 |
| Cartridge | S7 | wikitext infobox | \| cartridge          = [[Glossary of British ordnance terms#Fixed QF\|Fixed QF]] 57×441 mmR | 2026-12-08 |
| Breech, recoil, sight | S7 | wikitext infobox | Vertical [[Rifled breech loader#The sliding block\|sliding-block]] ; Hydro-pneumatic ; \| sights             = No.22c | 2026-12-08 |
| Barrel L/43, L/50 | S7 | wikitext History | The first mass production variant, the Mk II, differed from the pre-production Mk I in having a shorter [[Caliber#Caliber as measurement of length\|L/43]] barrel, because of the shortage of suitable lathes. The Mk IV was fitted with an L/50 barrel, with [[muzzle brake]]. | 2026-12-08 |
| Barrel L/43, L/50 | S10 | gun data page, History | The 6pdr Mk II—differed from the pre-production Mk I in having a shorter L/43 barrel, because of shortage of suitable lathes. The subsequent Mk IV was fitted with an L/50 barrel, with muzzle brake. | 2026-12-08 |
| Propellant | S7 | wikitext, Ammunition | Propellant was cordite or NH, the latter being more compact than cordite as cordite had a piece of packing between the propellant and base of the projectile. | 2026-12-08 |
| Dispersion | S7 | wikitext, Performance | The zone of dispersion of the gun was 90% in {{convert\|4\|by\|3\|ft\|abbr=on}} at {{convert\|800\| yd\|abbr=on}}. | 2026-12-08 |
| AP shot mass, MV | S7 | wikitext ammunition table | Shot, AP, Mks 1 to 7 / {{convert\|2.86\|kg\|lboz\|abbr=on \|disp=br()}} / - / {{convert\|853\|m/s\|ft/s\|abbr=on \|disp=br()}} / {{convert\|892\|m/s\|ft/s\|abbr=on \|disp=br()}} (cell order: mass, filling '-', MV L/43 gun 853, MV L/50 gun 892) | 2026-12-08 |
| APC Mk 8T | S7 | wikitext ammunition table | Shot, APC, Mk 8T ... 2.86 ... 846 ... 884 | 2026-12-08 |
| APCBC Mk 9T | S7 | wikitext ammunition table | Shot, APCBC, Mk 9T ... {{convert\|3.23\|kg ... {{convert\|792\|m/s ... {{convert\|831\|m/s | 2026-12-08 |
| APCR Mk 1T | S7 | wikitext ammunition table | Shot, APCR, Mk 1T ... {{convert\|1.90\|kg ... {{convert\|1082\|m/s | 2026-12-08 |
| APDS Mk 1T | S7 | wikitext ammunition table | Shot, APDS, Mk 1T ... {{convert\|1.42\|kg ... {{convert\|1151\|m/s ... {{convert\|1219\|m/s | 2026-12-08 |
| HE Mk 10T | S7 | wikitext ammunition table | Shell, HE, Mk 10T ... approx. {{convert\|3\|kg ... {{convert\|820\|m/s | 2026-12-08 |
| Rounds (S9) | S9 | Ammunition Performance and Data table | AP \| 6 \| 2693 \| 5500 \| 3521 \| 74mm/1000m ; APCBC \| 7 \| 2775 \| 5500 \| 3521 \| 88mm/1000m ; APCR \| 4 \| 3528 ; APDS \| 3.2 \| 4050 ; HE \| 6 \| 2700 | 2026-12-08 |
| S9 note | S9 | same | Note: armour penetration given at 30 degree angle against homogenous plate. | 2026-12-08 |
| AP mass, MV (S10) | S10 | gun data page | Shot, AP, Mks 1 to 7 (AP Armor Piercing) \| 57mm 2.86Kg 853M/Sec | 2026-12-08 |
| HE (S10) | S10 | gun data page | Shell, HE, Mk 10T (HE High Explosive) \| 57mm 3Kg 820M/Sec \| ≈0.45Kg explosive | 2026-12-08 |
| US AP M70 | S7 | wikitext ammunition table | AP Shot M70 ... {{convert\|2.85\|kg ... {{convert\|853\|m/s | 2026-12-08 |
| US APC M86 | S7 | wikitext ammunition table | APC Shell M86 ... {{convert\|3.30\|kg ... [[Dunnite]]<br>{{convert\|34\|g\|oz\|abbr=on}} ... {{convert\|823\|m/s | 2026-12-08 |
| Penetration AP | S7 | wikitext Performance table, caption + row | Estimated armour penetration (versus vertical armour) ... AP<br>(L/50 barrel) ... {{convert\|135\|mm ... {{convert\|112\|mm ... {{convert\|89\|mm ... {{convert\|70\|mm ... {{convert\|55\|mm | 2026-12-08 |
| Penetration APCBC | S7 | same | APCBC<br>(L/50 barrel) ... 115 ... 103 ... 90 ... 78 ... 68 | 2026-12-08 |
| Penetration APDS | S7 | same | APDS ... 177 ... 160 ... 140 ... 123 ... 108 | 2026-12-08 |
| Penetration S9 | S9 | table | AP ... 74mm/1000m ; APCBC ... 88mm/1000m ; APCR ... 90mm/1000m ; APDS ... 146mm/1000m | 2026-12-08 |
| Penetration S10 | S10 | gun data page | Penetration(mm@30°) \| 95 \| 92 \| 85 \| 74 \| 64 \| 56 \| 48 \| 42 ; Penetration(mm@0°) \| 110 \| 106 \| 99 \| 86 \| 75 \| 65 \| 56 \| 49 | 2026-12-08 |
| S10 method | S10 | gun data page | The information we use to calculate the penetration tables, flight times and the hit probability comes from the Gun Calibre, the Shell Mass(Kg) and the muzzle velocity, plus range reductions to allow for gravity and wind resistance. | 2026-12-08 |
| Flight time AP | S10 | gun data page | Flight Time(Secs) \| 0.12 \| 0.24 \| 0.49 \| 1.03 \| 1.61 \| 2.24 \| 2.91 \| 3.62 | 2026-12-08 |
| Tank gun pen | S7 | wikitext | AP in use as a tank gun, penetration was 81&nbsp;mm (for Mark 3 gun) and 83&nbsp;mm (Mark 5) at 500 yards and target at 30°. | 2026-12-08 |
| Panzer III A-C | S11 | Armour section | The Panzer III Ausf. A through C had {{convert\|15\|mm\|in\|2\|abbr=on}} of [[rolled homogeneous armour]] on all sides with {{convert\|10\|mm\|in\|2\|abbr=on}} on the top and {{convert\|5\|mm\|in\|2\|abbr=on}} on the bottom. | 2026-12-08 |
| Panzer III D-J,L | S11 | Armour section | upgraded to {{convert\|30\|mm\|in\|2\|abbr=on}} on the front, sides and rear in the Ausf. D, E, F, and G models, with the H model having a second {{convert\|30\|mm\|in\|2\|abbr=on}} layer of face-hardened steel applied to the front and rear hull. The Ausf. J model had a solid {{convert\|50\|mm\|in\|2\|abbr=on}} plate on the front and rear, while the Ausf. J¹, L, and M models had an additional layer of offset {{convert\|20\|mm\|in\|2\|abbr=on}} homogeneous steel plate on the front hull and turret | 2026-12-08 |
| 6-pdr MV 1942 | S12 | TM 30-410, anti-tank gun section, para b. '6-pounder', fig. 71 | The  6-pounder  anti-tank  gun  (fig.  71),  with  a  muzzle velocity  of  2,700  feet  per  second | 2026-12-08 |
| 6-pdr calibre/carriage | S12 | same | A  57-mm  gun, the  6-pounder  is  normally  mounted  on  a  low  90-degree  split-trail  wheeled  carriage | 2026-12-08 |
| US M1 gun data | S14 | Catalog p.157-158, 57 MM ANTITANK GUN M1, GUN, M1 | Weight of gun.755 lb. / Overall length.117 ins. / Length of bore.50 cals. / Muzzle velocity. 2,700 f./s. / Volume of chamber.100 cu. ins. / Travel of projectile in bore.96 ins. / Maximum powder pressure.46,000 Ib./sq. in. | 2026-12-08 |
| US M1 breech, rate of fire | S14 | same | Breech mechanism.Vertical sliding wedge / Rate of fire (approximate).30 rds./min. | 2026-12-08 |
| US M1 rifling | S14 | same | Rifling.Right-hand; 1 turn in 30 cals. | 2026-12-08 |
| US M1 recoil | S14 | same, RECOIL MECHANISM, Ml | Type.Hydrospring / Weight, with slipper.373 lb. / Normal recoil (-1 in. + l/ 2 in.).293,4 ins. / Maximum recoil.31 l /z ins. (OCR as printed in the scan text; read as 29 3/4 and 31 1/2) | 2026-12-08 |
| US carriage M1A3 | S14 | same, CARRIAGE, Ml A3 | Total weight without gun.1,945 lb. / Height of lunette (limbered position).22 ins. / Length of carriage (muzzle to lunette) . 200y 2 ins. / Width over hub caps.75 ins. / Height (traveling position).50 ins. / Trail spread (maximum) (included angle).90° | 2026-12-08 |
| US carriage angles, track | S14 | same | Elevation (maximum), carriage in firing position.15° / Depression (maximum), carriage in firing position.—5° / Traverse (maximum, right).45° / Traverse (maximum, left).45° / Width of tread (c/I—c/I of wheels).57.7 ins. | 2026-12-08 |
| US M70 round | S14 | same, AMMUNITION | Weight of complete round A.P., M70 .1 2.56 lb. / Weight of projectile (target practice or armor piercing).6.28 lb. / Weight of powder charge (approximate).2.25 lb. / Type of ammunition.Fixed | 2026-12-08 |
| US M70 penetration | S14 | same | Armor penetration—homogeneous plate 20° from normal— 500 yds.3.4 ins. 1,000 yds.2.7 ins. 2,000 yds.1.9 ins. | 2026-12-08 |
| US M1 telescopes, field of view | S14 | p.286, DIRECT-SIGHTING TELESCOPES AND MOUNTS FOR ANTITANK GUNS table (OCR columns scrambled) | M69C / M63 / 3 x / 10° 27' / M33 / Standard / 57 mm Gun Carriages, [M1A3 and M2] ... Ml 8 / M24 or M24A1 / 1 X / 10° 52' / None / Limited Standard | 2026-12-08 |
| US telescope M18 | S14 | p.286A | Telescope, M18, a straight telescope of simple construction, is a 1-power fixed- focus instrument. The reticle pattern consists of a horizontal and a vertical crossline, with a deflection scale along the horizontal line. The deflection scale measures a total deflection of 1 1/4 deg to the right and 1 1/4 to the left, graduated at 1/4 deg intervals. (OCR gives '1J4°' and '1 Y£'; fractions as read) | 2026-12-08 |
| US telescope M69C | S14 | p.286 | The exit pupil has a diameter of 0.6 inch and the eye distance is 4.384 inches. ... a reticle designed according to the standard antitank pattern, and graduated for the 57 mm Gun, Ml, firing the A.P.C. M86 projectile at a muzzle velocity of 2,700 feet per second. | 2026-12-08 |
| US range quadrant | S14 | p.286A, telescope mount M24 | The latter supports the range scale which is graduated and numbered at 0, 300, 500, 700, and 900 yards. Zero is the setting for boresighting. | 2026-12-08 |
| US gun design | S13 | para 2, Description | The 57-mm gun Mi, is a flat trajectory weapon of the field gun type with a semi- automatic drop-type breechblock. It fires a projectile which weighs approximately 6 pounds. The gun is mounted on a carriage of the split-trail type, equipped with pneumatic tires. It is designed for one-man control of aiming, elevating, depressing, traversing and firing. | 2026-12-08 |
| US firing position of gunner | S13 | para 41b(2), Positions of gun squad | No. 1 should be on both knees with the traversing shoulder-piece under his right arm and held to his body in such a manner that by moving his body he can traverse the gun smoothly. His right hand grasps the trip lever underneath the cradle. His left hand is on the elevating hand wheel. | 2026-12-08 |
| US loading drill | S13 | para 41c, To load | No. 3 grasps a round with his left hand about midway on the case. He passes the round to No. 2, placing it against No. 2's chest. No. 2 grasps it with his right hand under the projectile and his left hand at the base. He swings his arms and body toward the breech and carefully inserts the round in the breech opening. He pushes the round into the chamber with his left fist, using a forward and upward motion of his arm. The rim of. the cartridge will trip the ex- tractorsT allowing the breechblock to rise automatical- ly. When the breech is closed, No. 2, making certain he is clear of the path of recoil, calls, "Up" so that No. 1 will know that the gun is ready to fire | 2026-12-08 |
| US firing | S13 | para 41d, To fire the gun | To fire the gun, No. 1 pulls the trip lever to the rear and quickly releases it. In the event of a misfire, "Immediate action" (par. 15) is applied. During combat, No. 2 immediately unloads the misfire and reloads. | 2026-12-08 |
| US immediate action wait | S13 | para 15, Immediate Action (flow chart and note) | No. 2 recocks / No. 1 fires / Gun still fails to fire / No. 2. ejects round and examines primer ... Note. Immediate action must be applied in time to cause the ejected round to leave the chamber not longer than 45 seconds from the original attempt to fire. | 2026-12-08 |
| US breech functioning | S13 | para 7-9, Phases of functioning | Opening the breech. ... Lowering the breechlock. ... Cocking. ... Extraction. ... Compression of the breechlock closing spring. ... Retaining the breechlock in the lower position. ... Releasing the breechblock. ... Raising the breechblock. ... Forcing the round into the chamber. | 2026-12-08 |
| US breech by hand | S13 | para 39 note (placing gun in action) | With the right hand, raise the breechblock actuating lever to the latched position, and the breechblock will rise automatically to its closed position. | 2026-12-08 |
| US firing safety | S13 | para 12 | The piece will not fire unless the breechblock is fully raised | 2026-12-08 |
| US reticle M18 leads | S13 | para 68b, Aiming with leads | A 30-minute or 8.9-mil angular lead has been taken as the unit of measure of leads. To afford the gunner a scale for applying these leads, the telescope reticle is provided with a horizontal line graduated in six 8.9-mil units, three on either side of center. | 2026-12-08 |
| US reticle M18 range | S13 | para 68a(2) | Intersecting the horizontal line on the reticle are four vertical lines. Changing the aiming point on the reticle from the horiozntal line to the top or bottom of the vertical lines will vary the range approximately 400 yards. | 2026-12-08 |
| US reticle M69C range | S13 | para 70a(1) | At the top of the etched portion is a small cross hair which marks the center of the telescope and represents a range of zero yards. Directly below the small cross hair is a series of vertical lines each corresponding in length to a range change of 200 yards. ... The bottom of the lowest vertical line represents a range of 3,400 yards. | 2026-12-08 |
| US reticle M69C leads | S13 | para 70b(1) | A 5-mil angular lead is taken as the unit of measure. With the telescope M69C, "one lead" corresponds to a 5 mil lead. Two leads are 10 mils. Lead markings are etched on the reticle by a series of horizontal lines, 5 mils in length, with a distance of | 2026-12-08 |
| US quadrant settings | S13 | para 68a(1) | When using the M24A1 telescope mount, the 300-yard setting is used for ranges up to 300 yards. Use the 500-yard setting up to 500 yards; the 700-yard setting up to 700 yards; the 900-yard setting up to 900 yards; the 1,100-yard setting up to 1,100 yards; and the 1,300-yard setting up to 1,300 yards. The scale is graduated in 1 00-yard units from 1,300 to 2,500 yards | 2026-12-08 |
| US open sight click | S13 | para 69c | Turning the deflection knob one click is equal to setting a lead of 20 minutes or approximately 6 mils. | 2026-12-08 |
| US pressure history | S15 | 57-mm Antitank Guns, British 2.244-inch Antitank Gun | Projectile, APC, 57-mm, M86 - 2700 ft./sec. - 46,000 lb./sq. in. / Shot, AP, 57-mm, M70 - 2800 ft./sec. - 46,000 lb./sq. in. ... the M70 Shot was to have a velocity of 2,950 feet per second, with a rated maximum pressure of 44,000 pounds per square inch. | 2026-12-08 |
| US proof pressure | S15 | same | In the spring of 1943 proof pressures were run as high as 51,400 pounds per square inch (112$ of the specified 46,000 level) | 2026-12-08 |
| US M70 and M86 mass | S15 | same | the 6.28 lb. AP Shot (M?0) ... The APC Shot M86 was to have a weight of 7.3 pounds loaded and fuzed and a velocity of 2,700 feet per second. | 2026-12-08 |
| US rifling vs British | S15 | same, opening | In preparing the drawings American dimensions, tolerances, threads, and gears were used. But the rifling, steels, and armor plate specifications were to correspond as closely as possible with those of Great Britain. | 2026-12-08 |
| US interchangeability | S15 | same | Ammunition, assembled guns, tipping parts (with change of mating elevating mechanism parts if necessary), complete top carriages, complete bottom carriages, complete trails, shields, on-carriage fire control units, and complete wheels were all interchangeable components. | 2026-12-08 |
| US free traverse | S15 | Ml Carriage Series | Both carriages were modified to provide free traverse instead of gear traverse at a request from the Inspector General's Representative Inspection Board of the United Kingdom and Canada | 2026-12-08 |
| US elevating gear | S15 | Elevating Mechanisms for M2 Carriages, test table | M2 / Rack and worm / 21.5 lb. / 2 3/4 in. ; M2E1 / Screw type / 30.0 lb. ; M2E2 / Rack, pinion worm wheel and worm / 32.5 lb. / 7/16 in. (OCR column order) | 2026-12-08 |
| US tyres, shields | S15 | 57-mm Carriage M2 | (1) Retention of the side shields, though their value was purely psychological ... (9) the 8.00-16 combat tires retained | 2026-12-08 |
| US M1A3 summary | S16 | page 57 MM GUN M1 ON CARRIAGE M1A3, CHARACTERISTICS | Elevation. -5° to +15° / Traverse (free) 90° (45° Rt., 45° Lft.) / Rate of fire. 20-30 rds. per min. / Time to emplace 1 1/2 min. / Weight of Gun and Carriage in traveling position 2,915 lb | 2026-12-08 |
| US M1A3 muzzle velocity | S16 | same | Muzzle velocity Shot, A.P., M70. 2,970 f/s / Projectile, A.P.C., M86 2,700 f/s | 2026-12-08 |
| US M18 field note | S14 | p.286A | This limited standard sighting equipment will continue to be supplied for the 57 mm Gun Carriage, M1A2. This weapon is used chiefly by British troops who prefer the older type of sighting equipment. | 2026-12-08 |

## Drag fit (lead, task 1.L5, provisional)

Fitted one form factor to the S10 flight times (confidence E, not a firing table) for the placeholder AP round (2.85 kg, 57 mm, 853.4 m/s, generic ogive Cd table): form factor 1.252, RMS time-of-flight error 0.9%. Residuals at 400/800/1200/1600/2000/2400 m: -0.40, -1.20, -1.03, -0.83, -0.01, +1.32 %. The trend (negative then positive) means the muzzle velocity and the drag shape do not both match S10; one parameter cannot fix that, and the table cannot support more. Redo with the real range table. Tool: `tools/fit.mjs` (about 15 s). Fire table at 500/1000/1500/2000 yd: elevation 0°04′/0°20′/0°35′/0°50′, flight 0.56/1.16/1.80/2.50 s.

## Search notes (Lane A, 2026-12-08)

- Network opened later: pages were fetched with curl (WebFetch still fails DNS). Fetched: Wikipedia wikitext (S7), canadiansoldiers.com (S9), wwiitanks.co.uk (S10).
- Not found: rifling (grooves, twist, direction), chamber volume, charge mass, peak pressure, projectile length/shape/diameter, tracer burn time, real range table S2 (elevation, remaining velocity), temperature/charge corrections. archive.org advanced search for 6-pr handbook, range table, Bird & Livingston, Hogg returned nothing relevant (only a 13-pr 1909 handbook and unrelated items).
- S7 and S10 and S9 are secondary or tertiary; S10 flight times and penetrations are the site's own calculation, not trial data. S9 pounds figures are rounded.
- 1.A5: only Wikipedia (S11) fetched. Panzer Tracts / Tank Museum not reachable or not found.
- 1.A6 materials: not found. One web search (57 mm penetration of sandbags, brick, concrete) gave only titles; leads: US WWII 'Terminal Ballistic Data' (57-mm APC M86 perforation of concrete pillboxes; scribd copy), uxo.defence.gov.au Projectile6pr57mmRev02.pdf (host blocked: no HTTP response), FM 3-06.11 ch.7 (theblackvault.com). All unread, so no values.
- 1.A7: remaining rows (recoil, carriage geometry, sights, graticule, barrel life, misfire drill): not found.

## Second pass notes (Lane A, 2026-12-08)

- New value: S12 (period US handbook) gives 6-pdr muzzle velocity 2,700 ft/s (822.96 m/s, derived), gun type not stated (probably the early AP shot). Compare S9 AP 2693 fps; S7 AP 853 m/s (L/43), 892 m/s (L/50). Adds to the muzzle velocity conflict; nothing chosen.
- Real range table / firing table for the 6-pr: NOT FOUND ONLINE after: archive.org advancedsearch (about 20 queries: 6-pounder, 6 pdr, range table, handbook, Bird & Livingston, Hogg, Ordnance Board, Panzer Tracts), full text of TM 30-410, Tschappat Text-book of Ordnance and Gunnery, Hayes Elements of Ordnance, Wikipedia (article and talk), canadiansoldiers.com, wwiitanks.co.uk. Bird & Livingston and Hogg are not on archive.org (copyright). We should ask the user for a copy of the range table or a scan.
- Hosts blocked from curl: wiki.warthunder.com, old-wiki.warthunder.com (HTTP 401 on one URL), uxo.defence.gov.au (no response), apps.dtic.mil, scribd.com, theblackvault.com, dn*.ca.archive.org (HTTP 403 on file downloads, so only stream/_djvu.txt pages work). tankmuseum.org answers (HTTP 200) but its search for 6-pounder returned only RSS/paging links; no data read.
- Rifling (grooves, twist, direction, depth), chamber volume, charge mass, peak pressure, shot length/ogive for AP/APCBC: NOT FOUND. One extended web search returned only 1899 handbook material for other guns (unusable).
- 1.A6 materials: NOT FOUND with exact quotes suitable for Poncelet/NDRC constants. Wikipedia concrete/brick/sand pages hold no ballistic constants; Tschappat (c.1917) has no Poncelet constants; FM 5-15 archive page was HTML only.
- 1.A5: no further Panzer III data found (angles, side/rear/roof, BHN, dimensions).

## Search notes (Lane R2, task 2.R, 2026-12-08)

Reachable hosts from curl in this sub-agent: archive.org (metadata, advancedsearch, full-text search API at archive.org/services/search/beta/page_production with service_backend=fts, stream/_djvu.txt pages) and en.wikipedia.org. All other hosts tried gave no connection through the proxy (tankmuseum.org, web.archive.org, commons.wikimedia.org, other language Wikipedias, google, bing, duckduckgo, hathitrust, gutenberg, wikisource, iwm.org.uk, awm.gov.au, scribd, github.com, openlibrary and about 20 others). The British 6-pr handbook, drill and range table are not on archive.org (searched titles 'Handbook for the Ordnance', '6-pr', 'Q.F. 6', 'anti-tank gun drill'; the only British handbook transcriptions found are for the 25-pr and older guns).

What was found came from US period documents for the American 57 mm gun M1, which is the British 6-pounder built to US drawings with 'important components' interchangeable (S15). Record these as US copy data, not British data. Where the US value is used for the British gun, say so in the datasheet.

By priority group:
1. Handwheel turns per degree (elevation, traverse): NOT FOUND. Traverse limits and elevation limits: found (-5 to +15, 45 right/45 left, S14, S16, agree with S7). US gun has free traverse by shoulder piece, so no traverse handwheel; elevating gear is rack and worm (S15). Sight No. 22c / No. 33 / No. 39: NOT FOUND. US telescopes: M18 1x 10 deg 52 min and M69C 3x 10 deg 27 min (S14), graticule patterns described (S13). Searched FM 23-75, Catalog of Standard Ordnance Items, Antitank Artillery, Antitank Weapons, Tactical and Technical Trends 1-20, full-text queries on 'handwheel' with 6-pdr/57-mm.
2. Recoil: normal 29 3/4 in and maximum 31 1/2 in (OCR-read), hydrospring (S14, US). Recoiling mass: NOT FOUND (only recoil mechanism with slipper 373 lb and gun 755 lb).
3. Geometry: track 57.7 in, width over hub caps 75 in, length muzzle to lunette 200 1/2 in, height 50 in, lunette 22 in, trail spread 90 deg, weight without gun 1,945 lb (S14). Wheel diameter (tyre 8.00-16 only, S15), trail length, shield size/thickness, trunnion height: NOT FOUND.
4. Breech: vertical sliding wedge, semi-automatic, trip lever under the cradle (S13, S14). Block travel, lever arc, British firing lever position: NOT FOUND. US loading and firing drill steps recorded verbatim (S13). British drill words not found. Misfire: US 45 s limit only (S13); hangfire wait: NOT FOUND.
5. Rifling: right-hand, 1 turn in 30 calibres (S14, US). Number of grooves, depth, profile: NOT FOUND.
6. Ammunition and pressure: US M70 round 12.56 lb, shot 6.28 lb, charge about 2.25 lb, pressure limit 46,000 lb/sq in; chamber volume 100 cu in; shot travel 96 in (S14, S15). Projectile length and shape: NOT FOUND.

Unread leads (ids exist on archive.org, not fetched or no useful text): TM 9-303 and TM 9-2005 v.5 (the US 57-mm gun technical manuals; no archive.org item found for either), FM 18-21 (page fetch gave HTML only), armouredfirepowe0000gudg (Armoured Firepower, borrow-only), janesarmourartil0000unse (Jane's, borrow-only). An item for TM 9-303 would hold the handwheel gear data.

Conflicts to carry: rate of fire 15 (S7) vs about 30 (S14) vs 20-30 (S16); muzzle velocity of the M70 AP: 2,700 ft/s (S14 gun table), 2,970 ft/s (S16), 2,950 (S15 compromise), 3,000 (S15 British proposal), against 853/892 m/s in S7 (2,799/2,927 ft/s). Nothing chosen. S14 overall barrel length 117 in (2,972 mm) equals 52.1 calibres, the same as the S8 overall figure for the Mk IV: a check on S8, not a choice.

## Phase 3 research (interior ballistics, recoil, blast, wear; Lane R3, 2026-12-09)

Reachable: archive.org and en.wikipedia.org only. Re-read S13, S14, S15, S12 full text (archive.org _djvu.txt) plus full-text search for British EFC, cordite flash and 6-pdr barrel life: nothing British found; the British handbook and range table (S1, S2) are not on archive.org. All values below are US M1 (copy of the 6-pdr) unless marked. Confidence: A best .. E estimate.

| Quantity | Value | Unit | Applies to | Source | Conf | Notes |
|---|---|---|---|---|---|---|
| Propellant type | British: cordite or NH (more compact; cordite had packing between propellant and shot base). US M70: FNH (flashless non-hygroscopic) powder | | 6-pdr; US M70 | S7; S15 (gas deflector section) | C; B (US) | Cordite SC/MD grade not found |
| Charge mass | about 2.25 lb (1.02 kg) | lb | US M70 | S14 | B | Approximate, as printed |
| Complete round / shot mass | 12.56 lb (5.70 kg) / 6.28 lb (2.85 kg) | lb | US M70 | S14 | B | Shot matches S7 |
| Cartridge case dimensions | not found; rimmed brass case, fixed round | | | S7 | - | Gap |
| Chamber volume | 100 cu in (1,639 cm3) | cu in | US M1 | S14 | B | |
| Loading density (derived) | 2.25 lb / 100 cu in = 0.62 g/cm3 | | | S14, derived | C | |
| Peak chamber pressure | 46,000 lb/sq in = 20.5 tons/sq in; British proposal 50,000 psi (22.3 t/sq in) for 3,000 ft/s | | US M1 spec limit | S14, S15 | B | Proof runs to 51,400 psi gave extraction failures above 46,000 (S15). British working pressure in tons/sq in not found |
| Bore diameter / area | 57 mm (2.244 in), area 3.955 sq in (2,551 mm2) | | | S7, S12, derived | C | Calibre area; groove-diameter area slightly larger, not found |
| Rifling | right-hand, 1 turn in 30 calibres (1,710 mm per turn) | | US M1 | S14 | B | Grooves count/depth not found |
| Shot travel in bore | 96 in (2,438 mm) | in | US M1 | S14 | B | Length of bore 50 cal; overall 117 in |
| Expansion ratio (derived) | (100 + 3.955 x 96) / 100 = 4.8 | | | S14, derived | C | |
| Muzzle velocity, AP | 2,700 ft/s (S14 table); spec 2,800 (S15); proposal/held 3,000; 2,799 / 2,927 ft/s L/43 / L/50 (S7) | ft/s | | S7, S14, S15 | B, conflict | Use 2,800 as the brief says; conflict stays recorded |
| Recoil type, lengths | hydrospring; normal 29 3/4 in, max 31 1/2 in | | US M1A3 | S14 | B / C (OCR) | See earlier row; British figures not found |
| Recoiling mass | not found; fallback about 900 lb (410 kg) = gun 755 lb + about 150 lb sleigh parts | lb | | S14, estimate | E | Recoil mechanism with slipper 373 lb is not all recoiling |
| Free recoil (derived) | momentum about 22,300 lb ft/s (shot 16,960 + gas 5,300, gas at 1.75 x muzzle velocity, half charge), velocity about 25 ft/s, energy about 8,600 ft lb; mean brake force over 29.75 in about 3,500 lbf | | | derived from S14 | E | For checking the sim recoil against the buffer length |
| Muzzle brake | US M1: none (brake and deflector trials only, S15 sections on muzzle brakes and gas deflectors). British Mk IV (L/50): single baffle brake | | | S7, S15 | C | Conflicts with the brief's 'no brake' for the Mk IV; fine for Mk II/III |
| Firing weight | gun 755 lb + carriage 1,945 lb = 2,700 lb (1,225 kg) US; the 2,500 lb / 1,112 kg figure was not found in the sources read | lb | US M1A3 | S14, derived | B / unverified | Equipment weight, not clear if it includes ammunition or shield |
| Trail spade behaviour | split trail, 90 deg spread; spade digging, 1.5 hours to emplace in the test report; no quantitative spade slip data | | | S14, S15 | D | Gap |
| Dust and flash | M1A2 test: 13 s between rounds because blast dust obscured the target; view blocked for 6-8 s at 300 yd (23 hits in 33 rounds); muzzle brake judged essential; gunner blinded, soil, light and wind affect it; fix: damp ground, mats | s | US M1 | S15; S13 para 83 and defilade note | B | Quantitative dust radius not found |
| Flash | FNH powder is described as flashless, but the gas deflector (Solothurn type, 5 lb, on the 37 mm M3) had no appreciable effect on flashlessness; the 6-pdr flash was still reported with the dust ('dust and flash') | | | S15 | C | British cordite flash not found |
| Blast on crew | blast on gunner's ears; worse with the shield sloping back at the side (T4E1 vs T5E1 carriage tests, 57 mm class); stronger at low elevation | | | S15 | C | No dB figures anywhere |
| Hearing threshold at muzzle | not found; fallback 150-165 dB peak at the gunner for a 57 mm gun, 140 dB peak is the usual safe-exposure limit | dB | | estimate | E | |
| Barrel life, EFC | not found | EFC | | | - | Gap |
| Velocity droop with wear | not found | | | | - | Gap; NDRC hypervelocity erosion report (archive.org hypervelocitygun01bush) not read, general not 6-pdr |

### Gaps and recommended fallbacks
- Cordite grade and British chamber pressure in tons/sq in: use US 46,000 psi (20.5 t/sq in) confidence B for the US gun; mark E for British.
- Cartridge case dimensions: not found; derive case volume from the 100 cu in chamber, use neck/base diameters only if needed for a drawing (E).
- Whole recoiling mass: use 900 lb (E) and reconcile it with the recoil length 29.75 in via the free-recoil figures above.
- Barrel EFC and velocity droop: no source found; model barrel life as 1 EFC per full round with a configurable limit (suggest 1,000-1,500 EFC, E) and an end-of-life velocity loss of about 5-10% (E); say clearly in the datasheet that these are estimates.
- Hearing dB, flash size and dust radius: use the qualitative US test findings (6-13 s of obscured view, blast worst at low elevation) as the display behaviour; dB values E.
- Unread leads: TM 9-303, British handbook, Hogg 'Allied artillery of World War Two' (alliedartilleryo0000hogg, borrow-only), NDRC erosion volume (DTIC_AD0221585).

## Phase 4 research (armour penetration, ammunition by date, plates, proofing, sabot; Lane R4, 2026-12-09)

Reachable: archive.org and en.wikipedia.org only. Main find: NDRC Div. 2 vol. 1 (S18) full OCR text. OCR is noisy; numbers marked "OCR" should be re-read from the scan before use. Confidence: A best .. E estimate.

| # | Item | Value | Units | Source | Conf. | Notes |
|---|---|---|---|---|---|---|
| 1a | Dimensional form of perforation law | limit energy: (W Vl^2 / (2g)) / (d^3 * sigma) = f(t/d, theta); equivalent: specific limit energy W Vl^2 / d^3 plotted against t/d, one narrow band per angle (NDRC Data Sheet 2C3, homogeneous plate) | | S18 eq. 10 | B | Basis for any model; band data themselves not in the text |
| 1b | Plug (shear) failure | f(t/d) = (t/d)^2 | | S18 | B | Thick-plate, hard plate regime |
| 1c | NPL formula with hardness | limit energy depends on BHN with a broad maximum; optimum BHN grows with t/d and falls with calibre; coefficient form garbled in OCR (54,000 and 747 appear) | | S18 (NPL, 6-pdr AP models, nose 1.4 cal radius, BHN 240-450, t 0.5-2.0 cal) | C | Not usable as a formula without the scan |
| 1d | Scale effect | specific limit energy falls slightly as calibre rises (larger shot, slightly lower limit velocity); a 2x change in calibre changes specific limit energy about 6% for 1-cal plate | | S18 | B | Ignore for a 57 mm model |
| 1e | Two limit definitions | "Navy limit" (US) = British "critical velocity / W/R limit": lowest velocity for complete perforation, zero remaining velocity. "Army limit" (US) = British "ballistic limit": lowest velocity giving a hole that light shows through, projectile removed if needed | | S18 footnote | A | Brief's British 'A/B' and US 'protection limit' wording NOT found; map as: protection limit = Army limit |
| 1f | Ballistic limit definition | velocity at which penetration is at least 50% likely | | S20 | B | Probit scatter: sigma about 23-27 ft/s for .30 AP on 1/2 in BHN 415 plate (DTIC ADA618542) |
| 1g | TM5-855-1 small-calibre limit velocity | V1 = 19.72 * [ 7800 d^3 ((e/d) sec theta)^1.6 / W ]^0.5, V1 ft/s, d and e in inches, W lb; valid for BHN 360-440 homogeneous | | S20 | C | Small calibre only; shows sec^1.6 in thickness, so limit velocity grows as sec^0.8 theta |
| 1h | Jacob de Marre | V = K * d^0.75 * e^0.7 / m^0.5 ... with K about 1,900-2,200 (m kg, d and e in dm) for soft-faced homogeneous plate; thickness exponent 1.4 in energy form; British "de Marre terminal ballistic coefficient" is named as the British Ordnance standard | | S22 (constants), S18 (name only, nomenclature list) | D | Constants unverified; the NDRC text only names it |
| 1i | Thompson | named as the US Navy terminal ballistic coefficient; constants not found | | S18 (name only) | E | Gap |
| 1j | Krupp, BRL | BRL: Killian 1957 BRL MR 1083 compiles 37-155 mm AP perforation by calibres per obliquity, homologous projectiles (not read). Krupp formula constants not found | | S18/ADA035460 refs | E | Gap |
| 1k | Obliquity: penetration | perpendicular depth s_theta / s_0 is below cos(theta) and rises toward cos(theta) as striking velocity rises; no general empirical formula exists | | S18 sec. 7 | A | Table in OCR garbled (values 1.00, 0.96, 0.88, ... 0.47 at eight angles) |
| 1l | Obliquity: line-of-sight rule | LOS thickness = t / cos(theta); sloped plate also deflects, shatters, ricochets | | S21 | B | |
| 1m | Obliquity exponent for AP limit velocity | typical wartime fit: limit thickness or energy scales cos^1.4 theta (and sec^1.4 on thickness); not found as a stated value in S18 | | S22 | D | Use as default; S20 implies sec^0.8 on velocity for small bullets |
| 1n | Ricochet | ricochet limit velocity rises sharply with obliquity; ricochet is a front-face phenomenon; angle for onset depends on velocity, nose, cap; no number given for 6-pdr class | | S18 | A / no value | Critical angle 65-70 deg is not in S18 or S21; use as fallback (D) |
| 1o | Shatter vs obliquity | monobloc steel AP cannot stay intact above about 2,500 ft/s (762 m/s) at angles near 40 deg, even on soft homogeneous plate; shatter and rupture velocities both fall as obliquity rises | | S18 | A | Matters: 6-pdr AP at 853-892 m/s is above this |
| 1p | Cap effect on shatter | cap (27% of core weight) raised shatter velocity from under 2,400 to about 4,100 ft/s at 0-60 deg; at an intermediate velocity monobloc beats capped at small and large angles, capped wins at middle angles (crossover 56 deg in the quoted case) | | S18 | A | Supports APC/APCBC > AP at 30 deg and above |
| 2a | AP shot (Shot AP Mks 1-7) | 2.86 kg; MV 853 m/s (L/43), 892 m/s (L/50) | | S7, S10 | B | See Ammunition table; conflicts remain |
| 2b | APC Mk 8T (Sep 1942) | 2.86 kg; 846 / 884 m/s | | S7 | C | The brief wrote APCBC Mk 8T; S7 lists APC Mk 8T and APCBC Mk 9T (3.23 kg, Jan 1943, 792 / 831 m/s). Keep S7 designations |
| 2c | APDS Mk 1T (Mar 1944) | 1.42 kg (S7), 3.2 lb = 1.45 kg (S9); MV 1,219 m/s (L/50, S7), 1,234 m/s (S9), 1,151 m/s (L/43, S7) | | S7, S9 | B | Brief's 1,175 m/s not found; lies between the L/43 and L/50 figures. S18: model tests used 4,050-4,110 ft/s (1,234-1,253 m/s) for the 37 mm model, 6-pdr 4,160 ft/s (1,268 m/s) in NDRC tests |
| 2d | 6-pdr sabot test velocity | "4,160 fps, the muzzle velocity of the gun" (tungsten carbide sub-projectile, Mark I sabot) | ft/s | S18 | B | Prototype, not necessarily service round |
| 2e | Penetration at 0 deg (Bird & Livingston via S7) | AP 135/112/89/70/55; APCBC 115/103/90/78/68; APDS 177/160/140/123/108 mm at 100/500/1000/1500/2000 m (L/50) | mm | S7 (S3) | C | Already in Penetration data; no 30 deg table in S3 via S7. Yard-based figures not found (convert m to yd) |
| 2f | Penetration at 30 deg, 1000 m, homogeneous | AP 74, APCBC 88, APCR 90, APDS 146 | mm | S9 | C | Odd: APCBC 88 vs 0 deg 90 (little loss at 30 deg, cap effect) |
| 2g | Penetration at 30 deg, 500 yd, tank gun AP | 81 (Mk 3), 83 (Mk 5) | mm | S7 (Chamberlain & Ellis) | C | |
| 2h | British trial tables 100/500/1000/1500 yd at 0 and 30 deg | not found | | | - | Gap |
| 3a | Plate classes (US) | Class A = face-hardened, Class B = homogeneous (test firings against "Class B homogeneous armor") | | S15 | B | 3 in and 4 in Class B plate defeated by a 37 mm tungsten core at 4,400 ft/s, 20 deg, 100 yd |
| 3b | Homogeneous plate BHN | NDRC trials used BHN 250 +/- 20 (soft) for sabot work; .30 AP test plate BHN 415; MIL-12560 classes: Class 1 BHN 260-310 to Class 4 BHN 420-470 | BHN | S18, ADA618542, S21 | B | German wartime homogeneous 28-35 mm plate typically BHN 350-420 (E; not found) |
| 3c | Face-hardened vs homogeneous | face-hardened is better than homogeneous only if the hard face shatters the projectile; a cap often prevents this; by 1945 only heavy naval plate was face-hardened | | S18 | A | Krupp cemented armour: brittle face poorer against glancing impact (S21) |
| 3d | German AP shot steel | Si-Mn-Cr replacement alloy, more brittle, shatters on highly sloped armour | | S21 | C | Applies to German shot, not British |
| 3e | Panzer III Ausf. J / M (1945 US handbook) | front nose plate 50 mm; glacis 25 mm; driver's front 50 + 20 mm spaced; hull sides 30 mm; rear 50 mm; turret front 57 mm; turret sides 10 mm (OCR, likely 30) | mm | S19 | C | Angles not given |
| 3f | Panzer III by mark (S11, Caruthers) | A-C 15 mm; D-G 30 mm all round (E: 30 mm all-round except rear); H: 30 + 30 mm bolt-on on front and rear hull; J: solid 50 mm hull and turret front; L: 50 + 20 mm spaced; M and N as J/L | mm | S11, S19 | C | Panzer Tracts not reachable |
| 3g | Slope angles of Panzer III | not found. Fallback: hull and turret front plates near-vertical (about 9-12 deg from vertical on the glacis, about 21-25 deg on upper nose, E) | deg | | E | See gaps |
| 4a | Proofing layout | NDRC and DTIC give a 1/2 x 30 x 30 in plate for .30 AP; 2 ft square to 3 in thick for explosive tests; velocity by two screens 50 ft apart, the second 2 ft from the plate; no yaw card for plate trials; 2 bracketing shots 25 ft/s apart give the limit to about 17 ft/s probable error | | ADA618542, S18 | B | British proofing standards (plate sizes, ranges for 6-pdr) not found |
| 4b | Range of firing | NDRC 6-pdr and 37 mm trials at 100 yd and muzzle, obliquities 0-60 deg | | S18, S15 | B | |
| 5a | Sabot discard | NDRC: danger of the discarding pieces striking friendly troops; sabot sub-projectile less accurate than composite rigid at the stage of development (1945) | | S18 | A | Qualitative only |
| 5b | Sabot construction | 3-4 petals with a centring band, rear pot with obturator and driving band, pot removed by drag, petals by spin | | S23 | C | Modern large-calibre description |
| 5c | Petal behaviour and drop distances | no published figures found (distance, petal mass, speed) | | | - | Gap |
| 5d | Sub-projectile ballistic behaviour | sub-projectile has a much higher ballistic coefficient (low drag) than a full-calibre APCR, so keeps velocity better; performance fell with range in early non-discarding designs | | S18, S23 | B | |
| 5e | 57 mm sub-projectile | jacketed (not capped) tungsten carbide core; core weight and diameter for the 6-pdr not found (37 mm model: 0.88 lb total, core 0.23 lb) | | S18 | C | |

### Gaps and recommended fallbacks
- de Marre and Thompson constants: not verifiable online. Fallback: de Marre form V = K * d^0.75 * e^0.7 / m^0.5 with K calibrated so the sim reproduces the S3/S7 table at 0 deg (AP 135 mm at 100 m, 89 mm at 1,000 m); mark E. Obliquity: thickness divided by cos^1.4 (theta), D.
- Ricochet: no source number. Fallback: AP ricochet above 65 deg, capped rounds 70 deg, APDS 68 deg (E), plus the NDRC statement that ricochet limit velocity rises sharply with angle.
- 30 deg penetration by British trial at 100/500/1000/1500 yd: not found. Fallback: S9 30 deg at 1,000 m (AP 74, APCBC 88, APDS 146 mm) and the S10 table, scaled with the cos-based model; mark C/E.
- Panzer III slopes, BHN and per-area data for Ausf. E-N: only thickness found (S11, S19). Fallback: use thickness plus vertical for the front, 9-25 deg on the glacis, BHN 350-420, mark E. Possible fix: the borrow-only book archive.org pzkpfwiiiausfton0000gand and Jentz and Doyle Panzer Tracts (not reachable).
- British A/B standards: the brief's wording not found. Use S18's definitions: Navy limit (complete perforation, W/R) and Army limit (protection limit, light through the hole).
- Sabot discard: no petal or distance figures. Fallback: model petals leaving within about 1 m of the muzzle and landing 20-80 m ahead and to the sides (E), as a visual effect only.
- APDS muzzle velocity: brief says 1,175 m/s; sources give 1,151 (L/43) and 1,219-1,234 (L/50). Use per-barrel values from S7 with confidence B.

---

## Phase 6 research (HE shell, fragmentation, soft targets, structures; Lane R6, 2026-12-09)

Reachable: archive.org and en.wikipedia.org only (WebFetch). **One web search (for the British HE shell's filling and fuze) was refused by the search tool's safety filter; I did not retry or rephrase it.** Nothing was fetched on personnel-lethality criteria or blast overpressure against people for that reason; they are listed as gaps for the caller to decide. Confidence: A best .. E estimate.

| # | Item | Value | Units | Source | Conf. | Notes |
|---|---|---|---|---|---|---|
| 1a | British HE shell mass (Shell, HE, Mk 10T) | "approx. 3 kg" | kg | S7 (ammunition table); S10; S9 gives 6 lb | B | Already in the Ammunition table. Not confirmed as filled-and-fuzed mass |
| 1b | HE filling mass | about 0.45 kg (calculated site) | kg | S10 | D | Calculated by the site, no archive source. Compare the US M86 APCBC/HE round, filler "Dunnite", 34 g (S7), a small burster, not comparable |
| 1c | HE filling type | not found (TNT, Amatol or RDX/TNT all plausible) | | | - | Gap. Need Ammunition Notes (S6) |
| 1d | HE fuze | not found. S7 only says the HE round "was produced for use against unarmoured targets" and lists footnote cases "HE Shell Mk I, foil" and "HE Shell Mk IIT, foil" | | S7 | - | Gap |
| 1e | HE muzzle velocity | "820 m/s" (L/50); nothing for L/43. S9: 2700 fps = 823 m/s | m/s | S7, S9 | B | Matches existing table |
| 1f | HE availability | "The HE shell was not available until after the Normandy landings, so UK stocks were procured to cover its absence." | | S7 | C | Matters for date gating |
| 1g | Burst and fragmentation figures for the 6-pdr HE | not found | | | - | Gap |
| 1h | US 57 mm gun M1 AP performance, homogeneous plate 20 deg from normal | 3.4 in at 500 yd, 2.7 in at 1,000 yd, 1.9 in at 2,000 yd; MV 2,700 f/s; Ml gun 755 lb, bore 50 cals | in | S14 (p.158) | B (US copy) | Quote: "Armor penetration-homogeneous plate 20 deg from normal- 500 yds. 3.4 ins. 1,000 yds. 2.7 ins. 2,000 yds. 1.9 ins." Ammunition listed there is AP M70 only, no HE |
| 2a | Gurney velocity, cylinder | V / sqrt(2E) = (M/C + 1/2)^(-1/2) | | S25 (Cooper 1996) | B | M = case mass, C = explosive mass |
| 2b | Gurney velocity, sphere | V / sqrt(2E) = (M/C + 3/5)^(-1/2) | | S25 | B | |
| 2c | Gurney constant sqrt(2E): TNT | 2.44 (density 1.63 g/cm3, detonation 6.86 mm/us) | km/s | S25 | B | Tertiary quoting Cooper |
| 2d | Gurney constant: RDX | 2.83 (1.77 g/cm3, 8.70 mm/us) | km/s | S25 | B | |
| 2e | Gurney constant: Composition B | 2.70 (1.72 g/cm3, 7.92 mm/us) | km/s | S25 | B | |
| 2f | Gurney constant: Amatol | not in S25 | | | - | Gap. Amatol is weaker than TNT per mass; no figure found |
| 2g | Worked example, 6-pdr HE | M = 3.0 - 0.45 = 2.55 kg, C = 0.45 kg, TNT, cylinder: V = 2.44 / sqrt(5.67 + 0.5) = about 0.98 km/s case velocity (about 0.4 higher with RDX: 1.14 km/s) | km/s | S25 formula, S10 filling | C / E | Inputs are D and the shell is thick-walled and nose-heavy, so treat as an upper bound. Not a source value |
| 2h | Mott distribution, lethal-fragment energy criterion, blast scaling (Hopkinson cube-root) and overpressure formulas | not researched (see note above) | | | - | Gap. Hopkinson-Cranz Wikipedia page was a 404 at the URL tried |
| 3a | Sd.Kfz. 251 armour | "6-14.5 mm" overall (infobox); "The front-facing plates were 14.5 mm thick." "the sides were V-shaped 8 mm thick plates, steeply angled." Ausf. A unarmoured variant "5mm mild steel". Weight 7.81 t | mm | S27 | C | Rear, roof, floor not stated. Angles not stated |
| 3b | M3 half-track armour | "6-12 mm (0.25-0.50 in)" overall; gross weight 17,650 lb (M3), 18,425 lb (M3A1) | mm | S27 | C | No per-face breakdown. Other published figures are 12.7 mm (0.5 in) front and 6.4 mm (0.25 in) sides, recalled (E), not found online |
| 3c | Bedford QL (3-ton 4x4) | empty 7,225 lb, loaded 15,400 lb, payload 3 tons; cab and body sheet thickness not stated | | S27 | C (weights), - (sheet) | Gap. Soft-skin: typical sheet-steel cab/body panels about 1-2 mm (E, recalled, no source) |
| 3d | Opel Blitz 3-ton | Wikipedia says only that a 3.6 3-tonne version existed; cab construction and panel thickness not stated | | S27 | - | Gap. Wartime Blitz cab was partly wood-framed in late years (E, recalled) |
| 3e | 57 mm HE vs thin plate or wood/sheet | no penetration figure found; a shell of this class defeats 8 mm plate by a wide margin (AP at 20 deg defeats 2-3 in, 3h above) | | S14 | C (inference) | The 251 front at 14.5 mm is far below AP limit; HE fuze sensitivity (instantaneous vs delay) is the open question |
| 4a | Sandbag dimensions | standard bag 14 x 26 in empty; 200 empty bags about 80 lb; filled 2/3 full: 40-75 lb, space about 5 x 10 x 20 in; about 320 bags per 100 sq ft of revetted face (double row, headers and stretchers) | in | S24 (p.48) | A | Quote: "The standard sandbag measures 14 by 26 inches when empty... Properly filled to 2/3 of full capacity, the bag weighs from 40 to 75 pounds". Wikipedia (S26) gives 14 x 26 to 17 x 32 in |
| 4b | Sand in bags vs AP bullets and bomb fragments | 20 in (508 mm) of sand in bags | in | S26 (1941 War Office pamphlet) | B | "20 in (508 mm) of sand in bags as proof against armour piercing bullets and bomb fragments" |
| 4c | Earth vs small arms | "Two to six feet of earth or a lesser amount of more impervious material will provide protection from small arms." | ft | S24 (para. 8, p.8) | A | |
| 4d | Overhead cover vs fragments | "adding 18 inches of overhead cover which is sufficient to stop most fragments" (para. 9b(1)); "about 12 to 24 inches of overhead cover will normally protect from shell fragments" (para. 20b) | in | S24 | A | |
| 4e | Earth vs 155 mm hit | "Three feet of such cover will survive a direct hit from a 155-mm shell." Layered cover: 2 in camouflage, 1 ft of 6-8 in rock burster layer (two layers), 1 ft untamped earth cushion, laminated roof, under 3 ft total (para. 36-37, Fig. 8) | ft | S24 | A | Burster layer is meant to detonate the shell early |
| 4f | Penetration into earth/sand/concrete/brick for a 57 mm class shot | not found. TM 5-855-1 / UFC 3-340-02 not reachable as a penetration source: DTIC ADP001763 (TM 5-855-1 review) and ADP001753 contain no formula or table, only figure references (fragment-into-concrete Picatinny TR 4903, crater figure 5). UFC 3-340-02 (DTIC ADA243272, manualzilla-id-6021564) is about accidental explosions, not penetration; not read | | S24, DTIC | - | Gap |
| 4g | Petry-form earth penetration (fallback) | x = K * A_p * log10(1 + v^2 / 215,000), x ft, v ft/s, A_p = W / area lb per sq ft; K about 0.0074 for earth (E); sand and concrete constants from memory not trusted | ft | S28 | E | Recalled, unverified. For a 6 lb round at 2,700 ft/s, 2.244 in dia, this gives order 1 m in earth, plausible not verified |
| 4h | Crater from a small HE burst; brick and WWII wall thicknesses | not found | | | - | Gap. S24 and the 1941 pamphlet (S26) are the only structure figures |
| 4i | Other leads on archive.org | fortress-23-german-field-fortifications-1939-1945 (Osprey, borrow-only), FM5-15FieldFortifications (same FM 5-15, 1959), DTIC_ADA055968 Test Results of Earth Penetrators, DTIC_ADA592593 Expeditionary Earth-Filled Protective Barriers | | | - | Not read |

### Gaps and recommended fallbacks
- HE filling, fuze and filled mass: need Ammunition Notes (S6) or a Mk 10T pamphlet. Fallback: 3.0 kg total, 0.45 kg TNT-class filling (D), instantaneous nose fuze, flagged E.
- Fragmentation (Mott, fragment count, lethal energy), blast overpressure: not researched; the search tool refused a query in this area. The caller should decide whether to pursue it. A Gurney velocity (2g) is available.
- Soft-target sheet thickness for Bedford, CMP, Opel Blitz: not found. Fallback 1-2 mm sheet (E).
- Half-track per-face armour: only 14.5 / 8 mm (251) and 6-12 mm (M3).
- Structure penetration: use S24/S26 protective thicknesses for cover and the Petry form (4g, E) pending a real source; brick and concrete constants and crater sizes remain open.
