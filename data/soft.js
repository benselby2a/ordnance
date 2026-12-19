// Soft and lightly armoured vehicles (task 6.B): sheet thicknesses in mm. Only the Sd.Kfz. 251 front and sides come from a source
// (S27, tertiary, confidence C-); every other thickness is an estimate (E). A cab or body sheet is treated as mild steel, and
// the wooden body and canvas as a thin steel equivalent. Dimensions and the places of crew, engine and fuel are estimates too.
const C = (v, src = 'S27') => ({ v, u: 'mm', src, conf: 'C', note: 'thickness' });
const E = (v, note = 'estimate: no source found') => ({ v, u: 'mm', src: 'EST', conf: 'E', note });
export default {
  truck: {
    label: '3-ton truck',
    bonnetFront: E(1.5), cabFront: E(2), cabSide: E(1.5), bodySide: E(3, 'wooden body, steel equivalent'), tailgate: E(3, 'wooden, steel equivalent'),
    roof: E(0.5, 'canvas and thin steel, equivalent'), floor: E(3),
    chassis: E(3, 'chassis, axles, wheels and mudguards: rubber, thin steel and open frame, steel equivalent'),
  },
  halftrack: {
    label: 'Halftrack (Sd.Kfz. 251)',
    front: C(14.5), hullSide: C(8), hullRear: E(8), floor: E(6),
    runningGear: E(6, 'tracks, wheels and mudguards, steel equivalent'),
  },
};
