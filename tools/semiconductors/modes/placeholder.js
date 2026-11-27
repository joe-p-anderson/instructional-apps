// Semiconductors Tool: a placeholder Mode body for a Mode not built yet. Its one Display (id =
// the Mode id) draws a short message on a canvas; it has no Controls, its State is just
// { mode }, and serialize() is {}. Bulk and Junction use it until their tickets replace it.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, section } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { prepCanvas, redrawOnResize, snapshotOf, text } from '../draw.js';
import { toolStyles } from '../styles.js';

export function mountPlaceholder(container, { id, title, label, message }) {
  const changes = createEmitter();
  const cv = h('canvas', { class: 'sc-canvas' });
  const root = h('div', { class: 'fw-tool sc-tool', 'data-tool': 'semiconductors', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section(title, h('p', { class: 'fw-hint' }, `${title} Mode is coming soon.`))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display', 'data-display': id }, cv)));
  container.append(root);

  function draw() {
    const colors = plotTheme(root);
    const { ctx, W, H } = prepCanvas(cv, colors);
    text(ctx, message, { x: W / 2, y: H / 2 }, colors, { size: 16 });
  }
  const stopResizing = redrawOnResize(root, draw);
  draw();

  const getState = () => ({ mode: id });
  return {
    state: {
      snapshot: getState,
      describe: () => ({ mode: { label: 'Mode', unit: '' } }),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([]),
    displays: [{ id, label, snapshot: snapshotOf(cv, draw) }],
    serialize: () => ({}),
    restore() { changes.emit(getState()); },
    resize: draw,
    destroy() { stopResizing(); changes.clear(); root.remove(); },
  };
}
