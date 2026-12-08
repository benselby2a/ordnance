// Deterministic maths: results are bit-identical in every browser, unlike
// Math.sin, exp, pow and friends (V8 and JavaScriptCore can differ in the
// last bit). Port of fdlibm. This is the only core/ file allowed to wrap
// engine maths. Task 1.L3.

export function sin(x) { throw new Error('not implemented: sin (task 1.L3)'); }
export function cos(x) { throw new Error('not implemented: cos (task 1.L3)'); }
export function atan(x) { throw new Error('not implemented: atan (task 1.L3)'); }
export function atan2(y, x) { throw new Error('not implemented: atan2 (task 1.L3)'); }
export function exp(x) { throw new Error('not implemented: exp (task 1.L3)'); }
export function log(x) { throw new Error('not implemented: log (task 1.L3)'); }
export function pow(x, y) { throw new Error('not implemented: pow (task 1.L3)'); }
