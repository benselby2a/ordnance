// Armour model constants (task 4.L1). The de Marre constant K is FITTED so a 57 mm, 2.86 kg AP shot arriving at 695 m/s
// (its speed at 1,000 m, from our own flight model) just defeats 89 mm of plate at normal incidence (S7), which then
// gives about 73 mm at 30 degrees against S10's 74 mm. Ricochet angles follow the research fallback (AP 65, capped 70 degrees: no source number found).
const E = (v, u, note) => ({ v, u, src: 'EST', conf: 'E', note });
export default {
  K: { v: 30264, u: '', src: 'S7', conf: 'D', note: 'fitted to S7 0-degree table with a below; SI with d, e in metres and m in kg' },
  thicknessExponent: { v: 0.4555, u: '', src: 'S7', conf: 'D', note: 'fitted; v_L goes as e^a (the classic de Marre 0.7 does not fit S7)' },
  obliquityExponent: { v: 1.4, u: '', src: 'S10', conf: 'D', note: 'cosine-law exponent; reproduces 74 mm at 30 degrees from 89 mm at 0' },
  plugDensity: E(7800, '', 'kg/m3, steel'),
  criticalAngleAp: E(65, 'deg', 'from the plate normal; an uncapped point skids off beyond this'),
  criticalAngleCapped: E(70, 'deg', 'a capped shot keeps hold of a more oblique plate'),
  shatterSpeed: E(700, '', 'm/s: above this an uncapped shot can break on a face-hardened plate'),
  shatterFactor: E(1.25, '', 'multiplier on the limit velocity when it does'),
};
