// Diodes Tool, Load line Mode: a source V_in, a resistor R and a diode in series, solved as the
// intersection of the diode's I–V curve with the circuit's straight load line.
//
// Setup: { V_in, R, model, V_on, n, I0, T } (any subset; DEFAULTS below and ../diode-controls.js).
// State (state.snapshot(), each with a label and unit in describe()): mode ('loadline'), model
//   ('ideal' or 'shockley'), V_on (V), n, I0 (A), T (°C), V_T (V), V_in (V), R (Ω), and the
//   operating point V_d (V), I_d (A), I_d_mA (mA, the same current, for convenient keys) and
//   V_R (V, = V_in − V_d), and transfer_dots, the number of dots on the transfer plot (for
//   Conditions such as "transfer_dots >= 8").
// Controls: sliders 'V_in' ("Vin (V)", −3 to +3 V) and 'R' ("RL (Ω)", shown R_L: the load, 100 Ω to 1 kΩ); the shared
//   diode Controls of ../diode-controls.js ('model', 'V_on', 'n', 'I0', 'T').
//   Intercept handles on the I–V plot (kit 1-D handles, keyboard-operable, not registered: each
//   follows its slider's hide and lock, so a Task hide list or lock list naming 'V_in' or 'R'
//   covers the handle too, and both hide with the 'loadLine' layer): "V-axis intercept (Vin)", value V_in, at (V_in, 0); and
//   "I-axis intercept (Vin/RL)", value R (so Up, raising the intercept, lowers R), at
//   (0, V_in/R), hidden while that is off the plot. The sliders are the one source of truth.
// Hideable layers (ids in ../layers.js, for Activity Task hide/show lists), each a toggle in the
//   Key, ticked in Standalone; hiding the Control or unticking it hides the layer:
//   'opPoint' ("Show operating point"), a Revealable layer: the dot and the V_d, I_d and V_R
//     read-outs (State keeps publishing them).
//   'loadLine' ("Show load line"): the load line, its intercept handles, the Circuit Controls (V_in,
//     R) and the operating point with them, for "diode alone" Tasks. The diode curve and its model
//     Controls stay. State keeps publishing everything. The transfer plot hides with it.
//   'fullCurve' ("Show full curve"), a Revealable layer, unticked by default: the complete
//     transfer curve on the transfer plot. Hide it in a Task so students build the curve from
//     their dots first.
// Transfer plot Controls (beside 'fullCurve'): button 'clearDots' ("Clear dots") removes the dots.
// Displays: 'circuit', the circuit: a V_in tag, the diode, the output node with its V_out tag, and R
//   down to ground, with V_in and R labelled. While the operating point is shown it adds I_d at
//   the diode and V_R at the V_out tag, and current dots run along the path at a speed set by I_d
//   (none below 1 µA; still arrows for reduced motion); hidden, the dots go too, since their speed
//   would give I_d away. It hides with the load line. toScreen(x, y) in ../schematic.js units.
//   'iv', the I–V plot (its plot area square, as is the transfer plot's): V_d from −3 to +3 V across, I from −5 to +30 mA up, both fixed
//   (never autoscaled, so changing R pivots the load line about V_in). It draws the active
//   model's curve only (a pure switch), the load line I = (V_in − V_d)/R, which takes no model,
//   drawn only between its intercepts (V_in, 0) and (0, V_in/R_L), so it vanishes at V_in = 0, with the intercept markers labelled V_in and V_in/R_L, and
//   the operating point. toScreen(V_d in V, I in mA).
//   'transfer', the transfer plot beside it: V_R against V_in, V_in from −3 to +3 V across, V_R
//   from −0.5 to +3 V up (fixed). A muted dotted V_R = V_in line for reference (what V_R would be
//   with no diode drop), a dot at (V_in, V_R) for each V_in the student visits, and the full curve
//   when 'fullCurve' is shown. toScreen(V_in in V, V_R in V).
//   Dot sampling rule: a V_in is "visited" once it has rested for SETTLE_MS (400 ms) with no
//   pointer held down in the Mode. So a drag of the slider or the V-axis handle leaves one dot,
//   where it is let go (or where the pointer rests after release), keyboard steps leave one dot
//   where the keys stop, and a typed value leaves one dot. A V_in within half a slider step
//   (0.005 V) of an existing dot adds none. The starting V_in (Setup or restore) is not a visit.
//   The dots are cleared when R, the diode model or any of its parameters change (the old dots
//   belong to a different curve), and by 'clearDots'.
// serialize() is { V_in, R, model, V_on, n, I0, T, dots } (dots: the visited V_in values, in
//   order); restore() ignores non-numbers and unknown models, clamps, and reports once.
//
// All physics is the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, handle, metric, section, slider, themeVars, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { diodeCurve, loadLine, operatingPoint, transferCurve } from '../engine.js';
import { DIODE_KEYS, DIODE_STATE_INFO, diodeControls } from '../diode-controls.js';
import { dot, paintSwatches, plotFrame, plotText, polyline, prepOverlay, screenMapper } from '../draw.js';
import { drawFlow, drawSchematic, flowSpeed, ohms, volts } from '../schematic.js';
import { createFlow } from '../flow.js';
import { legendRow, swatch } from '../format.js';
import { fixed } from '../../../framework/v1/format.js';
import { LAYERS } from '../layers.js';

