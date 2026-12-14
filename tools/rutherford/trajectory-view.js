// Rutherford Scattering Tool: the Trajectories Mode's view (DOM, canvas). The target nucleus sits
// at the centre; the projectile comes in from the left at height b. The view zooms about the
// target's starting position and never pans; its scale is set by the visible half-height (the
// zoom, fm), which is also the range of b.
//
//   createTrajectoryView({ onDrag(b), onRelease(), onZoom(factor) }) -> { el, canvas, zoomButtons,
//       draw(scene, colors), lockHandle(on), showHandle(on) }
//     The b handle is the b bracket's top tick, drawn blue at height b at the left edge; its
//     .rf-b-handle is an invisible 44 px touch target over the tick, mouse and touch only (no
//     tabindex, aria-hidden: the keyboard route is the b field and Fire). There is no disk on
//     the path: b is the offset far upstream, and zoomed in the path has bent before it enters
//     the view. Dragging it calls onDrag(b) with b clamped to 0…zoom; releasing calls onRelease().
//     Locked, the tick is dimmed; hidden (by the b Control), it is drawn as a plain ink end. The scroll wheel (or a
//     trackpad pinch, which arrives as a wheel event) over the view calls onZoom(factor), at most
//     once per animation frame (the frame's events multiplied together), and the
//     + / − buttons top-right call onZoom(0.5) and onZoom(2): factor multiplies the half-height.
//     scene: { zoom (fm), b (fm),
//              aim (a single shot: the b bracket and its handle show, and with no path the dashed
//              aiming line),
//              R (fm) the touching circle about the target, or 0 for none (Thomson),
//              target: { x, y (fm), radius (the nucleus's drawn radius, fm), sphere (the drawn
//              radius of a Thomson sphere, fm, or 0: then the nucleus disk) },
//              sphereText (the label beside a Thomson sphere that fits in the view),
//              targetTrail: [{ x, y }] | null (the recoiling target's path so far, dashed),
//              beamRadius (fm), path: [{ x, y }] | null (fm, up to the projectile's current place),
//              touching (the path ends on R: the projectile is drawn as a disk touching the
//              nucleus and the banner shows), done (the shot has finished),
//              sheet: [{ trail: [{ x, y }], tip: { x, y } | null }] | null (faint trails and the
//              wavefront's particles), shadow (label the Coulomb shadow), note (text top-centre,
//              or null) }
//     colors: { paper, ink, dim, grid, blue, red, nucleus, sphere, font }
//   The θ(b) inset (theta-plot.js) is appended into el by the Mode.

import { h } from '../../framework/v1/ui-kit.js';
import { fontOf, label, prepCanvas } from '../../framework/v1/canvas.js';
import { lengthText, scaleBarLength } from './trajectory-format.js';

const HANDLE_X = 34; // px from the left edge: the b bracket and the handle
const TICK = 9; // px: the handle tick's half-length
const WHEEL_RATE = 0.0015; // half-height × e^(deltaY × rate) per wheel event
export const TOUCHING_FLAG = 'reaches the nucleus: Rutherford no longer applies';
const INSIDE_SPHERE = 'inside the Thomson sphere: charge spread evenly, nothing concentrated';

