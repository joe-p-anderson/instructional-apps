// Diodes Tool: small helpers both Modes use, for building the Key's colour swatches. Read-out
// text comes from framework/v1/format.js, and the Setup/restore number check is tool.js's
// readsAsNumber.
//
//   swatch(key, cls)              HTML for a colour swatch (.dd-swatch[data-color=key]), for a
//                                 toggle's label; draw.js paintSwatches colours it
//   legendRow(key, html, cls)     a Key row: a swatch, then the html text

import { h } from '../../framework/v1/ui-kit.js';

export const swatch = (key, cls = '') => `<span class="fw-legend-line dd-swatch ${cls}" data-color="${key}"></span>`;

export const legendRow = (key, html, cls = '') => h('div', { class: 'fw-legend-row' },
  h('span', { class: `fw-legend-line dd-swatch ${cls}`, 'data-color': key }), h('span', { html }));
