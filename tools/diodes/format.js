// Diodes Tool: small helpers both Modes and the shared Controls use, for checking numbers and
// building the Key's colour swatches. Read-out text comes from framework/v1/format.js.
//
//   finite(v)                     v is a finite number or a numeric string (not null, '' or a boolean)
//   swatch(key, cls)              HTML for a colour swatch (.dd-swatch[data-color=key]), for a
//                                 toggle's label; draw.js paintSwatches colours it
//   legendRow(key, html, cls)     a Key row: a swatch, then the html text

import { h } from '../../framework/v1/ui-kit.js';

export const finite = (v) => v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

export const swatch = (key, cls = '') => `<span class="fw-legend-line dd-swatch ${cls}" data-color="${key}"></span>`;

export const legendRow = (key, html, cls = '') => h('div', { class: 'fw-legend-row' },
  h('span', { class: `fw-legend-line dd-swatch ${cls}`, 'data-color': key }), h('span', { html }));
