# Making the sounds better: research and plan (December 2026)

**Built (December 2026).** All eight steps of the plan, in `audio/shots.js` (report, echoes, arrivals), `audio/ambience.js` (wind, rain, sea, engines) and `audio/blast.js` (the mixer). `tools/checks/audio.cjs` holds the gun as the loudest sound (`MIX=1` prints the levels). Decided: silent mode stays silent (audio session "ambient"), no recordings. The Saver quality setting has no background sounds.

The measurements below are of the sounds as they were before that work, rendered offline in Chromium.
The papers' sites are blocked from the build machine, so paper figures come from search extracts, not a full reading.

## What was measured

Loudness is an approximate K-weighted level over the loudest 0.4 s. "Phone" applies an assumed small-speaker roll-off (18 dB per octave below 400 Hz), not a measured iPhone.

| Sound | Peak | Loudness | Phone |
|---|---|---|---|
| Gun fires (Gunner, ears muffled) | 0.62 | -19.7 | -27.9 |
| Gun fires (Recruit) | 0.58 | -18.7 | -23.4 |
| Gun fires, limiter bypassed | 2.28 | -11.2 | -14.3 |
| Breech closes | 0.86 | -18.3 | -21.1 |
| Breech opens | 0.82 | -17.0 | -17.9 |
| Loading | 0.68 | -20.2 | -22.1 |
| Armour hit, from the gun | 0.44 | -24.1 | -34.8 |
| Ground hit | 0.34 | -26.6 | -40.4 |
| High-explosive burst | 0.56 | -19.5 | -24.4 |

1. **The gun is not the loudest thing in the game.** Opening the breech is 2.7 dB louder than firing, and 10 dB louder through the phone model. The limiter takes 7.5 dB off the shot.
2. **Most of the energy is too low for a phone.** 89% of the shot and 98% of a ground hit is below 150 Hz.
3. **Everything is mono.** Left and right are identical in all 16 sounds.
4. **Shots barely differ.** Three in a row are within 1.2 dB in every octave band.
5. **The front is soft.** The shot takes about 5 ms to reach its peak; a real blast front is close to instant.
6. **It is cheap.** 5 s of the shot renders in about 0.07 s on the build machine, so there is room for more.

## What the sources say

- A muzzle blast is a near-instant pressure jump, a short decay and a negative phase (a Friedlander wave). Small arms last under 3 ms; artillery is longer, with much of its energy at about 30-50 Hz.
- It is about 15 dB louder in front of a gun than behind it (reported range 11-18 dB).
- Over 1 km air absorption takes about 1 dB at 30 Hz, 2.5 dB at 1 kHz and 18 dB at 10 kHz.
- A supersonic shell makes a separate N-shaped crack, which arrives before the muzzle blast downrange.
- Recordings are the blast convolved with its surroundings: much of the character is reflections and tail.
- Pure ringing-mode impact sounds lack "crispness" at the attack; a short contact noise restores it.
- Phone speakers fall away below roughly 400 Hz to 1 kHz. Harmonics of a bass note make the ear hear the missing note.
- DICE's HDR mixing: loudness at the listener decides what is heard, so a big sound pushes small ones out.
- Browser compressors add automatic make-up gain, so quiet sounds are raised as loud ones are held down.
- Listening tests: synthesized gunshots matched recordings in 4 of 7 cases; synthesized thunder was never mistaken for real.
- iPhones mute web audio on the silent switch unless the page sets `navigator.audioSession.type = 'playback'`, which also stops other apps' music.

## Plan, best value first

1. **Mix.** A loudness target per sound, with the shot loudest; drill sounds down about 8 dB; the shot briefly ducks everything else; a gentler limiter. Add a test on the levels.
2. **Phone bass.** Harmonics at 150-600 Hz for the shot, bursts and hits, checked through the phone model.
3. **New report.** Computed sample by sample like the breech sounds: instant front, negative phase, ground reflection a few ms later, roar, then tail. Six takes, never the same twice running.
4. **Place.** Different tails: open desert, Sicilian valley, Normandy hedgerows and buildings.
5. **Stereo.** Left-right position from the camera, wide tails, level and dullness by distance. Plain panning; the headphone 3D mode costs more.
6. **Point of view.** Louder and sharper ahead of the muzzle, duller behind; from the target, crack first and then the gun.
7. **Impacts.** Contact noise at the front of armour hits, by plate thickness and result; softer earth, sand and masonry. Still no popping, and no clanking heard from the gun.
8. **Life.** Quiet wind, rain, sea and distant guns, and vehicle engines that stop when hit.

## Decisions for the player

- Sound through the iPhone's silent switch: yes stops music playing in other apps.
- Recordings: stay fully synthesized, using a real recording only as a reference to match. A Freesound clip titled "6 Pdr gun", recorded at Tankfest, exists; its licence is unconfirmed.

## Sources

- https://exponent.montana.edu/rmaher/publications/maher_ieeesafe_0407_109-113.pdf (muzzle blast, N-wave)
- https://www.denix.osd.mil/dodnoise/denix-files/sites/99/2024/01/blast_noise.pdf (low frequencies, absorption)
- https://apps.dtic.mil/sti/tr/pdf/ADA245565.pdf (front-to-rear level)
- https://research.cs.cornell.edu/Sound/impact/PrecomputedAccelerationNoise2012.pdf (impact attack)
- https://blog.audiokinetic.com/en/loudness-and-frequency-response-on-popular-smart-phones/ (phone speakers)
- https://www.slideshare.net/slideshow/adaptive-mixing-in-frostbite/3128152 (HDR mixing)
- https://lists.w3.org/Archives/Public/public-audio/2014JulSep/0008.html (compressor make-up gain)
- http://eecs.qmul.ac.uk/~josh/documents/2016/mengual%20moffat%20reiss%20-%202016.pdf (gunshot listening test)
- https://arxiv.org/html/2204.08026v1.pdf (thunder listening test)
- https://blog.lans.cloud/ios-silent-switch-web-audio (silent switch)
- https://freesound.org/people/EpicAxeGuy/sounds/702455/ (6-pounder recording)
