// Aether Tool, Michelson–Morley Mode: the 1887 experiment. An interferometer with two long arms at
// right angles sits on a stone slab that is turned through a full circle of 16 marks. In a
// stationary aether the round trips along and across the aether wind take different times, so the
// fringes should move back and forth twice a turn (a cos 2θ signal of peak-to-peak 2Lv²/(λc²),
// about 0.4 fringe historically). At each mark the student turns the micrometer drum onto a
// reference fringe and records the reading; a plot of reading against θ shows each Model's curve.
//
// Setup: { L, v, lambda, sigma, mark, reading } (any subset; DEFAULTS below). L in m (each arm's
//   light path), v (the aether wind) in km/s, lambda in nm, sigma (the reading noise σ, default
//   SIGMA) in fringes, mark 1 to MARKS, reading in fringes. An Activity fixes L, v, λ and σ through
//   these.
// Setup option: adjustable: true adds sliders for L, λ and σ ('L', 'lambda', 'sigma', in an
//   "Apparatus" section), so an instructor can show, say, Michelson's 1881 arms (1.2 m). Only the
//   Standalone page passes it (index.html); an Activity never does. Changing L or λ redraws the
//   Model curves and the plot's scale and clears the readings (the CSV header names one
//   apparatus); changing σ draws fresh noise. It is not State.
// State (state.snapshot(), each with a label and unit in describe()): mode ('mm'), L (m), v
//   (km/s), lambda (nm), sigma (fringes), mark (1 to 16), theta (degrees, the slab's angle),
//   reading (fringes, the micrometer drum), readings (the number of marks recorded; the readings
//   themselves are not State, so Report snapshots don't carry them: they leave only through Copy
//   CSV), and the student's normalized M–M shift per Model: mmStationary, mmTotal, mmFresnel,
//   mmLorentz (null while empty).
// Controls: the prediction entries (../predictions.js), one number box per Model, ids = State names
//   mmStationary, mmTotal, mmFresnel, mmLorentz: each entered value draws the student's own dotted
//   cos 2θ curve on the plot; button 'rotate' (Next mark: turns the slab to the next of the 16
//   marks, wrapping after the last, and draws fresh noise); 'drum' (../drum.js, the micrometer
//   below the eyepiece, State `reading`); button 'record' (Record: stores the drum's reading at the
//   current mark, replacing an earlier one there: one turn is one dataset); button 'copy-csv' (Copy
//   CSV, ../readings.js, the engine's mmCsv text); and the Revealable layers, one toggle per Model
//   (ids in ../layers.js: curveStationary, curveTotal, curveFresnel, curveLorentz). Hiding a layer
//   hides its curve, its legend entry and its Controls-panel entry (label and note); in Standalone
//   the toggle also turns the curve off.
// Displays: 'slab' (../mm-slab.js: the slab turned to the current mark, both beam paths, the
//   wind arrow), 'eyepiece' (../eyepiece.js, the fringes at nature's position at this mark, the
//   crosshair at the drum's reading) and 'plot' (reading against θ: a curve per shown Model layer,
//   the student's dotted curves, the current θ marked, the recorded readings as dots and in a
//   small readings table under the plot). Every curve is drawn about the mean of the recorded
//   readings (about the drum's reading before there are any), since a reading's zero is wherever
//   the student's reference fringe happens to sit.
// Nature is the Lorentz/Einstein row: the eyepiece's fringes sit at BASE + ΔN(θ) + noise (ΔN = 0),
//   the noise (Gaussian, σ = sigma) drawn at mount and afresh on each arrival at a mark, never
//   seeded per Run.
// serialize() is { mark, reading, predictions: { mmFresnel: …, … } (entered ones only) } (plus
//   apparatus: { L, lambda, sigma } with the adjustable option), without the readings; restore() ignores non-numbers, clamps, and reports once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { MM, MODELS, mmCsv, mmPeakToPeak, mmShift, noisyReading } from '../engine.js';
import { createEyepiece } from '../eyepiece.js';
import { micrometerDrum } from '../drum.js';
import { drawMMSlab } from '../mm-slab.js';
import { MODEL_STYLE, dots, legend, plotFrame, strokeSeries } from '../plot.js';
import { copyButton, readingsTable } from '../readings.js';
import { LAYERS } from '../layers.js';
import { PREDICTIONS, PREDICTION_STYLE, mmCurvePoints, predictionEntries } from '../predictions.js';
import { fontOf, prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { toolStyles } from '../styles.js';

export const id = 'mm';
export const title = 'Michelson–Morley';
export const setupKeys = ['L', 'v', 'lambda', 'sigma', 'mark', 'reading'];
export const setupOptions = ['adjustable']; // a Setup value that is not State

export const MARKS = 16;
// The reading noise σ (fringes) on each presented fringe position. Michelson and Morley read the
// fringes to about a hundredth of a fringe and their noon and evening means scattered by a few
// hundredths; σ = 0.02 gives one turn a scatter of that size against the 0.4 fringe predicted.
export const SIGMA = 0.02;
const BASE = 0.27; // fringes: where nature's pattern sits (off the fiducial on purpose)
const NATURE = 'lorentz';
// In the M–M plot Stationary and Fresnel coincide (no drag in air), as do Total drag and
// Lorentz/Einstein (no shift), so the second of each pair is dashed over the first.
const CURVE_STYLE = { ...MODEL_STYLE, fresnel: { ...MODEL_STYLE.fresnel, dash: [7, 6] } };

const DEFAULTS = { L: MM.L, v: MM.v / 1000, lambda: MM.lambda * 1e9, sigma: SIGMA, mark: 1, reading: 0 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  L: { label: 'Arm length L (each arm)', unit: 'm' },
  v: { label: 'Aether wind v', unit: 'km/s' },
  lambda: { label: 'Wavelength λ', unit: 'nm' },
  sigma: { label: 'Reading noise σ', unit: 'fringes' },
  mark: { label: 'Mark (1 to 16)', unit: '' },
  theta: { label: 'Slab angle θ', unit: 'degrees' },
  reading: { label: 'Micrometer reading', unit: 'fringes' },
  readings: { label: 'Marks recorded', unit: '' },
  ...Object.fromEntries(PREDICTIONS.mm.map((name, i) => [name, { label: `Your M–M shift, ${MODELS[i].label}`, unit: '' }])),
};

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const markOf = (v) => Math.min(MARKS, Math.max(1, Math.round(Number(v))));
const degreesOf = (mark) => ((mark - 1) * 360) / MARKS;

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (finite(setup?.[k])) start[k] = Number(setup[k]);
  const fixed = { L: start.L, v: start.v * 1000, lambda: start.lambda * 1e-9, phi: MM.phi }; // SI, for the engine
  let lambdaNm = start.lambda;
  let sigma = Math.max(0, start.sigma);
  let mark = markOf(start.mark);
  const changes = createEmitter();
  let quiet = false;

  // ── Controls ──
  const ctl = {
    rotate: button({ id: 'rotate', name: 'Next mark', onClick: () => goTo(mark % MARKS + 1) }),
    reading: micrometerDrum({ id: 'drum', value: start.reading, onChange: () => { if (!quiet) update(); } }),
    record: button({ id: 'record', name: 'Record', onClick: () => record() }),
    copy: copyButton({ text: () => mmCsv([...readings.values()], fixed) }),
  };
  // Standalone only: the apparatus and the noise as Controls.
  const apparatus = setup?.adjustable === true ? {
    L: slider({ id: 'L', label: 'Arm length L', name: 'Arm length L (each arm)', unit: 'm',
      min: 0.5, max: 30, step: 0.1, decimals: 1, value: start.L, onChange: () => { if (!quiet) apparatusChanged(); } }),
    lambda: slider({ id: 'lambda', label: 'Wavelength λ', name: 'Wavelength λ', unit: 'nm',
      min: 400, max: 700, step: 0.1, decimals: 1, value: start.lambda, onChange: () => { if (!quiet) apparatusChanged(); } }),
    sigma: slider({ id: 'sigma', label: 'Reading noise σ', name: 'Reading noise σ', unit: 'fringes',
      min: 0, max: 0.2, step: 0.005, decimals: 3, value: sigma, onChange: () => { if (!quiet) noiseChanged(); } }),
  } : null;
  if (apparatus) readApparatus(); // a Setup value outside a slider's range is clamped
  const layers = MODELS.map((m, i) => {
    const style = CURVE_STYLE[m.id];
    const dash = style.dash.length ? ' ae-swatch-dashed' : '';
    const note = m.note ? h('p', { class: 'ae-model-note' }, m.note) : null;
    const layer = toggle({ id: LAYERS.mm[i], name: `${m.label} curve`, value: true,
      label: `<span class="fw-legend-line ae-swatch${dash}" style="--ae-swatch:${style.color}"></span>${m.label}`,
      onChange: () => draw(),
      onHide: (hidden) => { if (note) note.hidden = hidden; draw(); } });
    layer.el.classList.add('ae-layer');
    return { model: m, layer, note };
  });
  const layerShown = ({ layer }) => !layer.isHidden() && layer.get();
  const predictions = predictionEntries({ prefix: 'mm', name: (m) => `Your M–M shift, ${m.label}`,
    onChange: () => { if (!quiet) update(); } });
  const predicted = () => Object.fromEntries(predictions.map(({ name, ctl: c }) => [name, c.get()]));

  const theta = () => degreesOf(mark);
  const getState = () => ({ mode: id, L: fixed.L, v: start.v, lambda: lambdaNm, sigma, mark, theta: theta(),
    reading: ctl.reading.get(), readings: readings.size, ...predicted() });

  // ── The fringes: nature's position at this mark plus this presentation's noise ──
  const freshNoise = () => noisyReading(0, sigma);
  let noise = freshNoise();
  const fringes = () => BASE + mmShift(NATURE, (theta() * Math.PI) / 180, fixed) + noise;

  // ── Readings: one per mark, this turn's dataset ──
  const readings = new Map(); // mark -> { mark, theta (degrees), reading (fringes) }; not State
  const rows = () => [...readings.values()].sort((a, b) => a.mark - b.mark);
  function goTo(next) {
    mark = next;
    noise = freshNoise();
    update();
  }
  function readApparatus() {
    fixed.L = apparatus.L.get();
    lambdaNm = apparatus.lambda.get();
    fixed.lambda = lambdaNm * 1e-9;
    sigma = apparatus.sigma.get();
  }
  function apparatusChanged() {
    readApparatus();
    readings.clear();
    table.set([]);
    update();
  }
  function noiseChanged() {
    readApparatus();
    noise = freshNoise();
    update();
  }
  function record() {
    readings.set(mark, { mark, theta: theta(), reading: ctl.reading.get() });
    table.set(rows().map((r) => [r.mark, r.theta, r.reading]));
    update();
  }

  // ── Layout ──
  const slabCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Interferometer on its slab' });
  const plotCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Fringe reading against slab angle' });
  const table = readingsTable({ name: 'Readings', cols: [{ name: 'Mark', digits: 0 }, { name: 'θ (°)', digits: 1 },
    { name: 'Reading', digits: 3 }] });
  const eyepiece = createEyepiece({ draw: () => draw() });
  eyepiece.el.append(ctl.reading.el);
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Your predictions: normalized M–M shift', ...predictions.map(({ ctl: c }) => c.el)),
      section('Slab', ctl.rotate.el, ctl.record.el, ctl.copy.row),
      ...(apparatus ? [section('Apparatus', ...Object.values(apparatus).map((c) => c.el))] : []),
      section('Model curves', ...layers.flatMap(({ layer, note }) => (note ? [layer.el, note] : [layer.el])))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays ae-mm' },
        h('div', { class: 'fw-display ae-apparatus', 'data-display': 'slab' }, slabCv),
        eyepiece.el,
        h('div', { class: 'fw-display ae-plot', 'data-display': 'plot' }, plotCv, table.el))));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };
  const lineH = () => Math.max(13, colors.font.size) * 1.3;

  // ── Drawing ──
  function drawSlab() {
    const { ctx, W, H } = prepCanvas(slabCv, colors.background);
    drawMMSlab(ctx, W, H, { theta: (theta() * Math.PI) / 180, phi: fixed.phi, mark, marks: MARKS,
      colors, font: fontOf(colors), lineH: lineH() });
  }

  function drawEyepiece() {
    eyepiece.render({ offset: fringes(), lambda: lambdaNm, crosshair: ctl.reading.get() });
    ctl.reading.refresh();
  }

  function drawPlot() {
    const { ctx, W, H } = prepCanvas(plotCv, colors.background);
    const font = fontOf(colors);
    const recorded = rows();
    const centre = recorded.length
      ? recorded.reduce((s, r) => s + r.reading, 0) / recorded.length
      : ctl.reading.get();
    // The scale fits the largest Model curve (k = 1) and a few σ whether or not its layer is
    // shown, so a hidden curve never changes the axes; it moves only in 0.1-fringe steps.
    const half = Math.max(0.3, Math.ceil((mmPeakToPeak(1, fixed) / 2 + 3 * sigma + 0.05) * 10) / 10);
    const mid = Math.round(centre * 10) / 10;
    const frame = plotFrame(ctx, W, H, {
      x: { min: 0, max: 360, step: 45, title: 'Slab angle θ (degrees)' },
      // Headroom above the curves for the legend.
      y: { min: mid - half, max: mid + 1.6 * half, step: half > 0.6 ? 0.2 : 0.1, title: 'Reading (fringes)',
        format: (t) => t.toFixed(1).replace('-', '−') },
      colors, font, lineH: lineH(),
    });
    strokeSeries(ctx, frame, [[theta(), mid - half], [theta(), mid + 1.6 * half]], { color: colors.axis, width: 1, dash: [2, 4] });
    const shownLayers = layers.filter(layerShown);
    for (const { model: m } of shownLayers) {
      strokeSeries(ctx, frame, mmCurvePoints(m.mm, fixed, centre), CURVE_STYLE[m.id]);
    }
    // The student's own curves, through the same normalization; an empty or invalid entry draws none.
    const yours = predictions.filter(({ ctl: c }) => !c.isHidden() && c.get() !== null);
    for (const { model: m, ctl: c } of yours) {
      strokeSeries(ctx, frame, mmCurvePoints(c.get(), fixed, centre), PREDICTION_STYLE[m.id]);
    }
    dots(ctx, frame, recorded.map((r) => [r.theta, r.reading]), { color: colors.ink, r: 4 });
    legend(ctx, frame, [
      ...shownLayers.map(({ model: m }) => ({ label: m.short, ...CURVE_STYLE[m.id] })),
      ...(yours.length ? [{ label: 'Your predictions', ...PREDICTION_STYLE[yours[0].model.id], color: colors.text }] : []),
    ], { colors, font, lineH: lineH() });
  }

  function draw() {
    if (!colors) readColors();
    drawSlab();
    drawEyepiece();
    drawPlot();
  }

  function update() {
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([ctl.rotate, ctl.reading, ctl.record, ctl.copy, ...layers.map(({ layer }) => layer),
      ...predictions.map(({ ctl: c }) => c), ...Object.values(apparatus ?? {})]),
    displays: [
      { id: 'slab', label: 'Interferometer on its slab', snapshot: snapshotOf(slabCv, draw) },
      eyepiece.display,
      { id: 'plot', label: 'Fringe reading against slab angle', snapshot: snapshotOf(plotCv, draw) },
    ],
    serialize: () => ({ mark, reading: ctl.reading.get(),
      predictions: Object.fromEntries(Object.entries(predicted()).filter(([, k]) => k !== null)),
      ...(apparatus ? { apparatus: Object.fromEntries(Object.entries(apparatus).map(([k, c]) => [k, c.get()])) } : {}) }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (finite(saved?.mark)) { mark = markOf(saved.mark); noise = freshNoise(); }
        if (finite(saved?.reading)) ctl.reading.set(Number(saved.reading));
        for (const { name, ctl: c } of predictions) if (finite(saved?.predictions?.[name])) c.set(Number(saved.predictions[name]));
        if (apparatus) for (const [k, c] of Object.entries(apparatus)) if (finite(saved?.apparatus?.[k])) c.set(Number(saved.apparatus[k]));
      } finally {
        quiet = false;
      }
      if (apparatus) { readApparatus(); noise = freshNoise(); }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
