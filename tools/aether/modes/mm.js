// Aether Tool, Michelson–Morley Mode: the 1887 experiment. An interferometer with two long arms at
// right angles sits on a stone slab that is turned through a full circle of 16 marks. In a
// stationary aether the round trips along and across the aether wind take different times, so the
// fringes should move back and forth twice a turn (a cos 2θ signal of peak-to-peak 2Lv²/(λc²),
// about 0.4 fringe historically). At each mark the student turns the micrometer drum onto a
// reference fringe and records the reading; a plot of reading against θ shows each Model's curve.
//
// Setup: { L, v, lambda, sigma, mark, reading } (any subset; DEFAULTS below). L in m (each arm's
//   light path), v (the aether wind) in km/s, lambda in nm, sigma (the reading noise σ, default
//   SIGMA) in fringes, mark 1 to MARKS, reading in mm. An Activity fixes L, v, λ and σ through
//   these.
// Setup option: adjustable: true adds sliders for L, λ and σ ('L', 'lambda', 'sigma', in an
//   "Apparatus" section), so an instructor can show, say, Michelson's 1881 arms (1.2 m). Only the
//   Standalone page passes it (index.html); an Activity never does. Changing L or λ redraws the
//   Model curves and the plot's scale and clears the readings (the CSV header names one
//   apparatus; in mm only L rescales the curves, since the spacing grows with λ as the fringe
//   shift falls, but λ changes the fringes in the eyepiece); changing σ draws fresh noise. It is
//   not State.
// State (state.snapshot(), each with a label and unit in describe()): mode ('mm'), L (m), v
//   (km/s), lambda (nm), sigma (fringes), mark (1 to 16), theta (degrees, the slab's angle),
//   reading (mm, the micrometer drum), readings (the number of readings recorded; the readings
//   themselves are not State, so Report snapshots don't carry them: they leave only through Copy
//   CSV), and the student's normalized M–M shift per Model: mmStationary, mmTotal, mmFresnel,
//   mmLorentz (null while empty).
// Controls: the prediction entries (../predictions.js), one number box per Model, ids = State names
//   mmStationary, mmTotal, mmFresnel, mmLorentz: each entered value draws the student's own dotted
//   cos 2θ curve on the plot; button 'rotate' (Next mark: turns the slab to the next of the 16
//   marks, wrapping after the last, and draws fresh noise); 'drum' (../drum.js, the micrometer
//   below the eyepiece, State `reading`); button 'record' (Record: stores the drum's reading at the
//   current mark, one reading per visit: pressing it again before leaving the mark replaces this
//   visit's reading, and coming back on a later turn adds another, so repeated turns give each
//   mark's spread); button 'copy-csv' (Copy CSV, ../readings.js, the engine's mmCsv text, one row
//   per reading in recorded order; locking Record also locks the readings' × and Clear all); and
//   the Revealable layers, one toggle per Model
//   (ids in ../layers.js: curveStationary, curveTotal, curveFresnel, curveLorentz). Hiding a layer
//   hides its curve, its legend entry and its Controls-panel entry (label and note); in Standalone
//   the toggle also turns the curve off.
// Displays: 'slab' (../mm-slab.js: the slab turned to the current mark, both beam paths, the
//   wind arrow; the student can also grab the slab and drag it round: it follows the pointer, and
//   on release it snaps to the nearest mark, which is then a move like Next mark (fresh noise,
//   unless it is the mark it started on). The drag is locked whenever Next mark is: no new
//   Control), 'eyepiece' (../eyepiece.js, the fringes at nature's position at this mark, the
//   crosshair at the drum's reading) and 'plot' (../readings.js's pane: a Plot tab, reading − mean
//   against θ with a curve per shown Model layer, the student's dotted curves, the current θ
//   marked and every recorded reading as a dot; and a Readings (n) tab, the readings table in
//   recorded order, each row with a delete ×, and a two-step Clear all). Readings and the plot's reading axis are in mm: the
//   Model and student curves are the fringe-unit cos 2θ curves × the fringe spacing at the
//   apparatus's λ (engine fringeSpacing), and σ, a Setup value in fringes, scales the same way.
//   The plot's zero is the mean of the recorded readings, since a reading's zero is wherever the
//   student's reference fringe happens to sit.
// Nature is the Lorentz/Einstein row: the eyepiece's fringes sit at BASE + ΔN(θ) + noise (ΔN = 0),
//   the noise (Gaussian, σ = sigma) drawn at mount and afresh on each arrival at a mark (a new
//   visit), never seeded per Run; it does not jitter while the student sets the drum.
// serialize() is { mark, reading, predictions: { mmFresnel: …, … } (entered ones only) } (plus
//   apparatus: { L, lambda, sigma } with the adjustable option), without the readings; restore() ignores non-numbers, clamps, and reports once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { fixed } from '../../../framework/v1/format.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { MM, MODELS, fringeSpacing, mmCsv, mmPeakToPeak, mmShift, noisyReading } from '../engine.js';
import { createEyepiece } from '../eyepiece.js';
import { micrometerDrum } from '../drum.js';
import { drawMMSlab, nearestMark } from '../mm-slab.js';
import { MODEL_STYLE, plotFrame, strokeSeries } from '../plot.js';
import { copyButton, recordedReadings } from '../readings.js';
import { LAYERS } from '../layers.js';
import { PREDICTIONS, mmCurvePoints, predictedOf, predictionEntries, restorePredictions, savedPredictions }
  from '../predictions.js';
