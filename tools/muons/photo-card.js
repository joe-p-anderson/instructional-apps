// Muon Time Dilation Tool: one Exposure as the student reads it (DOM): its photo with the reading
// graticule over it and its stamp, and its Readings table.
//
//   makeExposure(generated, id, seed) -> { id, seed, site, layers, minutes, counter, events, gratY, readings }
//     the Mode's own Exposure, from exposure.js generateExposure's result (made with
//     seededRandom(seed)): the graticule at GRATICULE.y and no Readings yet
//   photoCard(ex, { caption, font, onChange }) -> { el, readings, draw() }
//     ex        an Exposure from makeExposure; the card writes the student's graticule offset
//               (ex.gratY, divisions down the face) and Readings (ex.readings: µs, null for a
//               blank row) into it, then calls onChange()
//     caption   the photo's stamp (scope.js stampOf)
//     font()    the CSS font family for the canvas labels
//     el        figure.mu-exposure[data-exposure-id]: .mu-print (the photo canvas, role img,
//               focusable), the zoom buttons and the figcaption stamp
//     readings  .mu-readings[data-exposure-id]: the Readings table (the Mode puts it beside
//               the photo, in the Controls column)
//     draw()    redraw the photo (on resize or a theme change)
//
// The photo: zoom (Zoom in / Zoom out / Fit, Ctrl or ⌘ + wheel, a trackpad pinch, or + − 0 on the
// focused photo) and pan (drag the zoomed photo) act on the photo and graticule together. Drag the
// ruler, or press ↑ ↓ (Shift for bigger steps) on the focused photo, to move the graticule; it
// moves up and down only, so t = 0 stays on the sweep's. The view isn't kept; ex.gratY is.
// A plain wheel scrolls the page as usual.
//
// The Readings table: one number input (µs) per Reading, each with a delete button, then Add a
// Reading (Enter in the last row adds one too). "Readings n / counter N" counts the typed ones.
// A value outside the 0–8.5 µs sweep is kept but its row is flagged (aria-invalid).

import { button, h } from '../../framework/v1/ui-kit.js';
import { SWEEP_US } from './exposure.js';
import { GRATICULE, drawFace, drawGraticule, prepFace } from './face.js';

export const makeExposure = ({ site, layers, minutes, counter, events }, id, seed) => (
  { id, seed, site, layers, minutes, counter, events, gratY: GRATICULE.y, readings: [] });
const MAX_ZOOM = 8;
const GRAB_PX = 12; // how near the ruler (CSS px) a press grabs it rather than panning
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const typed = (readings) => readings.filter(Number.isFinite).length;
const outside = (r) => Number.isFinite(r) && (r < 0 || r > SWEEP_US);

