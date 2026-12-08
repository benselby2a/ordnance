// Accuracy targets (PLAN.md §9), as data for tools/validate.mjs. Tolerances copy the plan.
export const TARGETS = Object.freeze({
  tofPct: 2,               // time of flight at 500 / 1,000 / 1,500 yd, % of the range table
  elevationMin: 3,         // elevation at 1,000 yd, minutes of arc
  muzzleVelocityPct: 1,    // % of the published value
  chargeTempCorrectionPct: 25,
});
