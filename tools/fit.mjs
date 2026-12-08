// Drag calibration (task 1.L5): fits one form factor to a round's times of flight, with a 1-D
// golden-section search. One parameter only; the table cannot support more (docs/physics.md §6).
import { firetable } from './firetable.mjs';

/** RMS relative time-of-flight error for a form factor. */
export function tofError(round, ff, targets) {
  const rows = firetable({ ...round, formFactor: ff }, targets.map((t) => t.rangeM));
  let s = 0; rows.forEach((r, i) => { const e = (r.time - targets[i].time) / targets[i].time; s += e * e; });
  return Math.sqrt(s / rows.length);
}

/** @returns {{formFactor:number, rms:number, residuals:{rangeM:number, pct:number}[]}} */
export function fitFormFactor(round, targets, lo = 0.5, hi = 1.6, iters = 22) {
  const phi = (Math.sqrt(5) - 1) / 2;
  let a = lo, b = hi, c = b - phi * (b - a), d = a + phi * (b - a), fc = tofError(round, c, targets), fd = tofError(round, d, targets);
  for (let i = 0; i < iters; i++) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - phi * (b - a); fc = tofError(round, c, targets); }
    else { a = c; c = d; fc = fd; d = a + phi * (b - a); fd = tofError(round, d, targets); }
  }
  const ff = (a + b) / 2;
  const rows = firetable({ ...round, formFactor: ff }, targets.map((t) => t.rangeM));
  return { formFactor: ff, rms: tofError(round, ff, targets), residuals: rows.map((r, i) => ({ rangeM: r.rangeM, pct: 100 * (r.time - targets[i].time) / targets[i].time })) };
}
