// Diodes Tool: the diode-model Controls both Modes share, with the same ids in each Mode: the
// model switch, the ideal model's V_on and the Shockley model's n, I₀ and T, with the V_T read-out.
//
// diodeControls({ start, onChange }) -> { controls, el, model(), state(), serialize(), restore(saved) }
//   start: { model, V_on, n, I0, T } (any subset; DIODE_DEFAULTS below).
//   controls (ids):
//     'model'  select "Diode model": 'ideal' (constant drop) or 'shockley'. A pure switch: the
//              Mode draws only the active model's curve.
//     'V_on'   slider "Von (V)", 0 to 1 V (ideal).
//     'n'      slider "n", 1 to 2 (Shockley ideality factor).
//     'I0'     slider "I0 (A)", 10⁻¹⁵ to 10⁻⁹ A, a decade at a time; get/set in A (set snaps to
//              the nearest decade). aria-valuetext "1e-14 A".
//     'T'      slider "T (°C)", 0 to 100 °C, with K shown beside it (status "T in kelvin").
//   The inactive model's sliders grey out: each model's sliders sit in a <fieldset> that is
//   disabled while the other model is active. That leaves each Control's own lock untouched, so
//   a slider an Activity locked stays locked when its model becomes active.
//   el: the "Diode" section of the Controls column, with the V_T read-out (status "VT", in mV).
//   model(): the engine's model object ({ kind: 'ideal', Von } or { kind: 'shockley', n, I0, T }
//   with T in kelvin). state(): { model, V_on, n, I0, T, V_T } (T in °C, V_T in V);
//   DIODE_STATE_INFO describes them. restore(saved) sets the values it finds (a known model; finite
//   numbers) without reporting each one: the caller reports once.

import { createControl } from '../../framework/v1/control.js';
import { h, metric, resetButton, section, select, slider } from '../../framework/v1/ui-kit.js';
import { thermalVoltage } from './engine.js';
import { readsAsNumber } from '../../framework/v1/tool.js';

export const DIODE_DEFAULTS = Object.freeze({ model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25 });
export const DIODE_KEYS = Object.freeze(['model', 'V_on', 'n', 'I0', 'T']);
const MODELS = ['ideal', 'shockley'];
const NUMBER_KEYS = ['V_on', 'n', 'I0', 'T'];
const ZERO_C = 273.15; // K

export const DIODE_STATE_INFO = Object.freeze({
  model: { label: "Diode model ('ideal' or 'shockley')", unit: '' },
  V_on: { label: 'Turn-on voltage V_on (ideal model)', unit: 'V' },
  n: { label: 'Ideality factor n (Shockley model)', unit: '' },
  I0: { label: 'Saturation current I₀ (Shockley model)', unit: 'A' },
  T: { label: 'Temperature T (Shockley model)', unit: '°C' },
  V_T: { label: 'Thermal voltage V_T = kT/q at T', unit: 'V' },
});

const superscript = (k) => String(k).replace('-', '−');

/** A slider over decades: get/set in plain units, moving 10× per step. */
function decadeSlider({ id, name, label, unit, minExp, maxExp, value, reset, onChange }) {
  const expOf = (v) => Math.min(maxExp, Math.max(minExp, Math.round(Math.log10(v))));
  let k = expOf(value);
  const a11yName = `${name} (${unit})`;
  const range = h('input', { type: 'range', class: 'fw-range', min: minExp, max: maxExp, step: 1, 'aria-label': a11yName });
  const shown = h('span', { class: 'dd-decade-value' });
  const resetBtn = resetButton({ text: `1e${expOf(reset)} ${unit}`, onReset: () => set(reset),
    atDefault: () => k === expOf(reset), isLocked: () => ctl.isLocked() });
  const el = h('div', { class: 'fw-slider', role: 'group', 'aria-label': a11yName },
    h('div', { class: 'fw-slider-header' },
      h('span', { class: 'fw-control-name', html: label }, h('span', { class: 'fw-unit' }, ` (${unit})`)), shown),
    h('div', { class: 'fw-slider-row' }, range, resetBtn.el));
  function render() {
    range.value = String(k);
    range.setAttribute('aria-valuetext', `1e${k} ${unit}`);
    shown.innerHTML = `10<sup>${superscript(k)}</sup>`;
    resetBtn.sync();
  }
  function set(v) {
    const n = Number(v);
    if (!(Number.isFinite(n) && n > 0)) return;
    k = expOf(n);
    render();
    onChange(Number(`1e${k}`));
  }
  range.addEventListener('input', () => set(Number(`1e${range.value}`)));
  const ctl = createControl({ id, label: name, el, get: () => Number(`1e${k}`), set, onLock: () => resetBtn.sync() });
  render();
  return ctl;
}