export function photoCard(ex, { caption = '', font = () => 'system-ui, sans-serif', onChange = () => {} } = {}) {
  const view = { s: 1, ox: 0, oy: 0 };
  let box = { W: 0, H: 0, k: 1, x0: 0, y0: 0 };

  // ── The photo ──
  const cv = h('canvas', { class: 'mu-canvas mu-photo-canvas', role: 'img', tabindex: '0',
    'aria-label': `Photo of Exposure ${ex.id}. Drag the orange ruler, or press the up and down arrows, to move the graticule.` });
  const zoomIn = button({ id: `zoom-in-${ex.id}`, name: 'Zoom in', onClick: () => zoomAt(1.4) });
  const zoomOut = button({ id: `zoom-out-${ex.id}`, name: 'Zoom out', onClick: () => zoomAt(1 / 1.4) });
  const fit = button({ id: `fit-${ex.id}`, name: 'Fit', onClick: () => { Object.assign(view, { s: 1, ox: 0, oy: 0 }); draw(); } });

  function draw() {
    const { ctx, W, H, k, x0, y0 } = prepFace(cv);
    box = { W, H, k, x0, y0 };
    clampView();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.s, view.s);
    ctx.translate(x0, y0);
    drawFace(ctx, k, ex.events, { look: 'photo', seed: ex.id * 7919, font: font() });
    drawGraticule(ctx, k, ex.gratY, { s: view.s, font: font() });
  }

  function clampView() {
    view.s = clamp(view.s, 1, MAX_ZOOM);
    view.ox = clamp(view.ox, box.W - box.W * view.s, 0);
    view.oy = clamp(view.oy, box.H - box.H * view.s, 0);
  }

  function zoomAt(f, px = box.W / 2, py = box.H / 2) {
    const s = clamp(view.s * f, 1, MAX_ZOOM);
    view.ox = px - ((px - view.ox) * s) / view.s;
    view.oy = py - ((py - view.oy) * s) / view.s;
    view.s = s;
    draw();
  }

  const rulerY = () => view.oy + view.s * (box.y0 + ex.gratY * box.k);
  const moveRuler = (y) => { ex.gratY = clamp(y, GRATICULE.min, GRATICULE.max); draw(); };
  const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    const [px, py] = local(e);
    if (Math.abs(py - rulerY()) <= GRAB_PX) drag = { kind: 'ruler', py, g0: ex.gratY };
    else if (view.s > 1) drag = { kind: 'pan', px, py, ox: view.ox, oy: view.oy };
    else return;
    cv.setPointerCapture(e.pointerId);
    cv.style.cursor = drag.kind === 'ruler' ? 'ns-resize' : 'grabbing';
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    const [px, py] = local(e);
    if (!drag) { cv.style.cursor = Math.abs(py - rulerY()) <= GRAB_PX ? 'ns-resize' : view.s > 1 ? 'grab' : ''; return; }
    if (drag.kind === 'ruler') moveRuler(drag.g0 + (py - drag.py) / (view.s * box.k)); // vertical only
    else { view.ox = drag.ox + px - drag.px; view.oy = drag.oy + py - drag.py; draw(); }
  });
  const endDrag = () => {
    if (drag?.kind === 'ruler' && ex.gratY !== drag.g0) onChange();
    drag = null;
    cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return; // a plain wheel scrolls the page
    e.preventDefault();
    const [px, py] = local(e);
    zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, px, py);
  }, { passive: false });
  cv.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.25 : 0.05;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      moveRuler(ex.gratY + (e.key === 'ArrowUp' ? -step : step));
      onChange();
    } else if (e.key === '+' || e.key === '=') zoomAt(1.4);
    else if (e.key === '-') zoomAt(1 / 1.4);
    else if (e.key === '0') fit.el.click();
    else return;
    e.preventDefault();
  });

  // ── The Readings table ──
  const countLine = h('p', { class: 'mu-reading-count', 'aria-live': 'polite' });
  const rows = h('ol', { class: 'mu-reading-rows' });
  const add = button({ id: `add-reading-${ex.id}`, name: 'Add a Reading', onClick: () => addRow() });
  add.el.classList.add('mu-add-reading');

  const refreshCount = () => { countLine.textContent = `Readings ${typed(ex.readings)} / counter ${ex.counter}`; };
  const flag = (li, input, r) => {
    const out = outside(r);
    li.classList.toggle('mu-reading-out', out);
    if (out) { input.setAttribute('aria-invalid', 'true'); input.title = `Outside the 0–${SWEEP_US} µs sweep`; } else { input.removeAttribute('aria-invalid'); input.title = ''; }
  };

  function row(r, i) {
    const n = i + 1;
    const input = h('input', { type: 'number', step: '0.01', inputmode: 'decimal', class: 'fw-input mu-reading-input', 'aria-label': `Reading ${n} (µs)` });
    if (Number.isFinite(r)) input.value = String(r);
    const del = h('button', { type: 'button', class: 'fw-button mu-reading-delete', 'aria-label': `Delete Reading ${n}`, title: 'Delete this Reading' }, '✕');
    const li = h('li', { class: 'mu-reading' }, input, h('span', { class: 'mu-unit' }, 'µs'), del);
    flag(li, input, r);
    input.addEventListener('input', () => {
      const v = input.value === '' ? null : Number(input.value);
      ex.readings[i] = Number.isFinite(v) ? v : null;
      flag(li, input, ex.readings[i]);
      refreshCount();
      onChange();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (i === ex.readings.length - 1) addRow(); else rows.children[i + 1]?.querySelector('input')?.focus();
    });
    del.addEventListener('click', () => {
      ex.readings.splice(i, 1);
      renderRows();
      (rows.children[Math.min(i, ex.readings.length - 1)]?.querySelector('input') ?? add.el).focus();
      onChange();
    });
    return li;
  }

  function renderRows() {
    rows.replaceChildren(...ex.readings.map(row));
    refreshCount();
  }

  function addRow() {
    ex.readings.push(null);
    renderRows();
    rows.lastElementChild.querySelector('input').focus();
    onChange();
  }

  renderRows();
  const el = h('figure', { class: 'mu-exposure', 'data-exposure-id': String(ex.id) },
    h('div', { class: 'mu-print' }, cv),
    h('div', { class: 'mu-zoom', role: 'group', 'aria-label': `Zoom Exposure ${ex.id}` }, zoomIn.el, zoomOut.el, fit.el),
    h('figcaption', {}, caption));
  const readings = h('div', { class: 'mu-readings', role: 'group', 'aria-label': `Readings of Exposure ${ex.id}`, 'data-exposure-id': String(ex.id) },
    countLine, rows, add.el);
  return { el, readings, draw };
}
