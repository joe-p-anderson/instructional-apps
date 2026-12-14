// Aether Tool, Interference Mode: a Michelson interferometer with one movable mirror. Moving the
// mirror by Δd slides the fringes past the eyepiece's fiducial by N = 2Δd/λ; a time difference
// Δt between the arms slides them by ΔN = cΔt/λ; and a presented shift slides them by a set
// fraction of a fringe, for the student to read with the micrometer drum. The drum reads a
// length: the eyepiece draws the focal plane at a fixed px per mm, and the fringe spacing there
// (the engine's fringeSpacing) is proportional to λ, so the fringes widen as λ goes up.
//
// Setup: { dd, lambda, shift, dt, reading, view } (any subset; DEFAULTS below). dd in µm, lambda
//   in nm, shift in fringes, reading in mm, dt in fs, view 'microscope' (the default) or 'full'.
// Setup option: whiteLight: true adds the White light toggle. Only the Standalone page passes it
//   (index.html); an Activity never does. It is not State.
// State (state.snapshot(), each with a label and unit in describe()): mode ('interference'),
//   dd (µm, the movable mirror's displacement), lambda (nm), shift (fringes, the presented
//   shift), dt (fs, the time difference between the arms), reading (mm, the micrometer drum:
//   the crosshair's offset from the fiducial in the eyepiece's focal plane), offset (fringes the pattern has slid past
//   the fiducial, 2Δd/λ + shift + cΔt/λ; it grows past 1 as whole fringes go by), view
//   ('microscope' or 'full', the eyepiece's view).
// Controls: 'dd' (../mirror-handle.js: the movable mirror itself, grabbed in the schematic and
//   dragged at a fine gain fixed in µm per px, about one fringe per 20 px at 633 nm, or stepped with the arrow keys;
//   Δd 0 to DD_MAX µm, its value in the side panel's Δd readout); sliders 'lambda'
//   (Wavelength λ, 400 to 700 nm), 'shift' (Presented shift, −1 to 1 fringe) and 'dt' (Time
//   difference Δt, 0 to DT_MAX fs); 'drum' (../drum.js, the micrometer drum below the eyepiece,
//   ±1 mm, State `reading`); 'view' (Eyepiece view: two buttons at the top of the eyepiece,
//   Full pattern and Microscope, State `view`); 'white' (toggle, with the whiteLight option only). An Activity
//   that asks for λ hides 'lambda'; one that presents a shift sets it by Setup and hides
//   'shift'; one that asks for ΔN locks 'dt' (a locked slider still shows Δt).
// Displays: 'interferometer' (the schematic: laser, beam splitter, fixed and movable mirror,
//   eyepiece; the movable mirror's travel drawn exaggerated and labelled with Δd, the 'dd'
//   handle laid over the mirror, and Δt
//   labelled when it is not 0) and 'eyepiece' (../eyepiece.js: in Microscope view the round field
//   of magnified fringes, the crosshair at the drum's reading, the drum below it; toScreen(x, y)
//   in mm from the fiducial. In Full pattern view the whole bullseye with a box round the patch
//   the Microscope shows, and no crosshair or drum: the drum keeps its reading for when the view
//   comes back). White light draws the white-light pattern (x in fringes of λ) in its colours.
// serialize() is { dd, lambda, shift, dt, reading, view } (plus white with the option); restore()
//   ignores non-numbers and unknown views, clamps, and reports once.
//
// The physics is the engine's (../engine.js).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, slider, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, fontOf, label, lineHeightOf, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { fringeIntensity, mirrorFringes, timeFringes, WHITE_LIGHT } from '../engine.js';
import { createEyepiece, wavelengthColor } from '../eyepiece.js';
import { mirrorHandle } from '../mirror-handle.js';
import { micrometerDrum } from '../drum.js';
import { readsAsNumber } from '../draw.js';

export const id = 'interference';
export const title = 'Interference';
export const setupKeys = ['dd', 'lambda', 'shift', 'dt', 'reading', 'view'];
export const setupOptions = ['whiteLight']; // a Setup value that is not State

export const DD_MAX = 10; // µm
export const DT_MAX = 10; // fs
const DEFAULTS = { dd: 0, lambda: 632.8, shift: 0, dt: 0, reading: 0 };
const KEYS = Object.keys(DEFAULTS);
const VIEWS = { full: 'Full pattern', microscope: 'Microscope' };
const isView = (v) => Object.hasOwn(VIEWS, v);

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  dd: { label: 'Mirror displacement Δd', unit: 'µm' },
  lambda: { label: 'Wavelength λ', unit: 'nm' },
  shift: { label: 'Presented fringe shift', unit: 'fringes' },
  dt: { label: 'Time difference Δt', unit: 'fs' },
  reading: { label: 'Micrometer reading', unit: 'mm' },
  offset: { label: 'Fringe offset past the fiducial', unit: 'fringes' },
  view: { label: 'Eyepiece view', unit: '' },
};

