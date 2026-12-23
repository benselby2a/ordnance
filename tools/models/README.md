# Models built in Blender

The gun is modelled by a script, not by hand, so it can be changed and rebuilt. The results in `models/` are the only model files in the game.

1. `uv venv -p 3.13 v && uv pip install --python v/bin/python bpy==5.3.1 pillow` (outside the repo; about 430 MB to download)
2. `v/bin/python tools/models/qf6.py OUT --preview --nobake` renders four views into OUT in about a minute.
3. `v/bin/python tools/models/qf6.py OUT` models, unwraps and bakes (about 10 minutes on 4 cores).
4. `pack.mjs OUT/raw.glb models/qf6.glb` (its header says what to install) and `pack.py OUT models qf6`.
5. `node tools/stamp.mjs`

- Parts are named after the rig groups in `gun/qf6pdr.js` and drawn in those groups' frames; `gun/qf6-model.js` hangs them there. Dimensions the sim or the tests read stay in the data file.
- One 2048 px set of pictures: colour, normal, and shading/roughness/metal (1024 px). The wheels, trails and handwheels are one mesh each, used twice.
- `?codegun` in the address shows the gun drawn in code, which is also the fallback and what Battery saver and Low quality use.
- Shapes come from the wartime drawings and museum photographs of the Mk II on the Mk I carriage; fittings that no picture shows clearly are guesses.
