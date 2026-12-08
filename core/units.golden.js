// Golden values for core/units.js. Exact by definition, not measured.
// Sources: international yard and pound agreement (1959): 1 yd = 0.9144 m,
// 1 lb = 0.45359237 kg, 1 in = 0.0254 m, 1 ft = 0.3048 m. cwt and long ton
// are defined from the pound (112 lb, 2,240 lb).
// 1 ton/in2 = 15.4443 MPa and 1 grain = 64.79891 mg are in docs/conventions.md;
// confirm the ton/in2 figure against a source (task 1.B1) before relying on it.
export const EXACT = [
  { unit: 'yd', factor: 0.9144 },
  { unit: 'ft', factor: 0.3048 },
  { unit: 'in', factor: 0.0254 },
  { unit: 'lb', factor: 0.45359237 },
  { unit: 'cwt', factor: 112 * 0.45359237 },
  { unit: 'ton', factor: 2240 * 0.45359237 }, // long ton
  { unit: 'grain', factor: 64.79891e-6 },
];
