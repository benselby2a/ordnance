// Flight through the air. Point mass with fixed-step RK4 (docs/physics.md §2);
// spin and drift are added in Phase 2 (§3). Task 1.L4.

/**
 * @typedef {Object} Projectile
 * @property {number} mass       kg
 * @property {number} diameter   m, reference diameter
 * @property {Array<[number, number]>} cd  drag coefficient against Mach, ascending Mach
 * @property {number} formFactor scales cd (fitted to the range table)
 */

/**
 * @typedef {Object} FlyOptions
 * @property {boolean} [spin=true]        false turns spin and drift off
 * @property {number}  [cd]               a constant Cd overrides the table
 * @property {'standard'|'constant'} [atmosphere='standard']  'constant' fixes density and sound speed at the ground values
 * @property {(h:number)=>number} [groundAt]  ground height under a point; default flat at y = 0
 * @property {number} [dt=0.001]          s, step
 * @property {number} [maxTime=120]       s
 */

/**
 * Fly one shot until it reaches the ground.
 * @param {Projectile} projectile
 * @param {{pos:[number,number,number], vel:[number,number,number]}} muzzle ballistic frame, SI
 * @param {import('./atmosphere.js').Conditions} conditions
 * @param {FlyOptions} [opts]
 * @returns {{t:Float64Array, r:Float64Array, v:Float64Array, impact:{t:number, pos:number[], vel:number[]}|null}}
 *   r and v hold x, y, z per sample (length 3 * n)
 */
export function fly(projectile, muzzle, conditions, opts = {}) { throw new Error('not implemented: fly (task 1.L4)'); }