/** The Eyepiece view Control: one pressed button of VIEWS. */
function viewSwitch({ value, onChange }) {
  let view = value;
  const buttons = Object.entries(VIEWS).map(([v, text]) => {
    const b = h('button', { type: 'button', class: 'ae-view-btn', 'aria-pressed': 'false' }, text);
    b.addEventListener('click', () => set(v));
    return [v, b];
  });
  const el = h('div', { class: 'ae-view', role: 'group', 'aria-label': 'Eyepiece view' }, ...buttons.map(([, b]) => b));
  const sync = () => { for (const [v, b] of buttons) b.setAttribute('aria-pressed', String(v === view)); };
  function set(v) {
    if (!isView(v) || v === view) return;
    view = v;
    sync();
    onChange(view);
  }
  sync();
  return createControl({ id: 'view', label: 'Eyepiece view', el, get: () => view, set });
}

export function mount(container, setup = {}) {
  const initial = { ...DEFAULTS };
  for (const k of KEYS) if (readsAsNumber(setup?.[k])) initial[k] = Number(setup[k]);
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    dd: mirrorHandle({ id: 'dd', name: 'Mirror displacement Δd', max: DD_MAX, value: initial.dd, onChange: changed }),
    lambda: slider({ id: 'lambda', label: 'Wavelength λ', name: 'Wavelength λ', unit: 'nm',
      min: 400, max: 700, step: 0.1, decimals: 1, value: initial.lambda, onChange: changed }),
    shift: slider({ id: 'shift', label: 'Presented shift', name: 'Presented fringe shift', unit: 'fringes',
      min: -1, max: 1, step: 0.01, decimals: 2, value: initial.shift, onChange: changed }),
    dt: slider({ id: 'dt', label: 'Time difference Δt', name: 'Time difference Δt', unit: 'fs',
      min: 0, max: DT_MAX, step: 0.01, decimals: 2, value: initial.dt, onChange: changed }),
    reading: micrometerDrum({ id: 'drum', value: initial.reading, onChange: changed }),
    view: viewSwitch({ value: isView(setup?.view) ? setup.view : 'microscope', onChange: changed }),
  };
  const white = setup?.whiteLight === true
    ? toggle({ id: 'white', name: 'White light', label: 'White light', onChange: changed })
    : null;
  const ddReadout = metric({ name: 'Δd', label: 'Δd', format: (v) => `${v.toFixed(3)} µm` });

  const lambdaM = () => ctl.lambda.get() * 1e-9;
  const offset = () => mirrorFringes(ctl.dd.get() * 1e-6, lambdaM()) + ctl.shift.get()
    + timeFringes(ctl.dt.get() * 1e-15, lambdaM());
  const getState = () => ({
    mode: id, dd: ctl.dd.get(), lambda: ctl.lambda.get(), shift: ctl.shift.get(), dt: ctl.dt.get(),
    reading: ctl.reading.get(), offset: offset(), view: ctl.view.get(),
  });

  // ── Layout ──
  const schematicCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Michelson interferometer' });
  const eyepiece = createEyepiece({ draw: () => draw() });
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStylesheet(new URL('../aether.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Movable mirror', ddReadout.el,
        h('p', { class: 'ae-hint' }, 'Drag the movable mirror in the interferometer, or click it and use the arrow keys.')),
      section('Light', ctl.lambda.el, ...(white ? [white.el] : [])),
      section('Fringe shift', ctl.shift.el, ctl.dt.el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays' },
        h('div', { class: 'fw-display', 'data-display': 'interferometer' }, schematicCv, ctl.dd.el),
        eyepiece.el)));
  eyepiece.el.prepend(ctl.view.el);
  eyepiece.el.append(ctl.reading.el);
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  function drawSchematic() {
    const { ctx, W, H } = prepCanvas(schematicCv, colors.background);
    const font = fontOf(colors);
    ctx.font = font;
    const lineH = lineHeightOf(colors);
    const [r, g, b] = wavelengthColor(ctl.lambda.get());
    const beam = `rgb(${r},${g},${b})`;
    // The beam splitter at the centre, arms of length a; room for a label line around each end.
    const a = Math.max(40, Math.min((W - 40) / 2 - 40, (H - 4 * lineH) / 2 - 24));
    const cx = W / 2; const cy = H / 2;
    const travel = (ctl.dd.get() / DD_MAX) * Math.min(36, a * 0.4); // exaggerated, not to scale
    const mx = cx + a - 18 + travel; // the movable mirror's face
    const laser = { x: cx - a, y: cy };
    const fixed = { x: cx, y: cy - a };
    const eye = { x: cx, y: cy + a };

    // Beams (drawn under the optics).
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = beam;
    ctx.globalAlpha = 0.9;
    const seg = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    seg(laser.x + 22, cy, mx, cy);
    seg(cx, fixed.y + 4, cx, eye.y - 12);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = colors.ink;
    ctx.fillStyle = colors.ink;
    // Laser: a box on the left.
    ctx.fillRect(laser.x - 22, cy - 9, 44, 18);
    // Beam splitter: a half-silvered plate at 45°.
    ctx.lineWidth = 4;
    seg(cx - 14, cy + 14, cx + 14, cy - 14);
    // Fixed mirror (top) and the movable mirror (right) on its slide.
    ctx.lineWidth = 6;
    seg(cx - 20, fixed.y, cx + 20, fixed.y);
    seg(mx + 3, cy - 20, mx + 3, cy + 20);
    ctl.dd.place({ x: mx + 3, y: cy, w: 28, h: 44 });
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = colors.axis;
    seg(cx + a - 18, cy + 28, cx + a - 18 + Math.min(36, a * 0.4), cy + 28); // the slide
    // Eyepiece (bottom).
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(eye.x, eye.y, 10, 0, 2 * Math.PI); ctx.stroke();
    ctx.restore();

    const text = { color: colors.text, font, W };
    label(ctx, 'Laser', laser.x, cy - 9 - lineH * 0.6, text);
    label(ctx, 'Beam splitter', cx - 18, cy + 22 + lineH * 0.5, { ...text, align: 'right' });
    label(ctx, 'Fixed mirror', cx, fixed.y - lineH * 0.7, text);
    label(ctx, 'Movable mirror', mx, cy - 20 - lineH * 0.7, text);
    label(ctx, `Δd = ${ctl.dd.get().toFixed(3)} µm`, cx + a - 18, cy + 28 + lineH * 0.8, { ...text, align: 'left' });
    label(ctx, 'Eyepiece', cx, eye.y + 10 + lineH * 0.7, text);
    if (ctl.dt.get() !== 0) {
      label(ctx, `Δt = ${ctl.dt.get().toFixed(2)} fs`, cx + 26, fixed.y + lineH * 1.2, { ...text, align: 'left' });
    }
  }

  // White light: each colour's fringes in its own hue, summed; the central maximum is white.
  const whiteHues = WHITE_LIGHT.map((m) => wavelengthColor(m * 1e9));
  const whiteNorm = [0, 1, 2].map((i) => whiteHues.reduce((sum, c) => sum + c[i], 0));
  function whiteShade(x, o) {
    const path = (x - o) * lambdaM();
    const rgb = [0, 0, 0];
    WHITE_LIGHT.forEach((m, j) => {
      const I = fringeIntensity(path / m);
      for (let i = 0; i < 3; i += 1) rgb[i] += whiteHues[j][i] * I;
    });
    return rgb.map((c, i) => 10 + 245 * (c / whiteNorm[i]));
  }

  function draw() {
    if (!colors) readColors();
    drawSchematic();
    eyepiece.el.dataset.view = ctl.view.get();
    eyepiece.render({ offset: offset(), lambda: ctl.lambda.get(), crosshair: ctl.reading.get(),
      shade: white?.get() ? whiteShade : null, full: ctl.view.get() === 'full' });
    ctl.reading.refresh();
  }

  function update() {
    ddReadout.update(ctl.dd.get());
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
    controls: controlRegistry(white ? { ...ctl, white } : ctl),
    displays: [
      { id: 'interferometer', label: 'Interferometer', snapshot: canvasSnapshot(schematicCv, draw) },
      eyepiece.display,
    ],
    serialize: () => ({
      ...Object.fromEntries(KEYS.map((k) => [k, ctl[k].get()])),
      view: ctl.view.get(),
      ...(white ? { white: white.get() } : {}),
    }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const k of KEYS) if (readsAsNumber(saved?.[k])) ctl[k].set(Number(saved[k]));
        if (isView(saved?.view)) ctl.view.set(saved.view);
        if (white && typeof saved?.white === 'boolean') white.set(saved.white);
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