import { textOf } from '../draw.js';
import { controlValues, drawModelsAndPredictions, lambdaSlider, layerControls, modelLayers, restoreControls,
  setupFrom, sigmaSlider, toolState } from '../experiment.js';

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
  v: { label: 'Æther wind v', unit: 'km/s' },
  lambda: { label: 'Wavelength λ', unit: 'nm' },
  sigma: { label: 'Reading noise σ', unit: 'fringes' },
  mark: { label: 'Mark (1 to 16)', unit: '' },
  theta: { label: 'Slab angle θ', unit: 'degrees' },
  reading: { label: 'Micrometer reading', unit: 'mm' },
  readings: { label: 'Readings recorded', unit: '' },
  ...Object.fromEntries(PREDICTIONS.mm.map((name, i) => [name, { label: `Your M–M shift, ${MODELS[i].label}`, unit: '' }])),
};

const markOf = (v) => Math.min(MARKS, Math.max(1, Math.round(Number(v))));
const degreesOf = (mark) => ((mark - 1) * 360) / MARKS;

export function mount(container, setup = {}) {
  const initial = setupFrom(DEFAULTS, setup);
  // The apparatus as the student sees it (v in km/s, λ in nm); the Standalone sliders change L and λ.
  const rig = { L: initial.L, vKmS: initial.v, lambdaNm: initial.lambda };
  const apparatusSI = () => ({ L: rig.L, v: rig.vKmS * 1000, lambda: rig.lambdaNm * 1e-9, phi: MM.phi }); // for the engine
  let sigma = Math.max(0, initial.sigma);
  let mark = markOf(initial.mark);
  const changes = createEmitter();
  let quiet = false;

  // ── Controls ──
  const ctl = {
    rotate: button({ id: 'rotate', name: 'Next mark', onClick: () => goTo(mark % MARKS + 1) }),
    reading: micrometerDrum({ id: 'drum', value: initial.reading, onChange: () => { if (!quiet) update(); } }),
    record: button({ id: 'record', name: 'Record', onClick: () => record(), onLock: (on) => recorded.lock(on) }),
    copy: copyButton({ text: () => mmCsv(readings, apparatusSI()) }),
  };
  // Standalone only: the apparatus and the noise as Controls.
  const onApparatus = () => { if (!quiet) apparatusChanged(); };
  const apparatus = setup?.adjustable === true ? {
    L: slider({ id: 'L', label: 'Arm length L', name: 'Arm length L (each arm)', unit: 'm',
      min: 0.5, max: 30, step: 0.1, decimals: 1, value: initial.L, onChange: onApparatus }),
    lambda: lambdaSlider(initial.lambda, onApparatus),
    sigma: sigmaSlider(sigma, 0.2, () => { if (!quiet) noiseChanged(); }),
  } : null;
  if (apparatus) readApparatus(); // a Setup value outside a slider's range is clamped
  const layers = modelLayers({ ids: LAYERS.mm, styles: CURVE_STYLE, noun: 'curve', draw: () => draw() });
  const predictions = predictionEntries({ prefix: 'mm', name: (m) => `Your M–M shift, ${m.label}`,
    onChange: () => { if (!quiet) update(); } });

  // While the slab is being dragged, the angle it is drawn at (rad); null otherwise. State's mark
  // and θ move only on release.
  let dragTheta = null;
  const theta = () => degreesOf(mark);
  const getState = () => ({ mode: id, L: rig.L, v: rig.vKmS, lambda: rig.lambdaNm, sigma, mark, theta: theta(),
    reading: ctl.reading.get(), readings: readings.length, ...predictedOf(predictions) });

  // ── The fringes: nature's position at this mark plus this presentation's noise ──
  const freshNoise = () => noisyReading(0, sigma);
  let noise = freshNoise();
  const fringes = () => BASE + mmShift(NATURE, (theta() * Math.PI) / 180, apparatusSI()) + noise;

  // ── Readings: one per visit to a mark, in the order recorded ──
  const plotCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Fringe reading against slab angle' });
  // [{ visit, mark, theta (degrees), reading (mm) }]; not State
  const recorded = recordedReadings({ plot: plotCv, cols: [{ name: 'Mark', digits: 0 }, { name: 'θ (°)', digits: 1 },
    { name: 'Reading (mm)', digits: 3 }], row: (r) => [r.mark, r.theta, r.reading], onChange: () => update() });
  const readings = recorded.list;
  let visit = 0; // goes up on each arrival at a mark
  function goTo(next) {
    if (next === mark) { draw(); return; } // back on the mark it left: the same visit
    arrive(next);
    update();
  }
  /** A new visit to a mark: fresh noise, and Record starts a new reading. */
  function arrive(next) {
    mark = next;
    visit += 1;
    noise = freshNoise();
  }
  function readApparatus() {
    rig.L = apparatus.L.get();
    rig.lambdaNm = apparatus.lambda.get();
    sigma = apparatus.sigma.get();
  }
  function apparatusChanged() {
    readApparatus();
    recorded.reset();
    update();
  }
  function noiseChanged() {
    readApparatus();
    noise = freshNoise();
    update();
  }
  function record() {
    const r = { visit, mark, theta: theta(), reading: ctl.reading.get() };
    const i = readings.findIndex((x) => x.visit === visit);
    if (i >= 0) recorded.replace(i, r); else recorded.add(r);
  }

  // ── Layout ──
  const slabCv = h('canvas', { class: 'ae-canvas ae-slab', role: 'img',
    'aria-label': 'Interferometer on its slab (drag it round, or use Next mark)' });
  const eyepiece = createEyepiece({ draw: () => draw() });
  eyepiece.el.append(ctl.reading.el);
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStylesheet(new URL('../aether.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Your predictions: normalized M–M shift', ...predictions.map((p) => p.ctl.el)),
      section('Slab', ctl.rotate.el, ctl.record.el, ctl.copy.row),
      ...(apparatus ? [section('Apparatus', ...Object.values(apparatus).map((a) => a.el))] : []),
      section('Model curves', ...layerControls(layers))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays ae-mm' },
        h('div', { class: 'fw-display ae-apparatus', 'data-display': 'slab' }, slabCv),
        eyepiece.el,
        recorded.el)));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  function drawSlab() {
    const { ctx, W, H } = prepCanvas(slabCv, colors.background);
    slabAt = drawMMSlab(ctx, W, H, { theta: dragTheta ?? (theta() * Math.PI) / 180, phi: MM.phi, mark, marks: MARKS,
      ...textOf(colors) });
  }

  // ── Dragging the slab: it turns with the pointer about its centre, from wherever it was grabbed ──
  let slabAt = null; // { cx, cy, r } from the last drawing, in the canvas's CSS px
  let grab = null; // { pointerId, from: the pointer's angle at the grab, theta0: the slab's angle then }
  const pointerAngle = (e) => {
    const box = slabCv.getBoundingClientRect();
    return Math.atan2(slabAt.cy - (e.clientY - box.top), e.clientX - box.left - slabAt.cx);
  };
  const canGrab = (e) => {
    if (ctl.rotate.isLocked() || !slabAt) return false;
    const box = slabCv.getBoundingClientRect();
    return Math.hypot(e.clientX - box.left - slabAt.cx, e.clientY - box.top - slabAt.cy) <= slabAt.r;
  };
  slabCv.addEventListener('pointerdown', (e) => {
    if (grab || !canGrab(e)) return;
    e.preventDefault();
    slabCv.setPointerCapture?.(e.pointerId);
    grab = { pointerId: e.pointerId, from: pointerAngle(e), theta0: (theta() * Math.PI) / 180 };
    dragTheta = grab.theta0;
    slabCv.classList.add('ae-dragging');
  });
  slabCv.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.pointerId) { slabCv.classList.toggle('ae-grabbable', canGrab(e)); return; }
    dragTheta = grab.theta0 + pointerAngle(e) - grab.from;
    drawSlab();
  });
  const release = (e) => {
    if (!grab || e.pointerId !== grab.pointerId) return;
    const at = dragTheta;
    grab = null;
    dragTheta = null;
    slabCv.classList.remove('ae-dragging');
    // A lock arriving mid-drag (it shouldn't) puts the slab back where it was.
    if (e.type === 'pointerup' && !ctl.rotate.isLocked()) goTo(nearestMark(at, MARKS));
    else draw();
  };
  slabCv.addEventListener('pointerup', release);
  slabCv.addEventListener('pointercancel', release);

  function drawEyepiece() {
    eyepiece.render({ offset: fringes(), lambda: rig.lambdaNm, crosshair: ctl.reading.get() });
    ctl.reading.refresh();
  }

  function drawPlot() {
    const { ctx, W, H } = prepCanvas(plotCv, colors.background);
    const text = textOf(colors);
    const si = apparatusSI();
    // The plot's zero is the mean reading: a reading's zero is wherever the reference fringe sat.
    const mean = readings.length ? readings.reduce((s, r) => s + r.reading, 0) / readings.length : 0;
    // Readings are mm; the Model curves and σ are in fringes, so both scale by the fringe spacing.
    const spacing = fringeSpacing(si.lambda);
    // The scale fits the largest Model curve (k = 1) and a few σ whether or not its layer is
    // shown, so a hidden curve never changes the axes; it moves only in 0.05-mm steps.
    const half = Math.max(0.1, Math.ceil(((mmPeakToPeak(1, si) / 2 + 3 * sigma + 0.05) * spacing) * 20) / 20);
    const frame = plotFrame(ctx, W, H, {
      x: { min: 0, max: 360, step: 45, title: 'Slab angle θ (degrees)' },
      // Headroom above the curves for the legend.
      y: { min: -half, max: 1.6 * half, step: half > 0.2 ? 0.1 : 0.05, title: 'Reading − mean (mm)',
        format: (t) => fixed(t, 2) },
      ...text,
    });
    strokeSeries(ctx, frame, [[theta(), -half], [theta(), 1.6 * half]], { color: colors.axis, width: 1, dash: [2, 4] });
    drawModelsAndPredictions(ctx, frame, { layers, styles: CURVE_STYLE, modelValue: (m) => m.mm,
      curve: (k) => mmCurvePoints(k, si, 0, spacing), predictions,
      points: readings.map((r) => [r.theta, r.reading - mean]), text });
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
    state: toolState(getState, STATE_INFO, changes),
    controls: controlRegistry([ctl.rotate, ctl.reading, ctl.record, ctl.copy, ...layers.map(({ layer }) => layer),
      ...predictions.map((p) => p.ctl), ...Object.values(apparatus ?? {})]),
    displays: [
      { id: 'slab', label: 'Interferometer on its slab', snapshot: canvasSnapshot(slabCv, draw) },
      eyepiece.display,
      { id: 'plot', label: 'Fringe reading against slab angle', snapshot: canvasSnapshot(plotCv, draw) },
    ],
    serialize: () => ({ mark, reading: ctl.reading.get(), predictions: savedPredictions(predictions),
      ...(apparatus ? { apparatus: controlValues(apparatus) } : {}) }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (readsAsNumber(saved?.mark)) arrive(markOf(saved.mark));
        if (readsAsNumber(saved?.reading)) ctl.reading.set(Number(saved.reading));
        restorePredictions(predictions, saved?.predictions);
        if (apparatus) restoreControls(apparatus, saved?.apparatus);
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
