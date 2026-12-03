// Aether Tool: the recorded-readings pieces the reading Modes share (Fizeau, Michelson–Morley):
// the recorded readings with their table and the pane that tabs it with the plot, and Copy CSV.
// The readings are not State (State publishes only their count); they leave only through Copy
// CSV. The CSV text itself is the engine's (csvText, fizeauCsv, mmCsv).
//
//   recordedReadings({ plot, cols: [{ name, digits }], row(r), onChange() }) ->
//       { list, el, add(r), replace(i, r), reset(), lock(locked) }
//     The Mode's readings in the order recorded, and their view: `list` is the array itself (read
//     it to draw and for the CSV; change it only through these calls). el is the plot pane
//     (plotPane below) with `plot`, the plot canvas, on its Plot tab and the readings table on its
//     Readings tab, each reading shown as row(r), an array of numbers in cols' order. add(r) and
//     replace(i, r) record a reading; the table's × and Clear all delete them. Each of these
//     updates the table and the tab's count, then calls onChange() (the Mode's redraw and State
//     report). reset() empties the list and updates the view without onChange, for a Mode that
//     reports the change itself. lock(locked) locks the table's × and Clear all (the Mode does it
//     with Record).
//   copyButton({ id = 'copy-csv', text }) -> a v1 button Control "Copy CSV", plus `row`
//           (.ae-copy: the button and a status span; append row, not el). text() returns the
//           CSV. copyText(text, root, status) is the copy itself. It copies with the
//           least-squares Tool's pattern: navigator.clipboard.writeText, and on failure a
//           textarea + execCommand('copy') fallback; the status says "Copied!" or "Copy failed".
//
// The two pieces recordedReadings is made of (not exported):
//   readingsTable({ name, cols, onDelete(i), onClear() }) -> { el, set(rows), lock(locked) }
//     el    .ae-readings-box: a "Clear all" button over .ae-readings, a scrolling table (a region
//           named `name`) with a header row from cols and an empty-row hint "No readings yet".
//           set(rows) shows rows (arrays of numbers) in the order given, newest last, and scrolls
//           to the newest. Each row ends in a × button "Delete reading k" that calls onDelete(k − 1)
//           at once. Clear all asks first: one press turns it into "Clear all readings? Yes" for
//           CONFIRM_MS, and a second press in that time calls onClear(). lock(locked) disables
//           Clear all and every ×.
//   plotPane({ id = 'plot', plot, table }) -> { el, count(n) }
//     el    the .fw-display (data-display = id) that holds the plot canvas and the readings table
//           in one pane, with tabs "Plot" and "Readings (n)" over them; it opens on Plot, and only
//           a tab press changes the tab. Both panes share one grid cell and the hidden one is
//           only invisible, so the plot canvas keeps its size and a snapshot of it never changes
//           with the tab. count(n) sets the n in the Readings tab. (Not the framework's
//           createTabs, which is the frame's Mode/Part tab row; these tabs are inside one Display.)

import { button, h } from '../../framework/v1/ui-kit.js';

const fmt = (x, digits) => {
  const t = Number(x).toFixed(digits);
  return t.startsWith('-') ? `−${t.slice(1)}` : t;
};

const CONFIRM_MS = 4000;

function readingsTable({ name = 'Readings', cols, onDelete = () => {}, onClear = () => {} }) {
  const body = h('tbody');
  const wrap = h('div', { class: 'ae-readings', role: 'region', 'aria-label': name, tabindex: '0' },
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '#'), ...cols.map((c) => h('th', { scope: 'col' }, c.name)),
        h('th', { scope: 'col', 'aria-label': 'Delete' }))),
      body));
  const clear = h('button', { type: 'button', class: 'fw-button ae-clear' }, 'Clear all');
  let confirmTimer = 0; // set while Clear all waits for its second press
  let locked = false;
  const disarm = () => { clearTimeout(confirmTimer); confirmTimer = 0; clear.textContent = 'Clear all'; };
  clear.addEventListener('click', () => {
    if (!confirmTimer) {
      clear.textContent = 'Clear all readings? Yes';
      confirmTimer = setTimeout(disarm, CONFIRM_MS);
      return;
    }
    disarm();
    onClear();
  });
  const del = (i) => h('button', { type: 'button', class: 'ae-delete', 'aria-label': `Delete reading ${i + 1}`,
    title: 'Delete this reading', disabled: locked, onclick: () => onDelete(i) }, '×');
  function set(rows) {
    body.replaceChildren(...(rows.length
      ? rows.map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), ...r.map((x, j) => h('td', {}, fmt(x, cols[j].digits))),
        h('td', {}, del(i))))
      : [h('tr', { class: 'ae-readings-empty' }, h('td', { colspan: String(cols.length + 2) }, 'No readings yet'))]));
    wrap.scrollTop = wrap.scrollHeight;
  }
  set([]);
  function lock(on) {
    locked = on;
    disarm();
    clear.disabled = on;
    for (const b of body.querySelectorAll('.ae-delete')) b.disabled = on;
  }
  return { el: h('div', { class: 'ae-readings-box' }, h('div', { class: 'ae-readings-bar' }, clear), wrap), set, lock };
}

let paneCount = 0;

function plotPane({ id = 'plot', plot, table }) {
  const key = `ae-pane-${++paneCount}`;
  const tab = (which, text) => h('button', { type: 'button', class: 'ae-tab', role: 'tab', id: `${key}-${which}-tab`,
    'aria-controls': `${key}-${which}`, 'aria-selected': 'false', tabindex: '-1' }, text);
  const tabs = { plot: tab('plot', 'Plot'), readings: tab('readings', 'Readings (0)') };
  const panes = {
    plot: h('div', { class: 'ae-pane', role: 'tabpanel', id: `${key}-plot`, 'aria-labelledby': `${key}-plot-tab` }, plot),
    readings: h('div', { class: 'ae-pane', role: 'tabpanel', id: `${key}-readings`, 'aria-labelledby': `${key}-readings-tab` },
      table.el),
  };
  function show(which) {
    for (const k of Object.keys(tabs)) {
      const on = k === which;
      tabs[k].setAttribute('aria-selected', String(on));
      tabs[k].tabIndex = on ? 0 : -1;
      panes[k].toggleAttribute('data-hidden', !on);
      panes[k].inert = !on;
    }
  }
  for (const [k, t] of Object.entries(tabs)) {
    t.addEventListener('click', () => show(k));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = k === 'plot' ? 'readings' : 'plot';
      show(next);
      tabs[next].focus();
      e.preventDefault();
    });
  }
  show('plot');
  const el = h('div', { class: 'fw-display ae-plot', 'data-display': id },
    h('div', { class: 'ae-tabs', role: 'tablist', 'aria-label': 'Plot or readings' }, tabs.plot, tabs.readings),
    h('div', { class: 'ae-panes' }, panes.plot, panes.readings));
  return { el, count(n) { tabs.readings.textContent = `Readings (${n})`; } };
}

export function recordedReadings({ plot, cols, row, onChange = () => {} }) {
  const list = [];
  const table = readingsTable({ name: 'Readings', cols,
    onDelete: (i) => { list.splice(i, 1); changed(); },
    onClear: () => { list.length = 0; changed(); } });
  const pane = plotPane({ plot, table });
  function show() {
    table.set(list.map(row));
    pane.count(list.length);
  }
  function changed() {
    show();
    onChange();
  }
  return {
    list,
    el: pane.el,
    add(r) { list.push(r); changed(); },
    replace(i, r) { list[i] = r; changed(); },
    reset() { list.length = 0; show(); },
    lock: (on) => table.lock(on),
  };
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
