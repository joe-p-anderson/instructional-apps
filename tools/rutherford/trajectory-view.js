// Rutherford Scattering Tool: the Trajectories Mode's view (DOM, canvas). The target nucleus sits
// at the centre; the projectile comes in from the left at height b. The view zooms about the
// target's starting position and never pans; its scale is set by the visible half-height (the
// zoom, fm), which is also the range of b.
//
//   createTrajectoryView({ onDrag(b), onRelease(), onZoom(factor) }) -> { el, canvas, zoomButtons,
//       draw(scene, colors), handleShown(on) }
//     The b handle (.rf-b-handle) is a DOM disk at the left edge, mouse and touch only (no
//     tabindex, aria-hidden: the keyboard route is the b field and Fire). Dragging it calls
//     onDrag(b) with b clamped to 0…zoom; releasing calls onRelease(). The scroll wheel (or a
//     trackpad pinch, which arrives as a wheel event) over the view calls onZoom(factor), and the
//     + / − buttons top-right call onZoom(0.5) and onZoom(2): factor multiplies the half-height.
//     scene: { zoom (fm), b (fm), R (fm), targetRadius and beamRadius (drawn radii, fm),
//              path: [{ x, y }] | null (fm, up to the projectile's current place), touching
//              (the path ends on R: the projectile is drawn as a disk touching the nucleus and the
//              banner shows), done (the shot has finished) }
//     colors: { paper, ink, dim, grid, blue, red, nucleus, font }
//   The θ(b) inset (theta-plot.js) is appended into el by the Mode.

import { h } from '../../framework/v1/ui-kit.js';
import { fontOf, label, prepCanvas } from './draw.js';
import { lengthText, scaleBarLength } from './trajectory-format.js';

const HANDLE_X = 34; // px from the left edge: the b bracket and the handle
const WHEEL_RATE = 0.0015; // half-height × e^(deltaY × rate) per wheel event
export const TOUCHING_FLAG = 'reaches the nucleus: Rutherford no longer applies';

export function createTrajectoryView({ onDrag, onRelease, onZoom }) {
  const canvas = h('canvas', { class: 'rf-view-canvas', role: 'img', 'aria-label': 'Trajectory of the projectile past the target nucleus' });
  const handle = h('div', { class: 'rf-b-handle', 'aria-hidden': 'true', title: 'Drag to set b; release to fire' });
  const banner = h('div', { class: 'rf-banner', role: 'status', hidden: true }, TOUCHING_FLAG);
  const zoomIn = h('button', { type: 'button', class: 'rf-zoom', 'aria-label': 'Zoom in', title: 'Zoom in (or scroll)' }, '+');
  const zoomOut = h('button', { type: 'button', class: 'rf-zoom', 'aria-label': 'Zoom out', title: 'Zoom out (or scroll)' }, '−');
  const zoomButtons = h('div', { class: 'rf-zoom-buttons' }, zoomIn, zoomOut);
  const el = h('div', { class: 'fw-display rf-view', 'data-display': 'view' }, canvas, handle, banner, zoomButtons);
  let scale = 1; // px per fm, of the last drawing
  let dragging = null; // the pointer id

  zoomIn.addEventListener('click', () => onZoom(0.5));
  zoomOut.addEventListener('click', () => onZoom(2));
  el.addEventListener('wheel', (e) => { e.preventDefault(); onZoom(Math.exp(e.deltaY * WHEEL_RATE)); }, { passive: false });

  const bAt = (clientY) => {
    const r = canvas.getBoundingClientRect();
    return Math.max(0, (r.height / 2 - (clientY - r.top)) / scale);
  };
  handle.addEventListener('pointerdown', (e) => {
    if (handle.hasAttribute('data-locked')) return;
    e.preventDefault();
    dragging = e.pointerId;
    handle.setPointerCapture?.(e.pointerId);
    onDrag(bAt(e.clientY));
  });
  handle.addEventListener('pointermove', (e) => { if (dragging === e.pointerId) onDrag(bAt(e.clientY)); });
  const end = (e) => {
    if (dragging !== e.pointerId) return;
    dragging = null;
    onRelease();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', (e) => { if (dragging === e.pointerId) dragging = null; });

  function draw(scene, colors) {
    const { ctx, W, H } = prepCanvas(canvas, colors.paper);
    const font = fontOf(colors);
    const s = H / 2 / scene.zoom;
    scale = s;
    const cx = W / 2; const cy = H / 2;
    const X = (x) => cx + x * s; const Y = (y) => cy - y * s;

    // the beam axis
    ctx.strokeStyle = colors.grid;
    ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();

    // the touching circle, dashed, and its label
    const rR = scene.R * s;
    if (rR > 3) {
      ctx.strokeStyle = colors.red;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, rR, 0, 2 * Math.PI); ctx.stroke();
      if (rR > 14) label(ctx, `touching distance R = ${lengthText(scene.R)}`, cx + rR * 0.72 + 6, cy - rR * 0.72 - 10, { color: colors.red, font, align: 'left', W });
    }
    ctx.setLineDash([]);

    // the target nucleus
    ctx.fillStyle = colors.nucleus;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, scene.targetRadius * s), 0, 2 * Math.PI); ctx.fill();

    const { path } = scene;
    if (path) {
      ctx.strokeStyle = colors.blue;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const lim = 4 * Math.max(W, H);
      let pen = false;
      for (const p of path) {
        const x = X(p.x); const y = Y(p.y);
        if (Math.abs(x) > lim || Math.abs(y) > lim) { pen = false; continue; }
        if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        pen = true;
      }
      ctx.stroke();
      const at = path.at(-1);
      const touched = scene.touching && scene.done;
      ctx.fillStyle = colors.blue;
      ctx.beginPath(); ctx.arc(X(at.x), Y(at.y), touched ? Math.max(4.5, scene.beamRadius * s) : 4.5, 0, 2 * Math.PI); ctx.fill();
    } else {
      // aiming: a dashed line from the left edge to the target's x at height b
      ctx.strokeStyle = colors.blue;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(HANDLE_X, Y(scene.b)); ctx.lineTo(cx, Y(scene.b)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    banner.hidden = !(scene.touching && scene.done);

    // the b bracket at the left edge
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(HANDLE_X, cy); ctx.lineTo(HANDLE_X, Y(scene.b));
    ctx.moveTo(HANDLE_X - 5, cy); ctx.lineTo(HANDLE_X + 5, cy);
    ctx.stroke();
    if (cy - Y(scene.b) > 24) label(ctx, 'b', HANDLE_X + 10, (cy + Y(scene.b)) / 2, { color: colors.ink, font: `italic ${font}`, align: 'left', W });
    handle.style.left = `${HANDLE_X}px`;
    handle.style.top = `${Y(scene.b)}px`;

    // the scale bar, bottom-centre, clear of the θ(b) inset
    const len = scaleBarLength(W / 8 / s);
    const lp = len * s;
    const by = H - 14;
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - lp / 2, by); ctx.lineTo(cx + lp / 2, by); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - lp / 2, by - 5); ctx.lineTo(cx - lp / 2, by + 5);
    ctx.moveTo(cx + lp / 2, by - 5); ctx.lineTo(cx + lp / 2, by + 5);
    ctx.stroke();
    label(ctx, lengthText(len), cx, by - 14, { color: colors.ink, font, W });
  }

  return {
    el, canvas, zoomButtons, draw,
    lockHandle(on) { handle.toggleAttribute('data-locked', on); },
    showHandle(on) { handle.hidden = !on; },
  };
}
