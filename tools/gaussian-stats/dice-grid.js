// Gaussian Statistics Tool: the Dice grid Picture. The 6 × 6 grid of the outcomes (x, y) of two
// dice, each cell showing its sum; the cells of the chosen sum s (its anti-diagonal) are lit.
// Clicking a cell picks its sum; the grid is also a keyboard slider over s (sum-picker.js).
//
// diceGrid({ faces = 6, get, pick, enabled }) -> { el, render(), snapshot(), toScreen(x, y),
//   resize(), destroy() }
//   get() -> the chosen sum s; pick(s) sets it; enabled() -> may the student pick now.
//   el is the Display's box (.fw-display[data-display="picture"]); call render() after s or
//   enabled() changes. toScreen(x, y) is the client position of the centre of cell (x, y), or
//   null until laid out. Each cell is a rect with data-cell="x,y" (and data-lit when lit).

import { h } from '../../framework/v1/ui-kit.js';
import { cellsForSum } from './engine.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { sumPicker } from './sum-picker.js';
import { translucent } from './colour.js';

export function diceGrid({ faces = 6, get, pick, enabled }) {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'picture', 'data-picture': 'dice' });
  let layout = null; // { left, top, cell } in svg px, from the last draw
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    const font = theme.font.size;
    const pad = 8;
    const left = pad + font * 3.2;
    const top = pad + font * 3.2;
    const cell = Math.max(10, Math.floor(Math.min((w - left - pad) / faces, (ht - top - pad) / faces)));
    const gx = left + Math.max(0, (w - left - pad - cell * faces) / 2);
    layout = { left: gx, top, cell };
    const sum = get();
    const lit = new Set(cellsForSum(sum, faces).map(([x, y]) => `${x},${y}`));
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const mid = gx + (cell * faces) / 2;
    svg.append(text(mid, pad + font * 0.7, 'First die, x', { 'font-style': 'italic' }));
    svg.append(text(pad + font * 0.7, top + (cell * faces) / 2, 'Second die, y',
      { 'font-style': 'italic', transform: `rotate(-90 ${pad + font * 0.7} ${top + (cell * faces) / 2})` }));
    for (let i = 1; i <= faces; i += 1) {
      svg.append(text(gx + (i - 0.5) * cell, top - font * 0.9, String(i)));
      svg.append(text(gx - font * 0.9, top + (i - 0.5) * cell, String(i)));
    }
    const cellFont = Math.max(font, Math.min(Math.round(cell * 0.32), 22));
    const labels = []; // the cell sums, drawn over the lit band
    for (let y = 1; y <= faces; y += 1) {
      for (let x = 1; x <= faces; x += 1) {
        const on = lit.has(`${x},${y}`);
        const cx = gx + (x - 1) * cell;
        const cy = top + (y - 1) * cell;
        svg.append(s('rect', { x: cx, y: cy, width: cell, height: cell, 'data-cell': `${x},${y}`, 'data-lit': on || null,
          fill: on ? translucent(theme.traces[0], 0.28) : theme.paper, stroke: theme.grid, 'stroke-width': 1,
          style: 'cursor:pointer' }));
        labels.push(text(cx + cell / 2, cy + cell / 2, String(x + y), {
          'font-size': cellFont, fill: on ? theme.ink : theme.text, 'font-weight': on ? 'bold' : null,
          'pointer-events': 'none' }));
      }
    }
    // The lit anti-diagonal, outlined as one band.
    const cells = cellsForSum(sum, faces);
    if (cells.length) {
      const pts = cells.map(([x, y]) => [gx + (x - 0.5) * cell, top + (y - 0.5) * cell]);
      svg.append(s('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none',
        stroke: translucent(theme.traces[0], 0.55), 'stroke-width': Math.max(4, cell * 0.12), 'stroke-linecap': 'round',
        'pointer-events': 'none' }));
    }
    svg.append(...labels);
    svg.append(s('rect', { x: gx, y: top, width: cell * faces, height: cell * faces, fill: 'none',
      stroke: theme.axis, 'stroke-width': 1.5, 'pointer-events': 'none' }));
  }

  const box = svgBox(el, draw);
  const picker = sumPicker(box.svg, { name: 'Sum s on the grid', min: 2, max: 2 * faces, get, pick, enabled,
    valueText: (v) => `s = ${v}: ${cellsForSum(v, faces).length} of ${faces * faces} cells` });
  box.svg.addEventListener('click', (e) => {
    const cell = e.target.closest?.('[data-cell]');
    if (!cell || !enabled()) return;
    const [x, y] = cell.dataset.cell.split(',').map(Number);
    if (x + y !== get()) pick(x + y);
  });

  return {
    el,
    render() { box.redraw(); picker.sync(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(x, y) {
      if (!layout || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + layout.left + (x - 0.5) * layout.cell, y: r.top + layout.top + (y - 0.5) * layout.cell };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
