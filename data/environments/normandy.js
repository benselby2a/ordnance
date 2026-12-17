// The Normandy range (Normandy campaign): small green fields divided by tall hedgerows on earth banks (the bocage), oaks and elms, a stone village, grey overcast sky.
// Pure data. app.js builds the scene from these numbers (range/heightfield.js 'bocage', range/oasis.js 'oak', range/scenery.js hedges, cottages and a church).
// The hedges stand at the sides of the field of fire, with gateways, and every piece of scenery is decoration only (shells pass through it).
import { desert } from './desert.js';

const H = (from, to, gaps) => ({ kind: 'hedge', from, to, gaps });

export const normandy = {
  ...desert,
  id: 'normandy',
  climate: { tempC: 15, humidityPct: 75, pressureMb: 1010 },   // Normandy in June: mild, damp
  light: { sunColour: 0xe4e2dc, sun: 2.5, sky: '#b4bdc6', ground: 0x4a5a3a, hemi: 1.6 },   // a pale, cool, overcast light with a green bounce from the fields
  title: 'Normandy bocage',
  seed: 6,
  terrain: 'bocage',
  ground: { base: [0.20, 0.31, 0.11], speck: 0.05, texture: 'grass', fields: { w: 100, h: 130, alt: [[0.20, 0.31, 0.11], [0.24, 0.34, 0.12], [0.17, 0.27, 0.10], [0.30, 0.34, 0.14], [0.22, 0.30, 0.15]] } },        // wet pasture in small fields
  clouds: { cover: 0.85, offset: [1500, 4500] },
  scatter: [
    { seed: 7, pebbles: 200, scrub: 60, rocks: 6 },
    { seed: 13, radius: 380, pebbles: 1, scrub: 60, rocks: 10 },
  ],
  backdrop: { seed: 9, style: 'hills' },
  trees: { seed: 41, count: 96, kind: 'oak', groves: [
    { x: -58, z: -140, r: 10 }, { x: 58, z: -260, r: 10 }, { x: -60, z: -420, r: 12 }, { x: 62, z: -560, r: 12 }, { x: -58, z: -720, r: 14 },
    { x: 60, z: -860, r: 14 }, { x: -150, z: -200, r: 40 }, { x: 150, z: -330, r: 45 }, { x: -170, z: -520, r: 45 }, { x: 170, z: -700, r: 50 },
    { x: -140, z: -860, r: 50 }, { x: 0, z: -980, r: 40 },
  ] },
  scenery: [
    // the hedgerows either side of the line of fire, with gateways, and field boundaries crossing outside it
    H([-56, -20], [-56, -1000], [[-56, -170, 6], [-56, -480, 6], [-56, -800, 6]]),
    H([58, -20], [58, -1000], [[58, -230, 6], [58, -520, 6], [58, -880, 6]]),
    H([-56, -300], [-240, -300], [[-130, -300, 6]]), H([58, -380], [250, -380], [[160, -380, 6]]),
    H([-56, -640], [-240, -640], [[-140, -640, 6]]), H([58, -700], [250, -700], [[170, -700, 6]]),
    H([-240, -20], [-240, -1000], []), H([250, -20], [250, -1000], []),
    // the sunken lane (cut into the ground at x = -92, see heightfield.js) with high hedges on its banks, and a concrete pillbox over it
    H([-98, -60], [-98, -1000], [[-98, -440, 5]]), H([-86, -60], [-86, -1000], [[-86, -440, 5]]),
    { kind: 'bunker', x: -130, z: -380, yaw: 0.3 },
    // a village on the right a few hundred metres out
    { kind: 'church', x: 128, z: -560, yaw: Math.PI / 2, size: 1 },
    { kind: 'cottage', x: 100, z: -500, yaw: -0.15 }, { kind: 'cottage', x: 108, z: -610, yaw: 0.2, long: 1.3 }, { kind: 'cottage', x: 150, z: -480, yaw: 0.3, size: 0.9 },
    { kind: 'cottage', x: 160, z: -640, yaw: -0.1, long: 1.5 }, { kind: 'ruin', x: 128, z: -520, yaw: 0.6 }, { kind: 'ruin', x: 190, z: -560, yaw: -0.3, size: 1.1 }, { kind: 'ruin', x: -105, z: -430, yaw: 0.2 }, { kind: 'cottage', x: -100, z: -260, yaw: 0.25 }, { kind: 'cottage', x: -110, z: -700, yaw: -0.2, long: 1.6, size: 1.1 },
  ],
};

/** The landing beach (mission 1): sand, the sea on the left, a sea wall, obstacles and pillboxes. No hedges or trees. */
export const beach = {
  ...normandy,
  id: 'beach',
  climate: { tempC: 16, humidityPct: 80, pressureMb: 1010 },
  light: { sunColour: 0xece6da, sun: 3.0, sky: '#bcc6d0', ground: 0x8a8068, hemi: 1.5 },
  terrain: 'shore',
  title: 'Normandy beach',
  seed: 11,
  ground: { base: [0.60, 0.55, 0.40], speck: 0.08 },
  clouds: { cover: 0.55, offset: [2500, 6500] },
  scatter: [{ seed: 7, pebbles: 400, scrub: 8, rocks: 4 }],
  trees: { seed: 41, count: 0, kind: 'oak', groves: [{ x: 0, z: -500, r: 1 }] },
  scenery: [
    { kind: 'sea', x: -330, y: 1.2 },
    { kind: 'hedgehogs', from: [-60, -90], to: [-60, -520] }, { kind: 'hedgehogs', from: [55, -120], to: [55, -430] },
    { kind: 'wall', from: [70, -30], to: [70, -700] },
    { kind: 'bunker', x: 110, z: -300, yaw: -0.4 }, { kind: 'bunker', x: 130, z: -560, yaw: 0.2, size: 1.2 },
    { kind: 'cottage', x: 170, z: -420, yaw: 0.1 }, { kind: 'cottage', x: 175, z: -640, yaw: -0.2, long: 1.4 },
  ],
};
