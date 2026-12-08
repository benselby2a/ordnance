// Loads data objects: converts every { v, u, src, conf } to SI and fails
// loudly. Task 1.B3. See docs/conventions.md (Data files).
import { toSI, isUnit } from '../core/units.js';
import sources from './sources.js';
import required from './required.js';

const isLeaf = (x) => x !== null && typeof x === 'object' && !Array.isArray(x) && 'v' in x;

function convert(node, path, req) {
  if (isLeaf(node)) {
    if (node.v === null || node.v === undefined) throw new Error(`${path}: value is null`);
    if (typeof node.src !== 'string' || !Object.prototype.hasOwnProperty.call(sources, node.src)) {
      throw new Error(`${path}: source ID ${JSON.stringify(node.src)} is not in data/sources.js`);
    }
    if (node.conf === 'E' && req.includes(path)) {
      throw new Error(`${path}: an estimate (E) is not allowed in a required field`);
    }
    if (node.u === undefined || node.u === null || node.u === '') return node.v; // unitless: a label or a count
    if (!isUnit(node.u)) throw new Error(`${path}: unknown unit ${JSON.stringify(node.u)}`);
    if (typeof node.v !== 'number') throw new Error(`${path}: value must be a number for unit ${node.u}`);
    return toSI(node.v, node.u);
  }
  if (Array.isArray(node)) return node.map((x, i) => convert(x, `${path}[${i}]`, req));
  if (node !== null && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = convert(node[k], path ? `${path}.${k}` : k, req);
    return out;
  }
  return node; // plain fields such as id and name
}

/**
 * Throws if: the unit is unknown; a value is null; the source ID is not in
 * data/sources.js; or an 'E' (estimate) value sits in a field listed in
 * data/required.js.
 * @param {object} obj  a data object (gun, ammunition, target)
 * @param {string} kind key into data/required.js
 * @returns {object} the same shape with every { v, u } replaced by an SI number
 */
export function load(obj, kind) {
  if (!Object.prototype.hasOwnProperty.call(required, kind)) throw new Error(`unknown data kind: ${kind}`);
  return convert(obj, '', required[kind]);
}
