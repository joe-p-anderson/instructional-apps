// Semiconductors Tool, Bulk Mode: one slab's band diagram, f(E) strip and real-space row.
// A placeholder for now (./placeholder.js): Display 'bulk', State { mode: 'bulk' }, no Controls.

import { mountPlaceholder } from './placeholder.js';

export const id = 'bulk';
export const title = 'Bulk';

export const mount = (container) => mountPlaceholder(container, { id, title, label: 'Slab band diagram',
  message: 'Bulk Mode: coming soon' });
