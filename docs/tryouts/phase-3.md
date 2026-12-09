# Phase 3 try-out: firing for real

Live page: https://benselby2a.github.io/ordnance/ (check the build number top right; tap it if it says a newer build is out)

## What to try
1. **Fire.** (The shot report opens as a short pop up when the shell lands: range, time, drift, plate verdict, area hit, effect and tank. More shows the rest; close it with Close or Escape.) You get a flash, a puff of smoke, blast dust ahead of the gun, a short camera shake, a procedural bang with an echo, and (on a phone that allows it) a buzz. In the Weather tab set a **tail wind** and the smoke drifts downrange; a **head wind** blows it back over you.
2. **Ears.** After a shot (Gunner and Expert levels) sound goes dull for a moment and a faint whistle follows. Recruit has none of it. The View tab has a Sound on/off button.
3. **Recoil.** The gun now goes back by the physics: about 29.75 in on level ground, further when the barrel is raised, then runs out in about 0.8 s. The numbers come from the recoil model (`core/recoil.js`), not a fixed slide.
4. **The gun report** (under the range numbers): muzzle velocity, peak pressure, time in the barrel, recoil length, barrel heat and rounds fired.
5. **Powder temperature.** Set the Weather temperature to -20 or 40 and fire: muzzle velocity and range change (about 1 m/s per degree). Fire quickly several times: the barrel heats and the charge in the warm chamber shoots a little faster.
6. **Levels** (Weather tab): Recruit (nothing fails, hints on), Gunner (data-sheet odds), Expert (three times the failures, no hint line).
7. **Shell camera** (View tab): choose Shell, then fire, and ride behind the round.
8. **Gun materials:** worn paint with grime and chips, brushed steel.

## What to judge
- Do the bang, flash and smoke feel right for a 57 mm gun? Too much or too little? Is the shake too strong?
- Is the recoil believable? Is the report clear?
- Is the ear muffling a good effect or annoying (it can be turned off with Sound or Recruit)?

## What is NOT real yet
- **Estimates (confidence E):** recoiling mass, gas factor, buffer and spring values (the two buffer coefficients are fitted so the recoil length and run-out time come out right), the cordite gas constants, heat per shot, wear rate. The British powder grade, pressure in tons per square inch and barrel life were not found; US M1 values (2.25 lb charge, 100 cu in chamber, 46,000 psi) stand in.
- **Muzzle brake:** the British Mk IV had one; this gun is the Mk II without (owner's decision).
- **APCBC:** the model gives 822 m/s from the same charge, the data say 792, so the data value stays and the model only applies temperature and wear changes.
- **Not built:** screen-space ambient occlusion and smoothing of moving parts (the engine's existing sharpening only helps still scenes; moving parts look grainy), and a real loading-error beyond the short push already in the drill. The impact (shell landing) has no sound yet.
- Sound is a simple synthesis, not a recording.

## Checks that passed
`npm test` (new tests for interior ballistics, recoil, realism levels and the report), `node tools/check.cjs`, `node tools/shots.cjs`. I did not run the phase-end code review; ask for it if you want one before Phase 4.

## Decisions for you
- **Decided by the owner: Mk II, no muzzle brake** (the build already is). Mk IV can be added later as a variant.
- Keep the failure odds as they are, or tune them?


## Shot report changes
The popup now opens 2 seconds after the shell stops, and shows the section image (for armour hits) even in the short view. View tab: Shot report on/off (kept between visits). The drill buttons are greyed out while the gun is moving. Those options now live in the Settings dialog (cog, top left), with realism level, units and Change gun date.

## Drill sounds
Opening and closing the breech, loading, ramming, unloading and recocking make sounds, built by modal synthesis (audio/modal.js, audio/foley.js): each part (breech block, catch, cartridge case, round) rings at several fixed inharmonic pitches that die away at their own rates; a harder strike (a quicker action) is louder and brighter; a fired case drops out and bounces on the ground; sliding metal chatters; every sound goes through a small synthetic room; each action varies slightly in pitch, level and timing.
All the fundamentals and decay times are estimates. Settings (cog) has a link to the Sound lab (audio/lab.html): a button per sound and sliders for pitch, decay, brightness, room, variation and level. Move the sliders until it sounds right and tell me the values it shows.
