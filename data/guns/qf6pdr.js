// The Ordnance QF 6-pounder 7 cwt: geometry, handwheels, sight, recoil and the drill (task 2.L1).
// Every leaf is { v, u, src, conf }. Most dimensions are ESTIMATES (src EST, conf E) until the
// research lane (2.R) finds them; the gun builder reads these, so a real value replaces an
// estimate here and nowhere else. Values that data/research.md has are cited by source ID.
const E = (v, u, note) => ({ v, u, src: 'EST', conf: 'E', note });

export default {
  id: 'qf6pdr',
  name: 'Ordnance, QF 6-pdr 7 cwt',
  calibre: { v: 57, u: 'mm', src: 'S7', conf: 'C' },
  marks: {
    II: { barrelCalibres: { v: 43, u: '', src: 'S7', conf: 'C' }, muzzleBrake: { v: 0, u: '', src: 'S7', conf: 'C' } },
    IV: { barrelCalibres: { v: 50, u: '', src: 'S7', conf: 'C' }, muzzleBrake: { v: 1, u: '', src: 'S7', conf: 'C' } },
  },
  limits: {
    elevationMin: { v: -5, u: 'deg', src: 'S7', conf: 'C' },
    elevationMax: { v: 15, u: 'deg', src: 'S7', conf: 'C' },
    traverseHalf: { v: 45, u: 'deg', src: 'S7', conf: 'C', note: 'S7 gives 90 degrees total' },
  },
  rifling: {
    twistCalibresPerTurn: { v: 30, u: '', src: 'S14', conf: 'B', note: 'US M1 copy: right hand, 1 turn in 30 calibres; S15 says the British rifling was followed as closely as possible' },
    righthand: { v: 1, u: '', src: 'S14', conf: 'B' },
  },
  carriage: {
    wheelDiameter: E(800, 'mm', 'about 32 in over a 8.00-16 tyre (S15 gives the tyre size)'), wheelWidth: E(200, 'mm', 'tyre section 8 in, S15'), track: { v: 57.7, u: 'in', src: 'S14', conf: 'B', note: 'US M1A3 carriage' },
    trailLength: E(2800, 'mm'), trailSpread: E(1500, 'mm', 'split trail, distance between the spades'),
    axleHeight: E(380, 'mm'),
  },
  shield: { width: E(1300, 'mm'), height: E(800, 'mm'), thickness: E(4, 'mm'), bottomHeight: E(520, 'mm', 'above the ground') },
  cradle: { length: E(1100, 'mm'), width: E(300, 'mm') },
  breech: {
    blockTravel: E(110, 'mm'), leverArc: E(70, 'deg'), ringLength: E(380, 'mm'), ringWidth: E(200, 'mm'),
  },
  recoil: { normalLength: { v: 29.75, u: 'in', src: 'S14', conf: 'B', note: 'US M1 recoil mechanism; OCR reading of 29 3/4' }, maxLength: { v: 31.5, u: 'in', src: 'S14', conf: 'B', note: 'OCR reading of 31 1/2' }, runOutTime: E(0.8, 's') },
  handwheels: {
    elevation: { turnsPerDegree: E(1.0, ''), diameter: E(260, 'mm') },
    traverse: { turnsPerDegree: E(1.6, ''), diameter: E(260, 'mm') },
  },
  sight: {
    magnification: { v: 3, u: '', src: 'S14', conf: 'B', note: 'US telescope M69C; the British No. 22c is not found' }, fieldOfView: { v: 10.45, u: 'deg', src: 'S14', conf: 'B', note: '10 deg 27 min, M69C' }, eyeRelief: { v: 4.384, u: 'in', src: 'S14', conf: 'B' },
    graticuleRanges: { v: [200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000], u: '', src: 'EST', conf: 'E', note: 'yards; marks shown in the sight view' },
    leadMarks: { v: [5, 10, 15, 20], u: '', src: 'EST', conf: 'E', note: 'mph of target speed, in half-width steps' },
  },
  firing: { misfireProbability: E(0.004, ''), hangfireProbability: E(0.002, ''), hangfireDelay: E(2.0, 's', 'a hangfire fires up to this long late'), safeWait: E(60, 's', 'wait after a failure before opening the breech') },
  // The drill. Each step: the conditions that must hold, how long it takes, the gestures that
  // trigger it (touch, key), and how it can go wrong. The state machine (drill/machine.js)
  // evaluates `requires` from a fixed vocabulary; effects live in code, keyed by `id`.
  drill: [
    { id: 'openBreech', label: 'Open breech', requires: ['breechClosed'], duration: E(0.8, 's'), touch: 'swipe the lever down and back', key: 'o',
      failures: ['opening on a hangfire is dangerous'] },
    { id: 'chooseRound', label: 'Choose round', requires: [], duration: E(0.4, 's'), touch: 'tap a round in the ready box', key: '1-6' },
    { id: 'load', label: 'Load', requires: ['breechOpen', 'chamberEmpty', 'roundSelected'], duration: E(1.5, 's'), touch: 'drag the round to the chamber, then flick it forward', key: 'l',
      failures: ['pushed short: the round is not home'] },
    { id: 'closeBreech', label: 'Close breech', requires: ['breechOpen'], duration: E(0.7, 's'), touch: 'swipe the lever up', key: 'c',
      failures: ['will not close on a round that is not home'] },
    { id: 'fire', label: 'Fire', requires: ['breechClosed', 'chamberHasLive', 'cocked', 'noPending'], duration: E(0.2, 's'), touch: 'press and hold the firing lever', key: ' ',
      failures: ['misfire', 'hangfire'] },
    { id: 'unload', label: 'Take the round out', requires: ['breechOpen'], duration: E(1.0, 's'), touch: 'drag the round out of the chamber', key: 'u' },
    { id: 'recock', label: 'Recock', requires: ['breechClosed', 'chamberHasLive', 'noPending'], duration: E(0.6, 's'), touch: 'pull the cocking lever', key: 'r' },
  ],
};
