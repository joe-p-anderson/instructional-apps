// Aether Tool: the micrometer drum, the one Control every reading Mode shares (Interference now;
// Fizeau and Michelson–Morley later). It sits below the eyepiece and moves its crosshair.
//
//   micrometerDrum({ id = 'drum', name = 'Micrometer', min = -2, max = 2, value = 0, onChange })
//     -> a v1 Control ({ id, label, el, get, set, lock, unlock, hide, show, ... }) plus refresh()
//   The value is the micrometer reading: the crosshair's offset from the fiducial, in fringes.
//   el     .ae-drum: the drum strip (a canvas, role="slider" named `name`, focusable) above a
//          large readout of the reading. Append it below the eyepiece (inside eye.el: the
//          eyepiece box is a column, its field takes what the drum leaves).
//   Drag   the strip left or right: the reading follows the pointer at PX_PER_FRINGE px per
//          fringe, the eyepiece's own scale, so the crosshair moves with the finger. There is no
//          magnifier and no finer mode.
//   Keys   Left/Right (and Down/Up) step 0.01 fringe, Shift with them 0.1, Home/End go to
//          min/max.
//   Scale  a tick every 0.01 fringe, longer every 0.05 and 0.1, labelled every 0.5, read
//          against a fixed index at the strip's centre.
//   Locked: aria-disabled, out of the tab order, ignores pointer and keys; set() still applies.
//   Hidden: el.hidden. set(v) clamps, redraws and calls onChange(v); refresh() redraws (after a
//   resize or theme change). mark(v | null) draws (or clears) a mark on the scale at reading v:
//   Fizeau's locked first placement.

import { h } from '../../framework/v1/ui-kit.js';
import { createControl } from '../../framework/v1/control.js';
import { PX_PER_FRINGE } from './eyepiece.js';
import { prepCanvas } from './draw.js';

const STEP = 0.01;
const COARSE = 0.1;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tidy = (v) => Number(v.toPrecision(12));

/** The reading as the readout shows it: two decimals, a true minus sign. */
export const formatReading = (v) => {
  const t = (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  return t.startsWith('-') ? `−${t.slice(1)}` : t;
};

export function micrometerDrum({ id = 'drum', name = 'Micrometer', min = -2, max = 2, value = 0, onChange = () => {} } = {}) {
  let current = clamp(Number(value) || 0, min, max);
  let marked = null; // a reading marked on the scale (Fizeau's first placement), or null

  const strip = h('canvas', {
    class: 'ae-drum-strip', role: 'slider', tabindex: '0', 'aria-label': `${name} (fringes)`,
    'aria-valuemin': String(min), 'aria-valuemax': String(max),
  });
  const readout = h('div', { class: 'ae-drum-readout', 'aria-hidden': 'true' });
  const el = h('div', { class: 'ae-drum' }, strip,
    h('div', { class: 'ae-drum-caption' }, h('span', {}, name), readout, h('span', {}, 'fringe')));

  function render() {
    const text = formatReading(current);
    readout.textContent = text;
    strip.setAttribute('aria-valuenow', String(tidy(current)));
    strip.setAttribute('aria-valuetext', `${text} fringe`);
    drawStrip();
  }

  function drawStrip() {
    const { ctx, W, H } = prepCanvas(strip, '#d8d8d8');
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8a8a8a'); g.addColorStop(0.5, '#f0f0f0'); g.addColorStop(1, '#8a8a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const cx = W / 2;
    const span = Math.ceil(W / 2 / PX_PER_FRINGE / STEP) + 1;
    const c = Math.round(current / STEP);
    for (let k = c - span; k <= c + span; k += 1) {
      const x = cx + (k * STEP - current) * PX_PER_FRINGE;
      const len = k % 50 === 0 ? 20 : k % 10 === 0 ? 14 : k % 5 === 0 ? 10 : 6;
      ctx.fillRect(Math.round(x) - 0.5, 0, 1, len);
      if (k % 50 === 0) ctx.fillText(formatReading(k * STEP).replace(/0$/, ''), x, H - 6);
    }
    if (marked != null) {
      // The mark: a blue tick down the strip's full height, a notch at its foot.
      const x = Math.round(cx + (marked - current) * PX_PER_FRINGE);
      ctx.fillStyle = '#1b4f8a';
      ctx.fillRect(x - 1.5, 0, 3, H);
      ctx.beginPath(); ctx.moveTo(x - 6, H); ctx.lineTo(x + 6, H); ctx.lineTo(x, H - 9); ctx.closePath(); ctx.fill();
    }
    // The fixed index the scale is read against.
    ctx.fillStyle = '#b81c1c';
    ctx.beginPath(); ctx.moveTo(cx - 6, 0); ctx.lineTo(cx + 6, 0); ctx.lineTo(cx, 9); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 1, 0, 2, H);
  }

  function set(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    current = clamp(n, min, max);
    render();
    onChange(current);
  }

  // Pointer: relative drag, at the eyepiece's scale.
  let last = null;
  strip.addEventListener('pointerdown', (e) => {
    if (ctl.isLocked() || ctl.isHidden()) return;
    last = e.clientX;
    strip.setPointerCapture?.(e.pointerId);
    strip.focus();
    e.preventDefault();
  });
  strip.addEventListener('pointermove', (e) => {
    if (last == null) return;
    const dx = e.clientX - last;
    last = e.clientX;
    if (dx) set(current + dx / PX_PER_FRINGE);
  });
  const end = () => { last = null; };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);

  strip.addEventListener('keydown', (e) => {
    if (ctl.isLocked() || ctl.isHidden()) return;
    // A step lands on the next scale division, so an off-scale drag reading snaps onto the scale.
    const n = current / STEP;
    const k = Math.round((e.shiftKey ? COARSE : STEP) / STEP);
    const up = () => set(tidy((Math.floor(n + 1e-9) + k) * STEP));
    const down = () => set(tidy((Math.ceil(n - 1e-9) - k) * STEP));
    const moves = { ArrowRight: up, ArrowUp: up, ArrowLeft: down, ArrowDown: down };
    if (e.key in moves) moves[e.key]();
    else if (e.key === 'Home') set(min);
    else if (e.key === 'End') set(max);
    else return;
    e.preventDefault();
  });

  const ctl = createControl({
    id, label: name, el, get: () => current, set,
    onLock(locked) {
      el.classList.toggle('fw-locked', locked);
      if (locked) { strip.setAttribute('aria-disabled', 'true'); strip.tabIndex = -1; last = null; }
      else { strip.removeAttribute('aria-disabled'); strip.tabIndex = 0; }
    },
  });
  render();
  function mark(v) {
    marked = v == null || !Number.isFinite(Number(v)) ? null : Number(v);
    if (marked == null) strip.removeAttribute('aria-description');
    else strip.setAttribute('aria-description', `Marked at ${formatReading(marked)} fringe`);
    drawStrip();
  }
  return Object.assign(ctl, { refresh: drawStrip, mark });
}
