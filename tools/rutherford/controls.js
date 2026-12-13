// Rutherford Scattering Tool: the Counting Mode's own Controls (DOM), built from framework v1 kit
// sliders.
//
//   steppedSlider(opts, read) -> Control
//       A kit slider that keeps its value on read's grid: read(v) -> the grid value, or null
//       (then v is left as the kit clamped it). The number box accepts any number.
//   kControl({ machine, beam, value, onChange }) -> Control & { use(machine, beam) }
//       The beam energy K (lab, MeV), id 'K', whose range and step follow the machine and the
//       beam (../apparatus.js K_RANGE, MACHINES kStep and kDecimals). It holds one kit slider per
//       machine × beam and shows the one in use; use(machine, beam) switches to another and carries
//       K over, moved into the new range and onto its step. Its reset value is K_START's for the
//       pair. get/set act on the slider in use; onChange(K) fires on a student's change (and on
//       set), not when use() moves K: the machine or beam change that called use() reports it.
//       Lock locks every slider; hide hides them all.
//   segmented({ id, label, options: [{ value, label, title }], value, read, onChange }) -> Control
//       one of a few buttons pressed (aria-pressed), for the collimator: read(v) -> value | null.
//   currentControl({ value, onChange }) -> Control
//       The beam current, id 'current', nA: a range over ../apparatus.js CURRENTS' 1-2-5 log steps
//       (one arrow-key press, one step) with the current read out beside its label ('20 pA',
//       ../format.js currentName). set(v) takes any current in range, moved to the nearest step
//       (readCurrent); get() is the step's nA.

import { createControl } from '../../framework/v1/control.js';
import { h, slider } from '../../framework/v1/ui-kit.js';
import { CURRENTS, K_RANGE, K_START, MACHINES, readCurrent, readK } from './apparatus.js';
import { currentName } from './format.js';

export function steppedSlider(opts, read) {
  const ctl = slider({ ...opts, onChange: (v) => {
    const r = read(v);
    if (r !== null && r !== v) { ctl.set(r); return; }
    opts.onChange(v);
  } });
  return ctl;
}

export function kControl({ machine, beam, value, onChange }) {
  let moving = false; // use() is moving K: one onChange, from use()
  const sliders = {};
  for (const m of Object.keys(K_RANGE)) {
    for (const b of Object.keys(K_RANGE[m])) {
      const [min, max] = K_RANGE[m][b];
      const { kStep, kDecimals } = MACHINES[m];
      sliders[`${m} ${b}`] = steppedSlider({ id: `K-${m}-${b}`, name: 'K', label: '<i>K</i>', unit: 'MeV', min, max, step: kStep,
        value: K_START[m][b], reset: K_START[m][b], decimals: kDecimals, onChange: (v) => { if (!moving) onChange(v); } },
      (v) => readK(v, m, b));
    }
  }
  let active = sliders[`${machine} ${beam}`];
  const el = h('div', { class: 'rf-k' }, ...Object.values(sliders).map((s) => s.el));
  const showActive = () => Object.values(sliders).forEach((s) => { s.el.hidden = s !== active; });
  if (readK(value, machine, beam) !== null) active.set(readK(value, machine, beam));
  showActive();

  const ctl = createControl({
    id: 'K', label: 'K', el,
    get: () => active.get(),
    set: (v) => active.set(v),
    onLock: (locked) => Object.values(sliders).forEach((s) => (locked ? s.lock() : s.unlock())),
  });
  ctl.use = (m, b) => {
    const next = sliders[`${m} ${b}`];
    if (!next || next === active) return;
    const [min, max] = K_RANGE[m][b];
    const carried = readK(Math.min(max, Math.max(min, active.get())), m, b);
    active = next;
    showActive();
    moving = true;
    try { active.set(carried); } finally { moving = false; }
  };
  return ctl;
}

export function segmented({ id, label, options, value, read, onChange }) {
  let current = value;
  const buttons = options.map((o) => {
    const b = h('button', { type: 'button', class: 'fw-button rf-seg', title: o.title ?? null }, o.label);
    b.addEventListener('click', () => set(o.value));
    return [o.value, b];
  });
  const el = h('div', { class: 'rf-segs-row' }, h('span', { class: 'rf-control-label' }, label),
    h('div', { class: 'rf-segs', role: 'group', 'aria-label': label }, ...buttons.map(([, b]) => b)));
  const refresh = () => buttons.forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === current)));
  function set(v) { const r = read(v); if (r === null) return; current = r; refresh(); onChange(current); }
  refresh();
  return createControl({ id, label, el, get: () => current, set });
}

export function currentControl({ value, onChange }) {
  let current = readCurrent(value) ?? 1;
  const name = 'Beam current';
  const shown = h('span', { class: 'rf-current-value', 'aria-hidden': 'true' });
  const range = h('input', { type: 'range', class: 'fw-range', min: 0, max: CURRENTS.length - 1, step: 1, 'aria-label': name });
  const el = h('div', { class: 'rf-current' },
    h('div', { class: 'rf-current-head' }, h('span', { class: 'rf-control-label' }, name), shown),
    range,
    h('div', { class: 'rf-current-scale', 'aria-hidden': 'true' }, h('span', {}, currentName(CURRENTS[0])), h('span', {}, 'log steps'),
      h('span', {}, currentName(CURRENTS.at(-1)))));
  const render = () => {
    range.value = String(CURRENTS.indexOf(current));
    range.setAttribute('aria-valuetext', currentName(current));
    shown.textContent = currentName(current);
  };
  function set(v) {
    const r = readCurrent(v);
    if (r === null) return;
    current = r;
    render();
    onChange(current);
  }
  range.addEventListener('input', () => set(CURRENTS[Number(range.value)]));
  render();
  return createControl({ id: 'current', label: name, el, get: () => current, set });
}
