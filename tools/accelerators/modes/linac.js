// Particle Accelerators Tool, Linac Mode: a placeholder holding the shared Controls (see
// placeholder.js for its Setup, State, Controls and Display). The Linac Mode's own tickets
// replace this module, keeping the shared Controls' ids.

import { mountPlaceholder } from './placeholder.js';

export const id = 'linac';
export const title = 'Linac';
export const setupKeys = ['particle', 'relativity'];

export const mount = (container, setup = {}) => mountPlaceholder(container, setup, { id, title, timed: true, speedUnit: 'gaps/s' });
