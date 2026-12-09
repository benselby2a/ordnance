# Phase 4 try-out: armour plates

Live page: https://benselby2a.github.io/ordnance/ (check the build number top right; tap it if it says a newer build is out)

## What to try
1. **Target tab.** Choose a layout (One, Slopes, Ladder), Soft or Face-hard, then set range (yards), thickness (mm) and slope (degrees). A plate stands on a level pad in the range.
2. **Fire at it.** The Hit view shows the plate close up with a hole, dent or skid mark. The range numbers give the plate verdict (defeated, perforated, ricochet, shattered), speed at the plate, the limit speed, speed through and the angle to the normal.
3. **Section drawing.** A small cross-section of the plate and the shot's path appears after a hit.
4. **Slope.** At 30 degrees the same plate needs more speed (about 73 mm of plate holds what 89 mm holds at 0 degrees, a fit to the research).
5. **Ricochet.** Above about 65 degrees (AP) or 70 degrees (APCBC) the shot glances off.
6. **Ammo tab.** Choose AP, APCBC or **APDS** here. (The 1942/1944 gun date is to be chosen outside the game on a menu built later; for now the 1944 set, so APDS is on offer.) APDS: a lighter shot (1.42 kg) at 1,151 m/s. Fire it and three sabot petals fly off past the muzzle. It goes through much thicker plate at close range.
7. **Impact sound.** A soft thud arrives after the shot lands, delayed by distance (speed of sound 343 m/s).

## What to judge
- Does the plate verdict feel believable? Are the hit marks readable on a phone?
- Is the section drawing useful or clutter?
- Is the drill bar by FIRE (only the relevant buttons: Open breech, Load, Unload, Recock, Fire) clear? Is the Ammo tab where you expect it?

## What is NOT real yet
- **Estimates (E):** de Marre constants are fitted to one table (S7, five ranges at 0 degrees); slope exponent 1.4 fitted to one value (74 mm at 30 degrees). No British trial tables were found. Ricochet angles 65/70 degrees are guesses. Shatter factor 1.25 is a guess.
- **APDS:** muzzle velocity from the research; the core size and mass (30.5 mm, 0.45 kg) and strength scale are estimates, fitted to S7's L/50 table at 100 m. Sabot petals are visual only.
- **Panzer III plates** arrive in Phase 5 (thicknesses only, no slopes found).
- **The gun report** sound is local to the gun; there is no distant-gun sound yet.

## Checks that passed
`npm test` (new APDS test), `node tools/check.cjs` (armour-shot included), `node tools/shots.cjs` (app-small baseline refreshed for the date chips). The phase-end code review has not been run.

## Decisions for you
- Failure odds from Phase 3 are still open. Approve Phase 3 and 4 when ready.
