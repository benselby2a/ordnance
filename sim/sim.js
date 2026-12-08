// The glue: takes a shot, runs the physics core, and announces what happened through
// events (sim/events.js). Features (renderer, report card, sounds) listen to events and
// never reach into the core. Task 1.L6.
import { fly } from '../core/exterior.js';
import { sin, cos, atan2 } from '../core/dmath.js';
import { createBus, EVENTS } from './events.js';
import { trunnionRender, toRender, ballisticGround } from './frames.js';

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

/**
 * Result hash: FNV-1a over the bit patterns of the numbers that define a shot, so two
 * devices that disagree in the last bit give different hashes (shared links carry it).
 * @param {number[]} nums
 * @returns {string} 8 hex digits
 */
export function hashNumbers(nums) {
  let h = 0x811c9dc5;
  for (const x of nums) {
    f64[0] = x;
    for (const w of [u32[0], u32[1]]) {
      for (let b = 0; b < 4; b++) { h ^= (w >>> (8 * b)) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; }
    }
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * @typedef {Object} ShotSpec
 * @property {{id:string, mass:number, diameter:number, cd:Array<[number,number]>, formFactor:number, muzzleVelocity:number}} round  SI
 * @property {number} elevation  rad above the line of fire
 * @property {number} traverse   rad to the right
 * @property {import('../core/atmosphere.js').Conditions} conditions
 * @property {number} seed
 * @property {(x:number, z:number)=>number} [groundAtRender]  render-frame ground height; default flat
 */

/**
 * @param {{ range: typeof import('../data/range.js').default, bus?: ReturnType<typeof createBus> }} cfg
 */
export function createSim({ range, bus = createBus() }) {
  const origin = trunnionRender(range);
  let clock = 0;
  return {
    bus, origin,
    /** Fire one shot. Computes the whole flight at once; the renderer plays it back by time. */
    fire(spec) {
      const { round, elevation, traverse, conditions, seed } = spec;
      const ce = cos(elevation);
      const vel = [round.muzzleVelocity * ce * cos(traverse), round.muzzleVelocity * sin(elevation), round.muzzleVelocity * ce * sin(traverse)];
      const t0 = clock;
      const flight = fly(round, { pos: [0, 0, 0], vel }, conditions, {
        baseHeight: origin.y,
        groundAt: spec.groundAtRender ? ballisticGround(spec.groundAtRender, origin) : undefined,
      });
      if (!flight.impact) throw new Error('the shot never reached the ground (bad aim, or it started below the surface)');   // before any event
      bus.emit(EVENTS.fired, { t: t0, seed, round: round.id });
      bus.emit(EVENTS.shotExit, { t: t0, pos: { x: 0, y: 0, z: 0 }, vel: { x: vel[0], y: vel[1], z: vel[2] }, muzzleSpeed: round.muzzleVelocity });
      const hit = flight.impact;
      let apex = 0;
      for (let i = 1; i < flight.r.length; i += 3) apex = Math.max(apex, flight.r[i]);
      const speed = Math.sqrt(hit.vel[0] * hit.vel[0] + hit.vel[1] * hit.vel[1] + hit.vel[2] * hit.vel[2]);
      const angle = atan2(Math.abs(hit.vel[1]), Math.sqrt(hit.vel[0] * hit.vel[0] + hit.vel[2] * hit.vel[2]));
      const rangeFlat = Math.sqrt(hit.pos[0] * hit.pos[0] + hit.pos[2] * hit.pos[2]);
      clock = t0 + hit.t;
      bus.emit(EVENTS.impact, {
        t: clock, pos: { x: hit.pos[0], y: hit.pos[1], z: hit.pos[2] }, vel: { x: hit.vel[0], y: hit.vel[1], z: hit.vel[2] },
        speed, angle, rangeFlat, timeOfFlight: hit.t, surface: 'ground',
      });
      const result = {
        elevation, traverse, timeOfFlight: hit.t, rangeFlat, remainingVelocity: speed, apex,
        hash: hashNumbers([elevation, traverse, round.muzzleVelocity, hit.t, ...hit.pos, ...hit.vel]),
      };
      bus.emit(EVENTS.shotResult, result);
      return {
        result,
        // Samples in the render frame, for playback: t (s), positions (x, y, z per sample).
        trajectory: { t: flight.t, pos: renderPositions(flight.r, origin) },
      };
    },
  };
}

function renderPositions(r, origin) {
  const out = new Float64Array(r.length);
  for (let i = 0; i < r.length; i += 3) {
    const p = toRender({ x: r[i], y: r[i + 1], z: r[i + 2] }, origin);
    out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z;
  }
  return out;
}
