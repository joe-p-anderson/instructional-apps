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
//   EF, labels, ripples, bands }.
// serialize() is { material, Eg, T, view, paused }; restore() ignores what it can't read and
//   reports once.
//
// Layout: the Displays column is a stack, so ticket 04's real-space row can sit under 'bulk';
// the slab is drawn by ../slab-draw.js, which also takes a shift(x) for the tilt (ticket 03) and
// draws one side of the Junction. Styling knobs live in ../water-style.js.
// All physics is the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { BAND_WIDTH, bulkStatistics, EG_DEFAULT, EG_INSULATOR, EG_MAX, EG_MIN, gapClass, MATERIALS, T_MAX, T_MIN,
  T_ROOM } from '../engine.js';
import { energyAxis, frame, prepCanvas, redrawOnResize, screenMapper, snapshotOf, subText, text } from '../draw.js';
import { drawOccupancy, drawSlab, drawWaterTable, geometryOf, slabScene } from '../slab-draw.js';
import { lookOf } from '../water-style.js';
import { viewControls, VIEW_STATE_INFO } from '../view-controls.js';
import { ambientLoop } from '../ambient.js';
import { toolStyles } from '../styles.js';

export const id = 'bulk';
export const title = 'Bulk';

const DEFAULTS = { material: 'filled', Eg: EG_DEFAULT, T: T_ROOM };
const E_HALF = EG_MAX / 2 + BAND_WIDTH + 0.3;
const E_RANGE = [-E_HALF, E_HALF]; // fixed, so changing the gap moves only the bands
const MATERIAL_OPTIONS = [
  { value: 'metal', label: 'Partly filled band' },
  { value: 'filled', label: 'Filled band' },
];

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
};

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const eV = (v) => `${v.toFixed(2).replace('-', '−')} eV`;
const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const density = (v) => {
  if (!(v > 0)) return '0';
  if (v >= 0.01) return v.toFixed(2);
  const [m, e] = v.toExponential(1).split('e');
  return Number(e) === 0 ? m : `${m} × 10${e.replace('+', '').replace(/./g, (c) => SUPERSCRIPT[c])}`;
};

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

  const stats = () => bulkStatistics({ material: ctl.material.get(), Eg: ctl.Eg.get(), T: ctl.T.get() });

  const getState = () => {
    const s = stats();
    return { mode: id, material: s.material, Eg: ctl.Eg.get(), T: ctl.T.get(), gapClass: gapClass(ctl.Eg.get()),
      ...views.state(), EF: s.EF, Ec: s.Ec, Ev: s.Ev, n: s.n, p: s.p };
  };

  // ── Readouts ──
  const readouts = {
    EF: metric({ name: 'Fermi level', label: '<i>E</i><sub>F</sub>', format: eV }),
    n: metric({ name: 'Electrons n', label: '<i>n</i>', format: density }),
    p: metric({ name: 'Holes p', label: '<i>p</i>', format: density }),
  };

  // ── Layout ──
  const cv = h('canvas', { class: 'sc-canvas' });
  const root = h('div', { class: 'fw-tool sc-tool', 'data-tool': 'semiconductors', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Material', ctl.material.el, gapBox),
      section('Temperature', ctl.T.el),
      views.el,
      section('Water table', h('div', { class: 'sc-readouts' }, readouts.EF.el, readouts.n.el, readouts.p.el),
        h('p', { class: 'fw-hint' }, 'n and p are fractions of each band\'s states; the drawing exaggerates them.'))),
    h('div', { class: 'fw-displays sc-stack' },
      h('div', { class: 'fw-display', 'data-display': 'bulk' }, cv)));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  let slabFrame = null;
  let geometry = null;

  function layout(W, H) {
    const stripW = Math.round(Math.min(130, Math.max(80, W * 0.18)));
    const labels = 46; // the margin between slab and strip that holds E_c, E_v and E_F
    const T = 34; const B = H - 34;
    const slab = { L: 54, R: W - 16 - stripW - labels, T, B };
    return { slab, strip: { L: slab.R + labels, R: W - 16, T, B } };
  }

  // Label heights, nudged apart so they never overlap.
  function labelYs(want) {
    const gap = 18;
    const order = Object.keys(want).sort((a, b) => want[a] - want[b]);
    const y = {};
    order.forEach((k, i) => { y[k] = i ? Math.max(want[k], y[order[i - 1]] + gap) : want[k]; });
    return y;
  }

  function draw() {
    if (!colors) readColors();
    const { ctx, W, H, laidOut } = prepCanvas(cv, colors);
    const s = stats();
    const look = lookOf(colors, views.view());
    const lay = layout(W, H);
    const f = frame(lay.slab, [0, 1], E_RANGE);
    const fs = frame(lay.strip, [0, 1], E_RANGE);
    const scene = slabScene(f, s, look);

    energyAxis(ctx, f, colors, 'E (eV)');
    drawSlab(ctx, scene, look, { t: loop.time(), motion: loop.motion() });
    drawOccupancy(ctx, fs, s, look);
    drawWaterTable(ctx, lay.slab.L, lay.slab.R + 4, scene.EF, look);
    drawWaterTable(ctx, lay.strip.L - 4, lay.strip.R, scene.EF, look);

    const want = { E_c: scene.Ec, E_v: scene.Ev, E_F: scene.EF };
    const ys = labelYs(want);
    const lbl = look.label;
    for (const [k, y] of Object.entries(ys)) {
      subText(ctx, 'E', k.slice(2), { x: lay.slab.R + 8, y }, colors, { color: lbl.color, size: lbl.size, subSize: lbl.subSize });
    }
    text(ctx, 'position →', { x: (lay.slab.L + lay.slab.R) / 2, y: lay.slab.B + 16 }, colors);
    text(ctx, s.material === 'metal' ? 'partly filled band' : 'filled band',
      { x: (lay.slab.L + lay.slab.R) / 2, y: lay.slab.T - 16 }, colors, { color: colors.ink });

    geometry = { ...geometryOf(scene), strip: lay.strip, labels: ys };
    slabFrame = laidOut ? f : null;
  }

  function update() {
    const s = getState();
    readouts.EF.update(s.EF);
    readouts.n.update(s.n);
    readouts.p.update(s.p);
    gapBox.hidden = s.material === 'metal';
    const kt = stats().kT;
    gapClassReadout.update(s.gapClass);
    ratioReadout.update(kt > 0 ? `≈ ${Math.round(s.Eg / kt)}` : '∞');
    draw();
    changes.emit(s);
  }

  loop.setPaused(views.paused());
  const stopResizing = redrawOnResize(root, draw);
  const toScreen = screenMapper(cv, () => slabFrame);
  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...ctl, ...views.controls }),
    displays: [{ id: 'bulk', label: 'Slab band diagram and f(E)', snapshot: snapshotOf(cv, draw), toScreen,
      geometry: () => structuredClone(geometry) }],
    serialize: () => ({ material: ctl.material.get(), Eg: ctl.Eg.get(), T: ctl.T.get(), ...views.serialize() }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (MATERIALS.includes(saved?.material)) ctl.material.set(saved.material);
        if (finite(saved?.Eg)) ctl.Eg.set(Number(saved.Eg));
        if (finite(saved?.T)) ctl.T.set(Number(saved.T));
        views.restore(saved);
      } finally {
        quiet = false;
      }
      loop.setPaused(views.paused());
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      loop.destroy();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
