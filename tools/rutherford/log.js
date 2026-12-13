// Rutherford Scattering Tool: the Counting Mode's Measurement log table (DOM), after ticket 01's
// verdict (log C with layout D): all 13 columns at full width, one row per Measurement, newest at
// the bottom (the CSV's order), a header row starting each new setup, rate-high rows in red.
//
//   setupOf(m) -> { key, name }      the setup a Measurement belongs to, for the log's header
//       rows and the plot's colours: machine, beam, K, foil slot (element and thickness) and
//       collimator. name reads 'α²⁺ 5.00 MeV (RBS tandem) · Au 0.05 µm · Wide collimator'.
//   createLog({ onDelete(n) }) -> { el, set(measurements), lock(locked) }
//     el      a scrolling region named 'Measurement log' holding the table (.rf-log); its rows
//             are tr.rf-row, its header rows tr.rf-group
//     set(measurements)  shows them in the order given and scrolls to the newest
//     Each row ends in a × button 'Delete Measurement n' that calls onDelete(n) at once.
//     lock(locked) disables every ×.

import { h } from '../../framework/v1/ui-kit.js';
import { BEAMS } from './particles.js';
import { COLLIMATORS, MACHINES, foilName } from './apparatus.js';
import { beamTimeName, chargeName, currentName } from './format.js';

const kText = (m) => m.K.toFixed(MACHINES[m.machine].kDecimals);

export function setupOf(m) {
  return {
    key: [m.machine, m.beam, kText(m), m.foil, m.thickness, m.collimator].join('|'),
    name: `${BEAMS[m.beam].name} ${kText(m)} MeV (${MACHINES[m.machine].name}) · ${foilName(m)} · ${COLLIMATORS[m.collimator].name} collimator`,
  };
}

const COLUMNS = ['#', 'Machine', 'Beam', 'K (MeV)', 'Foil', 't (µm)', 'Collimator', 'θ (°)', 'Charge', 'Current', 'Beam time', 'Counts', 'Rate high'];

const cells = (m) => [String(m.n), MACHINES[m.machine].name, BEAMS[m.beam].name, kText(m), m.foil, m.thickness.toFixed(2),
  COLLIMATORS[m.collimator].name, m.angle.toFixed(1), chargeName(m.charge), currentName(m.current), beamTimeName(m.beamTime),
  String(m.counts), m.rateHigh ? 'yes' : 'no'];

export function createLog({ onDelete }) {
  const body = h('tbody');
  const el = h('div', { class: 'rf-log-wrap', role: 'region', 'aria-label': 'Measurement log', tabindex: '0' },
    h('table', { class: 'rf-log' },
      h('thead', {}, h('tr', {}, ...COLUMNS.map((c) => h('th', { scope: 'col' }, c)), h('th', { scope: 'col', 'aria-label': 'Delete' }))),
      body));
  let locked = false;

  function set(measurements) {
    const rows = [];
    let last = null;
    for (const m of measurements) {
      const setup = setupOf(m);
      if (setup.key !== last) rows.push(h('tr', { class: 'rf-group' }, h('td', { colspan: String(COLUMNS.length + 1) }, setup.name)));
      last = setup.key;
      rows.push(h('tr', { class: `rf-row${m.rateHigh ? ' rf-rate-high' : ''}` },
        ...cells(m).map((c) => h('td', {}, c)),
        h('td', {}, h('button', { type: 'button', class: 'rf-delete', 'aria-label': `Delete Measurement ${m.n}`,
          title: 'Delete this Measurement', disabled: locked, onclick: () => onDelete(m.n) }, '×'))));
    }
    if (!rows.length) rows.push(h('tr', { class: 'rf-empty' }, h('td', { colspan: String(COLUMNS.length + 1) }, 'No Measurements yet. Press Take measurement.')));
    body.replaceChildren(...rows);
    el.scrollTop = el.scrollHeight;
  }

  function lock(on) {
    locked = on;
    for (const b of body.querySelectorAll('.rf-delete')) b.disabled = on;
  }

  set([]);
  return { el, set, lock };
}
