// Deterministic maths: results are bit-identical in every browser, because
// only +, -, *, / and Math.sqrt are used (all exact under IEEE 754), and bit
// access goes through typed arrays. Math.sin, exp, pow and friends can differ
// in the last bit between V8 (Chrome) and JavaScriptCore (Safari).
//
// Algorithms and coefficients are from fdlibm (Sun Microsystems, 1993, freely
// redistributable): k_sin.c, k_cos.c, e_exp.c, e_log.c, s_atan.c and the
// Cody-Waite reduction constants of e_rem_pio2.c. Accuracy is about 1 ulp, not
// correctly rounded. tools/lint.mjs forbids the engine functions everywhere
// else in core/. Task 1.L3.

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const HI = LE ? 1 : 0;
const LO = LE ? 0 : 1;

/** 2^k as an exact double, k in [-1022, 1023]. */
function pow2(k) {
  u32[HI] = (k + 1023) << 20;
  u32[LO] = 0;
  return f64[0];
}

/** x = m * 2^e with m in [sqrt(2)/2, sqrt(2)), for finite x > 0. */
function frexp(x) {
  f64[0] = x;
  let k = 0;
  if ((u32[HI] >>> 20) === 0) { f64[0] = x * 18014398509481984; k = -54; } // subnormal: scale by 2^54
  let hx = u32[HI];
  k += (hx >>> 20) - 1023;
  hx &= 0x000fffff;
  const i = (hx + 0x95f64) & 0x100000;
  u32[HI] = hx | (i ^ 0x3ff00000);
  return { m: f64[0], e: k + (i >>> 20) };
}

// ---- sin and cos ----------------------------------------------------------

const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
  S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
  C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
const INV_PIO2 = 6.36619772367581382433e-01;
const PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11;
const PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21;

function kSin(x, y) { // sin(x + y), |x| <= pi/4
  const z = x * x, v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x - ((z * (0.5 * y - v * r) - y) - v * S1);
}

function kCos(x, y) { // cos(x + y), |x| <= pi/4
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  return 1 - (0.5 * z - (z * r - x * y));
}

// x - n*pi/2 as head + tail, with n mod 4. n < 2^17 keeps n*PIO2_1 exact, so
// |x| must be below 1e5; the simulator never needs more, so larger throws.
function reduce(x) {
  if (!(Math.abs(x) < 1e5)) throw new RangeError('dmath: argument out of range: ' + x);
  const n = Math.round(x * INV_PIO2);
  const r = x - n * PIO2_1;
  let w = n * PIO2_1T;
  let y0 = r - w;
  if (Math.abs(y0) < 1e-3 && n !== 0) { // heavy cancellation: second stage
    const t = r;
    w = n * PIO2_2;
    const r2 = t - w;
    w = n * PIO2_2T - ((t - r2) - w);
    y0 = r2 - w;
    return { n: ((n % 4) + 4) % 4, y0, y1: (r2 - y0) - w };
  }
  return { n: ((n % 4) + 4) % 4, y0, y1: (r - y0) - w };
}

export function sin(x) {
  if (Math.abs(x) <= 0.7853981633974483) return kSin(x, 0);
  const { n, y0, y1 } = reduce(x);
  return n === 0 ? kSin(y0, y1) : n === 1 ? kCos(y0, y1) : n === 2 ? -kSin(y0, y1) : -kCos(y0, y1);
}

export function cos(x) {
  if (Math.abs(x) <= 0.7853981633974483) return kCos(x, 0);
  const { n, y0, y1 } = reduce(x);
  return n === 0 ? kCos(y0, y1) : n === 1 ? -kSin(y0, y1) : n === 2 ? -kCos(y0, y1) : kSin(y0, y1);
}

// ---- atan and atan2 -------------------------------------------------------

const ATAN_HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const ATAN_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01,
  -1.11111104054623557880e-01, 9.09088713343650656196e-02, -7.69187620504482999495e-02,
  6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02,
  -3.65315727442169155270e-02, 1.62858201153657823623e-02];

export function atan(x) {
  if (x !== x) return x;
  const neg = x < 0;
  let a = neg ? -x : x;
  if (a > 7.378697629483821e19) return neg ? -(ATAN_HI[3] + ATAN_LO[3]) : ATAN_HI[3] + ATAN_LO[3];
  let id;
  if (a < 0.4375) id = -1;
  else if (a < 1.1875) {
    if (a < 0.6875) { id = 0; a = (2 * a - 1) / (2 + a); } else { id = 1; a = (a - 1) / (a + 1); }
  } else if (a < 2.4375) { id = 2; a = (a - 1.5) / (1 + 1.5 * a); }
  else { id = 3; a = -1 / a; }
  const z = a * a, w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  const r = id < 0 ? a - a * (s1 + s2) : ATAN_HI[id] - ((a * (s1 + s2) - ATAN_LO[id]) - a);
  return neg ? -r : r;
}

const PI = 3.141592653589793116, PI_LO = 1.2246467991473532e-16;

export function atan2(y, x) {
  if (x !== x || y !== y) return NaN;
  const yNeg = y < 0 || (y === 0 && 1 / y < 0);
  if (x === 0 && y === 0) return (1 / x < 0) ? (yNeg ? -PI : PI) : y;
  if (x === 0) return yNeg ? -1.5707963267948966 : 1.5707963267948966;
  const z = atan(Math.abs(y / x));
  if (x > 0) return yNeg ? -z : z;
  const r = PI - (z - PI_LO);
  return yNeg ? -r : r;
}

// ---- exp and log ----------------------------------------------------------

const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10, INV_LN2 = 1.44269504088896338700e+00;
const P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05,
  P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;

export function exp(x) {
  if (x !== x) return x;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  const k = Math.round(x * INV_LN2);
  const hi = x - k * LN2_HI;
  const lo = k * LN2_LO;
  const r = hi - lo;
  const t = r * r;
  const c = r - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  const y = 1 - ((lo - (r * c) / (2 - c)) - hi);
  if (k > 1000) return y * pow2(k - 1000) * pow2(1000);
  if (k < -1021) return y * pow2(k + 1000) * pow2(-1000);
  return y * pow2(k);
}

const LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01,
  LG4 = 2.222219843214978396e-01, LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01,
  LG7 = 1.479819860511658591e-01;

export function log(x) {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  const { m, e: dk } = frexp(x);
  const f = m - 1;
  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  const R = t2 + t1;
  const hfsq = 0.5 * f * f;
  if (dk === 0) return f - (hfsq - s * (hfsq + R));
  return dk * LN2_HI - ((hfsq - (s * (hfsq + R) + dk * LN2_LO)) - f);
}

/**
 * x^y as exp(y*log(x)) for x > 0: within about 30 ulp (1e-14 relative) for exponents up to about 6, which covers
 * every use here (drag exponents, atmosphere). Exactly reproducible, which is
 * the requirement. x <= 0 works only for integer y, by repeated squaring.
 */
export function pow(x, y) {
  if (y === 0) return 1;
  if (x !== x || y !== y) return NaN;
  if (x > 0) return x === 1 ? 1 : exp(y * log(x));
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (Number.isInteger(y) && Math.abs(y) <= 1024) {
    let n = Math.abs(y), base = x, r = 1;
    while (n > 0) { if (n & 1) r *= base; base *= base; n >>= 1; }
    return y < 0 ? 1 / r : r;
  }
  return NaN;
}
