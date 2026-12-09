// Panzer III armour by version and area (task 5.D). Thicknesses are from S11 (Wikipedia, citing Caruthers) and S19 (1945 US handbook),
// confidence C; everything the sources do not give (roof, floor, sides of some marks, slopes, dimensions, crew and ammunition places)
// is an estimate (E) and says so. Spaced or bolt-on layers are modelled as one plate of the summed thickness (a simplification).
const C = (v, src = 'S11') => ({ v, u: 'mm', src, conf: 'C', note: 'thickness; layers summed' });
const E = (v, note = 'estimate: no source found') => ({ v, u: 'mm', src: 'EST', conf: 'E', note });
const area = (noseUpper, noseLower, hullSide, hullRear, turretFront, turretSide, turretRear, roof = E(17), floor = E(16), turretRoof = E(10)) =>
  ({ noseUpper, noseLower, hullSide, hullRear, turretFront, turretSide, turretRear, hullRoof: roof, hullFloor: floor, turretRoof });

export default {
  versions: {
    E: { label: 'Ausf. E', ...area(C(30), C(30), C(30), E(21), C(30), C(30), C(30)) },
    G: { label: 'Ausf. G', ...area(C(30), C(30), C(30), C(30), C(30), C(30), C(30)) },
    H: { label: 'Ausf. H', ...area(C(60), C(60), C(30), C(60), C(30), C(30), C(30)), boltOnFaceHardened: { v: 1, u: '', src: 'S11', conf: 'C', note: 'the second 30 mm layer on the hull front and rear is face-hardened' } },
    J: { label: 'Ausf. J', ...area(C(50, 'S19'), C(50, 'S19'), C(30, 'S19'), C(50, 'S19'), C(57, 'S19'), C(30, 'S19'), E(30, 'S19 OCR reads 10 mm, probably 30')) },
    L: { label: 'Ausf. L', ...area(C(70), C(70), C(30), C(50), C(77), C(30), E(30)) },
  },
  slopes: {
    noseUpper: E(9, 'deg from vertical, estimate (research fallback 9-12)'),
    noseLower: E(21, 'deg from vertical, estimate (research fallback 21-25)'),
    turretFront: E(8, 'deg from vertical, estimate'),
  },
  trackThickness: E(20, 'wheel and track ring steel in the way of a side shot, estimate'),
};
