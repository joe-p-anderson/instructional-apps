// Gaussian Statistics Tool, Tests Mode: the timed periods as dots, one row per timing, on a
// period axis (s), with each group's mean T̄ and its ±σ_T̄ error bar on a row of its own below
// that group's dots. One group (A) in the one-sample test, two (A, then B) in the two-sample test.
//
// timingDots() -> { el, render(view), snapshot(), toScreen(T, row), resize(), destroy() }
//   view: { groups: [{ id ('A' | 'B'), periods: [s], meanPeriod, sigmaMean }], sigmaPeriod (one
//           timing's σ, s), center (s),
//           estimated (optional: the error bars use the sample's s, labelled s(T̄)) }
//   The axis is centred on `center` and spans at least ±4 σ_T, widening to keep every dot on it.
//   toScreen(T, row): client position of period T (s) on row `row`, counting down the Display
//   (group A's timings 0 … n_A − 1, then A's mean, then B's timings and B's mean), or null until
//   laid out.
// Each group is a <g data-group="A|B">; its dots carry data-dot (their index in the group) and
// data-period; its mean, data-mark="mean" with data-period and data-sigma.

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
    const { groups, sigmaPeriod, center, estimated = false } = view;
    const sd = estimated ? 's' : 'σ';
    const reach = Math.max(4 * sigmaPeriod,
      ...groups.flatMap((gr) => [...gr.periods.map((T) => Math.abs(T - center) * 1.1), Math.abs(gr.meanPeriod - center) + 2 * gr.sigmaMean]));
    const plot = { x: font * 1.2, y: font * 0.6, w: Math.max(20, w - font * 2.4), h: Math.max(20, ht - font * 0.6 - font * 3.4) };
    map = frame(plot, [center - reach, center + reach], [0, 1]);
    axes(svg, map, theme, { xLabel: 'Period T (s)', yTicks: false });
    // Per group: n timing rows, a half-row gap, the mean's row; a half-row gap between groups.
    const ys = [];
    let at = 0;
    groups.forEach((gr, k) => {
      if (k) at += 0.5;
      for (let i = 0; i < gr.periods.length; i += 1) ys.push((at += 1) - 0.5);
      at += 0.5;
      ys.push((at += 1) - 0.5);
    });
    rowY = (i) => plot.y + plot.h * (ys[Math.max(0, Math.min(ys.length - 1, i))] / at);
    const r = Math.max(2.5, Math.min(6, (plot.h / at) * 0.38));
    let row = 0;
    for (const [k, gr] of groups.entries()) {
      const colour = theme.traces[k === 0 ? 0 : 2];
      const group = s('g', { 'data-group': gr.id });
      gr.periods.forEach((T, i) => {
        group.append(s('circle', { cx: map.x(T), cy: rowY(row++), r, fill: colour, stroke: theme.paper, 'stroke-width': 1,
          'data-dot': i, 'data-period': T }));
      });
      const { meanPeriod, sigmaMean } = gr;
      const y = rowY(row++);
      const [x0, x1] = [map.x(meanPeriod - sigmaMean), map.x(meanPeriod + sigmaMean)];
      const g = s('g', { 'data-mark': 'mean', 'data-period': meanPeriod, 'data-sigma': sigmaMean });
      if (groups.length === 1) {
        g.append(s('line', { x1: map.x(meanPeriod), x2: map.x(meanPeriod), y1: plot.y, y2: plot.y + plot.h,
          stroke: theme.ink, 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
      }
      const ink = groups.length === 1 ? theme.ink : colour;
      g.append(s('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: ink, 'stroke-width': 2 }));
      for (const x of [x0, x1]) g.append(s('line', { x1: x, x2: x, y1: y - 6, y2: y + 6, stroke: ink, 'stroke-width': 2 }));
      g.append(s('rect', { x: map.x(meanPeriod) - 4, y: y - 4, width: 8, height: 8, fill: ink }));
      const label = groups.length === 1 ? `T̄ ± ${sd}(T̄)` : `${gr.id}: T̄ ± ${sd}(T̄)`;
      const right = map.x(meanPeriod) < plot.x + plot.w / 2;
      g.append(s('text', { x: right ? x1 + 8 : x0 - 8, y, 'font-family': theme.font.family, 'font-size': font, fill: theme.text,
        'text-anchor': right ? 'start' : 'end', 'dominant-baseline': 'central' }, label));
      group.append(g);
      svg.append(group);
    }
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
