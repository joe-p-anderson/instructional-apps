// Electron Diffraction Tool, Davisson–Germer Mode: the Collector readings table (DOM), for the
// readings' Display tab. One row per Collector reading, oldest first (the CSV's order).
//
//   createReadingsTable({ onDelete(n) }) -> { el, set(readings), showAzimuth(on) }
//     el      a scrolling region named 'Collector readings' holding the table (.ed-log)
//     set(readings)  shows them in the order given and scrolls to the newest
//     showAzimuth(on)  shows or hides the azimuth column (hidden in an Activity)
//     Each row ends in a × button 'Delete Collector reading n' that calls onDelete(n) at once.

import { h } from '../../framework/v1/ui-kit.js';
import { fixed } from '../../framework/v1/format.js';
import { AZIMUTH_COLUMN } from './readings.js';

const HEADS = ['#', '<i>V</i> (V)', '<i>φ</i> (°)', 'Azimuth (°)', 'Current (arb. units)'];

export function createReadingsTable({ onDelete }) {
  const body = h('tbody');
  let azimuth = true;
  const el = h('div', { class: 'ed-log-wrap', role: 'region', 'aria-label': 'Collector readings', tabindex: '0' },
    h('table', { class: 'ed-log' },
      h('thead', {}, h('tr', {}, ...HEADS.map((html) => h('th', { scope: 'col', html })), h('th', { scope: 'col', 'aria-label': 'Delete' }))),
      body));

  const head = el.querySelector('thead tr');
  const keep = (_, i) => azimuth || i !== AZIMUTH_COLUMN;
  let shown = [];

  function set(readings) {
    shown = readings;
    head.replaceChildren(...HEADS.filter(keep).map((html) => h('th', { scope: 'col', html })), h('th', { scope: 'col', 'aria-label': 'Delete' }));
    body.replaceChildren(...(readings.length
      ? readings.map((r) => h('tr', {},
        ...[String(r.n), fixed(r.V, 0), fixed(r.phi, 1), fixed(r.azimuth, 0), fixed(r.current, 2)].filter(keep).map((c) => h('td', {}, c)),
        h('td', {}, h('button', { type: 'button', class: 'ed-delete', 'aria-label': `Delete Collector reading ${r.n}`,
          title: 'Delete this Collector reading', onclick: () => onDelete(r.n) }, '×'))))
      : [h('tr', { class: 'ed-empty' }, h('td', { colspan: String(HEADS.length + 1) },
        'No Collector readings yet. Read the needle, type the current and press Record.'))]));
    el.scrollTop = el.scrollHeight;
  }

  function showAzimuth(on) {
    azimuth = Boolean(on);
    set(shown);
  }

  set([]);
  return { el, set, showAzimuth };
}
