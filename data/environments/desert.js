// The desert range as an environment descriptor: the numbers the scene is built from (seeds, counts, clouds, scatter sets).
// app.js builds the scene from these; a campaign names an environment id (data/environments/index.js). Pure data, no three.js.
export const desert = {
  id: 'desert',
  climate: { tempC: 32, humidityPct: 15, pressureMb: 1012 },   // a North African summer day at noon; morning and evening are cooler (ui/setup.js)
  title: 'Desert',
  seed: 1,                                    // height field and ground texture (range/heightfield.js, range/terrain.js)
  ground: { base: [0.70, 0.54, 0.31], speck: 0.04 },   // vertex sand colour (range/terrain.js) and the share of dark gravel specks
  clouds: { cover: 0.52, offset: [4000, 9000] },
  scatter: [                                  // ground clutter sets around the gun (range/scatter.js)
    { seed: 3 },
    { seed: 9, radius: 380, pebbles: 1, scrub: 60, rocks: 90 },
  ],
  backdrop: { seed: 5 },
  trees: { seed: 21, count: 26 },             // the oasis palms (range/oasis.js)
};
