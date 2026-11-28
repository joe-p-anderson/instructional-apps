// Semiconductors Tool, Bulk Mode: one slab's band diagram (energy up, position across) in the
// liquid-in-tanks picture, with an f(E) occupancy strip on the same energy axis and the water
// table E_F dashed across both.
//
// Setup: { material, Eg, T, view, paused } (any subset; DEFAULTS below). material is 'metal' (a
//   partly filled band) or 'filled' (a filled band); Eg in eV (EG_MIN … EG_MAX), T in K
//   (T_MIN … T_MAX); view 'water' or 'textbook'; paused a boolean.
// State (state.snapshot(), each described in describe()): mode ('bulk'), material, Eg (eV),
//   T (K), gapClass ('semiconductor' or 'insulator', judged against room-temperature kT), view,
//   paused, EF (eV, from mid-gap), Ec and Ev (the band edges facing the gap, eV), n (conduction-
//   band electrons) and p (valence-band holes), each as a fraction of that band's states.
// Controls: 'material' (kit select "Material"), 'Eg' (kit slider "Gap Eg", eV, shown for a filled
//   band only, with its semiconductor and insulator regions marked under the track), 'T' (kit
//   slider "Temperature T", K) and the shared 'view' and 'pause' (../view-controls.js).
// Displays: 'bulk' (one canvas: the slab's two bands as tanks, the f(E) strip to its right and
//   the dashed water table across both, with E_c, E_v and E_F labelled between them).
//   toScreen(x, E) is on the slab, x in [0, 1] across it and E in eV. geometry() returns the
//   last drawn band-edge geometry in canvas px (the same in both views): { slab, strip, Ec, Ev,
//   EF, labels, labelBoxes, ripples, bands }. labels is each band-edge label's y (E_c, E_F, E_v,
//   nudged apart), labelBoxes its box { x, y, w, h } (y the top); strip is null when the Display
//   is too narrow for the f(E) strip (the slab keeps the room).
// serialize() is { material, Eg, T, view, paused }; restore() ignores what it can't read and
//   reports once.
// Tilt (the applied field; tiltBlock below): Setup and serialize() also carry tilt (−1 … 1, +
//   rightward, default 0). It is driven by a battery across the slab: the Control is 'tilt', a kit
//   slider "Applied voltage V" reading in volts (V = TILT_SPAN · tilt, ±1.6 V) in section
//   "Battery", with a "Current" readout (→, ← or none); the Control's get and set stay in tilt
//   units. The 'row' Display draws the battery (../battery.js) wired to contacts at the slab's two
//   ends, + on the left for V > 0 (where the bands are lower), flipping across 0 and off at 0; its
//   geometry() adds battery (batteryScene). State adds tilt, V (volts, left contact minus right),
//   tiltApplied (tilt
//   ≠ 0), electronDrift and holeDrift (+ rightward; 0 for a full or empty band), electronCurrent,
//   holeCurrent and current (+ rightward; both carriers give the field's sign). The slab's bands,
//   liquid and water table slope with it; the f(E) strip and the E_c / E_v / E_F labels read the
//   bands at the slab's right edge; geometry() adds currents (slab-draw currentIndicators), drawn
//   in each tank as "electrons ←  I →".
//
// Doping (ticket 04): Setup and serialize() also take doping ('none', 'n' or 'p') and N (the
//   concentration, a fraction of a band's states, N_MIN … N_MAX on a log slider). Controls
//   'doping' (kit select "Doping", hidden for a metal) and 'N' (kit log slider "Concentration N",
//   shown when doped). Doped, the slab is at room temperature (the T slider gives way to a note)
//   and every dopant is ionized. State adds doping and N (as applied: 'none' and 0 for a metal or
//   undoped) and netCharge (0), and T is the temperature applied. Readouts n·p, n_i² and the net
//   charge. The 'bulk' Display draws the dopant level as short dashes in the gap (geometry()
//   .dopant is its y, null undoped). A second Display, 'row', is the real-space row
//   (../real-space-row.js) under the slab on its x-axis: lattice, ions and the carrier wash, no
//   carrier marks; its geometry() is rowGeometry() plus battery.
//
// Layout: the Displays column is a stack, so ticket 04's real-space row can sit under 'bulk';
// the slab is drawn by ../slab-draw.js (a shift(x) slopes it) and it also draws one side of the
// Junction. Styling knobs live in ../water-style.js.
// All physics is the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { BAND_WIDTH, bulkStatistics, EG_DEFAULT, EG_INSULATOR, EG_MAX, EG_MIN, gapClass, MATERIALS, T_MAX, T_MIN,
  T_ROOM } from '../engine.js';
