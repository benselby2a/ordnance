// Atmosphere presets a mission can name (`look`): haze, fog density and sky turbidity, as the same numbers the ?haze= ?fogd= ?turb= ?ray= query settings take.
// Defaults are haze 0.0005, fogd 0.00015 (thinned so far targets stay easy to see). Cheap by design: they only change numbers in the atmosphere pass, no extra drawing.
export const LOOKS = {
  glare:     { turb: 11, ray: 3.6, haze: 0.0008 },              // a low sun through dust: a warm, washed-out sky
  groundhaze: { haze: 0.0011, fogd: 0.0003 },                   // heat haze lying on the desert floor
  sandstorm: { turb: 14, ray: 2.2, haze: 0.0036, fogd: 0.0018 }, // visibility a few hundred metres, brown-grey
  mist:      { turb: 4, ray: 2.0, haze: 0.0016, fogd: 0.0007 },  // a damp morning
  rain:      { turb: 3, ray: 1.8, haze: 0.0018, fogd: 0.0008 },  // grey and close
};
