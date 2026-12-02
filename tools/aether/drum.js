// Aether Tool: the micrometer drum, the one Control every reading Mode shares (Interference now;
// Fizeau and Michelson–Morley later). It sits below the eyepiece and moves its crosshair.
//
//   micrometerDrum({ id = 'drum', name = 'Micrometer', min = -1, max = 1, value = 0, onChange })
//     -> a v1 Control ({ id, label, el, get, set, lock, unlock, hide, show, ... }) plus refresh()
//   The value is the micrometer reading: the crosshair's offset from the fiducial, in mm of the
//   eyepiece's focal plane (a length, not fringes: a student divides by the fringe spacing).
//   el     .ae-drum: the drum strip (a canvas, role="slider" named `name`, focusable) above a
//          large readout of the reading in mm. Append it below the eyepiece (inside eye.el: the
//          eyepiece box is a column, its field takes what the drum leaves).
//   Drag   the strip left or right: the reading follows the pointer at PX_PER_MM px per mm,
//          the eyepiece's own scale, so the crosshair moves with the finger. There is no
//          magnifier and no finer mode.
//   Keys   Home/End go to min/max. There are no arrow-key steps: the spec rules out a fine
//          nudge, so a reading is set by dragging, as on the bench.
//   Scale  a tick every 0.01 mm, longer every 0.05 and 0.1, labelled every 0.1 mm, read
//          against a fixed index at the strip's centre.
//   Locked: aria-disabled, out of the tab order, ignores pointer and keys; set() still applies.
//   Hidden: el.hidden. set(v) clamps, redraws and calls onChange(v); refresh() redraws (after a
//   resize or theme change). mark(v | null) draws (or clears) a mark on the scale at reading v:
//   Fizeau's locked first placement.

import { h } from '../../framework/v1/ui-kit.js';
import { createControl } from '../../framework/v1/control.js';
import { PX_PER_MM } from './eyepiece.js';
import { prepCanvas } from './draw.js';
import { STYLE } from './styles.js';

const LOOK = STYLE.drum;

const STEP = 0.01; // mm between the scale's ticks

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tidy = (v) => Number(v.toPrecision(12));

/** The reading as the readout shows it: two decimals, a true minus sign. */
export const formatReading = (v) => {
  const t = (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  return t.startsWith('-') ? `−${t.slice(1)}` : t;
};

export function micrometerDrum({ id = 'drum', name = 'Micrometer', min = -1, max = 1, value = 0, onChange = () => {} } = {}) {
  let current = clamp(Number(value) || 0, min, max);
  let marked = null; // a reading marked on the scale (Fizeau's first placement), or null

  const strip = h('canvas', {
    class: 'ae-drum-strip', role: 'slider', tabindex: '0', 'aria-label': `${name} (mm)`,
    'aria-valuemin': String(min), 'aria-valuemax': String(max),
  });
  const readout = h('div', { class: 'ae-drum-readout', 'aria-hidden': 'true' });
  const el = h('div', { class: 'ae-drum' }, strip,
    h('div', { class: 'ae-drum-caption' }, h('span', {}, name), readout, h('span', {}, 'mm')));

  function render() {
    const text = formatReading(current);
    readout.textContent = text;
    strip.setAttribute('aria-valuenow', String(tidy(current)));
    strip.setAttribute('aria-valuetext', `${text} mm`);
    drawStrip();
  }

  function drawStrip() {
    const { ctx, W, H } = prepCanvas(strip, LOOK.face);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, LOOK.shade); g.addColorStop(0.5, LOOK.shine); g.addColorStop(1, LOOK.shade);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = LOOK.ticks;
    ctx.font = LOOK.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const cx = W / 2;
    const span = Math.ceil(W / 2 / PX_PER_MM / STEP) + 1;
    const c = Math.round(current / STEP);
    for (let k = c - span; k <= c + span; k += 1) {
      const x = cx + (k * STEP - current) * PX_PER_MM;
      const len = k % 10 === 0 ? 20 : k % 5 === 0 ? 13 : 7;
      ctx.fillRect(Math.round(x) - 0.5, 0, 1, len);
      if (k % 10 === 0) ctx.fillText(formatReading(k * STEP).replace(/0$/, ''), x, H - 6);
    }
    if (marked != null) {
      // The mark: a blue tick down the strip's full height, a notch at its foot.
      const x = Math.round(cx + (marked - current) * PX_PER_MM);
      ctx.fillStyle = LOOK.mark;
      ctx.fillRect(x - 1.5, 0, 3, H);
      ctx.beginPath(); ctx.moveTo(x - 6, H); ctx.lineTo(x + 6, H); ctx.lineTo(x, H - 9); ctx.closePath(); ctx.fill();
    }
    // The fixed index the scale is read against.
    ctx.fillStyle = LOOK.index;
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
    if (dx) set(current + dx / PX_PER_MM);
  });
  const end = () => { last = null; };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);

  strip.addEventListener('keydown', (e) => {
    if (ctl.isLocked() || ctl.isHidden()) return;
    if (e.key === 'Home') set(min);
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
    else strip.setAttribute('aria-description', `Marked at ${formatReading(marked)} mm`);
    drawStrip();
  }
  return Object.assign(ctl, { refresh: drawStrip, mark });
}
