// Gaussian Statistics Tool: the CLT Mode's row of n, small plots for n = 1, 2, 3, 5, 10 and 30
// above the main histogram. Each is a numbered frame, a button that sets its n; once the student
// has set that n it shows the exact distribution of the quantity with its Gaussian.
//
// rowOfN({ ns, onPick }) -> { el, render(frames, { enabled }), resize(), destroy() }
//   ns        the n of each frame, in order
//   onPick(n) runs when a frame is clicked (or pressed with the keyboard) while enabled
//   render(frames): frames is { [n]: view | null }, view = { range: [lo, hi],
//     exact: { discrete, grid: { x0, dx, p } }, gauss: { mean, sigma } } (null: an empty frame);
//     enabled false disables every frame (n locked or hidden).
// DOM hooks: each frame is button[data-frame=n][data-filled="true|false"] named "n = 5"; inside
//   it paths data-curve="exact" and data-curve="gauss".

import { h } from '../../framework/v1/ui-kit.js';
import { curvePath, frame as frameMap } from './axes.js';
import { drawTheme, s, svgBox } from './svg.js';

const gaussAt = (mean, sigma) => (x) => Math.exp(-0.5 * ((x - mean) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI));

export function rowOfN({ ns, onPick = () => {} }) {
  const el = h('div', { class: 'fw-display gs-row', 'data-display': 'row', role: 'group', 'aria-label': 'Row of n' });
  let views = {};
  const frames = ns.map((n) => {
    const btn = h('button', { type: 'button', class: 'gs-row-frame', 'data-frame': n, 'data-filled': 'false', 'aria-label': `n = ${n}` });
    btn.addEventListener('click', () => onPick(n));
    el.append(btn);
    const box = svgBox(btn, (svg, size) => draw(svg, size, n));
    return { n, btn, box };
  });

  function draw(svg, { w, h: ht }, n) {
    const theme = drawTheme(el);
    const font = theme.font.size;
    svg.append(s('text', { x: 6, y: font * 0.9, 'font-family': theme.font.family, 'font-size': font, fill: theme.text,
      'dominant-baseline': 'central', 'font-style': 'italic' }, `n = ${n}`));
    const plot = { x: 4, y: font * 1.8, w: Math.max(10, w - 8), h: Math.max(10, ht - font * 1.8 - 6) };
    svg.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: plot.y + plot.h, y2: plot.y + plot.h, stroke: theme.axis, 'stroke-width': 1 }));
    const view = views[n];
    if (!view) return;
    const { range: [lo, hi], exact: { discrete, grid }, gauss } = view;
    const density = grid.p.map((v) => v / grid.dx);
    const g = gaussAt(gauss.mean, gauss.sigma);
    const top = Math.max(g(gauss.mean), ...density) * 1.08;
    const map = frameMap(plot, [lo, hi], [0, top]);
    const colour = theme.traces[0];
    const spacing = (grid.dx * plot.w) / (hi - lo);
    if (discrete && spacing >= 4) {
      let d = '';
      density.forEach((v, i) => {
        const x = map.x(grid.x0 + i * grid.dx);
        if (x >= plot.x && x <= plot.x + plot.w) d += `M${x.toFixed(1)},${map.y(0).toFixed(1)}V${map.y(v).toFixed(1)}`;
      });
      svg.append(s('path', { d, fill: 'none', stroke: colour, 'stroke-width': 2, 'data-curve': 'exact' }));
    } else {
      svg.append(s('path', { d: curvePath(map, grid.x0, grid.dx, density), fill: 'none', stroke: colour,
        'stroke-width': 2, 'data-curve': 'exact' }));
    }
    const steps = Math.max(2, Math.ceil(plot.w / 2));
    const values = Array.from({ length: steps + 1 }, (_, i) => g(lo + ((hi - lo) * i) / steps));
    svg.append(s('path', { d: curvePath(map, lo, (hi - lo) / steps, values), fill: 'none', stroke: theme.traces[1],
      'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'data-curve': 'gauss' }));
  }

  return {
    el,
    render(next, { enabled = true } = {}) {
      views = next;
      for (const f of frames) {
        f.btn.dataset.filled = String(Boolean(views[f.n]));
        f.btn.disabled = !enabled;
        f.box.redraw();
      }
    },
    resize: () => { for (const f of frames) f.box.redraw(); },
    destroy: () => { for (const f of frames) f.box.disconnect(); },
  };
}
