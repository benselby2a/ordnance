// Pacing of a replayed shell: it crawls as it leaves the gun (about 10 m in the first 1.6 s, so it is seen leaving the barrel),
// then runs fast through the middle and slows again as it nears the target; the whole flight takes `target` seconds of real time
// however long the real flight was. Pure maths (no THREE), tested in Node.
// Times are simulation seconds; k(e) is simulation seconds per real second at simulation time e into the flight.
const g = (u) => 0.12 + 1.88 * Math.pow(u, 1.5);   // u = fraction of the flight still to go: 2.0 at the gun, 0.12 at the target

/** @param {number} tof flight time in simulation seconds @param {number} [target] real seconds for the whole flight */
export function makePacer(tof, target = 6) {
  const TA = Math.min(1.6, target * 0.3), eL = Math.min(0.015, 0.2 * tof);   // the launch: eL of simulation time over TA real seconds
  const N = 400; let I = 0;
  for (let i = 0; i < N; i++) { const e = eL + (i + 0.5) * (tof - eL) / N; I += ((tof - eL) / N) / g(1 - e / tof); }
  const aB = I / (target - TA);
  const M = 300, cum = new Float64Array(M + 1);   // real seconds elapsed at M evenly spaced simulation times, for left()
  const kk = (e) => {
    if (e < eL) { const x = (-1 + Math.sqrt(1 + 8 * e / eL)) / 2; return Math.max(1e-4, eL / TA * (0.5 + x)); }
    return Math.max(1e-4, aB * g(Math.min(1, Math.max(0, 1 - e / tof))));
  };
  for (let i = 0; i < M; i++) cum[i + 1] = cum[i] + (tof / M) / kk((i + 0.5) * tof / M);
  return {
    /** Real seconds still to run until the shell arrives, at simulation time e into the flight. */
    left(e) { const f = Math.min(M, Math.max(0, e / tof * M)), i = Math.min(M - 1, Math.floor(f)); return cum[M] - (cum[i] + (cum[i + 1] - cum[i]) * (f - i)); },
    k(e) {
      if (e < eL) { const x = (-1 + Math.sqrt(1 + 8 * e / eL)) / 2; return Math.max(1e-4, eL / TA * (0.5 + x)); }
      return Math.max(1e-4, aB * g(Math.min(1, Math.max(0, 1 - e / tof))));
    },
  };
}