export function createTrajectoryView({ onDrag, onRelease, onZoom }) {
  const canvas = h('canvas', { class: 'rf-view-canvas', role: 'img', 'aria-label': 'Trajectory of the projectile past the target nucleus' });
  const handle = h('div', { class: 'rf-b-handle', 'aria-hidden': 'true', title: 'Drag to set b; release to fire' });
  const banner = h('div', { class: 'rf-banner', role: 'status', hidden: true }, TOUCHING_FLAG);
  const note = h('div', { class: 'rf-view-note', hidden: true });
  const zoomIn = h('button', { type: 'button', class: 'rf-zoom', 'aria-label': 'Zoom in', title: 'Zoom in (or scroll)' }, '+');
  const zoomOut = h('button', { type: 'button', class: 'rf-zoom', 'aria-label': 'Zoom out', title: 'Zoom out (or scroll)' }, '−');
  const zoomButtons = h('div', { class: 'rf-zoom-buttons' }, zoomIn, zoomOut);
  const el = h('div', { class: 'fw-display rf-view', 'data-display': 'view' }, canvas, handle, banner, note, zoomButtons);
  let scale = 1; // px per fm, of the last drawing
  let dragging = null; // the pointer id
  let handleHidden = false; // by the b Control
  let handleLocked = false; // by the b Control

  zoomIn.addEventListener('click', () => onZoom(0.5));
  zoomOut.addEventListener('click', () => onZoom(2));
  // Wheel events can come faster than frames, and a zoom redraws a sheet (≈ 15 ms for a Thomson
  // atom), so they are gathered into one onZoom per animation frame.
  let wheelFactor = 1; let wheelFrame = 0;
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheelFactor *= Math.exp(e.deltaY * WHEEL_RATE);
    if (!wheelFrame) wheelFrame = requestAnimationFrame(() => { const f = wheelFactor; wheelFactor = 1; wheelFrame = 0; onZoom(f); });
  }, { passive: false });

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
    const { ctx, W, H } = prepCanvas(canvas, colors.paper, { fallback: [480, 300] });
    const font = fontOf(colors);
    const s = H / 2 / scene.zoom;
    scale = s;
    const cx = W / 2; const cy = H / 2;
    const X = (x) => cx + x * s; const Y = (y) => cy - y * s;
    const lim = 4 * Math.max(W, H);
    const stroke = (pts) => {
      ctx.beginPath();
      let pen = false;
      for (const p of pts) {
        const x = X(p.x); const y = Y(p.y);
        if (Math.abs(x) > lim || Math.abs(y) > lim) { pen = false; continue; }
        if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        pen = true;
      }
      ctx.stroke();
    };
    const disk = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); };

    // the beam axis
    ctx.strokeStyle = colors.grid;
    ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
    ctx.setLineDash([]);

    // the recoiling target's trail, dashed
    const { target } = scene;
    if (scene.targetTrail) {
      ctx.strokeStyle = colors.nucleus;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      stroke(scene.targetTrail);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // the target: a Thomson sphere, or the nucleus with its touching circle
    const tx = X(target.x); const ty = Y(target.y);
    if (target.sphere) {
      const rs = Math.max(3, target.sphere * s);
      ctx.fillStyle = colors.sphere;
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(tx, ty, rs, 0, 2 * Math.PI); ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = colors.red;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (rs > Math.hypot(W, H) / 2) label(ctx, INSIDE_SPHERE, cx, 56, { color: colors.red, font, W });
      else if (rs > 40 && scene.sphereText) label(ctx, scene.sphereText, tx, Math.max(56, ty - rs - 16), { color: colors.red, font, W });
    } else {
      const rR = scene.R * s;
      if (rR > 3) {
        ctx.strokeStyle = colors.red;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(tx, ty, rR, 0, 2 * Math.PI); ctx.stroke();
        ctx.setLineDash([]);
        if (rR > 14) label(ctx, `touching distance R = ${lengthText(scene.R)}`, tx + rR * 0.72 + 6, ty - rR * 0.72 - 10, { color: colors.red, font, align: 'left', W });
      }
      disk(tx, ty, Math.max(3, target.radius * s), colors.nucleus);
    }

    // the sheet: faint trails and the wavefront
    if (scene.sheet) {
      ctx.strokeStyle = colors.blue;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.22;
      for (const p of scene.sheet) stroke(p.trail);
      ctx.globalAlpha = 1;
      for (const p of scene.sheet) if (p.tip) disk(X(p.tip.x), Y(p.tip.y), 3, colors.blue);
      if (scene.shadow) label(ctx, 'Coulomb shadow →', W - 12, cy + 18, { color: colors.dim, font, align: 'right', W });
    }

    const { path } = scene;
    if (path) {
      ctx.strokeStyle = colors.blue;
      ctx.lineWidth = 2.2;
      stroke(path);
      const at = path.at(-1);
      const touched = scene.touching && scene.done;
      disk(X(at.x), Y(at.y), touched ? Math.max(4.5, scene.beamRadius * s) : 4.5, colors.blue);
    } else if (scene.aim) {
      // aiming: a dashed line from the left edge to the target's x at height b
      ctx.strokeStyle = colors.blue;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(HANDLE_X, Y(scene.b)); ctx.lineTo(cx, Y(scene.b)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    banner.hidden = !(scene.touching && scene.done);
    note.hidden = !scene.note;
    note.textContent = scene.note ?? '';

    // the b bracket at the left edge
    handle.hidden = handleHidden || !scene.aim;
    if (scene.aim) {
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(HANDLE_X, cy); ctx.lineTo(HANDLE_X, Y(scene.b));
      ctx.moveTo(HANDLE_X - 5, cy); ctx.lineTo(HANDLE_X + 5, cy);
      if (handleHidden) { ctx.moveTo(HANDLE_X - 5, Y(scene.b)); ctx.lineTo(HANDLE_X + 5, Y(scene.b)); }
      ctx.stroke();
      if (!handleHidden) {
        // the handle: a thick blue tick at the bracket's top end
        ctx.strokeStyle = colors.blue;
        ctx.globalAlpha = handleLocked ? 0.4 : 1;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(HANDLE_X - TICK, Y(scene.b)); ctx.lineTo(HANDLE_X + TICK, Y(scene.b)); ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.globalAlpha = 1;
      }
      if (cy - Y(scene.b) > 24) label(ctx, 'b', HANDLE_X + 10, (cy + Y(scene.b)) / 2, { color: colors.ink, font: `italic ${font}`, align: 'left', W });
      handle.style.left = `${HANDLE_X}px`;
      handle.style.top = `${Y(scene.b)}px`;
    }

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
    lockHandle(on) { handleLocked = on; handle.toggleAttribute('data-locked', on); },
    showHandle(on) { handleHidden = !on; handle.hidden = !on; },
  };
}
