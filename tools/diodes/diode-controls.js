// Diodes Tool: the diode-model Controls both Modes share, with the same ids in each Mode.
// Ticket 01 has the ideal (constant-drop) model only; the model switch and the Shockley sliders
// (n, I₀, T) and the V_T read-out join here.
//
// diodeControls({ start, onChange }) -> { controls, el, model(), state(), serialize(), restore(saved) }
//   start: { V_on } (V; defaults below). controls: { V_on } — the slider "Von (V)", 0 to 1 V.
//   el: the "Diode" section of the Controls column. model(): the engine's model object
//   ({ kind: 'ideal', Von }). state(): the State values { model, V_on }; STATE_INFO describes them.
//   restore(saved) sets the values it finds (finite numbers) without reporting each one: the
//   caller reports once.

import { section, slider } from '../../framework/v1/ui-kit.js';

export const DIODE_DEFAULTS = Object.freeze({ V_on: 0.7 });
export const DIODE_KEYS = Object.freeze(['V_on']);

export const DIODE_STATE_INFO = Object.freeze({
  model: { label: 'Diode model', unit: '' },
  V_on: { label: 'Turn-on voltage V_on (ideal model)', unit: 'V' },
});

const finite = (v) => v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

export function diodeControls({ start = {}, onChange = () => {} } = {}) {
  const Von0 = finite(start.V_on) ? Number(start.V_on) : DIODE_DEFAULTS.V_on;
  const V_on = slider({ id: 'V_on', name: 'Von', label: 'V<sub>on</sub>', unit: 'V', min: 0, max: 1, step: 0.01,
    value: Von0, reset: DIODE_DEFAULTS.V_on, decimals: 2, onChange: () => onChange() });
  const controls = { V_on };
  return {
    controls,
    el: section('Diode', V_on.el),
    model: () => ({ kind: 'ideal', Von: V_on.get() }),
    state: () => ({ model: 'ideal', V_on: V_on.get() }),
    serialize: () => ({ V_on: V_on.get() }),
    restore(saved = {}) {
      for (const k of DIODE_KEYS) if (finite(saved?.[k])) controls[k].set(Number(saved[k]));
    },
  };
}
