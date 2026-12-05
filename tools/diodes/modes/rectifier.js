// Diodes Tool, Rectifier Mode: a placeholder until the rectifier tickets (06–08) build the
// half-wave and bridge circuits, assume-and-verify and the v_out strip.
//
// Setup: { model, V_on, n, I0, T } (../diode-controls.js).
// State: mode ('rectifier'), model ('ideal' or 'shockley'), V_on (V), n, I0 (A), T (°C), V_T (V).
// Controls: the shared diode Controls of ../diode-controls.js ('model', 'V_on', 'n', 'I0', 'T').
// Displays: 'schematic', which says the circuits are still to come.
// serialize() is { model, V_on, n, I0, T }; restore() ignores non-numbers, clamps, and reports once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { DIODE_KEYS, DIODE_STATE_INFO, diodeControls } from '../diode-controls.js';
import { centredText, prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { toolStyles } from '../styles.js';

export const id = 'rectifier';
export const title = 'Rectifier';
export const setupKeys = [...DIODE_KEYS];

const STATE_INFO = { mode: { label: 'Mode', unit: '' }, ...DIODE_STATE_INFO };

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const diode = diodeControls({ start: setup, onChange: () => { if (!quiet) update(); } });
  const getState = () => ({ mode: id, ...diode.state() });

  const cv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Rectifier schematic (to come)' });
  const root = h('div', { class: 'fw-tool dd-tool', 'data-tool': 'diodes', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' }, diode.el),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'dd-displays' },
        h('div', { class: 'fw-display', 'data-display': 'schematic' }, cv))));
  container.append(root);

  let colors = null;
  function draw() {
    if (!colors) colors = plotTheme(root);
    const { ctx, W, H } = prepCanvas(cv, colors);
    centredText(ctx, 'The half-wave and bridge rectifiers are still to come.', { x: W / 2, y: H / 2 }, colors);
  }
  function update() { draw(); changes.emit(getState()); }

  const stopResizing = redrawOnResize(root, draw);
  update();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry({ ...diode.controls }),
    displays: [{ id: 'schematic', label: 'Schematic', snapshot: snapshotOf(cv, draw) }],
    serialize: () => diode.serialize(),
    restore(saved = {}) {
      quiet = true;
      try { diode.restore(saved ?? {}); } finally { quiet = false; }
      update();
    },
    resize: () => { colors = plotTheme(root); draw(); },
    destroy() { stopResizing(); changes.clear(); root.remove(); },
  };
}
