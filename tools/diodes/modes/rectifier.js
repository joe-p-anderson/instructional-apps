// Diodes Tool, Rectifier Mode: a source v_in = V_p sin θ, diodes and a load R. (On screen it is
// V_in and V_out, uppercase as in Load line Mode; the State keys stay v_in and v_out.) The student works
// one instant at a time:
//   1. drag the handle along the v_in curve on the signal plot to choose the instant θ;
//   2. click each diode to predict it ON or OFF (no feedback yet);
//   3. press Check: the circuit is solved under the prediction with the constant-drop rules
//      (../rectifier-engine.js), which says whether it holds; a consistent prediction draws the
//      current path (with moving current dots) and plots its point (θ, v_out).
// Moving θ starts a new instant: every diode goes back to unset.
// Circuits: the half-wave (D1; v_in is the V_in tag, measured to ground) and the full-wave bridge
// (D1–D4) fed by a 1:1 transformer whose secondary floats: v_in is probed across the secondary,
// v_out from the load to ground (../schematic.js).
//
// Setup: { circuit, V_p, R, phase, model, V_on, n, I0, T } (any subset; DEFAULTS below and
//   ../diode-controls.js).
// State (state.snapshot(), each with a label and unit in describe()): mode ('rectifier'), the
//   shared diode keys model ('ideal' | 'shockley'), V_on (V), n, I0 (A), T (°C), V_T (V);
//   circuit ('half' | 'bridge'), V_p (V), R (Ω), phase (θ, °), v_in (V, = V_p sin θ);
//   per diode (D1, …): its prediction D1 ('unset' | 'on' | 'off') and true_D1 (the state the
//   circuit really has, 'on' | 'off'); checked (the current prediction has been Checked);
//   assumption ('incomplete' | 'unchecked' | 'consistent' | 'contradiction' | 'no solution':
//   the verdict exists only once checked), complete, consistent and contradiction (booleans;
//   consistent and contradiction only once checked; contradiction is true for 'no solution'
//   too); and, only while checked and consistent (null otherwise), v_out (V) and per diode I_D1
//   (A) and V_D1 (V); strip_points, the number of points on the signal plot. The values are
//   published while the 'values' layer is hidden. The per-diode keys are the current circuit's
//   diodes only (D1 for the half-wave, D1–D4 for the bridge), and describe() follows the circuit.
// Controls: 'circuit' (select "Circuit": 'half' | 'bridge'; switching resets every diode to
//   unset), sliders 'V_p' ("Vp (V)", 0 to 10 V; the secondary's peak for the bridge), 'R'
//   ("RL (Ω)", shown R_L, 100 Ω to 10 kΩ, log), 'phase' ("θ (°)", 0 to 360°; an Activity sets it in its
//   Setup and hides or locks it), the shared diode Controls of ../diode-controls.js ('model',
//   'V_on', 'n', 'I0', 'T'; assume-and-verify is always constant-drop with V_on, whatever the
//   model switch says: the Shockley model only shapes the revealed waveform), one Control per
//   diode of every circuit ('D1'–'D4', always registered: its click target on the schematic, a
//   button named "Diode D1: …"; get() is 'unset' | 'on' | 'off', set() takes one of those, a
//   click cycles unset → ON → OFF; a diode the current circuit lacks is not shown, reads 'unset'
//   and ignores set()), button 'check' ("Check": solves the prediction once every diode is set;
//   does nothing before), the Revealable layer 'values' (toggle "Show values": the diodes' I or
//   V_d and v_out, on the schematic and in the Values read-outs, once checked), and the
//   Revealable layer 'waveform' (toggle "Show waveform", off by default: the true v_out(θ) over
//   one cycle for the diode model switch's model, ideal or Shockley, with the intervals where
//   every diode is off shaded).
//   The θ handle on the signal plot (a kit 1-D handle, "Source phase θ", keyboard-operable, not
//   registered) sits on the v_in curve at θ and sets the 'phase' slider; it follows the slider's
//   lock, and a hidden slider locks it too (the handle still marks the Activity's instant).
//   Setting θ by any means (slider, handle, set()) resets every diode to unset; restore() does not.
//   Changing V_p, R or V_on keeps the prediction but un-checks it.
// Displays: 'schematic', and 'vout' beneath it, the signal plot: v_in and v_out against θ
//   (0 to 360°, −V_p to +V_p with headroom), toScreen(θ, v). It always draws v_in (a dashed
//   line; for the bridge it is the floating secondary's voltage, not a voltage to ground), the
//   θ cursor and handle, and the points: a Check that finds the prediction consistent plots a
//   point at (θ, v_out), always constant-drop with V_on. The points stay as θ moves and are
//   cleared when the circuit, V_p, R or V_on changes (they belong to a different waveform then).
// 'schematic': toScreen(x, y) maps schematic units (../schematic.js LAYOUTS, MARKS) to client
//   px. Before a Check it shows the predictions only. A checked contradiction colours the
//   flagged diodes red with no values; a checked consistent prediction draws the current path,
//   its moving dots (still arrows for reduced motion) and, with the layer shown, the values.
// Read-outs (role=status): 'Assumption', and in the Values section 'D1' ("I = 2.30 mA" or
//   "Vd = −3.00 V") and 'vout' ("2.30 V"), "—" unless checked and consistent.
// serialize() is { circuit, V_p, R, phase, model, V_on, n, I0, T, D1, …, checked, points } (the
//   circuit's diodes; points: the phases of the plot's points); restore() sets the circuit first,
//   then its diodes, then checked and the points (the restored phase is not a new point; with
//   no saved points, a restored checked consistent prediction plots its point); ignores bad
//   values, clamps, and reports once.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, handle, metric, section, select, slider, themeVars, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { CIRCUITS, assumeAndVerify, trueSolution, waveform } from '../rectifier-engine.js';
import { DIODE_KEYS, DIODE_STATE_INFO, diodeControls } from '../diode-controls.js';
import { diodeRect, diodeValue, drawFlow, drawSchematic, flowSpeed, ohms, volts } from '../schematic.js';
import { dot, paintSwatches, plotFrame, polyline, prepOverlay, screenMapper } from '../draw.js';
import { createFlow } from '../flow.js';
import { LAYERS } from '../layers.js';
import { legendRow, swatch } from '../format.js';
import { fixed } from '../../../framework/v1/format.js';

