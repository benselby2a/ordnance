// The glue: takes a shot, runs the physics core, and announces what happened through
// events (sim/events.js). Features (renderer, report card, sounds) listen to events and
// never reach into the core. Task 1.L6.
import { traceInside, applyDamage, freshState, statusOf } from './tank.js';
import { fly } from '../core/exterior.js';
import { sin, cos, atan2 } from '../core/dmath.js';
import { createBus, EVENTS } from './events.js';
import { trunnionRender, toRender, ballisticGround } from './frames.js';
import { firstPlateHit, resolveHit } from './plates.js';
import { burstReport, burstOnVehicle, directBurst } from './burst.js';
import { resolveStructure } from './structure.js';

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
 * @property {object[]} [plates]  armour plates in the ballistic frame (sim/plates.js makePlate)
 * @property {object} [armourModel]  the constants of core/penetration.js; needed with plates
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
      const forPlate = (p) => (spec.targets && p.tgt != null ? spec.targets[p.tgt] : { tank: spec.tank, tankState: spec.tankState });
      const groundAt = spec.groundAtRender ? ballisticGround(spec.groundAtRender, origin) : undefined;
      let flight = fly(round, { pos: [0, 0, 0], vel }, conditions, { baseHeight: origin.y, groundAt });
      let armour = null, burstOn = null;
      if (spec.plates?.length && spec.armourModel) {
        const h = firstPlateHit(flight, spec.plates);
        const TG = h ? forPlate(h.plate) : null;   // the vehicle this plate belongs to (several can stand on the range)
        if (h && round.he) {   // a high-explosive round bursts on the first plate it meets
          const n = h.i + 1;
          flight = { ...flight, t: Float64Array.from([...flight.t.subarray(0, n), h.t]), r: Float64Array.from([...flight.r.subarray(0, 3 * n), ...h.pos]),
            v: Float64Array.from([...flight.v.subarray(0, 3 * n), ...h.vel]), impact: { t: h.t, pos: h.pos, vel: h.vel } };
          burstOn = h.plate.id;
          if (h.plate.tankId && TG.tank) {   // on a vehicle: thin skin gives way and it bursts inside, armour lets in only the fragments that can pass it
            const B = directBurst(round, TG.tank, h.plate, h.pos, h.vel), d = applyDamage(TG.tankState ?? freshState(), h.plate, { outcome: 'burst', inside: B.inside }, B.report, seed);
            armour = { tgt: h.plate.tgt, plateId: h.plate.id, outcome: 'burst', vLimit: 0, vResidual: 0, theta: 0, u: 0, w: 0, eEff: h.plate.e, shattered: false, spall: false, energyFraction: 0,
              speed: Math.sqrt(h.vel[0] ** 2 + h.vel[1] ** 2 + h.vel[2] ** 2), pos: h.pos, t: h.t, out: null, tank: { area: h.plate.area, effects: d.effects, state: d.state,
              status: statusOf(d.state, TG.tank), hits: [] } };
          }
        } else if (h) {
          const pen = round.penetrator ?? { d: round.diameter, m: round.mass, capped: !!round.capped };
          armour = h.plate.material && TG.tank ? resolveStructure(TG.tank, pen, h) : resolveHit(spec.armourModel, pen, h);
          armour.tgt = h.plate.tgt;
          const T = Array.from(flight.t.subarray(0, h.i + 1)), R = Array.from(flight.r.subarray(0, 3 * (h.i + 1))), V = Array.from(flight.v.subarray(0, 3 * (h.i + 1)));
          T.push(h.t); R.push(...h.pos); V.push(...h.vel);
          let impact = { t: h.t, pos: h.pos, vel: [0, 0, 0] };
          if (h.plate.tankId && TG.tank) {   // a tank: what the shot and its fragments do inside, folded into the tank's state
            const rep = armour.outcome === 'perforated' ? traceInside(TG.tank, h, armour, seed) : null;
            const d = applyDamage(TG.tankState ?? freshState(), h.plate, armour, rep, seed);
            armour.tank = { area: h.plate.area, effects: d.effects, state: d.state, status: statusOf(d.state, TG.tank), hits: rep ? rep.hits : [] };
            if (rep) {
              const L = Math.min(rep.depth, 3), sp = Math.sqrt(armour.out[0] ** 2 + armour.out[1] ** 2 + armour.out[2] ** 2);
              impact = { t: h.t + L / sp, pos: h.pos.map((q, k) => q + armour.out[k] / sp * L), vel: [0, 0, 0] };
              T.push(impact.t);
              R.push(...impact.pos);
              V.push(0, 0, 0);
              armour.out = null;
            }
          }
          if (armour.out) {   // through it or off it: fly on from the hit with what is left
            const rest = fly(round, { pos: h.pos, vel: armour.out }, conditions, { baseHeight: origin.y, groundAt, spin: false });
            for (let k = 1; k < rest.t.length; k++) {
              T.push(h.t + rest.t[k]);
              R.push(rest.r[3 * k], rest.r[3 * k + 1], rest.r[3 * k + 2]);
              V.push(rest.v[3 * k], rest.v[3 * k + 1], rest.v[3 * k + 2]);
            }
            if (rest.impact) impact = { t: h.t + rest.impact.t, pos: rest.impact.pos, vel: rest.impact.vel };
          }
          flight = { t: Float64Array.from(T), r: Float64Array.from(R), v: Float64Array.from(V), impact };
        }
      }
      if (!flight.impact) throw new Error('the shot never reached the ground (bad aim, or it started below the surface)');   // before any event
      if (spec.dry) return { result: { timeOfFlight: flight.impact.t, rangeFlat: Math.hypot(flight.impact.pos[0], flight.impact.pos[2]) } };   // a trial for the target's lead: no events, no clock
      bus.emit(EVENTS.fired, { t: t0, seed, round: round.id });
      bus.emit(EVENTS.shotExit, { t: t0, pos: { x: 0, y: 0, z: 0 }, vel: { x: vel[0], y: vel[1], z: vel[2] }, muzzleSpeed: round.muzzleVelocity });
      const hit = flight.impact;
      if (round.he && (spec.tank || spec.targets) && !burstOn) {   // a burst on the ground beside a vehicle: the nearest plate is its skin
        let near = null, nd = Infinity;
        for (const p of spec.plates) { const dd = Math.hypot(p.c[0] - hit.pos[0], p.c[1] - hit.pos[1], p.c[2] - hit.pos[2]); if (dd < nd) { nd = dd; near = p; } }
        if (near && nd < 12) {
          const NT = forPlate(near), d = applyDamage(NT.tankState ?? freshState(), near, { outcome: 'burst' }, burstOnVehicle(round, NT.tank, hit.pos, near.e), seed);
          armour = { tgt: near.tgt, plateId: 'ground', outcome: 'burst', vLimit: 0, vResidual: 0, theta: 0, u: 0, w: 0, eEff: near.e, shattered: false, spall: false, energyFraction: 0, speed: 0,
            pos: hit.pos, t: hit.t, out: [0, 0, 0], tank: { area: 'ground burst ' + nd.toFixed(1) + ' m away', effects: d.effects, state: d.state, status: statusOf(d.state, NT.tank), hits: [] } };
        }
      }
      let apex = 0;
      for (let i = 1; i < flight.r.length; i += 3) apex = Math.max(apex, flight.r[i]);
      const speed = Math.sqrt(hit.vel[0] * hit.vel[0] + hit.vel[1] * hit.vel[1] + hit.vel[2] * hit.vel[2]);
      const angle = atan2(Math.abs(hit.vel[1]), Math.sqrt(hit.vel[0] * hit.vel[0] + hit.vel[2] * hit.vel[2]));
      const rangeFlat = Math.sqrt(hit.pos[0] * hit.pos[0] + hit.pos[2] * hit.pos[2]);
      clock = t0 + hit.t;
      bus.emit(EVENTS.impact, {
        t: clock, pos: { x: hit.pos[0], y: hit.pos[1], z: hit.pos[2] }, vel: { x: hit.vel[0], y: hit.vel[1], z: hit.vel[2] },
        speed, angle, rangeFlat, timeOfFlight: hit.t, surface: armour && !armour.out ? armour.plateId : 'ground',
      });
      const result = {
        elevation, traverse, timeOfFlight: hit.t, rangeFlat, remainingVelocity: speed, apex,
        armour: armour && { tgt: armour.tgt, plateId: armour.plateId, outcome: armour.outcome, vLimit: armour.vLimit, vResidual: armour.vResidual, theta: armour.theta, u: armour.u, w: armour.w,
          eEff: armour.eEff, shattered: armour.shattered, spall: armour.spall, energyFraction: armour.energyFraction, material: armour.material ?? null, depth: armour.depth ?? null,
          speed: armour.speed, pos: { x: armour.pos[0], y: armour.pos[1], z: armour.pos[2] }, t: armour.t, tank: armour.tank ?? null },
        he: round.he ? burstReport(round, hit.pos, hit.vel, burstOn) : null,
        hash: hashNumbers([elevation, traverse, round.muzzleVelocity, hit.t, ...hit.pos, ...hit.vel, ...(armour ? [armour.vLimit, armour.vResidual, armour.theta] : [])]),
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
