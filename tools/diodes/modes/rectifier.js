// Diodes Tool, Rectifier Mode: a source v_in = V_p sin θ, diodes and a load R. The student clicks
// each diode to assume it ON or OFF; once every diode is set, the circuit is solved under that
// assumption with the constant-drop rules (../rectifier-engine.js) and says whether it holds.
// Circuits: the half-wave (D1) and the full-wave bridge (D1–D4). The v_out strip (08) joins here.
//
// Setup: { circuit, V_p, R, phase, model, V_on, n, I0, T } (any subset; DEFAULTS below and
//   ../diode-controls.js).
// State (state.snapshot(), each with a label and unit in describe()): mode ('rectifier'), the
//   shared diode keys model ('ideal' | 'shockley'), V_on (V), n, I0 (A), T (°C), V_T (V);
//   circuit ('half' | 'bridge'), V_p (V), R (Ω), phase (θ, °), v_in (V, = V_p sin θ);
//   per diode (D1, …): its assumption D1 ('unset' | 'on' | 'off') and true_D1 (the state the
//   circuit really has, 'on' | 'off'); assumption ('incomplete' | 'consistent' | 'contradiction' |
//   'no solution'), complete, consistent and contradiction (booleans; contradiction is true for
//   'no solution' too); and, only while consistent (null otherwise), v_out (V) and per diode
//   I_D1 (A) and V_D1 (V). The values are published while the 'values' layer is hidden. The
//   per-diode keys are the current circuit's diodes only (D1 for the half-wave, D1–D4 for the
//   bridge), and describe() follows the circuit.
// Controls: 'circuit' (select "Circuit": 'half' | 'bridge'; switching resets every diode to
//   unset), sliders 'V_p' ("Vp (V)", 0 to
//   10 V), 'R' ("R (Ω)", 100 Ω to 10 kΩ, log), 'phase' ("θ (°)", 0 to 360°; an Activity sets it in
//   its Setup and hides it), the shared diode Controls of ../diode-controls.js ('model', 'V_on',
//   'n', 'I0', 'T'; assume-and-verify is always constant-drop with V_on, whatever the model
//   switch says: the Shockley model only shapes ticket 08's revealed waveform), one
//   Control per diode of every circuit ('D1'–'D4', always registered: its click target on the
//   schematic, a button named "Diode D1: …"; get() is 'unset' | 'on' | 'off', set() takes one of
//   those, a click cycles unset → ON → OFF; a diode the current circuit lacks is not shown,
//   reads 'unset' and ignores set()),
//   and the Revealable layer 'values' (toggle "Show values": the diodes' I or V_d and v_out, on
//   the schematic and in the Values read-outs).
// Displays: 'schematic'. toScreen(x, y) maps schematic units (../schematic.js LAYOUTS, MARKS) to
//   client px. A contradiction colours the flagged diodes red with no values; a consistent
//   assumption draws the current path and, with the layer shown, the values.
// Read-outs (role=status): 'Assumption', and in the Values section 'D1' ("I = 2.30 mA" or
//   "Vd = −3.00 V") and 'vout' ("2.30 V"), "—" unless consistent.
// serialize() is { circuit, V_p, R, phase, model, V_on, n, I0, T, D1, … } (the circuit's diodes);
//   restore() sets the circuit first, then its diodes; ignores bad
//   values, clamps, and reports once. Changing the source, R or V_on keeps the assumptions (the student sees them
//   hold or fail as the instant moves).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, select, slider, themeVars, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { CIRCUITS, assumeAndVerify, trueSolution } from '../rectifier-engine.js';
import { DIODE_KEYS, DIODE_STATE_INFO, diodeControls } from '../diode-controls.js';
import { diodeRect, diodeValue, drawSchematic, volts } from '../schematic.js';
import { prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { LAYERS } from '../layers.js';
import { toolStyles } from '../styles.js';

export const id = 'rectifier';
export const title = 'Rectifier';
export const setupKeys = ['circuit', 'V_p', 'R', 'phase', ...DIODE_KEYS];

const DEFAULTS = { circuit: 'half', V_p: 3, R: 1000, phase: 90 };
const SOURCE_KEYS = ['V_p', 'R', 'phase'];
const STATES = ['unset', 'on', 'off'];
const NEXT = { unset: 'on', on: 'off', off: 'unset' };
const [VALUES_LAYER] = LAYERS.rectifier; // 'values'
const SHOWN = { unset: 'unset', on: 'ON', off: 'OFF' };

const ALL_DIODES = [...new Set(Object.values(CIRCUITS).flatMap((c) => c.diodes.map((d) => d.id)))].sort();
const finite = (v) => v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

function stateInfo(circuit) {
  const info = {
    mode: { label: 'Mode', unit: '' },
    ...DIODE_STATE_INFO,
    circuit: { label: 'Circuit (half = half-wave, bridge = full-wave bridge)', unit: '' },
    V_p: { label: 'Source peak voltage V_p', unit: 'V' },
    R: { label: 'Load resistance R', unit: 'Ω' },
    phase: { label: 'Source phase θ', unit: '°' },
    v_in: { label: 'Source voltage v_in = V_p sin θ', unit: 'V' },
    assumption: { label: 'The assumption: incomplete, consistent, contradiction or no solution', unit: '' },
    complete: { label: 'Every diode is assumed ON or OFF', unit: '' },
    consistent: { label: 'The assumption is consistent', unit: '' },
    contradiction: { label: 'The assumption contradicts the circuit (or has no solution)', unit: '' },
    v_out: { label: 'Output voltage v_out across R (when consistent)', unit: 'V' },
  };
  for (const { id: d } of CIRCUITS[circuit].diodes) {
    info[d] = { label: `Diode ${d}: assumed state (unset, on, off)`, unit: '' };
    info[`true_${d}`] = { label: `Diode ${d}: its true state (on, off)`, unit: '' };
    info[`I_${d}`] = { label: `Diode ${d}: current (when consistent)`, unit: 'A' };
    info[`V_${d}`] = { label: `Diode ${d}: voltage V_d (when consistent)`, unit: 'V' };
  }
  return info;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false; // restore() sets several Controls, then reports once
  const changed = () => { if (!quiet) update(); };

  const start = { ...DEFAULTS };
  for (const k of SOURCE_KEYS) if (finite(setup[k])) start[k] = Number(setup[k]);
  if (CIRCUITS[setup.circuit]) start.circuit = setup.circuit;

  // ── Controls ──
  const diode = diodeControls({ start: setup, onChange: changed });
  const ctl = {
    circuit: select({ id: 'circuit', name: 'Circuit',
      options: Object.values(CIRCUITS).map((c) => ({ value: c.id, label: c.label })), value: start.circuit,
      onChange: () => switchCircuit() }),
    V_p: slider({ id: 'V_p', name: 'Vp', label: 'V<sub>p</sub>', unit: 'V', min: 0, max: 10, step: 0.1,
      value: start.V_p, reset: DEFAULTS.V_p, decimals: 2, onChange: changed }),
    R: slider({ id: 'R', name: 'R', unit: 'Ω', min: 100, max: 10000, log: true,
      value: start.R, reset: DEFAULTS.R, decimals: 0, onChange: changed }),
    phase: slider({ id: 'phase', name: 'θ', unit: '°', min: 0, max: 360, step: 1,
      value: start.phase, reset: DEFAULTS.phase, decimals: 0, onChange: changed }),
  };
  const values = toggle({ id: VALUES_LAYER, name: 'Show values', value: true, onChange: changed,
    onHide: (hidden) => { valuesSection.hidden = hidden; draw(); } });
  const valuesShown = () => !values.isHidden() && values.get();

  // One Control per diode of every circuit, so the registry is fixed: its click target on the
  // schematic. The current circuit's diodes are shown; the others are not, and stay unset.
  const circuit = () => ctl.circuit.get();
  const present = (d) => CIRCUITS[circuit()].diodes.some((x) => x.id === d);
  const assumed = Object.fromEntries(ALL_DIODES.map((d) => [d, 'unset']));
  const targets = h('div', { class: 'dd-targets' });
  const diodeCtl = {};
  for (const d of ALL_DIODES) {
    const btn = h('button', { type: 'button', class: 'dd-target' });
    btn.addEventListener('click', () => { if (!diodeCtl[d].isLocked()) diodeCtl[d].set(NEXT[assumed[d]]); });
    diodeCtl[d] = createControl({ id: d, label: `Diode ${d}`, el: btn, get: () => assumed[d],
      set: (v) => { if (STATES.includes(v) && present(d)) { assumed[d] = v; changed(); } } });
    targets.append(btn);
  }
  // A new circuit starts with every diode unset (select.set() reports even an unchanged value).
  let shownCircuit = circuit();
  function switchCircuit() {
    if (circuit() !== shownCircuit) {
      shownCircuit = circuit();
      for (const d of ALL_DIODES) assumed[d] = 'unset';
      showCircuitDiodes();
    }
    changed();
  }

  // ── The solution ──
  const vin = () => ctl.V_p.get() * Math.sin((ctl.phase.get() * Math.PI) / 180);
  function solution() {
    const c = circuit(); const v = vin(); const R = ctl.R.get(); const Von = diode.state().V_on; // constant-drop, whatever the model
    const ids = CIRCUITS[c].diodes.map((d) => d.id);
    const complete = ids.every((d) => assumed[d] !== 'unset');
    const result = complete ? assumeAndVerify(c, v, R, Von, assumed) : null;
    return { ids, complete, result, truth: trueSolution(c, v, R, Von).states,
      status: result ? result.status : 'incomplete' };
  }

  const getState = () => {
    const { ids, complete, result, truth, status } = solution();
    const ok = status === 'consistent';
    const s = { mode: id, ...diode.state(), circuit: circuit(), V_p: ctl.V_p.get(), R: ctl.R.get(),
      phase: ctl.phase.get(), v_in: vin() };
    for (const d of ids) s[d] = assumed[d];
    Object.assign(s, { assumption: status, complete, consistent: ok,
      contradiction: status === 'contradiction' || status === 'no solution' });
    for (const d of ids) s[`true_${d}`] = truth[d];
    s.v_out = ok ? result.v_out : null;
    for (const d of ids) {
      s[`I_${d}`] = ok ? result.diodes[d].I : null;
      s[`V_${d}`] = ok ? result.diodes[d].Vd : null;
    }
    return s;
  };

  // ── Readouts ──
  const ASSUMPTION_TEXT = {
    incomplete: 'Click each diode: ON or OFF',
    consistent: 'Consistent',
    contradiction: 'Contradiction',
    'no solution': 'No consistent solution',
  };
  const readouts = {
    assumption: metric({ name: 'Assumption', label: 'Assumption', format: (s) => ASSUMPTION_TEXT[s] }),
    vout: metric({ name: 'vout', label: 'v<sub>out</sub>', format: (v) => (v == null ? '—' : volts(v)) }),
  };
  const diodeReadouts = Object.fromEntries(ALL_DIODES.map((d) => [d,
    metric({ name: d, label: d, format: (r) => (r == null ? '—' : diodeValue(r)) })]));
  const valuesSection = section('Values', values.el, ...Object.values(diodeReadouts).map((m) => m.el), readouts.vout.el);
  function showCircuitDiodes() { // display, not el.hidden: hide() and show() belong to an Activity
    for (const d of ALL_DIODES) {
      const display = present(d) ? '' : 'none';
      diodeCtl[d].el.style.display = display;
      diodeReadouts[d].el.style.display = display;
    }
  }
  showCircuitDiodes();

  // ── Layout ──
  const cv = h('canvas', { class: 'dd-canvas', role: 'img', 'aria-label': 'Rectifier schematic: the source, the diodes and the load' });
  const root = h('div', { class: 'fw-tool dd-tool', 'data-tool': 'diodes', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Circuit',
        ctl.circuit.el,
        h('div', { class: 'dd-formula', html: 'v<sub>in</sub> = V<sub>p</sub> sin θ' }),
        ctl.V_p.el, ctl.R.el, ctl.phase.el),
      diode.el,
      section('Assumption', readouts.assumption.el),
      valuesSection),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'dd-displays' },
        h('div', { class: 'fw-display', 'data-display': 'schematic' }, cv, targets))));
  container.append(root);

  let colors = null;
  const readColors = () => {
    const theme = plotTheme(root);
    const { red } = themeVars(root, { red: '--fw-red' });
    colors = { ...theme, current: theme.traces[2], flag: red };
  };

  // ── Drawing ──
  const frames = { schematic: null };
  function draw() {
    if (!colors) readColors();
    const { ctx, W, H, laidOut } = prepCanvas(cv, colors);
    const { result, status } = solution();
    const f = drawSchematic(ctx, { W, H }, circuit(), {
      vin: vin(), R: ctl.R.get(), assumed,
      flagged: result?.flagged ?? [],
      result: status === 'consistent' ? result : null,
      showValues: valuesShown(),
    }, colors);
    frames.schematic = laidOut ? { f, W } : null;
    for (const [d, c] of Object.entries(diodeCtl)) {
      if (!present(d)) continue;
      const r = diodeRect(f, circuit(), d);
      Object.assign(c.el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const note = !result ? '' : result.flagged.includes(d)
        ? (status === 'no solution' ? ', no consistent solution' : ', contradicts its rule')
        : status === 'consistent' ? ', consistent' : '';
      c.el.setAttribute('aria-label', `Diode ${d}: ${SHOWN[assumed[d]]}${note}`);
    }
  }

  function update() {
    const { status, result } = solution();
    const ok = status === 'consistent';
    readouts.assumption.update(status);
    readouts.vout.update(ok ? result.v_out : null);
    for (const [d, m] of Object.entries(diodeReadouts)) m.update(ok && present(d) ? result.diodes[d] : null);
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  const toScreen = (x, y) => {
    const fr = frames.schematic;
    if (!fr) return null;
    const r = cv.getBoundingClientRect();
    if (Math.abs(r.width - fr.W) > 1) return null;
    return { x: r.left + fr.f.X(x), y: r.top + fr.f.Y(y) };
  };

  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => stateInfo(circuit()),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...ctl, ...diode.controls, ...diodeCtl, values }),
    displays: [{ id: 'schematic', label: 'Schematic', snapshot: snapshotOf(cv, draw), toScreen }],
    serialize: () => ({ circuit: circuit(), V_p: ctl.V_p.get(), R: ctl.R.get(), phase: ctl.phase.get(),
      ...diode.serialize(), ...Object.fromEntries(CIRCUITS[circuit()].diodes.map(({ id: d }) => [d, assumed[d]])) }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (CIRCUITS[saved?.circuit]) ctl.circuit.set(saved.circuit);
        for (const k of SOURCE_KEYS) if (finite(saved?.[k])) ctl[k].set(Number(saved[k]));
        diode.restore(saved ?? {});
        for (const d of ALL_DIODES) if (STATES.includes(saved?.[d]) && present(d)) assumed[d] = saved[d];
      } finally {
        quiet = false;
      }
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