export const id = 'loadline';
export const title = 'Load line';
export const setupKeys = ['V_in', 'R', ...DIODE_KEYS];

const DEFAULTS = { V_in: 2, R: 500 };
const [POINT_LAYER, LOAD_LAYER, CURVE_LAYER] = LAYERS.loadline; // 'opPoint', 'loadLine', 'fullCurve'
const CIRCUIT_KEYS = ['V_in', 'R'];
/** The I–V plot's fixed ranges: V_d in V, I in mA. */
export const V_RANGE = Object.freeze([-3, 3]);
export const I_RANGE_MA = Object.freeze([-5, 30]);
/** The transfer plot's fixed V_R range in V (its V_in range is V_RANGE). */
export const VR_RANGE = Object.freeze([-0.5, 3]);
/** Where along the V_R = V_in reference line (in V) its label sits. */
const REF_LABEL_AT = 2.5;
/** How long V_in must rest, with no pointer held, before it counts as visited (one dot). */
export const SETTLE_MS = 400;
/** Two V_in closer than this are the same visit (half the slider's 0.01 V step). */
const SAME_VIN = 0.005;

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  ...DIODE_STATE_INFO,
  V_in: { label: 'Source voltage V_in', unit: 'V' },
  R: { label: 'Load resistance R_L', unit: 'Ω' },
  V_d: { label: 'Diode voltage V_d at the operating point', unit: 'V' },
  I_d: { label: 'Diode current I_d at the operating point', unit: 'A' },
  I_d_mA: { label: 'Diode current I_d at the operating point, in mA', unit: 'mA' },
  V_R: { label: 'Resistor voltage V_R = V_in − V_d', unit: 'V' },
  transfer_dots: { label: 'Number of dots on the transfer plot (V_in values visited)', unit: '' },
};


