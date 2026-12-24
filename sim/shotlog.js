// The shot log: a shot is fully described by its inputs (round, muzzle velocity, aim, weather, seed, target and the
// target's damage so far), so a record of those replays exactly and carries the result hash to check the replay by.
// Pure: no DOM, no storage. Records are plain JSON.

export const LOG_VERSION = 1;
export const LOG_MAX = 10;
const WEATHER_KEYS = ['tempC', 'pressureMb', 'humidityPct', 'windMph', 'windDeg'];

const num = (x, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);

/**
 * @param {{year:number, round:string, muzzleVelocity:number, elev:number, trav:number, weather:object, seed:number, target:object, tank:?object, result:object}} s
 *   elev and trav in arcminutes as laid; muzzleVelocity in m/s (as fired, after heat and wear)
 */
export function makeRecord(s) {
  const r = s.result ?? {};
  return {
    v: LOG_VERSION, n: s.n ?? 0, year: s.year === 1942 ? 1942 : 1944, round: String(s.round),
    mv: num(s.muzzleVelocity), elev: num(s.elev), trav: num(s.trav),
    weather: Object.fromEntries(WEATHER_KEYS.map((k) => [k, num(s.weather?.[k])])),
    // rep: the gun's own figures (pressure, recoil, barrel heat, rounds fired) as the shot showed them, so a replay shows the same
    seed: num(s.seed), dx: num(s.dx), dz: num(s.dz), yw: Number.isFinite(s.yw) ? s.yw : null, target: s.target ?? null, tank: s.tank ?? null, rep: s.rep ?? null, scn: s.scn ?? null,
      t: Number.isFinite(s.t) ? s.t : null,
    out: {
      range: num(r.rangeFlat), tof: num(r.timeOfFlight), vr: num(r.remainingVelocity),
      outcome: r.armour?.outcome ?? (r.he ? 'burst' : 'ground'), plate: r.armour?.plateId ?? null, hash: r.hash ?? '',
    },
  };
}

/** Does a replayed result match the record? Same hash means the same numbers to the last bit. */
export function verify(rec, result) { return !!rec.out.hash && rec.out.hash === result.hash; }

/** Add to a log, newest last, dropping the oldest past the limit; numbers carry on counting. */
export function append(log, rec) {
  const n = (log.length ? log[log.length - 1].n : 0) + 1;
  return [...log, { ...rec, n }].slice(-LOG_MAX);
}

export function parseLog(text) {
  try { const a = JSON.parse(text); return Array.isArray(a) ? a.filter((r) => r && r.v === LOG_VERSION && r.out).slice(-LOG_MAX) : []; } catch { return []; }
}

const CSV_COLS = ['n', 'year', 'round', 'mv_ms', 'elev_arcmin', 'trav_arcmin', 'temp_c', 'pressure_mb', 'humidity_pct', 'wind_mph', 'wind_toward_deg', 'seed', 'target', 'along_m', 'lateral_m',
  'range_m', 'tof_s', 'remaining_ms', 'outcome', 'plate', 'hash'];
const q = (x) => { const s = String(x ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const f = (x, d) => (Number.isFinite(x) ? x.toFixed(d) : '');

export function toCsv(log) {
  const rows = log.map((r) => [r.n, r.year, r.round, f(r.mv, 2), f(r.elev, 1), f(r.trav, 1), r.weather.tempC, r.weather.pressureMb, r.weather.humidityPct, r.weather.windMph, r.weather.windDeg, r.seed,
    r.target ? `${r.target.kind}${r.target.rangeYd ? ' ' + r.target.rangeYd + 'yd' : ''}` : '', f(r.dx, 2), f(r.dz, 2), f(r.out.range, 2), f(r.out.tof, 3), f(r.out.vr, 2), r.out.outcome,
      r.out.plate ?? '', r.out.hash]);
  return [CSV_COLS, ...rows].map((row) => row.map(q).join(',')).join('\n') + '\n';
}

// ---- share links: the record as base64url JSON in the page's #s=
const b64 = (s) => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t) => {
  const p = t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4);
  return typeof atob === 'function' ? decodeURIComponent(escape(atob(p))) : Buffer.from(p, 'base64').toString('utf8');
};

export function encodeLink(rec) { const { n, ...rest } = rec; return b64(JSON.stringify(rest)); }

/** @returns {?object} the record, or null when the text is not a link of ours */
export function decodeLink(text) {
  try {
    const r = JSON.parse(unb64(String(text).replace(/^#?s=/, '')));
    if (!r || r.v !== LOG_VERSION || !r.out || typeof r.round !== 'string' || !Number.isFinite(r.mv) || !Number.isFinite(r.elev) || !Number.isFinite(r.trav) || !r.weather) return null;
    return { ...r, n: 0 };
  } catch { return null; }
}