export function diodeControls({ start = {}, onChange = () => {} } = {}) {
  const at = (k) => (readsAsNumber(start[k]) ? Number(start[k]) : DIODE_DEFAULTS[k]);
  const changed = () => { sync(); onChange(); };

  const model = select({ id: 'model', name: 'Diode model', options: [
    { value: 'ideal', label: 'Ideal (constant drop)' }, { value: 'shockley', label: 'Shockley' },
  ], value: MODELS.includes(start.model) ? start.model : DIODE_DEFAULTS.model, onChange: changed });
  const V_on = slider({ id: 'V_on', name: 'Von', label: 'V<sub>on</sub>', unit: 'V', min: 0, max: 1, step: 0.01,
    value: at('V_on'), reset: DIODE_DEFAULTS.V_on, decimals: 2, onChange: changed });
  const n = slider({ id: 'n', name: 'n', label: '<i>n</i>', min: 1, max: 2, step: 0.01,
    value: at('n'), reset: DIODE_DEFAULTS.n, decimals: 2, onChange: changed });
  const I0 = decadeSlider({ id: 'I0', name: 'I0', label: 'I<sub>0</sub>', unit: 'A', minExp: -15, maxExp: -9,
    value: at('I0'), reset: DIODE_DEFAULTS.I0, onChange: changed });
  const T = slider({ id: 'T', name: 'T', unit: '°C', min: 0, max: 100, step: 1,
    value: at('T'), reset: DIODE_DEFAULTS.T, decimals: 0, onChange: changed });
  const controls = { model, V_on, n, I0, T };

  const kelvin = h('div', { class: 'dd-kelvin', role: 'status', 'aria-label': 'T in kelvin' });
  const VT = metric({ name: 'VT', label: 'V<sub>T</sub> = <i>kT</i>/<i>q</i>', format: (v) => `${(v * 1e3).toFixed(1)} mV` });
  const idealSet = h('fieldset', { class: 'dd-model-group', 'data-model': 'ideal' },
    h('legend', {}, 'Ideal'), V_on.el);
  const shockleySet = h('fieldset', { class: 'dd-model-group', 'data-model': 'shockley' },
    h('legend', {}, 'Shockley'), n.el, I0.el, T.el, kelvin, VT.el);

  const thermalVoltageOf = () => thermalVoltage(T.get() + ZERO_C);
  function sync() {
    idealSet.disabled = model.get() !== 'ideal';
    shockleySet.disabled = model.get() !== 'shockley';
    kelvin.textContent = `${(T.get() + ZERO_C).toFixed(2)} K`;
    VT.update(thermalVoltageOf());
  }
  sync();

  return {
    controls,
    el: section('Diode', model.el, idealSet, shockleySet),
    model: () => (model.get() === 'shockley'
      ? { kind: 'shockley', n: n.get(), I0: I0.get(), T: T.get() + ZERO_C }
      : { kind: 'ideal', Von: V_on.get() }),
    state: () => ({ model: model.get(), V_on: V_on.get(), n: n.get(), I0: I0.get(), T: T.get(), V_T: thermalVoltageOf() }),
    serialize: () => ({ model: model.get(), V_on: V_on.get(), n: n.get(), I0: I0.get(), T: T.get() }),
    restore(saved = {}) {
      if (MODELS.includes(saved?.model)) model.set(saved.model);
      for (const k of NUMBER_KEYS) if (readsAsNumber(saved?.[k])) controls[k].set(Number(saved[k]));
    },
  };
}
