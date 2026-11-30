// Muon Time Dilation Tool: Controls both Modes share (DOM).
//
//   ironStepper({ value, onChange }) -> Control 'layers'   − and + around the layer count, 0–MAX_LAYERS

import { createControl } from '../../framework/v1/control.js';
import { h } from '../../framework/v1/ui-kit.js';
import { MAX_LAYERS, readLayers } from './engine.js';

/** The iron stepper: − and + around the layer count. */
export function ironStepper({ value, onChange }) {
  let layers = value;
  const less = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Remove a layer', title: 'Remove a layer' }, '−');
  const more = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Add a layer', title: 'Add a layer' }, '+');
  const count = h('span', { class: 'mu-step-value', 'aria-live': 'polite' });
  const el = h('div', { class: 'mu-stepper', role: 'group', 'aria-label': 'Iron layers' },
    h('span', { class: 'mu-toolbar-label' }, 'Iron'), less, count, more);
  const refresh = () => {
    count.textContent = `${layers} layer${layers === 1 ? '' : 's'}`;
    if (!ctl.isLocked()) { less.disabled = layers <= 0; more.disabled = layers >= MAX_LAYERS; }
  };
  const set = (v) => { const n = readLayers(v); if (n === null) return; layers = n; refresh(); onChange(layers); };
  less.addEventListener('click', () => set(layers - 1));
  more.addEventListener('click', () => set(layers + 1));
  const ctl = createControl({ id: 'layers', label: 'Iron layers', el, get: () => layers, set, onLock: (locked) => { if (!locked) refresh(); } });
  refresh();
  return { ...ctl, refresh };
}