import { DOPING_TYPES, N_DEFAULT, N_MAX, N_MIN } from '../engine.js';
import { energyAxis, frame, prepCanvas, redrawOnResize, screenMapper, snapshotOf, subText, text, textWidth } from '../draw.js';
import { drawOccupancy, drawSlab, drawWaterTable, geometryOf, slabScene } from '../slab-draw.js';
import { drawDopantLevels } from '../slab-draw.js';
import { drawRow, drawRowLegend, rowGeometry, rowLegendLines, rowScene, uniformRow } from '../real-space-row.js';
import { TILT_MAX, TILT_MIN, TILT_SPAN, tiltSlab } from '../engine.js';
import { batteryScene, drawBattery } from '../battery.js';
import { currentIndicators, drawCurrentIndicators, drawWaterTableAcross, modelAt } from '../slab-draw.js';
import { lookOf } from '../water-style.js';
import { viewControls, VIEW_STATE_INFO } from '../view-controls.js';
import { ambientLoop } from '../ambient.js';
import { toolStyles } from '../styles.js';

export const id = 'bulk';
export const title = 'Bulk';

// Every Setup value is State.
export const setupKeys = ['material', 'Eg', 'T', 'tilt', 'doping', 'N', 'view', 'paused'];
const DEFAULTS = { material: 'filled', Eg: EG_DEFAULT, T: T_ROOM, doping: 'none', N: N_DEFAULT };
const E_HALF = EG_MAX / 2 + BAND_WIDTH + 0.3;
const E_RANGE = [-E_HALF, E_HALF]; // fixed, so changing the gap moves only the bands
const MATERIAL_OPTIONS = [
  { value: 'metal', label: 'Partly filled band' },
  { value: 'filled', label: 'Filled band' },
];

const DOPING_OPTIONS = [
  { value: 'none', label: 'None (intrinsic)' },
  { value: 'n', label: 'n-type (donors)' },
  { value: 'p', label: 'p-type (acceptors)' },
];
const DOPING_STATE_INFO = {
  doping: { label: 'Doping type (none, n: donors, p: acceptors; always none for a metal)', unit: '' },
  N: { label: 'Doping concentration N, every dopant ionized (fraction of a band\'s states; 0 undoped)', unit: '' },
  netCharge: { label: 'Net charge p + N_D − n − N_A (fraction of a band\'s states)', unit: '' },
};

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  material: { label: 'Material (metal: partly filled band; filled: filled band)', unit: '' },
  Eg: { label: 'Band gap E_g', unit: 'eV' },
  T: { label: 'Temperature T', unit: 'K' },
  gapClass: { label: 'Gap class (semiconductor or insulator, against room-temperature kT)', unit: '' },
  ...VIEW_STATE_INFO,
  EF: { label: 'Fermi level (water table) E_F, from mid-gap', unit: 'eV' },
  Ec: { label: 'Conduction band edge E_c', unit: 'eV' },
  Ev: { label: 'Valence band edge E_v', unit: 'eV' },
  n: { label: 'Electrons in the conduction band n (fraction of its states)', unit: '' },
  p: { label: 'Holes in the valence band p (fraction of its states)', unit: '' },
  ...DOPING_STATE_INFO,
  ...tiltStateInfo(),
};

// ── The tilt (an applied field): its Control block, State and readout ──

function tiltStateInfo() {
  return {
    tilt: { label: 'Tilt: the applied field, + rightward (−1 … 1; the battery voltage V over TILT_SPAN)', unit: '' },
    V: { label: 'Battery voltage V across the slab: left contact minus right contact (+ terminal on the left for V > 0)', unit: 'V' },
    tiltApplied: { label: 'Tilt applied (the field is not 0)', unit: '' },
    electronDrift: { label: 'Electron drift in the conduction band, + rightward (0 for a full or empty band)', unit: '' },
    holeDrift: { label: 'Hole drift in the valence band, + rightward (0 for a full or empty band)', unit: '' },
    electronCurrent: { label: 'Current carried by electrons, + rightward', unit: '' },
    holeCurrent: { label: 'Current carried by holes, + rightward', unit: '' },
    current: { label: 'Total current, + rightward (electrons and holes give the same sign)', unit: '' },
  };
}

