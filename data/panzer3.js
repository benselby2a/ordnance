// Tank armour by type and area (task 5.D). One of each type, on purpose: the game does not tell marks apart. The Panzer III's thicknesses are the
// Ausf. J's (S19, 1945 US handbook, confidence C), the Panzer IV's the Ausf. G's, the Panther's the Ausf. G's; everything the sources do not give (roof, floor, sides of some marks, slopes, dimensions, crew and ammunition places)
// is an estimate (E) and says so. Spaced or bolt-on layers are modelled as one plate of the summed thickness (a simplification).
const C = (v, src = 'S11') => ({ v, u: 'mm', src, conf: 'C', note: 'thickness; layers summed' });
const E = (v, note = 'estimate: no source found') => ({ v, u: 'mm', src: 'EST', conf: 'E', note });
const D = (v, note) => ({ v, u: 'deg', src: 'EST', conf: 'E', note });   // a slope angle in degrees from the vertical (loaded as radians)
const SLOPES = (nu, nl, tf) => ({ noseUpper: D(nu, 'deg from vertical'), noseLower: D(nl, 'deg from vertical'), turretFront: D(tf, 'deg from vertical') });
const area = (noseUpper, noseLower, hullSide, hullRear, turretFront, turretSide, turretRear, roof = E(17), floor = E(16), turretRoof = E(10)) =>
  ({ noseUpper, noseLower, hullSide, hullRear, turretFront, turretSide, turretRear, hullRoof: roof, hullFloor: floor, turretRoof });

export default {
  versions: {
    III: { label: 'Panzer III', ...area(C(50, 'S19'), C(50, 'S19'), C(30, 'S19'), C(50, 'S19'), C(57, 'S19'), C(30, 'S19'), E(30, 'S19 OCR reads 10 mm, probably 30')) },
    // The Italian M13/40 (S40): 30 mm hull front (one figure, no upper/lower split), 42 mm turret front, 25 mm sides and rear, 15 mm roof, 6 mm floor.
    // Turret sides and rear, slopes and the shape of the plates are not given: estimates. It is 4.9 x 2.3 x 2.4 m against about 5.5 x 2.9 x 2.5 m for
    // the Panzer III, so the Panzer III's plates are drawn at 0.9 scale (`scale`), a simplification.
    M: { label: 'M13/40', scale: 0.9, ...area(C(30, 'S40'), C(30, 'S40'), C(25, 'S40'), C(25, 'S40'), C(42, 'S40'), E(25, 'not given; sides assumed like the hull'), E(25, 'not given; assumed like the hull rear'), C(15, 'S40'), C(6, 'S40'), E(15, 'not given; assumed like the hull roof')) },
    // The Panzer IV (S41), of the Sicily and Normandy campaigns: the late type, 50 mm hull front plus a 30 mm bolted or welded plate, summed to 80 (from a
    // comparison table as summarised, so less certain). Spaced side skirts (5 to 8 mm) are drawn but not counted as armour. It is 5.92 x 2.88 x 2.68 m:
    // the Panzer III's plates are drawn at 1.07 scale (a simplification), and its slopes and all inside places are the Panzer III's estimates.
    IV: { label: 'Panzer IV', scale: 1.07, ...area(C(80, 'S41'), C(80, 'S41'), C(30, 'S41'), C(20, 'S41'), C(50, 'S41'), C(30, 'S41'), C(30, 'S41'), C(10, 'S41'), C(10, 'S41'), C(10, 'S41')) },
    // The Panther (S42), the tank of the Normandy campaign. Verbatim from the Wikipedia page: the glacis is 80 mm at 55 degrees from the vertical, the sides and
    // sponsons 40 to 50 mm, the rear hull top 16 mm, the mantlet a curved 100 mm casting, the hull 6.87 x 3.27 x 2.99 m. Everything else (lower nose 60 mm,
    // rear 40 mm, turret sides and rear 45 mm, floor, the slopes of the lower nose and the turret front) is from a summarised list or from memory of the
    // usual figures, so it is marked as an estimate. Drawn as the Panzer III's plates at 1.25 scale with its own slopes (a simplification).
    P: { label: 'Panther', scale: 1.25, slopes: SLOPES(55, 55, 12), ...area(C(80, 'S42'), E(60, 'lower nose: summarised list, 60 mm'), C(45, 'S42'), E(40, 'rear: summarised list, 40 mm'), C(100, 'S42'), E(45, 'summarised list, 45 mm'), E(45, 'summarised list, 45 mm'), C(16, 'S42'), E(17, 'floor: not given'), C(16, 'S42')) },
  },
  slopes: {
    noseUpper: D(9, 'deg from vertical, estimate (research fallback 9-12)'),
    noseLower: D(21, 'deg from vertical, estimate (research fallback 21-25)'),
    turretFront: D(8, 'deg from vertical, estimate'),
  },
  trackThickness: E(20, 'wheel and track ring steel in the way of a side shot, estimate'),
};
