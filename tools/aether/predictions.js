// Aether Tool: the student's prediction entries, one number Control per Model per experiment, and
// the student's prediction lines drawn from them. Grading stays in the framework: each entry
// publishes its value as State (null while empty or invalid), and the prediction Task's Condition
// tests that State name against a State-expression key (for example `1 - 1/n^2` for Fresnel f).
//
//   PREDICTIONS[experiment] -> the State names (= Control ids), one per Model in MODELS order.
//       fizeau: fStationary, fTotal, fFresnel, fLorentz; mm: mmStationary, mmTotal, mmFresnel,
//       mmLorentz. An experiment's names are its prefix
//       plus the Model id capitalized (predictionNames(prefix)).
//   readPrediction(text) -> a finite number, or null for an empty or invalid entry
//   predictionEntries({ prefix, label(model), name(model), onChange }) -> [{ model, name, ctl }]
//       ctl is a v1 Control (get/set/lock/hide…; get() is a number or null) whose el is a labelled
//       text box; every keystroke updates the value and calls onChange(). An invalid entry is
//       marked aria-invalid and reads as null. set(v) takes a number, text or null.
//   predictedOf(entries) -> { name: number | null }   every entry's value, as State publishes it
//   savedPredictions(entries) -> { name: number }   the entered ones only (serialize())
//   restorePredictions(entries, saved)   sets each entry whose saved value reads as a number
//   PREDICTION_STYLE[id] -> { color, width, dash, alpha }   a student line, apart from the Model
//       lines (../plot.js MODEL_STYLE): thinner, dotted, in the Model's colour.
//   fizeauLinePoints(f, apparatus, xMax, scale = 1) -> [[0, 0], [xMax, shift]] or null when f is
//       null: the line through the origin with slope fizeauLine(f, apparatus) (engine) × scale, for
//       the Model lines and the student's alike. scale is the reading unit per fringe, as below.
//   mmCurvePoints(k, setup, centre, scale = 1) -> [[θ (degrees), reading], ...] over 0..360° or null
//       when k is null: the cos 2(θ − φ) curve about centre with peak-to-peak mmPeakToPeak(k, setup)
//       (engine) × scale, for the Model curves and the student's alike. scale is the reading unit
//       per fringe: 1 for fringes, the fringe spacing (mm) for micrometer readings.
// Node-safe: the DOM is touched only when predictionEntries() is called.

import { createControl } from '../../framework/v1/control.js';
import { h } from '../../framework/v1/ui-kit.js';
import { MODELS, fizeauLine, mmPeakToPeak } from './engine.js';
import { MODEL_STYLE } from './plot.js';
import { readsAsNumber } from '../../framework/v1/tool.js';

const capitalized = (s) => s[0].toUpperCase() + s.slice(1);
export const predictionNames = (prefix) => Object.freeze(MODELS.map((m) => `${prefix}${capitalized(m.id)}`));

export const PREDICTIONS = Object.freeze({
  fizeau: predictionNames('f'),
  mm: predictionNames('mm'),
});

export function readPrediction(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  if (typeof text !== 'string' || text.trim() === '') return null;
  const n = Number(text.trim());
  return Number.isFinite(n) ? n : null;
}

export const predictedOf = (entries) => Object.fromEntries(entries.map(({ name, ctl }) => [name, ctl.get()]));

export const savedPredictions = (entries) => Object.fromEntries(Object.entries(predictedOf(entries))
  .filter(([, v]) => v !== null));

export function restorePredictions(entries, saved) {
  for (const { name, ctl } of entries) if (readsAsNumber(saved?.[name])) ctl.set(Number(saved[name]));
}

export const PREDICTION_STYLE = Object.freeze(Object.fromEntries(MODELS.map((m) => [m.id,
  Object.freeze({ color: MODEL_STYLE[m.id].color, width: 1.5, dash: [1.5, 4], alpha: 0.95 })])));

export function fizeauLinePoints(f, apparatus, xMax, scale = 1) {
  if (f === null || !Number.isFinite(f)) return null;
  return [[0, 0], [xMax, fizeauLine(f, apparatus) * scale * xMax]];
}

const MM_STEP = 2.5; // degrees between the curve's points

export function mmCurvePoints(k, setup, centre = 0, scale = 1) {
  if (k === null || !Number.isFinite(k)) return null;
  const half = (mmPeakToPeak(k, setup) * scale) / 2;
  const phi = setup.phi ?? 0;
  return Array.from({ length: 360 / MM_STEP + 1 }, (_, i) => {
    const th = i * MM_STEP;
    return [th, centre + half * Math.cos(2 * ((th * Math.PI) / 180 - phi))];
  });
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
