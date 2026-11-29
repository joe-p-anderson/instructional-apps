// Semiconductors Tool: the atom-count slider, a Control (framework v1 shape) that steps through a
// short list of counts and then "many".
//
// countSlider({ id, name, counts, manyValue, value, onChange }) -> Control
//   A range input over the positions counts[0] … counts[last], then "many" (one more position),
//   named `name`, with aria-valuetext "1 atom", "8 atoms" or "many atoms"; arrow keys, Page
//   keys, Home and End step it. A status readout named "Atoms" shows the count or "many", and
//   the positions are labelled under the track.
//   get() is the count, or manyValue at "many" (a number above every count, so State stays
//   JSON-safe and `N > 8` holds at "many"). set(v) takes a count, manyValue or more (→ "many"),
//   or the string 'many'; any other number snaps to the nearest count on a log scale.

import { createControl } from '../../framework/v1/control.js';
import { h, metric } from '../../framework/v1/ui-kit.js';

export function countSlider({ id, name, counts, manyValue, value, onChange = () => {} }) {
  const values = [...counts, manyValue];
  const indexOf = (v) => {
    if (v === 'many') return counts.length;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    if (n >= manyValue) return counts.length;
    const lg = Math.log(Math.max(n, counts[0]));
    let best = 0;
    counts.forEach((c, i) => { if (Math.abs(Math.log(c) - lg) < Math.abs(Math.log(counts[best]) - lg)) best = i; });
    return best;
  };
  let index = indexOf(value) ?? 0;
  const textOf = (i) => (i === counts.length ? 'many' : String(counts[i]));

  const range = h('input', { type: 'range', class: 'fw-range', min: 0, max: counts.length, step: 1, 'aria-label': name });
  const readout = metric({ name: 'Atoms', label: '<i>N</i>' });
  const el = h('div', { class: 'fw-slider sc-count', role: 'group', 'aria-label': name },
    h('div', { class: 'fw-slider-header' }, h('span', { class: 'fw-control-name' }, name), readout.el),
    h('div', { class: 'fw-slider-row' }, range),
    h('div', { class: 'sc-ticks', 'aria-hidden': 'true' }, values.map((_, i) => h('span', {}, textOf(i)))));

  function render() {
    range.value = String(index);
    const t = textOf(index);
    range.setAttribute('aria-valuetext', t === '1' ? '1 atom' : `${t} atoms`);
    readout.update(t);
  }

  function setIndex(i) {
    index = i;
    render();
    onChange(values[index]);
  }

  range.addEventListener('input', () => setIndex(Number(range.value)));
  const ctl = createControl({ id, label: name, el, get: () => values[index],
    set: (v) => { const i = indexOf(v); if (i !== null) setIndex(i); } });
  render();
  return ctl;
}
