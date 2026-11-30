// Muon Time Dilation Tool, Oscilloscope Mode: a placeholder for now. Later tickets add the
// compact Site and iron Controls, the apparatus schematic, the live scope face, Exposures,
// photos, the Readings table and the CSV export (see .scratch/muon-decay/spec.md).
//
// Setup: { site, layers } (either), as in Detector setup; each Mode keeps its own State.
// State: mode ('scope'), site, layers.
// Controls: none yet. Displays: 'scope' (a note that the Mode is coming).
// serialize() is { site, layers }; restore() ignores what it can't read.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h } from '../../../framework/v1/ui-kit.js';
import { readLayers, readSite } from '../engine.js';
import { toolStyles } from '../draw.js';

export const id = 'scope';
export const title = 'Oscilloscope';
export const setupKeys = ['site', 'layers'];

const DEFAULTS = { site: 'summit', layers: 10 };
const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  site: { label: 'Site', unit: '' },
  layers: { label: 'Iron layers (3 in each)', unit: '' },
};

export function mount(container, setup = {}) {
  const changes = createEmitter();
  const values = { site: readSite(setup?.site) ?? DEFAULTS.site, layers: readLayers(setup?.layers) ?? DEFAULTS.layers };
  const getState = () => ({ mode: id, ...values });
  const root = h('div', { class: 'fw-tool mu-tool', 'data-tool': 'muons', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display mu-placeholder', 'data-display': 'scope' },
        h('p', {}, 'The oscilloscope, its Exposures and the Readings table are coming soon.'))));
  container.append(root);

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([]),
    displays: [{ id: 'scope', label: 'Oscilloscope', snapshot: async () => '' }],
    serialize: () => ({ ...values }),
    restore(saved = {}) {
      const s = readSite(saved?.site); if (s !== null) values.site = s;
      const n = readLayers(saved?.layers); if (n !== null) values.layers = n;
      changes.emit(getState());
    },
    destroy() { changes.clear(); root.remove(); },
  };
}
