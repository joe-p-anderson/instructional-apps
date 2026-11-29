// Aether Tool: the recorded-readings pieces the reading Modes share (Fizeau now, M–M later):
// a small readings table for under a plot, and Copy CSV. The readings themselves live in the
// Mode and are not State (State publishes only their count); they leave only through Copy CSV.
// The CSV text itself is the engine's (csvText, fizeauCsv).
//
//   readingsTable({ name, cols: [{ name, digits }] }) -> { el, set(rows) }
//     el    .ae-readings: a scrolling table (named `name`), header row from cols, an empty-row
//           hint "No readings yet". set(rows) shows rows (arrays of numbers) newest last and
//           scrolls to the newest. Put it in the plot Display under the canvas (.ae-plot is a
//           flex column; the table keeps a short fixed height so the Display never overflows).
//   copyButton({ id = 'copy-csv', text }) -> a v1 button Control "Copy CSV", plus `row`
//           (.ae-copy: the button and a status span; append row, not el). text() returns the
//           CSV. copyText(text, root, status) is the copy itself. It copies with the
//           least-squares Tool's pattern: navigator.clipboard.writeText, and on failure a
//           textarea + execCommand('copy') fallback; the status says "Copied!" or "Copy failed".

import { button, h } from '../../framework/v1/ui-kit.js';

const fmt = (x, digits) => {
  const t = Number(x).toFixed(digits);
  return t.startsWith('-') ? `−${t.slice(1)}` : t;
};

export function readingsTable({ name = 'Readings', cols }) {
  const body = h('tbody');
  const wrap = h('div', { class: 'ae-readings', role: 'region', 'aria-label': name, tabindex: '0' },
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '#'), ...cols.map((c) => h('th', { scope: 'col' }, c.name)))),
      body));
  function set(rows) {
    body.replaceChildren(...(rows.length
      ? rows.map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), ...r.map((x, j) => h('td', {}, fmt(x, cols[j].digits)))))
      : [h('tr', { class: 'ae-readings-empty' }, h('td', { colspan: String(cols.length + 1) }, 'No readings yet'))]));
    wrap.scrollTop = wrap.scrollHeight;
  }
  set([]);
  return { el: wrap, set };
}

/** Copy text to the clipboard; status (an element) says how it went, then clears. */
export async function copyText(text, root, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied!';
  } catch {
    const ta = h('textarea', { 'aria-label': 'CSV data' });
    ta.value = text; root.append(ta); ta.select();
    status.textContent = document.execCommand?.('copy') ? 'Copied!' : 'Copy failed';
    ta.remove();
  }
  setTimeout(() => { status.textContent = ''; }, 1400);
}

export function copyButton({ id = 'copy-csv', text }) {
  const status = h('span', { class: 'ae-copy-status', role: 'status' });
  const ctl = button({ id, name: 'Copy CSV', onClick: () => copyText(text(), ctl.el.closest('.ae-tool') ?? document.body, status) });
  return Object.assign(ctl, { row: h('div', { class: 'ae-copy' }, ctl.el, status) });
}
