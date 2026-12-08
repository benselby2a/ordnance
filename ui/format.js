// Number formatting for the cards: period units (yd, ft/s, ft and in) with a metric toggle.
// Pure; the input is always SI.
const YD = 0.9144, FT = 0.3048, IN = 0.0254;
const grp = (n, d = 0) => n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

export const distance = (m, metric) => (metric ? `${grp(m, 0)} m` : `${grp(m / YD, 0)} yd`);
export const speed = (ms, metric) => (metric ? `${grp(ms, 0)} m/s` : `${grp(ms / FT, 0)} ft/s`);
export const seconds = (s) => `${grp(s, 2)} s`;
/** Whole degrees and minutes of arc: 41 minutes is 0° 41′. */
export function arc(minutes) {
  const m = Math.abs(Math.round(minutes)), sign = minutes < 0 && m > 0 ? '-' : '';
  return `${sign}${Math.floor(m / 60)}° ${String(m % 60).padStart(2, '0')}′`;
}
/** A signed height: feet and inches, or metres to 0.01. */
export function height(m, metric) {
  if (metric) { const r = Math.round(Math.abs(m) * 100) / 100; return `${m < 0 && r > 0 ? '-' : ''}${grp(r, 2)} m`; }
  const totalIn = Math.round(Math.abs(m) / IN);
  const ft = Math.floor(totalIn / 12), inch = totalIn % 12;
  return `${m < 0 && totalIn > 0 ? '-' : ''}${ft} ft ${inch} in`;
}
export const angleDeg = (rad) => `${grp(rad * 180 / Math.PI, 1)}°`;
