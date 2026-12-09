// High-explosive burst constants (task 6.D). Every value here is an ESTIMATE (E) until the Phase 6 research lane's numbers are
// checked in: the 6-pounder HE shell's mass and filling, the Gurney constant, the Mott fragment size and the damage thresholds.
const E = (v, u, note) => ({ v, u, src: 'EST', conf: 'E', note });
export default {
  round: {
    mass: E(2.83, 'kg', '6-pdr HE shell, estimate (about 6.2 lb)'),
    fillingTnt: E(0.12, 'kg', 'explosive filling as kg of TNT equivalent, estimate'),
    muzzleVelocity: E(792, 'm/s', 'same charge as the APCBC round, estimate'),
  },
  gurneySqrt2E: E(2400, 'm/s', 'm/s: sqrt(2E) for TNT, the usual Gurney figure'),
  mottMu: E(0.0012, 'kg', 'Mott fragment size scale for a thin steel shell body (mean fragment mass is twice this)'),
  fragmentShare: E(0.6, '', 'share of the shell metal that breaks into useful fragments'),
  dragArea: E(4.5, '', 'presented area of a tumbling fragment = this x (m / steel density)^(2/3)'),
  lethalEnergy: E(80, '', 'joules, held as a bare number: a fragment above this puts a man down (the usual 58 ft-lb figure)'),
  casualtyArea: E(5000, 'cm2', 'area a standing man presents'),
  craterRadiusPerCbrtKg: E(0.6, 'm', 'crater radius per cube root of the TNT-equivalent kilograms, buried burst in soil, estimate'),
};
