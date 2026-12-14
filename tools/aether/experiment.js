// Aether Tool: what the two experiment Modes (Fizeau and Michelson–Morley) share (DOM).
//
//   setupFrom(defaults, setup) -> { ...defaults, overridden by each Setup value that reads as a
//       number }, every value a number
//   modelLayers({ ids, styles, noun, draw }) -> [{ model, layer, note }]   one Revealable toggle
//       per Model, in MODELS order: id ids[i] (../layers.js), named "<Model> <noun>", its swatch in
//       styles[model.id]. Toggling redraws; hiding one also hides its Model note and redraws.
//   layerShown({ layer }) -> boolean   the layer is neither hidden nor switched off
//   layerControls(layers) -> the elements for the layers' Controls-panel section
//   lambdaSlider(value, onChange), sigmaSlider(value, max, onChange)   the Standalone apparatus
//       sliders both Modes have: 'lambda' (Wavelength λ, nm) and 'sigma' (Reading noise σ, fringes)
//   controlValues(controls) -> { key: get() }   restoreControls(controls, saved): sets each
//       saved[key] that reads as a number (serialize and restore of the apparatus sliders)
//   toolState(snapshot, info, changes) -> the ToolInstance's state ({ snapshot, describe, onChange })
//   drawModelsAndPredictions(ctx, frame, { layers, styles, modelValue, curve, predictions, points,
//       text }) -> draws each shown Model's curve(modelValue(model)) in styles[id], each visible
//       entered prediction's curve(value) dotted (PREDICTION_STYLE), the recorded points as dots
//       and the legend (one "Your predictions" entry for all the student's lines); text is
//       textOf(colors) (../draw.js)

import { h, slider, toggle } from '../../framework/v1/ui-kit.js';
import { MODELS } from './engine.js';
import { dots, legend, strokeSeries } from './plot.js';
import { PREDICTION_STYLE } from './predictions.js';
import { readsAsNumber } from '../../framework/v1/tool.js';

export function setupFrom(defaults, setup) {
  const start = { ...defaults };
  for (const k of Object.keys(defaults)) if (readsAsNumber(setup?.[k])) start[k] = Number(setup[k]);
  return start;
}

export function modelLayers({ ids, styles, noun, draw }) {
  return MODELS.map((m, i) => {
    const style = styles[m.id];
    const dash = style.dash.length ? ' ae-swatch-dashed' : '';
    const note = m.note ? h('p', { class: 'ae-model-note' }, m.note) : null;
    const layer = toggle({ id: ids[i], name: `${m.label} ${noun}`, value: true,
      label: `<span class="fw-legend-line ae-swatch${dash}" style="--ae-swatch:${style.color}"></span>${m.label}`,
      onChange: () => draw(),
      onHide: (hidden) => { if (note) note.hidden = hidden; draw(); } });
    layer.el.classList.add('ae-layer');
    return { model: m, layer, note };
  });
}

export const layerShown = ({ layer }) => !layer.isHidden() && layer.get();

export const layerControls = (layers) => layers.flatMap(({ layer, note }) => (note ? [layer.el, note] : [layer.el]));

export const lambdaSlider = (value, onChange) => slider({ id: 'lambda', label: 'Wavelength λ', name: 'Wavelength λ',
  unit: 'nm', min: 400, max: 700, step: 0.1, decimals: 1, value, onChange });

export const sigmaSlider = (value, max, onChange) => slider({ id: 'sigma', label: 'Reading noise σ',
  name: 'Reading noise σ', unit: 'fringes', min: 0, max, step: 0.005, decimals: 3, value, onChange });

export const controlValues = (controls) => Object.fromEntries(Object.entries(controls).map(([k, c]) => [k, c.get()]));

export function restoreControls(controls, saved) {
  for (const [k, c] of Object.entries(controls)) if (readsAsNumber(saved?.[k])) c.set(Number(saved[k]));
}

export const toolState = (snapshot, info, changes) => ({
  snapshot,
  describe: () => structuredClone(info),
  onChange: (fn) => changes.on(fn),
});

export function drawModelsAndPredictions(ctx, frame, { layers, styles, modelValue, curve, predictions, points, text }) {
  const shown = layers.filter(layerShown);
  for (const { model: m } of shown) strokeSeries(ctx, frame, curve(modelValue(m)), styles[m.id]);
  // The student's own lines, through the same normalization; an empty or invalid entry draws none.
  const yours = predictions.filter(({ ctl }) => !ctl.isHidden() && ctl.get() !== null);
  for (const { model: m, ctl } of yours) strokeSeries(ctx, frame, curve(ctl.get()), PREDICTION_STYLE[m.id]);
  dots(ctx, frame, points, { color: text.colors.ink, r: 4 });
  legend(ctx, frame, [
    ...shown.map(({ model: m }) => ({ label: m.short, ...styles[m.id] })),
    // One key entry for all of them: the colour says which Model each dotted line predicts.
    ...(yours.length ? [{ label: 'Your predictions', ...PREDICTION_STYLE[yours[0].model.id], color: text.colors.text }] : []),
  ], text);
}
