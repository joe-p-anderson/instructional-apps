// Aether Tool, Interference Mode: a Michelson interferometer with one movable mirror. Moving the
// mirror by Δd slides the fringes past the eyepiece's fiducial by N = 2Δd/λ.
//
// Setup: { dd, lambda } (any subset; DEFAULTS below). dd in µm, lambda in nm.
// State (state.snapshot(), each with a label and unit in describe()): mode ('interference'),
//   dd (µm, the movable mirror's displacement), lambda (nm), offset (fringes the pattern has slid
//   past the fiducial, 2Δd/λ; it grows past 1 as whole fringes go by).
// Controls: sliders 'dd' (Mirror displacement Δd, 0 to DD_MAX µm, 0.001 µm steps) and 'lambda'
//   (Wavelength λ, 400 to 700 nm). An Activity that asks for λ hides 'lambda'.
// Displays: 'interferometer' (the schematic: laser, beam splitter, fixed and movable mirror,
//   eyepiece; the movable mirror's travel drawn exaggerated and labelled with Δd) and 'eyepiece'
//   (../eyepiece.js: the round field of fringes, crosshair on the fiducial; toScreen(x, y) in
//   fringes from the fiducial).
// serialize() is { dd, lambda }; restore() ignores non-numbers, clamps, and reports once.
//
// The physics is the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { mirrorFringes } from '../engine.js';
import { createEyepiece, wavelengthColor } from '../eyepiece.js';
import { fontOf, label, prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { toolStyles } from '../styles.js';

export const id = 'interference';
export const title = 'Interference';
export const setupKeys = ['dd', 'lambda'];

export const DD_MAX = 10; // µm
const DEFAULTS = { dd: 0, lambda: 632.8 };
const KEYS = Object.keys(DEFAULTS);

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  dd: { label: 'Mirror displacement Δd', unit: 'µm' },
  lambda: { label: 'Wavelength λ', unit: 'nm' },
  offset: { label: 'Fringe offset past the fiducial', unit: 'fringes' },
};

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS };
  for (const k of KEYS) if (finite(setup?.[k])) start[k] = Number(setup[k]);
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    dd: slider({ id: 'dd', label: 'Displacement Δd', name: 'Mirror displacement Δd', unit: 'µm',
      min: 0, max: DD_MAX, step: 0.001, decimals: 3, value: start.dd, onChange: changed }),
    lambda: slider({ id: 'lambda', label: 'Wavelength λ', name: 'Wavelength λ', unit: 'nm',
      min: 400, max: 700, step: 0.1, decimals: 1, value: start.lambda, onChange: changed }),
  };
  const ddReadout = metric({ name: 'Δd', label: 'Δd', format: (v) => `${v.toFixed(3)} µm` });

  const offset = () => mirrorFringes(ctl.dd.get() * 1e-6, ctl.lambda.get() * 1e-9);
  const getState = () => ({ mode: id, dd: ctl.dd.get(), lambda: ctl.lambda.get(), offset: offset() });

  // ── Layout ──
  const schematicCv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': 'Michelson interferometer' });
  const eyepiece = createEyepiece({ draw: () => draw() });
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Movable mirror', ctl.dd.el, ddReadout.el),
      section('Light', ctl.lambda.el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays' },
        h('div', { class: 'fw-display', 'data-display': 'interferometer' }, schematicCv),
        eyepiece.el)));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Drawing ──
  function drawSchematic() {
    const { ctx, W, H } = prepCanvas(schematicCv, colors.background);
    const font = fontOf(colors);
    ctx.font = font;
    const lineH = Math.max(13, colors.font.size) * 1.3;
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
  }

  function draw() {
    if (!colors) readColors();
    drawSchematic();
    eyepiece.render({ offset: offset(), lambda: ctl.lambda.get() });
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
    controls: controlRegistry(ctl),
    displays: [
      { id: 'interferometer', label: 'Interferometer', snapshot: snapshotOf(schematicCv, draw) },
      eyepiece.display,
    ],
    serialize: () => Object.fromEntries(KEYS.map((k) => [k, ctl[k].get()])),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const k of KEYS) if (finite(saved?.[k])) ctl[k].set(Number(saved[k]));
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
