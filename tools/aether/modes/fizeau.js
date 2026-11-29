// Aether Tool, Fizeau Mode: Fizeau's 1851 moving-water experiment. Light is split into two beams
// that go round a C-shaped water tube in opposite senses, so one runs with the flow in both arms
// and the other against it; reversing the flow swaps them and shifts the fringes by ΔN_rev. A plot
// of ΔN_rev against the water speed v shows each Model's prediction, a straight line through the
// origin whose slope is set by its drag coefficient f.
//
// Setup: { v, flow, n, L, lambda, reading, sigma } (any subset; DEFAULTS below). v in m/s, flow +1
//   or −1, L in m (each of the two arms), lambda in nm, reading in fringes, sigma (the reading
//   noise σ, default SIGMA) in fringes. An Activity fixes n, L, λ and σ through these.
// Setup option: adjustable: true adds sliders for them ('L', 'lambda', 'n', 'sigma', in an
//   "Apparatus" section). Only the Standalone page passes it (index.html); an Activity never does.
//   Changing L, λ or n redraws the Model lines and the plot's scale and clears the readings (the
//   CSV header names one apparatus); changing σ draws fresh noise. Either clears the first
//   placement, as a speed change does. It is not State.
// State (state.snapshot(), each with a label and unit in describe()): mode ('fizeau'), v (m/s),
//   flow (+1 or −1), n, L (m), lambda (nm), reading (fringes, the micrometer drum), sigma
//   (fringes), readings (the number recorded; the readings themselves are not State, so Report
//   snapshots don't carry them: they leave only through Copy CSV), and the student's predicted f
//   per Model: fStationary, fTotal, fFresnel, fLorentz (null while empty).
// Controls: slider 'v' (Water speed v, 0 to V_MAX m/s); button 'reverse' (Reverse flow: locks the
//   drum's reading as the first placement, flips the flow, draws fresh noise, and the fringes
//   slide to their new place over SLIDE_MS); 'drum' (../drum.js, the micrometer below the
//   eyepiece, State `reading`); button 'record' (Record: enabled only once the fringes have
//   settled after a Reverse; stores (reading on flow +) − (reading on flow −) at the current v
//   and clears the first placement, as a speed change also does); button 'copy-csv' (Copy CSV,
//   ../readings.js, the engine's fizeauCsv text); and the Revealable layers, one toggle per
//   Model (ids in ../layers.js: lineStationary, lineTotal, lineFresnel, lineLorentz). Hiding a
//   layer hides its line, its legend entry and its Controls-panel entry (label and note); in
//   Standalone the toggle also turns the line off. Before those, the prediction entries
//   (../predictions.js), one number box per Model, ids = State names fStationary, fTotal,
//   fFresnel, fLorentz: each entered f draws the student's own dotted line on the plot.
// Displays: 'apparatus' (../fizeau-schematic.js: the beams, the flowing water paced by v, the v
//   arrows and the "with the flow" legend, all flipping on Reverse), 'eyepiece' (../eyepiece.js,
//   the fringes at nature's position for the current flow, the crosshair at the drum's reading)
//   (the first placement as a dashed crosshair, also marked on the drum) and 'plot' (ΔN_rev
//   against v: a line per shown Model layer, the student's dotted prediction lines, the current v
//   marked, the recorded readings as dots and in a small readings table under the plot).
// Nature is the Lorentz/Einstein row: the eyepiece's fringes sit at BASE + flow·ΔN_rev/2 + noise,
//   so a reversal moves them by ΔN_rev give or take the noise. The noise (Gaussian, σ = sigma) is
//   drawn at mount and afresh on each Reverse, never seeded per Run.
// serialize() is { v, flow, reading, predictions: { fFresnel: …, … } (entered ones only) } (plus
//   apparatus: { L, lambda, n, sigma } with the adjustable option), without the readings; restore() ignores non-numbers, clamps, clears the first placement, and reports
//   once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { FIZEAU, MODELS, fizeauCsv, fizeauLine, fizeauShift, noisyReading } from '../engine.js';
import { createEyepiece } from '../eyepiece.js';
import { micrometerDrum } from '../drum.js';
import { drawFizeauSchematic } from '../fizeau-schematic.js';
import { MODEL_STYLE, dots, legend, plotFrame, strokeSeries } from '../plot.js';
import { copyButton, readingsTable } from '../readings.js';
import { LAYERS } from '../layers.js';
import { PREDICTIONS, PREDICTION_STYLE, fizeauLinePoints, predictionEntries } from '../predictions.js';
import { fontOf, prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { toolStyles } from '../styles.js';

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
  reading: { label: 'Micrometer reading', unit: 'fringes' },
  sigma: { label: 'Reading noise σ', unit: 'fringes' },
  readings: { label: 'Readings recorded', unit: '' },
  ...Object.fromEntries(PREDICTIONS.fizeau.map((name, i) => [name, { label: `Your f, ${MODELS[i].label}`, unit: '' }])),
};

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const sign = (v) => (Number(v) < 0 ? -1 : 1);
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (finite(setup?.[k])) start[k] = Number(setup[k]);
  const fixed = { n: start.n, L: start.L, lambda: start.lambda * 1e-9 }; // SI, for the engine
  let lambdaNm = start.lambda;
  let sigma = Math.max(0, start.sigma);
  let flow = sign(start.flow);
  const changes = createEmitter();
  let quiet = false;

  // ── Controls ──
  const ctl = {
    v: slider({ id: 'v', label: 'Water speed v', name: 'Water speed v', unit: 'm/s',
      min: 0, max: V_MAX, step: 0.01, decimals: 2, value: Math.min(V_MAX, Math.max(0, start.v)),
      onChange: () => { if (!quiet) speedChanged(); } }),
    reverse: button({ id: 'reverse', name: 'Reverse flow', onClick: () => reverse() }),
    reading: micrometerDrum({ id: 'drum', value: start.reading, onChange: () => { if (!quiet) update(); } }),
    record: button({ id: 'record', name: 'Record', onClick: () => record(), onLock: () => syncRecord() }),
    copy: copyButton({ text: () => fizeauCsv(readings, fixed) }),
  };
  // Standalone only: the apparatus and the noise as Controls.
  const apparatus = setup?.adjustable === true ? {
    L: slider({ id: 'L', label: 'Tube length L', name: 'Tube length L (each arm)', unit: 'm',
      min: 0.1, max: 5, step: 0.001, decimals: 3, value: start.L, onChange: () => { if (!quiet) apparatusChanged(); } }),
    lambda: slider({ id: 'lambda', label: 'Wavelength λ', name: 'Wavelength λ', unit: 'nm',
      min: 400, max: 700, step: 0.1, decimals: 1, value: start.lambda, onChange: () => { if (!quiet) apparatusChanged(); } }),
    n: slider({ id: 'n', label: 'Refractive index n', name: 'Refractive index n',
      min: 1, max: 2, step: 0.001, decimals: 3, value: start.n, onChange: () => { if (!quiet) apparatusChanged(); } }),
    sigma: slider({ id: 'sigma', label: 'Reading noise σ', name: 'Reading noise σ', unit: 'fringes',
      min: 0, max: 0.3, step: 0.005, decimals: 3, value: sigma, onChange: () => { if (!quiet) noiseChanged(); } }),
  } : null;
  if (apparatus) readApparatus(); // a Setup value outside a slider's range is clamped
  const layers = MODELS.map((m, i) => {
    const style = MODEL_STYLE[m.id];
    const dash = style.dash.length ? ' ae-swatch-dashed' : '';
    const note = m.note ? h('p', { class: 'ae-model-note' }, m.note) : null;
    const layer = toggle({ id: LAYERS.fizeau[i], name: `${m.label} line`, value: true,
      label: `<span class="fw-legend-line ae-swatch${dash}" style="--ae-swatch:${style.color}"></span>${m.label}`,
      onChange: () => draw(),
      onHide: (hidden) => { if (note) note.hidden = hidden; draw(); } });
    layer.el.classList.add('ae-layer');
    return { model: m, layer, note };
  });
  const layerShown = ({ layer }) => !layer.isHidden() && layer.get();
  const predictions = predictionEntries({ prefix: 'f', name: (m) => `Your f, ${m.label}`,
    onChange: () => { if (!quiet) update(); } });
  const predicted = () => Object.fromEntries(predictions.map(({ name, ctl: c }) => [name, c.get()]));

  const getState = () => ({ mode: id, v: ctl.v.get(), flow, n: fixed.n, L: fixed.L, lambda: lambdaNm,
    reading: ctl.reading.get(), sigma, readings: readings.length, ...predicted() });

  // ── The fringes: nature's position for the current flow plus this presentation's noise, and
  // the slide on Reverse ──
  const freshNoise = () => noisyReading(0, sigma);
  let noise = freshNoise();
  const target = () => BASE + (flow * fizeauShift(NATURE, { ...fixed, v: ctl.v.get() })) / 2 + noise;
  let shown = target();
  let slide = null; // { from, to, t0 } while the fringes move
  let phase = 0; // the water's dashes
  let raf = 0;
  let last = 0;

  // ── Readings: the first placement, locked by Reverse, and the recorded reversal shifts ──
  let first = null; // { flow, reading } once Reverse has locked the first placement
  const readings = []; // [{ v (m/s), dN (fringes) }], in the order recorded; not State
  const ready = () => first !== null && first.flow !== flow && !slide;
  const placeFirst = (f) => { first = f; ctl.reading.mark(f ? f.reading : null); };
  function syncRecord() { ctl.record.el.disabled = ctl.record.isLocked() || !ready(); }

  function reverse() {
    placeFirst({ flow, reading: ctl.reading.get() });
    flow = -flow;
    noise = freshNoise();
    slide = { from: shown, to: target(), t0: performance.now() };
    update();
  }
  function speedChanged() {
    placeFirst(null);
    if (slide) slide.to = target(); else shown = target();
    update();
  }
  function readApparatus() {
    fixed.L = apparatus.L.get();
    fixed.n = apparatus.n.get();
    lambdaNm = apparatus.lambda.get();
    fixed.lambda = lambdaNm * 1e-9;
    sigma = apparatus.sigma.get();
  }
  function apparatusChanged() {
    readApparatus();
    readings.length = 0;
    table.set([]);
    speedChanged();
  }
  function noiseChanged() {
    readApparatus();
    noise = freshNoise();
    speedChanged();
  }
  function record() {
    if (!ready()) return;
    const now = ctl.reading.get();
    readings.push({ v: ctl.v.get(), dN: first.flow > 0 ? first.reading - now : now - first.reading });
    table.set(readings.map((r) => [r.v, r.dN]));
    placeFirst(null);
    update();
  }

  // One animation loop: the water's dashes while v > 0, the fringes while they slide.
  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    phase = (phase + ctl.v.get() * DASH_PX_PER_MPS * dt) % 1600;
    if (slide) {
      const k = Math.min(1, (now - slide.t0) / SLIDE_MS);
      shown = slide.from + (slide.to - slide.from) * ease(k);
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
  const plotCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Reversal shift against water speed' });
  const table = readingsTable({ name: 'Readings', cols: [{ name: 'v (m/s)', digits: 2 }, { name: 'ΔN_rev', digits: 3 }] });
  const eyepiece = createEyepiece({ draw: () => draw() });
  eyepiece.el.append(ctl.reading.el);
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Your predictions: drag coefficient f', ...predictions.map(({ ctl: c }) => c.el)),
      section('Water', ctl.v.el, ctl.reverse.el, ctl.record.el, ctl.copy.row),
      ...(apparatus ? [section('Apparatus', ...Object.values(apparatus).map((c) => c.el))] : []),
      section('Model lines', ...layers.flatMap(({ layer, note }) => (note ? [layer.el, note] : [layer.el])))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays ae-fizeau' },
        h('div', { class: 'fw-display ae-apparatus', 'data-display': 'apparatus' }, schematicCv),
        eyepiece.el,
        h('div', { class: 'fw-display ae-plot', 'data-display': 'plot' }, plotCv, table.el))));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };
  const lineH = () => Math.max(13, colors.font.size) * 1.3;

  // ── Drawing ──
  function drawApparatus() {
    const { ctx, W, H } = prepCanvas(schematicCv, colors.background);
    drawFizeauSchematic(ctx, W, H, { flow, phase, colors, font: fontOf(colors), lineH: lineH() });
  }

  function drawEyepiece() {
    eyepiece.render({ offset: shown, lambda: lambdaNm, crosshair: ctl.reading.get(), ghost: first?.reading ?? null });
    ctl.reading.refresh();
  }

  function drawPlot() {
    const { ctx, W, H } = prepCanvas(plotCv, colors.background);
    const font = fontOf(colors);
    const xMax = Math.ceil(V_MAX);
    // The scale fits the steepest Model (Total drag) whether or not its layer is shown, so a
    // hidden line never changes the axes.
    const yMax = Math.max(0.4, Math.ceil(fizeauLine(1, fixed) * xMax * 5) / 5);
    const frame = plotFrame(ctx, W, H, {
      x: { min: 0, max: xMax, step: 1, title: 'Water speed v (m/s)' },
      // A little below 0, so the Stationary line clears the axis.
      y: { min: -0.04 * yMax, max: yMax, step: yMax > 1 ? 0.2 : 0.1, title: 'ΔN on reversal (fringes)',
        format: (t) => t.toFixed(1) },
      colors, font, lineH: lineH(),
    });
    const v = ctl.v.get();
    strokeSeries(ctx, frame, [[v, 0], [v, yMax]], { color: colors.axis, width: 1, dash: [2, 4] });
    const shownLayers = layers.filter(layerShown);
    for (const { model: m } of shownLayers) {
      strokeSeries(ctx, frame, fizeauLinePoints(m.drag(fixed.n), fixed, xMax), MODEL_STYLE[m.id]);
    }
    // The student's own lines, through the same normalization; an empty or invalid entry draws none.
    const yours = predictions.filter(({ ctl: c }) => !c.isHidden() && c.get() !== null);
    for (const { model: m, ctl: c } of yours) {
      strokeSeries(ctx, frame, fizeauLinePoints(c.get(), fixed, xMax), PREDICTION_STYLE[m.id]);
    }
    dots(ctx, frame, readings.map((r) => [r.v, r.dN]), { color: colors.ink, r: 4 });
    legend(ctx, frame, [
      ...shownLayers.map(({ model: m }) => ({ label: m.short, ...MODEL_STYLE[m.id] })),
      // One key entry for all of them: the colour says which Model each dotted line predicts.
      ...(yours.length ? [{ label: 'Your predictions', ...PREDICTION_STYLE[yours[0].model.id], color: colors.text }] : []),
    ], { colors, font, lineH: lineH() });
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
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([ctl.v, ctl.reverse, ctl.reading, ctl.record, ctl.copy, ...layers.map(({ layer }) => layer),
      ...predictions.map(({ ctl: c }) => c), ...Object.values(apparatus ?? {})]),
    displays: [
      { id: 'apparatus', label: 'Apparatus', snapshot: snapshotOf(schematicCv, draw) },
      eyepiece.display,
      { id: 'plot', label: 'Reversal shift against water speed', snapshot: snapshotOf(plotCv, draw) },
    ],
    serialize: () => ({ v: ctl.v.get(), flow, reading: ctl.reading.get(),
      predictions: Object.fromEntries(Object.entries(predicted()).filter(([, f]) => f !== null)),
      ...(apparatus ? { apparatus: Object.fromEntries(Object.entries(apparatus).map(([k, c]) => [k, c.get()])) } : {}) }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (finite(saved?.v)) ctl.v.set(Number(saved.v));
        if (finite(saved?.flow)) flow = sign(saved.flow);
        if (finite(saved?.reading)) ctl.reading.set(Number(saved.reading));
        for (const { name, ctl: c } of predictions) if (finite(saved?.predictions?.[name])) c.set(Number(saved.predictions[name]));
        if (apparatus) for (const [k, c] of Object.entries(apparatus)) if (finite(saved?.apparatus?.[k])) c.set(Number(saved.apparatus[k]));
      } finally {
        quiet = false;
      }
      if (apparatus) { readApparatus(); noise = freshNoise(); }
      slide = null;
      placeFirst(null);
      shown = target();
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
