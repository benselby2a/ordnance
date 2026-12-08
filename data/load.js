// Loads data objects: converts every { v, u, src, conf } to SI and fails
// loudly. Task 1.B3. See docs/conventions.md (Data files).

/**
 * Throws if: the unit is unknown; a value is null; the source ID is not in
 * data/sources.js; or an 'E' (estimate) value sits in a field listed in
 * data/required.js.
 * @param {object} obj  a data object (gun, ammunition, target)
 * @param {string} kind key into data/required.js
 * @returns {object} the same shape with every { v, u } replaced by an SI number
 */
export function load(obj, kind) { throw new Error('not implemented: load (task 1.B3)'); }