export function mount(container, setup = {}) {
  const start = { ...DEFAULTS };
  for (const k of CIRCUIT_KEYS) if (readsAsNumber(setup[k])) start[k] = Number(setup[k]);
  const changes = createEmitter();
  let quiet = false; // restore() sets several Controls, then reports once
  const changed = () => { if (!quiet) update(); };

  const ivCv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'I–V plot: the diode curve, the load line and the operating point' });
  const trCv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Transfer plot: V_R against V_in, a dot for each V_in visited' });
  const ckCv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Circuit: the source V_in, the diode and the resistor R to ground; V_R is the output' });
  const ckFlowCv = h('canvas', { class: 'dd-canvas dd-overlay', 'aria-hidden': 'true' });
  const frames = { iv: null, transfer: null, circuit: null };
  const ivToScreen = screenMapper(ivCv, frames, 'iv');
  const trToScreen = screenMapper(trCv, frames, 'transfer');

  // ── Controls ──
  const diode = diodeControls({ start: setup, onChange: changed });
  const ctl = {
    V_in: slider({ id: 'V_in', name: 'Vin', label: 'V<sub>in</sub>', unit: 'V', min: -3, max: 3, step: 0.01,
      value: start.V_in, reset: DEFAULTS.V_in, decimals: 2, onChange: changed }),
    R: slider({ id: 'R', name: 'RL', label: 'R<sub>L</sub>', unit: 'Ω', min: 100, max: 1000, step: 1,
      value: start.R, reset: DEFAULTS.R, decimals: 0, onChange: changed }),
  };

  // ── Intercept handles ──
  // A handle reports by setting its slider (whose onChange runs update()), and update() moves
  // both handles to match, so the handles and sliders never drift apart.
  const local = (cx, cy) => { const r = ivCv.getBoundingClientRect(); return [cx - r.left, cy - r.top]; };
  const handles = {
    // The I-axis handle comes first, so at V_in = 0 (both at the origin) the V-axis one is on top.
    R: handle({ id: 'R-handle', name: 'I-axis intercept (Vin/RL)', min: 100, max: 1000, step: 1, coarse: 10,
      reversed: true, value: ctl.R.get(),
      format: (R) => `I = ${fixed((ctl.V_in.get() / R) * 1e3, 2)} mA, RL = ${R.toFixed(0)} Ω`,
      toScreen: (R) => {
        const i = (ctl.V_in.get() / R) * 1e3;
        return i >= I_RANGE_MA[0] && i <= I_RANGE_MA[1] ? ivToScreen(0, i) : null;
      },
      fromScreen: (cx, cy) => {
        const f = frames.iv; const Vin = ctl.V_in.get();
        if (!f || Vin === 0) return ctl.R.get(); // at V_in = 0 every R gives the same intercept
        const iA = f.iy(local(cx, cy)[1]) / 1e3;
        return iA * Vin > 0 ? Vin / iA : 1000; // the wrong side of zero: the flattest line
      },
      onChange: (R) => ctl.R.set(Math.round(R)) }),
    V_in: handle({ id: 'V_in-handle', name: 'V-axis intercept (Vin)', min: -3, max: 3, step: 0.01, coarse: 0.1,
      value: ctl.V_in.get(),
      format: (v) => `Vin = ${fixed(v, 2)} V`,
      toScreen: (v) => ivToScreen(v, 0),
      fromScreen: (cx) => (frames.iv ? Math.round(frames.iv.ix(local(cx, 0)[0]) * 100) / 100 : ctl.V_in.get()),
      onChange: (v) => ctl.V_in.set(v) }),
  };
  // Each handle follows its slider's hide and lock, and both hide with the load line.
  const handlesOff = () => !loadShown();
  function syncHandleAccess() {
    for (const k of CIRCUIT_KEYS) {
      const s = ctl[k]; const hd = handles[k];
      if (s.isHidden() || handlesOff()) hd.hide(); else hd.show();
      if (s.isLocked()) hd.lock(); else hd.unlock();
    }
  }
  // The kit's slider takes no onHide/onLock (it uses onLock itself for its reset button) and has
  // no observable hidden/locked state, so wrapping its methods is the one way, short of changing
  // the framework, for an Activity's hide or lock of 'V_in' or 'R' to reach the handle too.
  for (const k of CIRCUIT_KEYS) {
    const s = ctl[k];
    for (const m of ['hide', 'show', 'lock', 'unlock']) {
      const base = s[m];
      s[m] = () => { base(); syncHandleAccess(); draw(); };
    }
  }

  // ── Hideable layers ──
  const layer = (id, name, html, key, cls, value = true) => toggle({ id, name, value, label: `${swatch(key, cls)}${html}`,
    onChange: () => { applyLayers(); changed(); }, onHide: () => { applyLayers(); draw(); } });
  const layers = {
    [LOAD_LAYER]: layer(LOAD_LAYER, 'Show load line', 'Show load line', 'load'),
    [POINT_LAYER]: layer(POINT_LAYER, 'Show operating point', 'Show operating point', 'point', 'dd-dot'),
    [CURVE_LAYER]: layer(CURVE_LAYER, 'Show full curve', 'Show full curve', 'transfer', '', false),
  };
  const shown = (c) => !c.isHidden() && c.get();
  /** The load line, its handles and the Circuit Controls. Anything drawn with the line checks this. */
  const loadShown = () => shown(layers[LOAD_LAYER]);
  /** The operating point needs the load line: no line, no intersection. */
  const pointShown = () => loadShown() && shown(layers[POINT_LAYER]);

  // ── Transfer dots (sampling rule in the header) ──
  // Each dot is a visited V_in; its V_R is the operating point's, worked out as it is drawn.
  let dots = [];
  let dotsKey = null; // the curve the dots belong to: R and the active model with its parameters
  const curveKey = () => JSON.stringify([ctl.R.get(), diode.model()]);
  let lastVin = null; // the V_in last seen by update()
  let unvisited = false; // V_in has moved since the last dot was considered
  let held = false; // a pointer is down somewhere in the Mode (a drag in progress)
  let timer = null;
  function scheduleDot() {
    clearTimeout(timer);
    timer = unvisited && !held ? setTimeout(recordDot, SETTLE_MS) : null;
  }
  function recordDot() {
    timer = null;
    unvisited = false;
    const vin = ctl.V_in.get();
    if (dots.some((d) => Math.abs(d - vin) < SAME_VIN)) return;
    dots.push(vin);
    update();
  }
  const clearBtn = button({ id: 'clearDots', name: 'Clear dots', onClick: () => { dots = []; update(); } });

  const op = () => operatingPoint(ctl.V_in.get(), ctl.R.get(), diode.model());
  const getState = () => {
    const p = op();
    return { mode: id, ...diode.state(), V_in: ctl.V_in.get(), R: ctl.R.get(),
      V_d: p.Vd, I_d: p.Id, I_d_mA: p.Id * 1e3, V_R: p.VR, transfer_dots: dots.length };
  };

  // ── Readouts ──
  const readouts = {
    Vd: metric({ name: 'Vd', label: 'V<sub>d</sub>', format: (v) => `${fixed(v, 3)} V` }),
    Id: metric({ name: 'Id', label: 'I<sub>d</sub>', format: (v) => `${fixed(v * 1e3, 2)} mA` }),
    VR: metric({ name: 'VR', label: 'V<sub>R</sub> = V<sub>in</sub> − V<sub>d</sub>', format: (v) => `${fixed(v, 3)} V` }),
  };

  // ── Layout ──
  const circuitSection = section('Circuit',
    h('div', { class: 'dd-formula', html: 'I = (V<sub>in</sub> − V<sub>d</sub>) / R<sub>L</sub>' }),
    ctl.V_in.el, ctl.R.el);
  const pointSection = section('Operating point',
    readouts.Vd.el, readouts.Id.el, readouts.VR.el);
  const handleLayer = h('div', { class: 'fw-handle-layer' }, handles.R.el, handles.V_in.el);
  const pointToggleRow = h('div', {}, layers[POINT_LAYER].el); // goes with the load line
  const transferSection = section('Transfer plot',
    legendRow('point', 'Visited V<sub>in</sub>', 'dd-dot'),
    layers[CURVE_LAYER].el,
    clearBtn.el);
  const trDisplay = h('div', { class: 'fw-display dd-sq', 'data-display': 'transfer' }, h('div', { class: 'dd-square' }, trCv));
  const ckDisplay = h('div', { class: 'fw-display', 'data-display': 'circuit' }, ckCv, ckFlowCv);
  const root = h('div', { class: 'fw-tool dd-tool', 'data-tool': 'diodes', 'data-mode': id },
    toolStylesheet(new URL('../diodes.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      circuitSection,
      diode.el,
      pointSection,
      section('Key',
        legendRow('diode', 'Diode I–V curve'),
        layers[LOAD_LAYER].el,
        pointToggleRow),
      transferSection),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'dd-displays dd-three' },
        ckDisplay,
        h('div', { class: 'fw-display dd-sq', 'data-display': 'iv' }, h('div', { class: 'dd-square' }, ivCv, handleLayer)),
        trDisplay)));
  container.append(root);

  /** Shows or hides the panel parts of the layers (the plot reads loadShown/pointShown as it draws).
   *  The transfer plot hides with the load line on purpose: without the circuit there is no V_R. */
  function applyLayers() {
    circuitSection.hidden = !loadShown();
    pointToggleRow.hidden = !loadShown();
    pointSection.hidden = !pointShown();
    handleLayer.hidden = !loadShown();
    trDisplay.hidden = !loadShown();
    ckDisplay.hidden = !loadShown(); // the circuit is the load line's: no circuit, no line
    transferSection.hidden = !loadShown();
    syncHandleAccess();
  }

  // One colour per quantity, in every Display and the key.
  let colors = null;
  const readColors = () => {
    const theme = plotTheme(root);
    const { green } = themeVars(root, { green: '--fw-green' });
    colors = { ...theme, diode: theme.traces[0], load: theme.traces[1], point: green, transfer: theme.traces[2] };
    // The circuit: the diode in its curve's colour, R and V_in in the load line's, V_R in the
    // operating point's, the current dots in the third trace colour.
    Object.assign(colors, { current: theme.traces[2], flag: theme.traces[1], resistor: colors.load, vin: colors.load, vout: green });
    paintSwatches(root, colors);
  };

  // ── Drawing ──
  function drawIV() {
    const { ctx, W, H, laidOut } = prepCanvas(ivCv, colors.background);
    const f = plotFrame(ctx, { x: 0, y: 0, w: W, h: H }, V_RANGE, I_RANGE_MA,
      { colors, xTitle: 'V_d (V)', yTitle: 'I_d (mA)' });
    const mA = (pts) => pts.map((p) => ({ x: p.v, y: p.i * 1e3 }));
    const [v0, v1] = V_RANGE;
    const iMax = (I_RANGE_MA[1] * 2) / 1e3; // past the top, so the vertical runs off the plot
    polyline(ctx, f, mA(diodeCurve(diode.model(), { vMin: v0, vMax: v1, iMax })), colors.diode, { width: 3 });
    if (loadShown()) {
      const ll = loadLine(ctl.V_in.get(), ctl.R.get());
      // Only between its intercepts (V_in, 0) and (0, V_in/R): nothing at V_in = 0.
      polyline(ctx, f, mA([{ v: ll.vIntercept, i: 0 }, { v: 0, i: ll.iIntercept }]), colors.load);
      // The intercept handles' markers, under the operating point.
      // Each marker is named by what sets it: V_in below the V axis, V_in/R_L left of the I axis.
      // At V_in = 0 both sit at the origin with no line between them, so neither is named.
      const named = ctl.V_in.get() !== 0;
      const note = { color: colors.load };
      if (!handles.V_in.isHidden()) {
        dot(ctx, { x: f.X(ll.vIntercept), y: f.Y(0) }, colors.load, 5);
        if (named) plotText(ctx, 'V_in', { x: f.X(ll.vIntercept), y: f.Y(0) + 9 }, colors, { ...note, baseline: 'top' });
      }
      const iI = ll.iIntercept * 1e3;
      if (!handles.R.isHidden() && iI >= I_RANGE_MA[0] && iI <= I_RANGE_MA[1]) {
        dot(ctx, { x: f.X(0), y: f.Y(iI) }, colors.load, 5);
        if (named) plotText(ctx, 'V_in/R_L', { x: f.X(0) - 9, y: f.Y(iI) }, colors, { ...note, align: 'right' });
      }
    }
    if (pointShown()) {
      const p = op();
      dot(ctx, { x: f.X(p.Vd), y: f.Y(p.Id * 1e3) }, colors.point, 6, colors.background);
    }
    frames.iv = laidOut ? f : null;
  }

  function drawTransfer() {
    const { ctx, W, H, laidOut } = prepCanvas(trCv, colors.background);
    const f = plotFrame(ctx, { x: 0, y: 0, w: W, h: H }, V_RANGE, VR_RANGE,
      { colors, xTitle: 'V_in (V)', yTitle: 'V_R (V)' });
    // The reference V_R = V_in (no diode drop), labelled above its upper end, clear of the curve below it.
    polyline(ctx, f, [{ x: V_RANGE[0], y: V_RANGE[0] }, { x: V_RANGE[1], y: V_RANGE[1] }], colors.muted, { width: 2, dotted: true });
    plotText(ctx, 'V_R = V_in', { x: f.X(REF_LABEL_AT) - 14, y: f.Y(REF_LABEL_AT) - 10 }, colors, { align: 'right' });
    const R = ctl.R.get(); const model = diode.model();
    if (shown(layers[CURVE_LAYER])) {
      const [vMin, vMax] = V_RANGE;
      polyline(ctx, f, transferCurve(R, model, { vMin, vMax }).map((p) => ({ x: p.vin, y: p.vr })), colors.transfer);
    }
    for (const vin of dots) dot(ctx, { x: f.X(vin), y: f.Y(operatingPoint(vin, R, model).VR) }, colors.point, 5, colors.background);
    frames.transfer = laidOut ? f : null;
  }

  // ── The circuit, and its current dots (hidden with the operating point: their speed is I_d) ──
  const flow = createFlow(() => drawFlowLayer());
  const current = () => (pointShown() ? op().Id : 0);
  function drawCircuit() {
    const { ctx, W, H, laidOut } = prepCanvas(ckCv, colors.background);
    const p = op(); const showPoint = pointShown();
    const f = drawSchematic(ctx, { W, H }, 'half', {
      diodes: { D1: { look: 'plain', value: showPoint ? `I = ${fixed(p.Id * 1e3, 2)} mA` : null } },
      path: flowSpeed(current()) !== 0 ? 'fwd' : null,
      labels: { vin: `V_in = ${volts(ctl.V_in.get())}`, R: `R_L = ${ohms(ctl.R.get())}`, vout: showPoint ? `V_R = ${volts(p.VR)}` : null },
    }, colors);
    frames.circuit = laidOut ? f : null;
    flow.set(flowSpeed(current()));
    drawFlowLayer();
  }
  function drawFlowLayer() {
    const ctx = prepOverlay(ckFlowCv);
    if (!frames.circuit || flowSpeed(current()) === 0) return;
    drawFlow(ctx, frames.circuit, 'half', 'fwd', flow.offset(), colors, { still: flow.still(), dir: flow.dir() });
  }

  function draw() {
    if (!colors) readColors();
    drawIV();
    if (!trDisplay.hidden) drawTransfer(); else frames.transfer = null;
    if (!ckDisplay.hidden) drawCircuit(); else { frames.circuit = null; flow.set(0); prepOverlay(ckFlowCv); }
    for (const hd of Object.values(handles)) hd.place();
  }

  function update() {
    const key = curveKey();
    if (key !== dotsKey) { dots = []; dotsKey = key; }
    const vin = ctl.V_in.get();
    if (vin !== lastVin) { lastVin = vin; unvisited = true; scheduleDot(); }
    const p = op();
    readouts.Vd.update(p.Vd);
    readouts.Id.update(p.Id);
    readouts.VR.update(p.VR);
    handles.V_in.update(ctl.V_in.get());
    handles.R.update(ctl.R.get());
    draw();
    changes.emit(getState());
  }

  // A drag holds the dot back until the pointer is let go. Capture phase: the kit's handles stop
  // their pointerdown from bubbling.
  const press = () => { held = true; clearTimeout(timer); timer = null; };
  const release = () => { if (held) { held = false; scheduleDot(); } };
  root.addEventListener('pointerdown', press, true);
  globalThis.addEventListener('pointerup', release, true);
  globalThis.addEventListener('pointercancel', release, true);

  const stopResizing = redrawOnResize(root, draw);
  readColors();
  lastVin = ctl.V_in.get(); // the starting V_in is not a visit
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...ctl, ...diode.controls, ...layers, clearDots: clearBtn }),
    displays: [
      { id: 'circuit', label: 'Circuit', snapshot: canvasSnapshot(ckCv, draw), toScreen: screenMapper(ckCv, frames, 'circuit') },
      { id: 'iv', label: 'I–V plot', snapshot: canvasSnapshot(ivCv, draw), toScreen: ivToScreen },
      { id: 'transfer', label: 'Transfer plot (V_R against V_in)', snapshot: canvasSnapshot(trCv, draw), toScreen: trToScreen },
    ],
    serialize: () => ({ V_in: ctl.V_in.get(), R: ctl.R.get(), ...diode.serialize(), dots: [...dots] }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const k of CIRCUIT_KEYS) if (readsAsNumber(saved?.[k])) ctl[k].set(Number(saved[k]));
        diode.restore(saved ?? {});
      } finally {
        quiet = false;
      }
      // Restored dots belong to the restored curve; the restored V_in is not a new visit.
      dotsKey = curveKey();
      lastVin = ctl.V_in.get();
      unvisited = false; clearTimeout(timer); timer = null;
      const [vMin, vMax] = V_RANGE;
      dots = Array.isArray(saved?.dots)
        ? saved.dots.filter(readsAsNumber).map(Number).filter((v) => v >= vMin && v <= vMax)
          .filter((v, k, all) => all.findIndex((w) => Math.abs(w - v) < SAME_VIN) === k)
        : [];
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      stopResizing();
      flow.destroy();
      clearTimeout(timer);
      root.removeEventListener('pointerdown', press, true);
      globalThis.removeEventListener('pointerup', release, true);
      globalThis.removeEventListener('pointercancel', release, true);
      for (const hd of Object.values(handles)) hd.destroy();
      changes.clear();
      root.remove();
    },
  };
}
