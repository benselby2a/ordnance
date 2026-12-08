// The contract between the sim and everything that displays or reacts to it.
// Features listen for these events; they never read sim state directly.
// Lead-only: change at kick-off or in its own commit, never inside a lane.
// All values SI, ballistic frame (docs/conventions.md) unless stated.

/**
 * @typedef {Object} Vec3 @property {number} x @property {number} y @property {number} z
 *
 * @typedef {Object} FiredEvent        the shot left the breech
 * @property {number} t  sim time, s
 * @property {number} seed  shot seed
 * @property {string} round  round id, e.g. 'qf6pdr-ap'
 *
 * @typedef {Object} ShotExitEvent     the shot left the muzzle
 * @property {number} t @property {Vec3} pos @property {Vec3} vel @property {number} muzzleSpeed
 *
 * @typedef {Object} FlightSampleEvent one step of a shell in flight (for the renderer)
 * @property {number} t @property {Vec3} pos @property {Vec3} vel
 *
 * @typedef {Object} ImpactEvent       the shot hit the ground or a target
 * @property {number} t @property {Vec3} pos @property {Vec3} vel
 * @property {number} speed  m/s @property {number} angle  radians from the surface
 * @property {number} rangeFlat  m, horizontal distance from the trunnion
 * @property {number} timeOfFlight  s
 * @property {string} surface  'ground' or a target id
 *
 * @typedef {Object} ShotResultEvent   everything the numbers card needs
 * @property {number} elevation  rad @property {number} traverse  rad
 * @property {number} timeOfFlight  s @property {number} rangeFlat  m
 * @property {number} remainingVelocity  m/s @property {number} apex  m
 * @property {string} hash  result hash, the same on every device for the same inputs
 */

export const EVENTS = Object.freeze({
  fired: 'fired',
  shotExit: 'shotExit',
  flightSample: 'flightSample',
  impact: 'impact',
  shotResult: 'shotResult',
  // Added in later phases: breechOpened, breechClosed, penetration, componentHit, ...
});

/** A tiny event bus. Handlers run in the order added; emit is synchronous. */
export function createBus() {
  const handlers = new Map();
  return {
    on(name, fn) {
      if (!Object.values(EVENTS).includes(name)) throw new Error('unknown event: ' + name);
      if (!handlers.has(name)) handlers.set(name, []);
      handlers.get(name).push(fn);
    },
    emit(name, payload) {
      if (!Object.values(EVENTS).includes(name)) throw new Error('unknown event: ' + name);
      for (const fn of handlers.get(name) ?? []) fn(payload);
    },
  };
}