const currentArrow = (v) => (v > 0 ? '→' : v < 0 ? '←' : 'none');

// The slider reads in volts (the battery's V); the 'tilt' Control around it keeps the field's
// units (−1 … 1) for get and set, so Setup, State, serialize and Activities still speak tilt.
function tiltBlock(setup, onChange) {
  const toTilt = (v) => Math.round((v / TILT_SPAN) * 1e9) / 1e9 + 0;
  const volts = slider({ id: 'tilt', name: 'Applied voltage', label: 'Applied voltage <i>V</i>', unit: 'V',
    min: TILT_MIN * TILT_SPAN, max: TILT_MAX * TILT_SPAN, step: Number((0.05 * TILT_SPAN).toFixed(6)), decimals: 2,
    value: (finite(setup.tilt) ? Number(setup.tilt) : 0) * TILT_SPAN, reset: 0, onChange: (v) => onChange(toTilt(v)) });
  const ctl = { ...volts, get: () => toTilt(volts.get()), set: (t) => volts.set(Number(t) * TILT_SPAN) };
  const readout = metric({ name: 'Current', label: 'Current <i>I</i>', format: currentArrow });
  const el = section('Battery', ctl.el, h('div', { class: 'sc-readouts' }, readout.el),
    h('p', { class: 'fw-hint' }, 'The battery slopes the bands: they sit lower at its + end. Electrons roll down, holes float up; both carry current the same way.'));
  return {
    ctl, el,
    apply: (stats) => tiltSlab(stats, ctl.get()),
    state: (t) => ({ tilt: ctl.get(), V: t.V, tiltApplied: t.applied, electronDrift: t.drift.electron, holeDrift: t.drift.hole,
      electronCurrent: t.current.electron, holeCurrent: t.current.hole, current: t.current.total }),
    update: (state) => readout.update(state.current),
    serialize: () => ({ tilt: ctl.get() }),
    restore: (saved) => { if (finite(saved?.tilt)) ctl.set(Number(saved.tilt)); },
  };
}

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const eV = (v) => `${v.toFixed(2).replace('-', '−')} eV`;
const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const density = (v) => {
  if (!(v > 0)) return '0';
  if (v >= 0.01) return v.toFixed(2);
  const [m, e] = v.toExponential(1).split('e');
  return Number(e) === 0 ? m : `${m} × 10${e.replace('+', '').replace(/./g, (c) => SUPERSCRIPT[c])}`;
};

