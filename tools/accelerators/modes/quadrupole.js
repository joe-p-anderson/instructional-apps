// Particle Accelerators Tool, Quadrupole Mode: a placeholder holding the shared Controls (see
// placeholder.js for its Setup, State, Controls and Display). The Quadrupole Mode's own tickets
// replace this module, keeping the shared Controls' ids.

import { mountPlaceholder } from './placeholder.js';

export const id = 'quadrupole';
export const title = 'Quadrupole';
export const setupKeys = ['particle', 'relativity'];

export const mount = (container, setup = {}) => mountPlaceholder(container, setup, { id, title, timed: false });
