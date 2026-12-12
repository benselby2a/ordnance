// The environments a campaign can name. The desert and its rocky variant so far.
import { desert } from './desert.js';
import { hammada } from './hammada.js';
import { sicily } from './sicily.js';
import { normandy, beach } from './normandy.js';

export const ENVIRONMENTS = { desert, hammada, sicily, normandy, beach };
export const DEFAULT_ENVIRONMENT = 'desert';

/** The environment with this id, or the desert if the id is missing or unknown. */
export const environmentById = (id) => ENVIRONMENTS[id] || ENVIRONMENTS[DEFAULT_ENVIRONMENT];
