// Muon Time Dilation Tool: Controls both Modes share (DOM).
//
//   siteSelect({ value, onChange }) -> Control 'site'      Mt. Washington or Cambridge
//   ironStepper({ value, onChange }) -> Control 'layers'   − and + around the layer count, 0–MAX_LAYERS
//   thicknessReadout() -> { el, update(layers) }           'Iron thickness' in ft and g/cm² (not a Control)
//   segmented({ id, label, options: [{ value, label }], value, read, onChange }) -> Control
//       one of a few buttons pressed (aria-pressed; the page's Mode tabs are the tabs): the
//       Detector setup plot switch and the Exposure length. read(v) gives the value or null.
//   restoreSetup(saved, [[key, control, read], ...])
//       sets each Control from saved[key] where read(saved[key]) isn't null, and ignores the rest

import { createControl } from '../../framework/v1/control.js';
import { h, metric, select } from '../../framework/v1/ui-kit.js';
import { MAX_LAYERS, SITES, SITE_IDS, ironOf, readLayers } from './engine.js';

/** The Site selector. */
export function siteSelect({ value, onChange }) {
  return select({ id: 'site', name: 'Site', label: 'Site',
    options: SITE_IDS.map((s) => ({ value: s, label: SITES[s].label })), value, onChange });
}

/** The iron stepper: − and + around the layer count. */
export function ironStepper({ value, onChange }) {
  let layers = value;
  const less = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Remove a layer', title: 'Remove a layer' }, '−');
  const more = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Add a layer', title: 'Add a layer' }, '+');
  const count = h('span', { class: 'mu-step-value', 'aria-live': 'polite' });
  const el = h('div', { class: 'mu-stepper', role: 'group', 'aria-label': 'Iron layers' },
    h('span', { class: 'mu-control-label' }, 'Iron'), less, count, more);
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

/** The 'Iron thickness' readout, in ft and g/cm². */
export function thicknessReadout() {
  const m = metric({ name: 'Iron thickness', label: 'Thickness',
    format: ({ ft, gcm2 }) => `${ft.toFixed(2)} ft · ${gcm2.toFixed(0)} g/cm²` });
  m.el.classList.add('mu-thickness');
  return { el: m.el, update: (layers) => m.update(ironOf(layers)) };
}

/** A segmented Control: one of a few buttons pressed. */
export function segmented({ id, label, options, value, read, onChange }) {
  let current = value;
  const buttons = options.map((o) => {
    const b = h('button', { type: 'button', class: 'fw-button mu-seg' }, o.label);
    b.addEventListener('click', () => set(o.value));
    return [o.value, b];
  });
  const el = h('div', { class: 'mu-segs', role: 'group', 'aria-label': label }, ...buttons.map(([, b]) => b));
  const refresh = () => buttons.forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === current)));
  function set(v) { const r = read(v); if (r === null) return; current = r; refresh(); onChange(current); }
  refresh();
  return createControl({ id, label, el, get: () => current, set });
}

/** Set each Control from what was saved, where it can be read. */
export function restoreSetup(saved, entries) {
  for (const [key, control, read] of entries) {
    const v = read(saved?.[key]);
    if (v !== null) control.set(v);
  }
}
