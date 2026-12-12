// The environments a campaign can name. Only the desert exists so far.
import { desert } from './desert.js';

export const ENVIRONMENTS = { desert };
export const DEFAULT_ENVIRONMENT = 'desert';

/** The environment with this id, or the desert if the id is missing or unknown. */
export const environmentById = (id) => ENVIRONMENTS[id] || ENVIRONMENTS[DEFAULT_ENVIRONMENT];
