# Models built in Blender

The gun, the tanks and the vehicles are modelled by scripts, not by hand, so they can be changed and rebuilt: `qf6.py` (6-pounder), `pz3.py` (Panzer III), `pz4.py` (Panzer IV), `panther.py`, `m13.py` (M13/40), `truck.py` (3-ton truck), `halftrack.py`, one of each type, and `pit.py` (the sandbags and ammunition boxes round the gun), all on `kit.py` (shapes, paint, baking). The results in `models/` are the only model files in the game.

1. `uv venv -p 3.13 v && uv pip install --python v/bin/python bpy==5.3.1 pillow` (outside the repo; about 430 MB to download)
2. `v/bin/python tools/models/qf6.py OUT --preview --nobake` renders four views into OUT in about a minute.
3. `v/bin/python tools/models/qf6.py OUT` models, unwraps and bakes (about 10 minutes on 4 cores).
4. `pack.mjs OUT/raw.glb models/qf6.glb` (its header says what to install) and `pack.py OUT models qf6`.
5. For a tank: `pz3.py OUT --half`, `pack.mjs` to `models/pz3.glb`, `pack.py OUT models pz3 half`; the same for the others, and for `pit`.
6. `node tools/stamp.mjs`

- Parts are named after the rig groups in `gun/qf6pdr.js` and drawn in those groups' frames; `gun/qf6-model.js` hangs them there. Dimensions the sim or the tests read stay in the data file.
- One 2048 px set of pictures: colour, normal, and shading/roughness/metal (1024 px). The wheels, trails and handwheels are one mesh each, used twice.
- Tanks and vehicles: `range/tank-model.js` hangs the parts on a target. A part it does not name is a loose fitting, which a hit can fling. The places of wheels, ring and gun are in both the script and `RIGS`: change them together. `link`, `roadWheel` and the other running gear are one mesh each, drawn many times. `?codetank` shows the tanks and vehicles drawn in code.
- Sizes: the Panzer IV and Panther scripts use true metres and scale to the armour plates (1.07 and 1.25); the truck and halftrack are true metres. They were made without reference pictures at hand, so their fittings are from general knowledge. No crew are drawn.
- The M13/40 sits on the Panzer III's plates at 0.9 scale, so its hull and turret are drawn about a sixth lower than the real tank's. No scale drawing of it was to hand.
- The rounds in the ammunition boxes are the game's size (0.47 m, shorter than the real 6-pounder round), so they match the ones loaded and ejected, and the box is sized to them.
- `?codegun` in the address shows the gun, sandbags and boxes drawn in code, which is also the fallback and what Battery saver and Low quality use.
- Shapes come from the wartime drawings and museum photographs of the Mk II on the Mk I carriage; fittings that no picture shows clearly are guesses.