const netCharge = (v) => (v === 0 ? '0' : density(v));

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false; // restore() sets every Control, then reports once
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    material: select({ id: 'material', name: 'Material', options: MATERIAL_OPTIONS,
      value: MATERIALS.includes(setup.material) ? setup.material : DEFAULTS.material, onChange: changed }),
    Eg: slider({ id: 'Eg', name: 'Gap Eg', label: 'Gap <i>E</i><sub>g</sub>', unit: 'eV', min: EG_MIN, max: EG_MAX,
      step: 0.05, decimals: 2, value: finite(setup.Eg) ? Number(setup.Eg) : DEFAULTS.Eg, reset: DEFAULTS.Eg,
      onChange: changed }),
    T: slider({ id: 'T', name: 'Temperature T', label: 'Temperature <i>T</i>', unit: 'K', min: T_MIN, max: T_MAX,
      step: 10, decimals: 0, value: finite(setup.T) ? Number(setup.T) : DEFAULTS.T, reset: T_ROOM, onChange: changed }),
  };
  ctl.doping = select({ id: 'doping', name: 'Doping', options: DOPING_OPTIONS,
    value: DOPING_TYPES.includes(setup.doping) ? setup.doping : DEFAULTS.doping, onChange: changed });
  ctl.N = slider({ id: 'N', name: 'Concentration N', label: 'Concentration <i>N</i>', min: N_MIN, max: N_MAX, log: true,
    value: finite(setup.N) ? Number(setup.N) : DEFAULTS.N, reset: DEFAULTS.N, valueText: density, onChange: changed });
  // The one ambient loop: it redraws the ripples while the Display is on screen.
  const loop = ambientLoop(() => { if (cv.getBoundingClientRect().width > 0) draw(); });
  const views = viewControls({ view: setup.view, paused: setup.paused, onChange: ({ paused }) => {
    loop.setPaused(paused);
    changed();
  } });

  // The gap slider's regions, under its track: semiconductor below EG_INSULATOR, insulator above,
  // blended at the boundary because the difference is one of degree.
  const share = (EG_INSULATOR - EG_MIN) / (EG_MAX - EG_MIN);
  const regions = h('div', { class: 'sc-gap-regions', style: `--sc-split: ${(share * 100).toFixed(1)}%` },
    h('div', { class: 'sc-gap-bar', 'aria-hidden': 'true' }),
    h('div', { class: 'sc-gap-names' }, h('span', {}, '← semiconductor'), h('span', {}, 'insulator →')));
  const range = ctl.Eg.el.querySelector('.fw-range');
  const rangeCol = h('div', { class: 'sc-range-col' });
  range.replaceWith(rangeCol);
  rangeCol.append(range, regions);
  const gapClassReadout = metric({ name: 'Gap class', label: 'Gap' });
  const ratioReadout = metric({ name: 'Eg over kT', label: '<i>E</i><sub>g</sub> / <i>kT</i>' });
  const gapBox = h('div', { class: 'sc-gap' }, ctl.Eg.el, h('div', { class: 'sc-readouts' }, gapClassReadout.el, ratioReadout.el));

  const stats = () => bulkStatistics({ material: ctl.material.get(), Eg: ctl.Eg.get(), T: ctl.T.get(),
    doping: ctl.doping.get(), N: ctl.N.get() });
  const tilt = tiltBlock(setup, changed);

  const getState = () => {
    const s = stats();
    return { mode: id, material: s.material, Eg: ctl.Eg.get(), T: s.T, gapClass: gapClass(ctl.Eg.get()),
      ...views.state(), EF: s.EF, Ec: s.Ec, Ev: s.Ev, n: s.n, p: s.p, doping: s.doping, N: s.N, netCharge: s.netCharge,
      ...tilt.state(tilt.apply(s)) };
  };

  // ── Readouts ──
  const readouts = {
    EF: metric({ name: 'Fermi level', label: '<i>E</i><sub>F</sub>', format: eV }),
    n: metric({ name: 'Electrons n', label: '<i>n</i>', format: density }),
    p: metric({ name: 'Holes p', label: '<i>p</i>', format: density }),
    np: metric({ name: 'n times p', label: '<i>n</i><i>p</i>', format: density }),
    ni2: metric({ name: 'n_i squared', label: '<i>n</i><sub>i</sub><sup>2</sup>', format: density }),
    netCharge: metric({ name: 'Net charge', label: 'Net charge', format: netCharge }),
  };
  const roomHint = h('p', { class: 'fw-hint' }, 'Doping is modelled at room temperature, 300 K, with every dopant ionized.');
  // Wrappers, so the Mode's own showing and hiding never undoes an Activity's hide of a Control.
  const nBox = h('div', {}, ctl.N.el);
  const tBox = h('div', {}, ctl.T.el);
  const dopingBox = section('Doping', ctl.doping.el, nBox,
    h('div', { class: 'sc-readouts' }, readouts.np.el, readouts.ni2.el, readouts.netCharge.el));

  // ── Layout ──
  const cv = h('canvas', { class: 'sc-canvas' });
  const rowCv = h('canvas', { class: 'sc-canvas' });
  const rowEl = h('div', { class: 'fw-display sc-row', 'data-display': 'row' }, rowCv);
  const root = h('div', { class: 'fw-tool sc-tool', 'data-tool': 'semiconductors', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Material', ctl.material.el, gapBox),
      section('Temperature', tBox, roomHint),
      dopingBox,
      tilt.el,
      views.el,
      section('Water table', h('div', { class: 'sc-readouts' }, readouts.EF.el, readouts.n.el, readouts.p.el),
        h('p', { class: 'fw-hint' }, 'n and p are fractions of each band\'s states; the drawing exaggerates them.'))),
    h('div', { class: 'fw-displays sc-stack' },
      h('div', { class: 'fw-display', 'data-display': 'bulk' }, cv),
      rowEl));
  container.append(root);
  loop.watch(root); // no frames while this Mode's tab (or the page) is hidden

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  let slabFrame = null;
  let geometry = null;

  // The slab gets what the axis, the label column and the f(E) strip leave. On a narrow Display
  // (the Standalone page keeps Controls | Display at every width) the strip narrows to a floor,
  // and goes altogether rather than squeeze the slab under SLAB_MIN.
  const LEFT = 54; const RIGHT = 12; const LABELS = 42; // LABELS: between slab and strip, for E_c, E_F, E_v
  const STRIP_MIN = 48; const STRIP_MAX = 130; const SLAB_MIN = 60;
  function layout(W, H) {
    const T = 34; const B = H - 34;
    const plot = W - LEFT - RIGHT - LABELS;
    let stripW = Math.round(Math.min(STRIP_MAX, Math.max(STRIP_MIN, W * 0.16)));
    if (plot - stripW < SLAB_MIN) stripW = 0;
    const slab = { L: LEFT, R: Math.max(LEFT + 1, LEFT + plot - stripW), T, B };
    return { slab, strip: stripW ? { L: slab.R + LABELS, R: W - RIGHT, T, B } : null };
  }

  // Label heights, nudged apart so their boxes (h px tall) never overlap.
  function labelYs(want, h) {
    const gap = h + 2;
    const order = Object.keys(want).sort((a, b) => want[a] - want[b]);
    const y = {};
    order.forEach((k, i) => { y[k] = i ? Math.max(want[k], y[order[i - 1]] + gap) : want[k]; });
    return y;
  }

  function draw() {
    if (!colors) readColors();
    const { ctx, W, H, laidOut } = prepCanvas(cv, colors);
    const s = tilt.apply(stats()); // the tilt slopes the bands (s.shift) and sets each band's drift
    const look = lookOf(colors, views.view());
    const lay = layout(W, H);
    const f = frame(lay.slab, [0, 1], E_RANGE);
    const scene = slabScene(f, s, look);
    // The strip and the labels sit at the slab's right edge, so they read the bands there.
    const right = modelAt(s, 1);

    energyAxis(ctx, f, colors, 'E (eV)');
    drawSlab(ctx, scene, look, { t: loop.time(), motion: loop.motion() });
    const dopant = drawDopantLevels(ctx, scene, s, look);
    drawCurrentIndicators(ctx, scene, look);
    if (lay.strip) drawOccupancy(ctx, frame(lay.strip, [0, 1], E_RANGE), right, look);
    drawWaterTableAcross(ctx, scene, s, look, 4);
    if (lay.strip) drawWaterTable(ctx, lay.strip.L - 4, lay.strip.R, f.Y(right.EF), look);

    // E_c, E_F and E_v: the E on the label's middle line, its subscript lower (draw.js subText).
    const lbl = look.label;
    const above = lbl.size / 2; const below = lbl.size * 0.3 + lbl.subSize / 2;
    const ys = labelYs({ E_c: f.Y(right.Ec), E_v: f.Y(right.Ev), E_F: f.Y(right.EF) }, above + below);
    const labelBoxes = {};
    for (const [k, y] of Object.entries(ys)) {
      const x = lay.slab.R + 8;
      const w = subText(ctx, 'E', k.slice(2), { x, y }, colors, { color: lbl.color, size: lbl.size, subSize: lbl.subSize });
      labelBoxes[k] = { x, y: y - above, w, h: above + below };
    }
    text(ctx, 'position →', { x: (lay.slab.L + lay.slab.R) / 2, y: lay.slab.B + 16 }, colors);
    text(ctx, s.material === 'metal' ? 'partly filled band' : 'filled band',
      { x: (lay.slab.L + lay.slab.R) / 2, y: lay.slab.T - 16 }, colors, { color: colors.ink });

    geometry = { ...geometryOf(scene), strip: lay.strip, labels: ys, labelBoxes, currents: currentIndicators(scene), dopant };
    slabFrame = laidOut ? f : null;
  }

  // The real-space row: its own canvas under the slab, on the slab's x-axis (same L and R), with
  // the battery wired to contacts at its two ends and the circuit line under it, then the key.
  // On a narrow Display the key wraps and the "V = …" label may need a line of its own; the row
  // grows by a line for each, so the lattice keeps its three rows.
  let rowGeom = null;
  const LINE = 20; const ROW_H = 150;
  function drawRowDisplay() {
    if (!colors) readColors();
    const { ctx, W, H } = prepCanvas(rowCv, colors);
    const look = lookOf(colors, views.view());
    const { slab } = layout(W, H);
    const circuitH = 36;
    const V = tilt.apply(stats()).V;
    const maxX = W - 4;
    const fit = { measure: (s) => textWidth(ctx, s, colors, { size: look.battery.label.size }), maxX };
    const keyX = rowLegendLines(ctx, { x: slab.L, y: 0 }, look, colors, { maxX }) > 1 ? 8 : slab.L;
    const keyLines = rowLegendLines(ctx, { x: keyX, y: 0 }, look, colors, { maxX, lineH: LINE });
    const ownLine = batteryScene({ ...slab, wireY: 0 }, V, look, { ...fit, key: { x: 0, y: 0 } }).label.place === 'key';
    const lines = keyLines + (ownLine ? 1 : 0);
    const want = `${ROW_H + (lines - 1) * LINE}px`;
    if (rowEl.style.flexBasis !== want) { // resize the row, then draw both Displays at their new heights
      rowEl.style.flexBasis = want;
      draw();
      drawRowDisplay();
      return;
    }
    const legendH = lines * LINE + 2;
    const rect = { L: slab.L, R: slab.R, T: 4, B: H - legendH - circuitH - 2 };
    const f = frame(rect, [0, 1], [0, 1]);
    const scene = rowScene(f, uniformRow(stats()), look);
    const firstLine = H - legendH + LINE / 2;
    const battery = batteryScene({ ...rect, wireY: rect.B + circuitH - 12 }, V, look, { ...fit, key: { x: keyX, y: firstLine } });
    drawRow(ctx, scene, look);
    drawBattery(ctx, battery, look);
    drawRowLegend(ctx, { x: keyX, y: firstLine + (ownLine ? LINE : 0) }, look, colors, { maxX, lineH: LINE });
    rowGeom = { ...rowGeometry(scene), battery };
  }

  function update() {
    const s = getState();
    readouts.EF.update(s.EF);
    readouts.n.update(s.n);
    readouts.p.update(s.p);
    gapBox.hidden = s.material === 'metal';
    readouts.np.update(s.n * s.p);
    readouts.ni2.update(stats().ni ** 2);
    readouts.netCharge.update(s.netCharge);
    dopingBox.hidden = s.material === 'metal';
    nBox.hidden = s.doping === 'none';
    tBox.hidden = s.doping !== 'none';
    roomHint.hidden = s.doping === 'none';
    const kt = stats().kT;
    gapClassReadout.update(s.gapClass);
    ratioReadout.update(kt > 0 ? `≈ ${Math.round(s.Eg / kt)}` : '∞');
    tilt.update(s);
    draw();
    drawRowDisplay();
    changes.emit(s);
  }

  loop.setPaused(views.paused());
  const stopResizing = redrawOnResize(root, () => { draw(); drawRowDisplay(); });
  const toScreen = screenMapper(cv, () => slabFrame);
  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...ctl, tilt: tilt.ctl, ...views.controls }),
    displays: [{ id: 'bulk', label: 'Slab band diagram and f(E)', snapshot: snapshotOf(cv, draw), toScreen,
      geometry: () => structuredClone(geometry) },
    { id: 'row', label: 'Real-space row: host lattice, dopant ions, carrier wash and the battery across the slab', snapshot: snapshotOf(rowCv, drawRowDisplay),
      geometry: () => structuredClone(rowGeom) }],
    serialize: () => ({ material: ctl.material.get(), Eg: ctl.Eg.get(), T: ctl.T.get(), doping: ctl.doping.get(),
      N: ctl.N.get(), ...tilt.serialize(), ...views.serialize() }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (MATERIALS.includes(saved?.material)) ctl.material.set(saved.material);
        if (finite(saved?.Eg)) ctl.Eg.set(Number(saved.Eg));
        if (finite(saved?.T)) ctl.T.set(Number(saved.T));
        if (DOPING_TYPES.includes(saved?.doping)) ctl.doping.set(saved.doping);
        if (finite(saved?.N)) ctl.N.set(Number(saved.N));
        tilt.restore(saved);
        views.restore(saved);
      } finally {
        quiet = false;
      }
      loop.setPaused(views.paused());
      update();
    },
    resize: () => { readColors(); draw(); drawRowDisplay(); },
    destroy() {
      loop.destroy();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
