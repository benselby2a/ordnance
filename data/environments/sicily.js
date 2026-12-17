// The Sicilian range (Sicily campaign): terraced fields, olive groves, a dry stream with a bridge, farm walls and houses, hills and Etna on the horizon.
// Pure data, no three.js. app.js builds the scene from these numbers (range/heightfield.js 'terraces', range/oasis.js 'olive', range/scenery.js, range/backdrop.js 'hills').
import { desert } from './desert.js';

export const sicily = {
  ...desert,
  id: 'sicily',
  climate: { tempC: 29, humidityPct: 45, pressureMb: 1014 },   // Sicily in July
  light: { sunColour: 0xffcf96, sun: 3.6, sky: '#cdbda0', ground: 0x8a7040, hemi: 1.3 },   // a warm, golden Sicilian light
  title: 'Sicilian fields',
  seed: 4,
  terrain: 'terraces',
  ground: { base: [0.36, 0.40, 0.18], speck: 0.07, texture: 'grass', fields: { w: 150, h: 190, alt: [[0.36, 0.40, 0.18], [0.46, 0.42, 0.20], [0.30, 0.36, 0.16], [0.52, 0.44, 0.24], [0.40, 0.32, 0.17]] } },        // dry grass and earth
  clouds: { cover: 0.35, offset: [2500, 6500] },
  scatter: [
    { seed: 7, pebbles: 500, scrub: 120, rocks: 40 },
    { seed: 13, radius: 380, pebbles: 1, scrub: 90, rocks: 60 },
  ],
  backdrop: { seed: 8, style: 'hills', volcano: { x: 5200, z: -16500, height: 2100, width: 9000 } },
  trees: { seed: 31, count: 110, kind: 'olive', groves: [
    { x: -72, z: -180, r: 24 }, { x: 74, z: -300, r: 26 }, { x: -76, z: -470, r: 26 }, { x: 80, z: -640, r: 32 }, { x: -85, z: -760, r: 34 },
    { x: -140, z: -120, r: 45 }, { x: -210, z: -330, r: 60 }, { x: 175, z: -200, r: 50 }, { x: -120, z: -560, r: 55 },
    { x: 220, z: -520, r: 60 }, { x: -260, z: -820, r: 70 }, { x: 190, z: -880, r: 55 },
  ] },
  scenery: [
    { kind: 'farmhouse', x: -82, z: -250, yaw: 0.35 },
    { kind: 'farmhouse', x: 150, z: -690, yaw: -0.5, size: 1.2 },
    { kind: 'wall', from: [-60, -60], to: [-60, -330] }, { kind: 'wall', from: [62, -150], to: [62, -460] },
    { kind: 'wall', from: [-60, -330], to: [-190, -330] }, { kind: 'wall', from: [62, -460], to: [200, -460] },
    { kind: 'wall', from: [-60, -640], to: [-60, -900] },
    { kind: 'bridge', x: 110, z: -420 },
  ],
};
