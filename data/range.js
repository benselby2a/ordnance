// The range layout and the one origin everything shares (docs/conventions.md,
// Coordinate frames). Ground origin = the firing point on the ground; range
// boards stand at exact distances from the trunnion axis, measured along the
// range centre line.
//
// trunnionHeight is an estimate (E) until the gun's carriage data is found
// (task 1.A7); change it here only, nothing else hard-codes it.

const YD = 0.9144; // exact: international yard

export default {
  trunnionHeight: { v: 0.9, u: 'm', src: null, conf: 'E', note: 'placeholder until the carriage data is researched' },
  // Distance of the trunnion behind the ground origin along the range line (m); 0 = directly above it.
  trunnionOffset: { v: 0, u: 'm', src: null, conf: 'E' },
  boardsYd: [250, 500, 750, 1000, 1250, 1500, 1750, 2000],
  boardsM: [250, 500, 750, 1000, 1250, 1500, 1750, 2000].map((d) => d * YD),
};
