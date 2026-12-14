// Rutherford Scattering Tool: the electronics rack strip under the Display tabs (DOM), after
// ticket 01's verdict (instruments C): the operate buttons the Mode passes in (MEASURE / ABORT,
// ticket 11), the integrator on the Faraday cup (charge climbing to the preset, with a bar), the
// counter, the beam clock and the rate-high light, then the one-line detector description. Every
// readout keeps one width through a Measurement (../format.js), so nothing in the rack moves.
//
//   createRack({ operate }) -> { el, show({ q, preset, n, t, hours, lamp }) }
//     operate     elements put first in the instrument row, in one panel slot (.rf-operate); the
//                 Mode shows one at a time
//     q, preset   charge so far and the preset, µC (the integrator and its bar)
//     n           the counter
//     t, hours    the beam clock, s, its hours padded to `hours` digits
//     lamp        the rate-high light is on
//   Readouts are statuses named 'Integrator', 'Counter' and 'Beam clock'; the light is an image
//   named 'Rate high light: on' or '… off'.

import { h } from '../../framework/v1/ui-kit.js';
import { beamClock, counter, integrator } from './format.js';

export function createRack({ operate = [] } = {}) {
  const readout = (name, cls = '') => h('span', { class: `rf-led ${cls}`, role: 'status', 'aria-label': name });
  const q = readout('Integrator', 'rf-led-green');
  const n = readout('Counter');
  const t = readout('Beam clock');
  const bar = h('span', { class: 'rf-bar-fill' });
  const lamp = h('span', { class: 'rf-lamp', role: 'img' });
  const instrument = (name, ...body) => h('div', { class: 'rf-instrument' }, h('div', { class: 'rf-instrument-name' }, name), ...body);
  const el = h('div', { class: 'rf-rack' },
    h('div', { class: 'rf-instruments' },
      h('div', { class: 'rf-operate' }, ...operate),
      instrument('Integrator (Faraday cup)', q, h('div', { class: 'rf-bar' }, bar)),
      instrument('Counter', n),
      instrument('Beam clock', t),
      h('div', { class: 'rf-instrument rf-instrument-lamp' }, lamp, h('span', { class: 'rf-instrument-name' }, 'Rate high'))),
    h('p', { class: 'rf-detector-note' }, h('b', {}, 'Silicon detector: '),
      'a reverse-biased diode that gives a pulse for each particle that stops in it.'));

  function show(v) {
    q.textContent = integrator(v.q, v.preset);
    bar.style.width = `${Math.min(1, Math.max(0, v.q / v.preset)) * 100}%`;
    n.textContent = counter(v.n);
    t.textContent = beamClock(v.t, v.hours);
    lamp.classList.toggle('rf-lamp-on', v.lamp);
    lamp.setAttribute('aria-label', `Rate high light: ${v.lamp ? 'on' : 'off'}`);
  }
  return { el, show };
}
