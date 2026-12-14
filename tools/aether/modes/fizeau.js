// Aether Tool, Fizeau Mode: Fizeau's 1851 moving-water experiment. Light is split into two beams
// that go round a C-shaped water tube in opposite senses, so one runs with the flow in both arms
// and the other against it; reversing the flow swaps them and shifts the fringes by ΔN_rev. Every
// reading is a length: the drum reads mm, and the plot of the shift on reversal (mm) against the
// water speed v shows each Model's prediction, a straight line through the origin whose slope is
// set by its drag coefficient f (the fringe line × the fringe spacing at λ). Students measure the
// spacing with the drum and convert to fringes on paper.
//
// Setup: { v, flow, n, L, lambda, reading, sigma } (any subset; DEFAULTS below). v in m/s, flow +1
//   or −1, L in m (each of the two arms), lambda in nm, reading in mm, sigma (the reading
//   noise σ, default SIGMA) in fringes (the eyepiece draws it × the spacing, like the shift). An Activity fixes n, L, λ and σ through these.
// Setup option: adjustable: true adds sliders for them ('L', 'lambda', 'n', 'sigma', in an
//   "Apparatus" section). Only the Standalone page passes it (index.html); an Activity never does.
//   Changing L, λ or n redraws the Model lines and the plot's scale and clears the readings (the
//   CSV header names one apparatus; in mm the lines do not depend on λ, since the spacing grows
//   as the fringe count falls, but the fringes in the eyepiece do); changing σ draws fresh noise. Either clears the first
//   placement, as a speed change does. It is not State.
// State (state.snapshot(), each with a label and unit in describe()): mode ('fizeau'), v (m/s),
//   flow (+1 or −1), n, L (m), lambda (nm), reading (mm, the micrometer drum), sigma
//   (fringes), readings (the number recorded; the readings themselves are not State, so Report
//   snapshots don't carry them: they leave only through Copy CSV), and the student's predicted f
//   per Model: fStationary, fTotal, fFresnel, fLorentz (null while empty).
// Controls: slider 'v' (Water speed v, 0 to V_MAX m/s); button 'reverse' (Reverse flow: locks the
//   drum's reading as the first placement, flips the flow, draws fresh noise, and the fringes
//   slide to their new place over SLIDE_MS); 'drum' (../drum.js, the micrometer below the
//   eyepiece, State `reading`); button 'record' (Record: enabled only once the fringes have
//   settled after a Reverse; stores (reading on flow +) − (reading on flow −) in mm at the current v
//   and clears the first placement, as a speed change also does); button 'copy-csv' (Copy CSV,
//   ../readings.js, the engine's fizeauCsv text; locking Record also locks the readings' × and
//   Clear all); and the Revealable layers, one toggle per
//   Model (ids in ../layers.js: lineStationary, lineTotal, lineFresnel, lineLorentz). Hiding a
//   layer hides its line, its legend entry and its Controls-panel entry (label and note); in
//   Standalone the toggle also turns the line off. Before those, the prediction entries
//   (../predictions.js), one number box per Model, ids = State names fStationary, fTotal,
//   fFresnel, fLorentz: each entered f draws the student's own dotted line on the plot.
// Displays: 'apparatus' (../fizeau-schematic.js: the beams, the flowing water paced by v, the v
//   arrows and the "with the flow" legend, all flipping on Reverse), 'eyepiece' (../eyepiece.js,
//   the fringes at nature's position for the current flow, the crosshair at the drum's reading)
//   (the first placement as a dashed crosshair, also marked on the drum) and 'plot' (the shift
//   on reversal in mm against v: a line per shown Model layer, the student's dotted prediction lines, the current v
//   marked, the recorded readings as dots; ../readings.js puts it on the Plot tab of a pane whose
//   Readings (n) tab is the readings table in recorded order, each row with a delete ×, and a
//   two-step Clear all).
// Nature is the Lorentz/Einstein row: the eyepiece's fringes sit at BASE + flow·ΔN_rev/2 + noise,
//   so a reversal moves them by ΔN_rev give or take the noise. The noise (Gaussian, σ = sigma) is
//   drawn at mount and afresh on each Reverse, never seeded per Run.
// serialize() is { v, flow, reading, predictions: { fFresnel: …, … } (entered ones only) } (plus
//   apparatus: { L, lambda, n, sigma } with the adjustable option), without the readings; restore() ignores non-numbers, clamps, clears the first placement, and reports
//   once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { FIZEAU, MODELS, fizeauCsv, fizeauLine, fizeauShift, fringeSpacing, noisyReading } from '../engine.js';
import { createEyepiece } from '../eyepiece.js';
import { micrometerDrum } from '../drum.js';
import { drawFizeauSchematic } from '../fizeau-schematic.js';
import { MODEL_STYLE, plotFrame, strokeSeries } from '../plot.js';
import { copyButton, recordedReadings } from '../readings.js';
import { LAYERS } from '../layers.js';
import { PREDICTIONS, fizeauLinePoints, predictedOf, predictionEntries, restorePredictions, savedPredictions }
  from '../predictions.js';
