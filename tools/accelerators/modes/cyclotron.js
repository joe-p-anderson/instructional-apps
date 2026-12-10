// Particle Accelerators Tool, Cyclotron Mode: a placeholder holding the shared Controls (see
// placeholder.js for its Setup, State, Controls and Display). The Cyclotron Mode's own tickets
// replace this module, keeping the shared Controls' ids.

import { mountPlaceholder } from './placeholder.js';

export const id = 'cyclotron';
export const title = 'Cyclotron';
export const setupKeys = ['particle', 'relativity'];

export const mount = (container, setup = {}) => mountPlaceholder(container, setup, { id, title, timed: true, speedUnit: 'turns/s' });
