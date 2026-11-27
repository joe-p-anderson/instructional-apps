// Semiconductors Tool, Junction Mode: the p–n junction's band diagram, real-space row, ρ(x) and E(x).
// A placeholder for now (./placeholder.js): Display 'junction', State { mode: 'junction' }, no Controls.

import { mountPlaceholder } from './placeholder.js';

export const id = 'junction';
export const title = 'Junction';

export const mount = (container) => mountPlaceholder(container, { id, title, label: 'Junction band diagram',
  message: 'Junction Mode: coming soon' });
