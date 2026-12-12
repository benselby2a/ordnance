// Atmosphere presets a mission can name (`look`): haze, fog density and sky turbidity, as the same numbers the ?haze= ?fogd= ?turb= ?ray= query settings take.
// Defaults are haze 0.0016, fogd 0.0005. Cheap by design: they only change numbers in the atmosphere pass, no extra drawing.
export const LOOKS = {
  glare:     { turb: 11, ray: 3.6, haze: 0.0022 },              // a low sun through dust: a warm, washed-out sky
  groundhaze: { haze: 0.0032, fogd: 0.0009 },                   // heat haze lying on the desert floor
  sandstorm: { turb: 14, ray: 2.2, haze: 0.0055, fogd: 0.0028 }, // visibility a few hundred metres, brown-grey
  mist:      { turb: 4, ray: 2.0, haze: 0.0042, fogd: 0.0018 },  // a damp morning
  rain:      { turb: 3, ray: 1.8, haze: 0.0048, fogd: 0.0021 },  // grey and close
};
