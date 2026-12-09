# Phase 5 try-out: a Panzer III to shoot at

Live page: https://benselby2a.github.io/ordnance/ (check the build number top right)

## What to try
1. **Target tab, then Panzer III.** A Panzer III stands at the range you set (default 100 yd). Pick the model (the letters are the Ausf. marks, each shown with its front armour), **Tank turn** (0 = nose on, 90 = side on, 180 = rear) and **Turret** (0 = forward, 90 = to the tank's right). The turret's plates, gun and crew turn together, so a turned turret changes what a shot hits inside.
2. **Fire at it** (use the Sight view). The card shows the plate verdict plus **Area hit**, **Effect** and **Tank** (its state).
3. **Damage follows the physics.** A shot that gets through carries on inside for a distance set by its leftover speed and throws a fan of fragments. Crew, gun, ammunition, engine and fuel are boxes inside; what they intercept decides the effect (crew killed, gun disabled, engine or transmission disabled, fuel fire, ammunition explodes). A track hit immobilises the tank without needing to get through the hull.
4. **Fire.** A fuel fire or an ammunition explosion puts smoke and flame on the tank.
5. **Compare versions.** Ausf. E has 30 mm all round; H adds a face-hardened 30 mm on the front and rear; J has 50 mm on the front; L adds a spaced 20 mm. Try the 6-pounder against each at 500 yd, head-on and side-on.
6. **Hit view** shows the hole in the plate.
7. **Follow** (View tab): switch it on, and when you fire the camera rides behind the shell, then returns to the view you had. (The old permanent Shell view is gone.)

## What to judge
- Does the tank look like a Panzer III from the sight and the crew view? What is most wrong?
- Does the damage story feel believable?
- Anything missing you most want next (hatches, stowage, turret turned, a real cut-through hole)?

## What is NOT real yet
- **Estimates (E):** all slopes, plate sizes, hull and turret dimensions, and where the crew, ammunition, engine and fuel sit. Thicknesses are from a tertiary source and a 1945 handbook (confidence C); Panzer Tracts and the Tank Museum were not reachable. A spaced or bolt-on layer is treated as one plate of the summed thickness.
- The crew, ammunition and fuel chances (how likely a fragment kills or ignites) are my numbers.
- The tank is made of boxes and cylinders, with fenders, tool boxes, a stowage bin, a hatch and spare tracks added; no weathering.
- Holes are marks painted on the plate, not cuts through it.
- Not yet: a damage drawing of the inside (the section drawing shows the plate only), weathering, and a true cut-through hole. These go to the Phase 8 polish list.
- The phase-end code review has not been run for Phases 3 to 5; ask if you want it before Phase 6.

## Checks that passed
`npm test` (new tank tests), `node tools/check.cjs` (new panzer-shot), `node tools/shots.cjs`.
