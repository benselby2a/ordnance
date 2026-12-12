// The rocky desert floor (hammada): the desert's shape with harder, greyer ground, more gravel and many more stones. Used by North Africa missions 1 and 2.
import { desert } from './desert.js';

export const hammada = {
  ...desert,
  id: 'hammada',
  title: 'Rocky desert',
  ground: { base: [0.58, 0.48, 0.36], speck: 0.16 },
  scatter: [
    { seed: 3, pebbles: 1100, scrub: 50, rocks: 80 },
    { seed: 9, radius: 380, pebbles: 1, scrub: 30, rocks: 160 },
  ],
};