import { textOf } from '../draw.js';
import { controlValues, drawModelsAndPredictions, lambdaSlider, layerControls, modelLayers, restoreControls,
  setupFrom, sigmaSlider, toolState } from '../experiment.js';

export const id = 'fizeau';
export const title = 'Fizeau';
export const setupKeys = ['v', 'flow', 'n', 'L', 'lambda', 'reading', 'sigma'];
export const setupOptions = ['adjustable']; // a Setup value that is not State

export const V_MAX = FIZEAU.vMax; // m/s
export const SLIDE_MS = 900; // the fringes' slide on Reverse
// The reading noise σ (fringes) on each presented fringe position. Fizeau (1851) got about 0.46
// fringe against Fresnel's 0.40 at 7 m/s; with σ = 0.05 a reversal shift (two presentations
// plus two crosshair settings) scatters by about ±0.07, so a handful of readings sit near 1851's.
export const SIGMA = 0.05;
const BASE = 0.27; // fringes: where nature's pattern sits at v = 0 (off the fiducial on purpose)
const DASH_PX_PER_MPS = 14; // the water's dashes, figure px per second per m/s (exaggerated)
const NATURE = 'lorentz';

const DEFAULTS = { v: 0, flow: 1, n: FIZEAU.n, L: FIZEAU.L, lambda: FIZEAU.lambda * 1e9, reading: 0, sigma: SIGMA };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  v: { label: 'Water speed v', unit: 'm/s' },
  flow: { label: 'Flow direction (+1 or −1)', unit: '' },
  n: { label: 'Refractive index of water n', unit: '' },
  L: { label: 'Tube length L (each arm)', unit: 'm' },
  lambda: { label: 'Wavelength λ', unit: 'nm' },
  reading: { label: 'Micrometer reading', unit: 'mm' },
  sigma: { label: 'Reading noise σ', unit: 'fringes' },
  readings: { label: 'Readings recorded', unit: '' },
  ...Object.fromEntries(PREDICTIONS.fizeau.map((name, i) => [name, { label: `Your f, ${MODELS[i].label}`, unit: '' }])),
};

