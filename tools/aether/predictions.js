// Aether Tool: the student's prediction entries, one number Control per Model per experiment, and
// the student's prediction lines drawn from them. Grading stays in the framework: each entry
// publishes its value as State (null while empty or invalid), and the prediction Task's Condition
// tests that State name against a State-expression key (for example `1 - 1/n^2` for Fresnel f).
//
//   PREDICTIONS[experiment] -> the State names (= Control ids), one per Model in MODELS order.
//       fizeau: fStationary, fTotal, fFresnel, fLorentz. An experiment's names are its prefix
//       plus the Model id capitalized (predictionNames(prefix)).
//   readPrediction(text) -> a finite number, or null for an empty or invalid entry
//   predictionEntries({ prefix, label(model), name(model), onChange }) -> [{ model, name, ctl }]
//       ctl is a v1 Control (get/set/lock/hide…; get() is a number or null) whose el is a labelled
//       text box; every keystroke updates the value and calls onChange(). An invalid entry is
//       marked aria-invalid and reads as null. set(v) takes a number, text or null.
//   PREDICTION_STYLE[id] -> { color, width, dash, alpha }   a student line, apart from the Model
//       lines (../plot.js MODEL_STYLE): thinner, dotted, in the Model's colour.
//   fizeauLinePoints(f, fixed, xMax) -> [[0, 0], [xMax, ΔN]] or null when f is null: the same
//       normalization (engine fizeauLine) the Model lines go through.
// Node-safe: the DOM is touched only when predictionEntries() is called.

import { createControl } from '../../framework/v1/control.js';
import { h } from '../../framework/v1/ui-kit.js';
import { MODELS, fizeauLine } from './engine.js';
import { MODEL_STYLE } from './plot.js';

const capitalized = (s) => s[0].toUpperCase() + s.slice(1);
export const predictionNames = (prefix) => Object.freeze(MODELS.map((m) => `${prefix}${capitalized(m.id)}`));

export const PREDICTIONS = Object.freeze({
  fizeau: predictionNames('f'),
});

export function readPrediction(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  if (typeof text !== 'string' || text.trim() === '') return null;
  const n = Number(text.trim());
  return Number.isFinite(n) ? n : null;
}

export const PREDICTION_STYLE = Object.freeze(Object.fromEntries(MODELS.map((m) => [m.id,
  Object.freeze({ color: MODEL_STYLE[m.id].color, width: 1.5, dash: [1.5, 4], alpha: 0.95 })])));

export function fizeauLinePoints(f, fixed, xMax) {
  if (f === null || !Number.isFinite(f)) return null;
  return [[0, 0], [xMax, fizeauLine(f, fixed) * xMax]];
}

export function predictionEntries({ prefix, label = (m) => m.label, name = (m) => `Your prediction, ${m.label}`,
  onChange = () => {} }) {
  return MODELS.map((m) => {
    const id = `${prefix}${capitalized(m.id)}`;
    let current = null;
    const box = h('input', { type: 'text', inputmode: 'decimal', class: 'fw-number ae-prediction-box',
      'aria-label': name(m), autocomplete: 'off', spellcheck: 'false' });
    const el = h('label', { class: 'ae-prediction' }, h('span', { class: 'ae-prediction-label' }, label(m)), box);
    const read = () => {
      current = readPrediction(box.value);
      const bad = current === null && box.value.trim() !== '';
      if (bad) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
      box.classList.toggle('fw-invalid', bad);
    };
    box.addEventListener('input', () => { read(); onChange(); });
    const ctl = createControl({ id, label: name(m), el, get: () => current,
      set(v) {
        box.value = v === null || v === undefined ? '' : String(v);
        read();
        onChange();
      } });
    return { model: m, name: id, ctl };
  });
}
