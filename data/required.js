// Validation-critical fields, by data kind: field paths (dot-joined, as the
// loader walks them) that must NOT be estimates ('E'). PLAN.md section 9
// decides which values are critical; add real kinds here as data lands.
import sources from './sources.js';

/** The source IDs a data value may cite. */
export const SOURCE_IDS = Object.keys(sources);

export default {
  test: [],
  gun: [],   // no field is validation-critical yet; add paths here as real values land
  armour: [],
  panzer: [],
  he: [],
  soft: [],
  structure: [],
  'test-required': ['mass'],
};
