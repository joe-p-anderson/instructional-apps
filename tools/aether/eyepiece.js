// Aether Tool: the eyepiece, the one Display every reading Mode shares (Interference now; Fizeau
// and Michelson–Morley later). A round telescope field of vertical fringes with a crosshair and
// a short fiducial scale at the field's centre.
//
//   createEyepiece({ id = 'eyepiece', label = 'Eyepiece', draw }) ->
//     { el, canvas, render(view), display }
//   el      the .fw-display box (data-display = id) holding the canvas; place it in the Mode's
//           Display area. It is a column: append the micrometer drum (./drum.js) to it and the
//           field takes the height the drum leaves. It is position: relative, for overlays.
//   render(view) draws one frame. view: {
//     offset      fringes the pattern has slid right of the fiducial (bright fringe at x = offset)
//     spacing     optional fringe spacing in mm (default: the engine's fringeSpacing at lambda), so
//                 the pattern's width on screen follows λ
//     crosshair   the crosshair's position, in mm from the fiducial (default 0, on the fiducial):
//                 the micrometer reading
//     ghost       optional position (mm) of a dashed second crosshair (a locked first reading), or null
//     intensity   optional (x, offset) -> 0..1, the pattern, x in fringes (default: the engine's
//                 monochrome fringeIntensity; white light passes its own)
//     color       optional [r, g, b] 0..255 of a bright fringe (default wavelengthColor(λ))
//     shade       optional (x, offset) -> [r, g, b] 0..255, the colour at x outright (white
//                 light's coloured fringes); it replaces intensity and color
//     lambda      wavelength in nm, for the default colour (default 550)
//   }
//   display  the Display contract entry: { id, label, snapshot, toScreen }. toScreen(x, y) is the
//           client position of the point x mm right of the fiducial and y mm above the field's
//           centre (null until laid out). `draw` (the Mode's full redraw) runs before a
//           snapshot so it shows the current State.
//
// The scale is fixed at PX_PER_MM CSS px per mm of the focal plane at every Display size, so a
// fringe's width on screen is its spacing (proportional to λ) and the micrometer drum's gain
// (./drum.js) matches it. The fiducial scale has a tick every 0.05 mm over ±0.4 mm.
//
//   wavelengthColor(nm) -> [r, g, b]   an approximate display colour for a visible wavelength

import { h } from '../../framework/v1/ui-kit.js';
import { fringeIntensity, fringeSpacing } from './engine.js';
import { prepCanvas, snapshotOf } from './draw.js';
import { STYLE } from './styles.js';

export const PX_PER_MM = 400;

const LOOK = STYLE.eyepiece;

export function createEyepiece({ id = 'eyepiece', label = 'Eyepiece', draw } = {}) {
  const canvas = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': label });
  const el = h('div', { class: 'fw-display ae-eyepiece', 'data-display': id }, canvas);
  let frame = null; // { cx, cy } in canvas CSS px, once laid out

  function render(view = {}) {
    const { offset = 0, crosshair = 0, ghost = null, intensity = fringeIntensity, lambda = 550, shade = null } = view;
    const spacing = view.spacing ?? fringeSpacing(lambda * 1e-9);
    const color = view.color ?? wavelengthColor(lambda);
    const { ctx, W, H, laidOut } = prepCanvas(canvas, LOOK.field);
    const cx = W / 2; const cy = H / 2;
    const R = Math.max(10, Math.min(W, H) / 2 - 10);
    const X = (mm) => cx + mm * PX_PER_MM;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, 2 * Math.PI);
    ctx.clip();
    // The fringes: one column per CSS px, brightness from the pattern.
    for (let px = Math.floor(cx - R); px < cx + R; px += 1) {
      const x = (px + 0.5 - cx) / PX_PER_MM / spacing; // fringes
      let rgb;
      if (shade) rgb = shade(x, offset);
      else {
        const k = 0.04 + 0.96 * Math.max(0, Math.min(1, intensity(x, offset)));
        rgb = color.map((c) => c * k);
      }
      ctx.fillStyle = `rgb(${rgb.map((c) => Math.round(Math.max(0, Math.min(255, c)))).join(',')})`;
      ctx.fillRect(px, cy - R, 1, 2 * R);
    }
    // The fiducial scale: ticks every 0.05 mm over ±0.4 mm, longer each 0.1, longest at the fiducial.
    const base = cy + R * 0.62;
    for (let t = -8; t <= 8; t += 1) {
      const len = t === 0 ? 22 : t % 2 === 0 ? 14 : 7;
      outlinedLine(ctx, X(t * 0.05), base, X(t * 0.05), base - len, t === 0 ? 2 : 1.25);
    }
    outlinedLine(ctx, X(-0.4), base, X(0.4), base, 1.25);
    // A locked first reading, dashed; then the crosshair.
    if (ghost != null) outlinedLine(ctx, X(ghost), cy - R, X(ghost), cy + R, 1.5, [6, 6]);
    outlinedLine(ctx, X(crosshair), cy - R, X(crosshair), cy + R, 1.5);
    outlinedLine(ctx, X(crosshair) - 26, cy, X(crosshair) + 26, cy, 1.5);
    ctx.restore();
    // The eyepiece's barrel.
    ctx.lineWidth = 8;
    ctx.strokeStyle = LOOK.ring;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 4, 0, 2 * Math.PI);
    ctx.stroke();
    frame = laidOut ? { cx, cy } : null;
  }

  const toScreen = (x, y = 0) => {
    if (!frame) return null;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + frame.cx + x * PX_PER_MM, y: r.top + frame.cy - y * PX_PER_MM };
  };

  return {
    el,
    canvas,
    render,
    display: { id, label, snapshot: snapshotOf(canvas, draw ?? (() => render())), toScreen },
  };
}

/** A white line with a dark edge, readable on bright and dark fringes alike. */
function outlinedLine(ctx, x0, y0, x1, y1, width, dash = []) {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = LOOK.lineEdge;
  ctx.lineWidth = width + 2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = LOOK.line;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.restore();
}

/** Approximate sRGB of a visible wavelength in nm (piecewise-linear, after Bruton). */
export function wavelengthColor(nm) {
  let r = 0; let g = 0; let b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = (645 - nm) / 65; }
  else { r = 1; }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  return [r, g, b].map((v) => Math.round(255 * clamp01(v)));
}
