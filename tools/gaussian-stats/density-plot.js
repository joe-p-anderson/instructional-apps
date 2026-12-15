// Gaussian Statistics Tool: a density plot for the CLT Mode, used twice: the main histogram (the
// sum or mean of n draws: sampled bars, the exact n-fold convolution and the Gaussian with the
// same μ and σ) and the small plot of the parent (its density, and the n values of the last
// Draw 1 marked on the axis). Everything is drawn as a density (per unit of x), so bars, the
// exact distribution and the Gaussian share one axis.
//
// densityPlot({ display, label, compact }) -> { el, render(view), snapshot(), toScreen(x, d), resize(), destroy() }
//   display   the data-display id ('histogram' or 'parent')
//   compact   no y ticks or y label (the small parent plot)
//   view: { range: [lo, hi], xLabel, yLabel,
//           bars: [{ lo, hi, density }] (sampled; optional),
//           exact: { discrete, grid: { x0, dx, p } } (masses p, drawn as p / dx),
//           gauss: { mean, sigma } (optional), marks: [x, …] (optional) }
//   A discrete exact distribution is drawn as stems with dots while its points are at least 6 px
//   apart, else as a line through them. toScreen(x, d): client position, or null until laid out.
// DOM hooks: <g data-axis="x" data-lo data-hi>; bars data-bar="sampled" data-lo data-hi
//   data-density; paths data-curve="exact" and data-curve="gauss"; marks data-mark data-value.

import { h } from '../../framework/v1/ui-kit.js';
import { axes, curvePath, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

/** A density tick in plain decimals (0.0008, not 8.0 × 10⁻⁴), so it fits the margin. */
const plain = (v, step) => (Math.abs(v) < step / 2 ? '0' : v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9))));
const gaussAt = (mean, sigma) => (x) => Math.exp(-0.5 * ((x - mean) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI));

export function densityPlot({ display, label, compact = false }) {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': display, role: 'img', 'aria-label': label });
  let view = null;
  let map = null;
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { range: [lo, hi], exact, gauss, bars = [], marks = [] } = view;
    const { grid } = exact;
    const inRange = (x) => x >= lo - grid.dx && x <= hi + grid.dx;
    let top = 0;
    grid.p.forEach((v, i) => { if (inRange(grid.x0 + i * grid.dx)) top = Math.max(top, v / grid.dx); });
    for (const b of bars) top = Math.max(top, b.density);
    if (gauss) top = Math.max(top, gaussAt(gauss.mean, gauss.sigma)(gauss.mean));
    const left = compact ? font * 1.2 : font * 5.4;
    const plot = { x: left, y: font * 0.8, w: Math.max(20, w - left - 12), h: Math.max(20, ht - font * 0.8 - font * 3.4) };
    map = frame(plot, [lo, hi], [0, top * 1.12 || 1]);
    axes(svg, map, theme, { xLabel: view.xLabel, yLabel: compact ? null : view.yLabel, yTicks: !compact,
      xStep: exact.discrete ? grid.dx : undefined, yFormat: plain });
    svg.append(s('g', { 'data-axis': 'x', 'data-lo': lo, 'data-hi': hi }));

    const clipId = `gs-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg.append(s('clipPath', { id: clipId }, s('rect', { x: plot.x, y: plot.y - 6, width: plot.w, height: plot.h + 6 })));
    const inside = s('g', { 'clip-path': `url(#${clipId})` });
    svg.append(inside);
    for (const b of bars) {
      inside.append(s('rect', { x: map.x(b.lo), y: map.y(b.density), width: Math.max(0.5, map.x(b.hi) - map.x(b.lo)),
        height: map.y(0) - map.y(b.density), fill: translucent(theme.text, 0.35), stroke: theme.paper, 'stroke-width': 0.5,
        'data-bar': 'sampled', 'data-lo': b.lo, 'data-hi': b.hi, 'data-density': b.density }));
    }

    // The exact distribution.
    const colour = theme.traces[0];
    const density = grid.p.map((v) => v / grid.dx);
    const spacing = (grid.dx * plot.w) / (hi - lo);
    if (exact.discrete && spacing >= 6) {
      let d = '';
      density.forEach((v, i) => {
        const x = grid.x0 + i * grid.dx;
        if (!inRange(x)) return;
        d += `M${map.x(x).toFixed(1)},${map.y(0).toFixed(1)}V${map.y(v).toFixed(1)}`;
        inside.append(s('circle', { cx: map.x(x), cy: map.y(v), r: Math.min(4, spacing / 3), fill: colour }));
      });
      inside.append(s('path', { d, fill: 'none', stroke: colour, 'stroke-width': 2, 'data-curve': 'exact' }));
    } else {
      inside.append(s('path', { d: curvePath(map, grid.x0, grid.dx, density), fill: 'none', stroke: colour,
        'stroke-width': 2.5, 'stroke-linejoin': 'round', 'data-curve': 'exact' }));
    }
    // The Gaussian with the same μ and σ.
    if (gauss) {
      const steps = Math.max(2, Math.ceil(plot.w / 2));
      const g = gaussAt(gauss.mean, gauss.sigma);
      const values = Array.from({ length: steps + 1 }, (_, i) => g(lo + ((hi - lo) * i) / steps));
      inside.append(s('path', { d: curvePath(map, lo, (hi - lo) / steps, values), fill: 'none', stroke: theme.traces[1],
        'stroke-width': 2, 'stroke-dasharray': '6 4', 'data-curve': 'gauss' }));
    }
    // The values of the last single draw, stacked where they coincide (a die's faces).
    const seen = new Map();
    for (const x of marks) {
      const key = x.toFixed(6);
      const k = seen.get(key) ?? 0;
      seen.set(key, k + 1);
      inside.append(s('circle', { cx: map.x(x), cy: map.y(0) - 6 - k * 10, r: 4.5, fill: theme.traces[2],
        stroke: theme.paper, 'stroke-width': 1.5, 'data-mark': '', 'data-value': x }));
    }
  }

  const box = svgBox(el, draw);

  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(x, d) {
      if (!map || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + map.x(x), y: r.top + map.y(d) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
