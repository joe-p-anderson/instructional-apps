// Gaussian Statistics Tool, Tests Mode: the timed periods as dots, one row per timing, on a
// period axis (s), with their mean T̄ and its ±σ_T̄ error bar on a row of its own below them.
//
// timingDots() -> { el, render(view), snapshot(), toScreen(T, row), resize(), destroy() }
//   view: { periods: [s], meanPeriod, sigmaMean, sigmaPeriod (one timing's σ, s), center (s) }
//   The axis is centred on `center` and spans at least ±4 σ_T, widening to keep every dot on it.
//   toScreen(T, row): client position of period T (s) on row `row` (0 = first timing; n = the
//   mean's row), or null until laid out.
// Dots carry data-dot (their index) and data-period; the mean, data-mark="mean" with data-period
// and data-sigma.

import { h } from '../../framework/v1/ui-kit.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';

export function timingDots() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'timings' });
  let view = null;
  let map = null;
  let theme = null;
  let rowY = () => 0;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { periods, meanPeriod, sigmaMean, sigmaPeriod, center } = view;
    const reach = Math.max(4 * sigmaPeriod, ...periods.map((T) => Math.abs(T - center) * 1.1),
      Math.abs(meanPeriod - center) + 2 * sigmaMean);
    const plot = { x: font * 1.2, y: font * 0.6, w: Math.max(20, w - font * 2.4), h: Math.max(20, ht - font * 0.6 - font * 3.4) };
    map = frame(plot, [center - reach, center + reach], [0, 1]);
    axes(svg, map, theme, { xLabel: 'Period T (s)', yTicks: false });
    // n timing rows, a gap, and the mean's row at the bottom.
    const rows = periods.length + 1.5;
    rowY = (i) => plot.y + plot.h * ((i >= periods.length ? rows - 0.5 : i + 0.5) / rows);
    const r = Math.max(2.5, Math.min(6, (plot.h / rows) * 0.38));
    periods.forEach((T, i) => {
      svg.append(s('circle', { cx: map.x(T), cy: rowY(i), r, fill: theme.traces[0], stroke: theme.paper, 'stroke-width': 1,
        'data-dot': i, 'data-period': T }));
    });
    const y = rowY(periods.length);
    const [x0, x1] = [map.x(meanPeriod - sigmaMean), map.x(meanPeriod + sigmaMean)];
    const g = s('g', { 'data-mark': 'mean', 'data-period': meanPeriod, 'data-sigma': sigmaMean });
    g.append(s('line', { x1: map.x(meanPeriod), x2: map.x(meanPeriod), y1: plot.y, y2: plot.y + plot.h,
      stroke: theme.ink, 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
    g.append(s('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: theme.ink, 'stroke-width': 2 }));
    for (const x of [x0, x1]) g.append(s('line', { x1: x, x2: x, y1: y - 6, y2: y + 6, stroke: theme.ink, 'stroke-width': 2 }));
    g.append(s('rect', { x: map.x(meanPeriod) - 4, y: y - 4, width: 8, height: 8, fill: theme.ink }));
    const label = 'T̄ ± σ(T̄)';
    const right = map.x(meanPeriod) < plot.x + plot.w / 2;
    g.append(s('text', { x: right ? x1 + 8 : x0 - 8, y, 'font-family': theme.font.family, 'font-size': font, fill: theme.text,
      'text-anchor': right ? 'start' : 'end', 'dominant-baseline': 'central' }, label));
    svg.append(g);
  }

  const box = svgBox(el, draw);
  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(T, row) {
      if (!map || !el.offsetParent) return null;
      const rect = box.svg.getBoundingClientRect();
      return { x: rect.left + map.x(T), y: rect.top + rowY(row) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