export const id = 'rectifier';
export const title = 'Rectifier';
export const setupKeys = ['circuit', 'V_p', 'R', 'phase', ...DIODE_KEYS];

const DEFAULTS = { circuit: 'half', V_p: 3, R: 1000, phase: 90 };
const SOURCE_KEYS = ['V_p', 'R', 'phase'];
const ASSUMPTIONS = ['unset', 'on', 'off'];
const NEXT_ASSUMPTION = { unset: 'on', on: 'off', off: 'unset' }; // a click cycles
const [VALUES_LAYER, WAVE_LAYER] = LAYERS.rectifier; // 'values', 'waveform'
const ASSUMPTION_LABEL = { unset: 'unset', on: 'ON', off: 'OFF' }; // in the diode's accessible name
const VIN_NOTE = {
  half: 'V<sub>in</sub>: the V<sub>in</sub> tag, to ground',
  bridge: 'V<sub>in</sub>: across the secondary (floating, no ground)',
};

const ALL_DIODES = [...new Set(Object.values(CIRCUITS).flatMap((c) => c.diodes.map((d) => d.id)))].sort();

function stateInfo(circuit) {
  const info = {
    mode: { label: 'Mode', unit: '' },
    ...DIODE_STATE_INFO,
    circuit: { label: 'Circuit (half = half-wave, bridge = full-wave bridge)', unit: '' },
    V_p: { label: 'Source peak voltage V_p', unit: 'V' },
    R: { label: 'Load resistance R_L', unit: 'Ω' },
    phase: { label: 'Source phase θ', unit: '°' },
    v_in: { label: 'Source voltage V_in = V_p sin θ', unit: 'V' },
    checked: { label: 'The current prediction has been Checked', unit: '' },
    assumption: { label: 'The prediction: incomplete, unchecked, or once checked consistent, contradiction or no solution', unit: '' },
    complete: { label: 'Every diode is predicted ON or OFF', unit: '' },
    consistent: { label: 'The checked prediction is consistent', unit: '' },
    contradiction: { label: 'The checked prediction contradicts the circuit (or has no solution)', unit: '' },
    v_out: { label: 'Output voltage V_out across R (when checked and consistent)', unit: 'V' },
    strip_points: { label: 'Number of points on the signal plot (consistent predictions Checked)', unit: '' },
  };
  for (const { id: d } of CIRCUITS[circuit].diodes) {
    info[d] = { label: `Diode ${d}: predicted state (unset, on, off)`, unit: '' };
    info[`true_${d}`] = { label: `Diode ${d}: its true state (on, off)`, unit: '' };
    info[`I_${d}`] = { label: `Diode ${d}: current (when checked and consistent)`, unit: 'A' };
    info[`V_${d}`] = { label: `Diode ${d}: voltage V_d (when checked and consistent)`, unit: 'V' };
  }
  return info;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false; // restore() sets several Controls, then reports once
  const changed = () => { if (!quiet) update(); };

  const start = { ...DEFAULTS };
  for (const k of SOURCE_KEYS) if (readsAsNumber(setup[k])) start[k] = Number(setup[k]);
  if (CIRCUITS[setup.circuit]) start.circuit = setup.circuit;

  // ── The prediction ──
  let checked = false;
  /** A source change keeps the prediction but its verdict no longer applies. */
  const unchecked = () => { if (!quiet) checked = false; changed(); };

  // ── Controls ──
  const diode = diodeControls({ start: setup, onChange: () => {
    if (!quiet && diode.state().V_on !== shownVon) { shownVon = diode.state().V_on; checked = false; }
    changed();
  } });
  let shownVon = diode.state().V_on;
  const ctl = {
    circuit: select({ id: 'circuit', name: 'Circuit',
      options: Object.values(CIRCUITS).map((c) => ({ value: c.id, label: c.label })), value: start.circuit,
      onChange: () => switchCircuit() }),
    V_p: slider({ id: 'V_p', name: 'Vp', label: 'V<sub>p</sub>', unit: 'V', min: 0, max: 10, step: 0.1,
      value: start.V_p, reset: DEFAULTS.V_p, decimals: 2, onChange: unchecked }),
    R: slider({ id: 'R', name: 'RL', label: 'R<sub>L</sub>', unit: 'Ω', min: 100, max: 10000, log: true,
      value: start.R, reset: DEFAULTS.R, decimals: 0, onChange: unchecked }),
    phase: slider({ id: 'phase', name: 'θ', unit: '°', min: 0, max: 360, step: 1,
      value: start.phase, reset: DEFAULTS.phase, decimals: 0, onChange: () => newInstant() }),
  };
  const values = toggle({ id: VALUES_LAYER, name: 'Show values', value: true, onChange: changed,
    onHide: (hidden) => { valuesSection.hidden = hidden; draw(); } });
  const valuesShown = () => !values.isHidden() && values.get();
  const wave = toggle({ id: WAVE_LAYER, name: 'Show waveform', value: false,
    label: `${swatch('vout')}Show waveform`, onChange: changed, onHide: () => draw() });
  const waveShown = () => !wave.isHidden() && wave.get();

  // One Control per diode of every circuit, so the registry is fixed: its click target on the
  // schematic. The current circuit's diodes are shown; the others are not, and stay unset.
  const circuit = () => ctl.circuit.get();
  const present = (d) => CIRCUITS[circuit()].diodes.some((x) => x.id === d);
  const assumed = Object.fromEntries(ALL_DIODES.map((d) => [d, 'unset']));
  const targets = h('div', { class: 'dd-targets' });
  const diodeCtl = {};
  for (const d of ALL_DIODES) {
    const btn = h('button', { type: 'button', class: 'dd-target' });
    btn.addEventListener('click', () => { if (!diodeCtl[d].isLocked()) diodeCtl[d].set(NEXT_ASSUMPTION[assumed[d]]); });
    diodeCtl[d] = createControl({ id: d, label: `Diode ${d}`, el: btn, get: () => assumed[d],
      set: (v) => { if (ASSUMPTIONS.includes(v) && present(d)) { assumed[d] = v; if (!quiet) checked = false; changed(); } } });
    targets.append(btn);
  }
  const checkBtn = button({ id: 'check', name: 'Check', onClick: () => check() });

  // A new circuit starts with every diode unset (select.set() reports even an unchanged value).
  let shownCircuit = circuit();
  function switchCircuit() {
    if (circuit() !== shownCircuit) {
      shownCircuit = circuit();
      for (const d of ALL_DIODES) assumed[d] = 'unset';
      checked = false;
      showCircuitDiodes();
    }
    changed();
  }
  /** θ moved: a new instant, so a new prediction (restore keeps its saved diodes). */
  function newInstant() {
    if (!quiet) {
      for (const d of ALL_DIODES) assumed[d] = 'unset';
      checked = false;
    }
    changed();
  }

  // ── The plot's points: the phases of the consistent predictions Checked ──
  let points = [];
  let pointsKey = null; // the waveform the points belong to
  const pointsKeyNow = () => JSON.stringify([circuit(), ctl.V_p.get(), ctl.R.get(), diode.state().V_on]);
  function keepPoints() {
    const key = pointsKeyNow();
    if (key !== pointsKey) { points = []; pointsKey = key; }
  }
  function addPoint() {
    keepPoints();
    if (!points.includes(ctl.phase.get())) points.push(ctl.phase.get());
  }
  function check() {
    const { complete, status } = solve();
    if (!complete) return;
    checked = true;
    if (status === 'consistent') addPoint();
    changed();
  }

  // ── The solution ──
  const vinAt = (theta) => ctl.V_p.get() * Math.sin((theta * Math.PI) / 180);
  const vin = () => vinAt(ctl.phase.get());
  /** The prediction solved, whether or not it has been Checked. */
  function solve() {
    const c = circuit(); const v = vin(); const R = ctl.R.get(); const Von = diode.state().V_on; // constant-drop, whatever the model
    const ids = CIRCUITS[c].diodes.map((d) => d.id);
    const complete = ids.every((d) => assumed[d] !== 'unset');
    const result = complete ? assumeAndVerify(c, v, R, Von, assumed) : null;
    return { ids, complete, result, truth: trueSolution(c, v, R, Von).states, status: result ? result.status : 'incomplete' };
  }
  /** What the student may see: the verdict only once Checked. */
  function solution() {
    const s = solve();
    if (!s.complete) return { ...s, result: null, status: 'incomplete' };
    if (!checked) return { ...s, result: null, status: 'unchecked' };
    return s;
  }

  const getState = () => {
    const { ids, complete, result, truth, status } = solution();
    const ok = status === 'consistent';
    const s = { mode: id, ...diode.state(), circuit: circuit(), V_p: ctl.V_p.get(), R: ctl.R.get(),
      phase: ctl.phase.get(), v_in: vin() };
    for (const d of ids) s[d] = assumed[d];
    Object.assign(s, { checked, assumption: status, complete, consistent: ok,
      contradiction: status === 'contradiction' || status === 'no solution' });
    for (const d of ids) s[`true_${d}`] = truth[d];
    s.v_out = ok ? result.v_out : null;
    s.strip_points = points.length;
    for (const d of ids) {
      s[`I_${d}`] = ok ? result.diodes[d].I : null;
      s[`V_${d}`] = ok ? result.diodes[d].Vd : null;
    }
    return s;
  };

  // ── Readouts ──
  const ASSUMPTION_TEXT = {
    incomplete: 'Click each diode: ON or OFF',
    unchecked: 'Press Check',
    consistent: 'Consistent',
    contradiction: 'Contradiction',
    'no solution': 'No consistent solution',
  };
  const readouts = {
    assumption: metric({ name: 'Assumption', label: 'Assumption', format: (s) => ASSUMPTION_TEXT[s] }),
    vout: metric({ name: 'vout', label: 'V<sub>out</sub>', format: (v) => (v == null ? '—' : volts(v)) }),
  };
  const diodeReadouts = Object.fromEntries(ALL_DIODES.map((d) => [d,
    metric({ name: d, label: d, format: (r) => (r == null ? '—' : diodeValue(r, { sub: false })) })]));
  const valuesSection = section('Values', values.el, ...Object.values(diodeReadouts).map((m) => m.el), readouts.vout.el);
  const vinNote = h('span', { html: VIN_NOTE[circuit()] });
  function showCircuitDiodes() { // display, not el.hidden: hide() and show() belong to an Activity
    for (const d of ALL_DIODES) {
      const display = present(d) ? '' : 'none';
      diodeCtl[d].el.style.display = display;
      diodeReadouts[d].el.style.display = display;
    }
    vinNote.innerHTML = VIN_NOTE[circuit()];
  }
  showCircuitDiodes();

  // ── Layout ──
  const cv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Rectifier schematic: the source, the diodes and the load' });
  const flowCv = h('canvas', { class: 'dd-canvas dd-overlay', 'aria-hidden': 'true' });
  const stripCv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Signal plot: V_in and V_out against θ over one cycle, a point for each consistent prediction Checked' });
  const frames = { schematic: null, vout: null };
  const stripToScreen = screenMapper(stripCv, frames, 'vout');

  // ── The θ handle on the v_in curve ──
  const local = (cx) => cx - stripCv.getBoundingClientRect().left;
  const thetaHandle = handle({ id: 'theta-handle', name: 'Source phase θ', min: 0, max: 360, step: 1, coarse: 15,
    value: ctl.phase.get(),
    format: (t) => `θ = ${Math.round(t)}°, Vin = ${fixed(vinAt(t), 2)} V`,
    toScreen: (t) => stripToScreen(t, vinAt(t)),
    fromScreen: (cx) => (frames.vout ? Math.round(frames.vout.ix(local(cx))) : ctl.phase.get()),
    onChange: (t) => ctl.phase.set(Math.round(t)) });
  const handleLayer = h('div', { class: 'fw-handle-layer' }, thetaHandle.el);
  const syncHandle = () => { if (ctl.phase.isLocked() || ctl.phase.isHidden()) thetaHandle.lock(); else thetaHandle.unlock(); };
  // The kit's slider has no onHide/onLock for a Tool to hear (see the Load line Mode): wrap them.
  for (const m of ['hide', 'show', 'lock', 'unlock']) {
    const base = ctl.phase[m];
    ctl.phase[m] = () => { base(); syncHandle(); draw(); };
  }

  const offRow = legendRow('off', 'All diodes off', 'dd-block'); // shown with the waveform
  const root = h('div', { class: 'fw-tool dd-tool', 'data-tool': 'diodes', 'data-mode': id },
    toolStylesheet(new URL('../diodes.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Circuit',
        ctl.circuit.el,
        h('div', { class: 'dd-formula', html: 'V<sub>in</sub> = V<sub>p</sub> sin θ' }),
        ctl.V_p.el, ctl.R.el, ctl.phase.el),
      diode.el,
      section('Assumption',
        h('div', { class: 'dd-steps', html: 'Drag the point on V<sub>in</sub> to an instant, click each diode ON or OFF, then Check.' }),
        checkBtn.el,
        readouts.assumption.el),
      valuesSection,
      section('Signal plot',
        h('div', { class: 'fw-legend-row' }, h('span', { class: 'fw-legend-line dd-swatch dd-dashed', 'data-color': 'vin' }), vinNote),
        legendRow('point', 'Your V<sub>out</sub> points (to ground)', 'dd-dot'),
        wave.el,
        offRow)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'dd-displays dd-stacked' },
        h('div', { class: 'fw-display', 'data-display': 'schematic' }, cv, flowCv, targets),
        h('div', { class: 'fw-display', 'data-display': 'vout' }, stripCv, handleLayer))));
  container.append(root);

  let colors = null;
  const readColors = () => {
    const theme = plotTheme(root);
    const { red, green } = themeVars(root, { red: '--fw-red', green: '--fw-green' });
    colors = { ...theme, current: theme.traces[2], flag: red, point: green, off: theme.muted,
      vin: theme.traces[0], vout: green, diode: theme.ink, resistor: theme.ink };
    paintSwatches(root, colors);
  };

  // ── Drawing ──
  let waveCache = { key: null, w: null };
  function waveNow() { // recomputed only when the circuit or the model changes, not the phase
    const key = JSON.stringify([circuit(), ctl.V_p.get(), ctl.R.get(), diode.model()]);
    if (key !== waveCache.key) waveCache = { key, w: waveform(circuit(), ctl.V_p.get(), ctl.R.get(), diode.model()) };
    return waveCache.w;
  }
  function drawStrip() {
    const { ctx, W, H, laidOut } = prepCanvas(stripCv, colors.background);
    const top = Math.max(1, Math.ceil(ctl.V_p.get() * 2.1) / 2); // a little headroom over V_p
    const f = plotFrame(ctx, { x: 0, y: 0, w: W, h: H }, [0, 360], [-top, top],
      { colors, xTitle: 'θ (°)', yTitle: 'Voltage (V)', xStep: 90 });
    offRow.hidden = !waveShown();
    if (waveShown()) {
      const w = waveNow();
      const { T, B } = f.rect;
      ctx.save();
      ctx.globalAlpha = 0.55; ctx.fillStyle = colors.off;
      for (const [a, b] of w.off) ctx.fillRect(f.X(a), T, f.X(b) - f.X(a), B - T);
      ctx.restore();
      polyline(ctx, f, w.points.map((p) => ({ x: p.theta, y: p.v_out })), colors.vout);
    }
    const sine = Array.from({ length: 181 }, (_, k) => ({ x: k * 2, y: vinAt(k * 2) }));
    polyline(ctx, f, sine, colors.vin, { width: 2, dashed: true });
    const Von = diode.state().V_on;
    for (const theta of points) {
      const v = trueSolution(circuit(), vinAt(theta), ctl.R.get(), Von).v_out;
      dot(ctx, { x: f.X(theta), y: f.Y(v) }, colors.point, 5, colors.background);
    }
    // The instant: a cursor at θ and the handle's marker on v_in.
    const th = ctl.phase.get();
    ctx.save();
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(f.X(th), f.rect.T); ctx.lineTo(f.X(th), f.rect.B); ctx.stroke();
    ctx.restore();
    dot(ctx, { x: f.X(th), y: f.Y(vin()) }, thetaHandle.isLocked() ? colors.muted : colors.vin, 6, colors.background);
    frames.vout = laidOut ? f : null;
  }

  // The current path and its dots, once a Check finds the prediction consistent.
  const flow = createFlow(() => drawFlowLayer());
  function flowNow() {
    const { result, status } = solution();
    if (status !== 'consistent' || flowSpeed(result.I_R) === 0) return null;
    const key = circuit() === 'half' ? 'fwd' : result.diodes.D1.state === 'on' ? 'pos' : 'neg';
    return { key, speed: flowSpeed(result.I_R) };
  }
  function drawFlowLayer() {
    const ctx = prepOverlay(flowCv);
    const fl = flowNow();
    if (!frames.schematic || !fl) return;
    drawFlow(ctx, frames.schematic, circuit(), fl.key, flow.offset(), colors, { still: flow.still(), dir: flow.dir() });
  }

  function draw() {
    if (!colors) readColors();
    drawStrip();
    const { ctx, W, H, laidOut } = prepCanvas(cv, colors.background);
    const { result, status } = solution();
    const ok = status === 'consistent';
    const flagged = result?.flagged ?? [];
    const showValues = ok && valuesShown();
    const fl = flowNow();
    const view = { diodes: {}, path: fl?.key ?? null,
      labels: { vin: `V_in = ${volts(vin())}`, R: `R_L = ${ohms(ctl.R.get())}`, vout: showValues ? `V_out = ${volts(result.v_out)}` : null } };
    for (const d of CIRCUITS[circuit()].diodes.map((x) => x.id)) {
      const st = assumed[d];
      view.diodes[d] = { look: flagged.includes(d) ? 'flagged' : st,
        tag: `${d} ${st === 'on' ? 'ON' : st === 'off' ? 'OFF' : '?'}`,
        value: showValues ? diodeValue(result.diodes[d]) : null };
    }
    const f = drawSchematic(ctx, { W, H }, circuit(), view, colors);
    frames.schematic = laidOut ? f : null;
    flow.set(fl?.speed ?? 0);
    drawFlowLayer();
    for (const [d, c] of Object.entries(diodeCtl)) {
      if (!present(d)) continue;
      const r = diodeRect(f, circuit(), d);
      Object.assign(c.el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const note = !result ? '' : flagged.includes(d)
        ? (status === 'no solution' ? ', no consistent solution' : ', contradicts its rule')
        : ok ? ', consistent' : '';
      c.el.setAttribute('aria-label', `Diode ${d}: ${ASSUMPTION_LABEL[assumed[d]]}${note}`);
    }
    thetaHandle.place();
  }

  function update() {
    keepPoints();
    const { status, result } = solution();
    const ok = status === 'consistent';
    readouts.assumption.update(status);
    readouts.vout.update(ok ? result.v_out : null);
    for (const [d, m] of Object.entries(diodeReadouts)) m.update(ok && present(d) ? result.diodes[d] : null);
    thetaHandle.update(ctl.phase.get());
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);

  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => stateInfo(circuit()),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...ctl, ...diode.controls, ...diodeCtl, check: checkBtn, values, [WAVE_LAYER]: wave }),
    displays: [{ id: 'schematic', label: 'Schematic', snapshot: canvasSnapshot(cv, draw),
      toScreen: screenMapper(cv, frames, 'schematic') },
      { id: 'vout', label: 'Signal plot (V_in and V_out against θ)', snapshot: canvasSnapshot(stripCv, draw),
        toScreen: stripToScreen }],
    serialize: () => ({ circuit: circuit(), V_p: ctl.V_p.get(), R: ctl.R.get(), phase: ctl.phase.get(),
      ...diode.serialize(), ...Object.fromEntries(CIRCUITS[circuit()].diodes.map(({ id: d }) => [d, assumed[d]])),
      checked, points: [...points] }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (CIRCUITS[saved?.circuit]) ctl.circuit.set(saved.circuit);
        for (const k of SOURCE_KEYS) if (readsAsNumber(saved?.[k])) ctl[k].set(Number(saved[k]));
        diode.restore(saved ?? {});
        shownVon = diode.state().V_on;
        for (const d of ALL_DIODES) if (ASSUMPTIONS.includes(saved?.[d]) && present(d)) assumed[d] = saved[d];
        const s = solve();
        checked = saved?.checked === true && s.complete;
        // Restored points belong to the restored circuit and are the whole list: the restored
        // phase is not a new point. Without saved points, a restored checked consistent
        // prediction plots its own.
        pointsKey = pointsKeyNow();
        if (Array.isArray(saved?.points)) {
          points = [...new Set(saved.points.filter(readsAsNumber).map(Number).filter((t) => t >= 0 && t <= 360))];
        } else {
          points = [];
          if (checked && s.status === 'consistent') addPoint();
        }
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      stopResizing();
      flow.destroy();
      thetaHandle.destroy();
      changes.clear();
      root.remove();
    },
  };
}