const sign = (v) => (Number(v) < 0 ? -1 : 1);
// The smallest 1, 2 or 5 × 10^k at least x: a tick step for the plot's mm axis.
const niceStep = (x) => {
  const p = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 5, 10].map((k) => k * p).find((s) => s >= x * (1 - 1e-9));
};
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export function mount(container, setup = {}) {
  const initial = setupFrom(DEFAULTS, setup);
  // The apparatus as the student sees it (λ in nm); the Standalone sliders change it.
  const rig = { n: initial.n, L: initial.L, lambdaNm: initial.lambda };
  const apparatusSI = () => ({ n: rig.n, L: rig.L, lambda: rig.lambdaNm * 1e-9 }); // for the engine
  let sigma = Math.max(0, initial.sigma);
  let flow = sign(initial.flow);
  const changes = createEmitter();
  let quiet = false;

  // ── Controls ──
  const ctl = {
    v: slider({ id: 'v', label: 'Water speed v', name: 'Water speed v', unit: 'm/s',
      min: 0, max: V_MAX, step: 0.01, decimals: 2, value: Math.min(V_MAX, Math.max(0, initial.v)),
      onChange: () => { if (!quiet) speedChanged(); } }),
    reverse: button({ id: 'reverse', name: 'Reverse flow', onClick: () => reverse() }),
    reading: micrometerDrum({ id: 'drum', value: initial.reading, onChange: () => { if (!quiet) update(); } }),
    record: button({ id: 'record', name: 'Record', onClick: () => record(), onLock: (on) => { syncRecord(); recorded.lock(on); } }),
    copy: copyButton({ text: () => fizeauCsv(readings, apparatusSI()) }),
  };
  // Standalone only: the apparatus and the noise as Controls.
  const onApparatus = () => { if (!quiet) apparatusChanged(); };
  const apparatus = setup?.adjustable === true ? {
    L: slider({ id: 'L', label: 'Tube length L', name: 'Tube length L (each arm)', unit: 'm',
      min: 0.1, max: 5, step: 0.001, decimals: 3, value: initial.L, onChange: onApparatus }),
    lambda: lambdaSlider(initial.lambda, onApparatus),
    n: slider({ id: 'n', label: 'Refractive index n', name: 'Refractive index n',
      min: 1, max: 2, step: 0.001, decimals: 3, value: initial.n, onChange: onApparatus }),
    sigma: sigmaSlider(sigma, 0.3, () => { if (!quiet) noiseChanged(); }),
  } : null;
  if (apparatus) readApparatus(); // a Setup value outside a slider's range is clamped
  const layers = modelLayers({ ids: LAYERS.fizeau, styles: MODEL_STYLE, noun: 'line', draw: () => draw() });
  const predictions = predictionEntries({ prefix: 'f', name: (m) => `Your f, ${m.label}`,
    onChange: () => { if (!quiet) update(); } });

  const getState = () => ({ mode: id, v: ctl.v.get(), flow, n: rig.n, L: rig.L, lambda: rig.lambdaNm,
    reading: ctl.reading.get(), sigma, readings: readings.length, ...predictedOf(predictions) });

  // ── The fringes: nature's position for the current flow plus this presentation's noise, and
  // the slide on Reverse ──
  const freshNoise = () => noisyReading(0, sigma);
  let noise = freshNoise();
  const target = () => BASE + (flow * fizeauShift(NATURE, { ...apparatusSI(), v: ctl.v.get() })) / 2 + noise;
  let fringeAt = target(); // where the fringes are drawn now, in fringes right of the fiducial
  let slide = null; // { from, to, t0 } while the fringes move
  let phase = 0; // the water's dashes
  let raf = 0;
  let last = 0;

  // ── Readings: the first placement, locked by Reverse, and the recorded reversal shifts ──
  let firstPlacement = null; // { flow, reading } once Reverse has locked it
  const plotCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Reversal shift against water speed' });
  // [{ v (m/s), shift (mm) }], in the order recorded; not State
  const recorded = recordedReadings({ plot: plotCv, cols: [{ name: 'v (m/s)', digits: 2 }, { name: 'shift (mm)', digits: 3 }],
    row: (r) => [r.v, r.shift], onChange: () => update() });
  const readings = recorded.list;
  const ready = () => firstPlacement !== null && firstPlacement.flow !== flow && !slide;
  const placeFirst = (f) => { firstPlacement = f; ctl.reading.mark(f ? f.reading : null); };
  function syncRecord() { ctl.record.el.disabled = ctl.record.isLocked() || !ready(); }

  function reverse() {
    placeFirst({ flow, reading: ctl.reading.get() });
    flow = -flow;
    noise = freshNoise();
    slide = { from: fringeAt, to: target(), t0: performance.now() };
    update();
  }
  function speedChanged() {
    placeFirst(null);
    if (slide) slide.to = target(); else fringeAt = target();
    update();
  }
  function readApparatus() {
    rig.L = apparatus.L.get();
    rig.n = apparatus.n.get();
    rig.lambdaNm = apparatus.lambda.get();
    sigma = apparatus.sigma.get();
  }
  function apparatusChanged() {
    readApparatus();
    recorded.reset();
    speedChanged();
  }
  function noiseChanged() {
    readApparatus();
    noise = freshNoise();
    speedChanged();
  }
  function record() {
    if (!ready()) return;
    // A length, as the drum reads it: (reading on flow +) − (reading on flow −), in mm.
    const now = ctl.reading.get();
    const before = firstPlacement.reading;
    const shift = firstPlacement.flow > 0 ? before - now : now - before;
    placeFirst(null);
    recorded.add({ v: ctl.v.get(), shift }); // redraws and reports
  }

  // One animation loop: the water's dashes while v > 0, the fringes while they slide.
  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    phase = (phase + ctl.v.get() * DASH_PX_PER_MPS * dt) % 1600;
    if (slide) {
      const k = Math.min(1, (now - slide.t0) / SLIDE_MS);
      fringeAt = slide.from + (slide.to - slide.from) * ease(k);
      drawEyepiece();
      if (k >= 1) { slide = null; syncRecord(); }
    }
    if (schematicCv.offsetParent) drawApparatus();
    animate();
  }
  function animate() {
    if (raf || !root.isConnected) return;
    if (ctl.v.get() > 0 || slide) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  // ── Layout ──
  const schematicCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Fizeau apparatus' });
  const eyepiece = createEyepiece({ draw: () => draw() });
  eyepiece.el.append(ctl.reading.el);
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStylesheet(new URL('../aether.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Your predictions: drag coefficient f', ...predictions.map((p) => p.ctl.el)),
      section('Water', ctl.v.el, ctl.reverse.el, ctl.record.el, ctl.copy.row),
      ...(apparatus ? [section('Apparatus', ...Object.values(apparatus).map((a) => a.el))] : []),
      section('Model lines', ...layerControls(layers))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays ae-fizeau' },
        h('div', { class: 'fw-display ae-apparatus', 'data-display': 'apparatus' }, schematicCv),
        eyepiece.el,
        recorded.el)));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  function drawApparatus() {
    const { ctx, W, H } = prepCanvas(schematicCv, colors.background);
    drawFizeauSchematic(ctx, W, H, { flow, phase, ...textOf(colors) });
  }

  function drawEyepiece() {
    eyepiece.render({ offset: fringeAt, lambda: rig.lambdaNm, crosshair: ctl.reading.get(),
      ghost: firstPlacement?.reading ?? null });
    ctl.reading.refresh();
  }

  function drawPlot() {
    const { ctx, W, H } = prepCanvas(plotCv, colors.background);
    const text = textOf(colors);
    const si = apparatusSI();
    const xMax = Math.ceil(V_MAX);
    // In mm, as the drum reads: each line is the fringe line × the spacing at λ. The scale fits
    // the steepest Model (Total drag) whether or not its layer is shown, so a hidden line never
    // changes the axes.
    const spacing = fringeSpacing(si.lambda);
    const top = fizeauLine(1, si) * spacing * xMax;
    const yStep = niceStep(top / 4);
    const yMax = Math.max(4 * yStep, Math.ceil(top / yStep) * yStep);
    const digits = Math.max(0, -Math.floor(Math.log10(yStep) + 1e-9));
    const frame = plotFrame(ctx, W, H, {
      x: { min: 0, max: xMax, step: 1, title: 'Water speed v (m/s)' },
      // A little below 0, so the Stationary line clears the axis.
      y: { min: -0.04 * yMax, max: yMax, step: yStep, title: 'Shift on reversal (mm)',
        format: (t) => t.toFixed(digits) },
      ...text,
    });
    const v = ctl.v.get();
    strokeSeries(ctx, frame, [[v, 0], [v, yMax]], { color: colors.axis, width: 1, dash: [2, 4] });
    drawModelsAndPredictions(ctx, frame, { layers, styles: MODEL_STYLE, modelValue: (m) => m.drag(rig.n),
      curve: (f) => fizeauLinePoints(f, si, xMax, spacing), predictions,
      points: readings.map((r) => [r.v, r.shift]), text });
  }

  function draw() {
    if (!colors) readColors();
    drawApparatus();
    drawEyepiece();
    drawPlot();
  }

  function update() {
    syncRecord();
    draw();
    animate();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  readColors();
  update();

  return {
    state: toolState(getState, STATE_INFO, changes),
    controls: controlRegistry([ctl.v, ctl.reverse, ctl.reading, ctl.record, ctl.copy, ...layers.map(({ layer }) => layer),
      ...predictions.map((p) => p.ctl), ...Object.values(apparatus ?? {})]),
    displays: [
      { id: 'apparatus', label: 'Apparatus', snapshot: canvasSnapshot(schematicCv, draw) },
      eyepiece.display,
      { id: 'plot', label: 'Reversal shift against water speed', snapshot: canvasSnapshot(plotCv, draw) },
    ],
    serialize: () => ({ v: ctl.v.get(), flow, reading: ctl.reading.get(), predictions: savedPredictions(predictions),
      ...(apparatus ? { apparatus: controlValues(apparatus) } : {}) }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (readsAsNumber(saved?.v)) ctl.v.set(Number(saved.v));
        if (readsAsNumber(saved?.flow)) flow = sign(saved.flow);
        if (readsAsNumber(saved?.reading)) ctl.reading.set(Number(saved.reading));
        restorePredictions(predictions, saved?.predictions);
        if (apparatus) restoreControls(apparatus, saved?.apparatus);
      } finally {
        quiet = false;
      }
      if (apparatus) { readApparatus(); noise = freshNoise(); }
      slide = null;
      placeFirst(null);
      fringeAt = target();
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
