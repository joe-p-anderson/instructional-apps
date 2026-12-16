// Gaussian Statistics Tool, Tests Mode: the z values of Repeat ×1000 (the experiment repeated
// with H₀ true) as a density histogram over the standard Gaussian φ(z), on the same z axis as
// the student's own test (gaussian-tails.js), with the Cut at ±cut. Bars beyond the Cut (the
// rejected values) are coloured; values beyond the axis are counted at its ends, not dropped.
//
// zHistogram() -> { el, render(view), snapshot(), toScreen(z, y), resize(), destroy() }
//   view: { zs: [z] (empty before a run; t values with t), cut (σ), threshold (where the Cut
//           falls: cut, or t's threshold; default cut), df (Student's t d.o.f., or null for
//           φ(z)), reach (the axis runs over ±reach, as the test's), note (optional lines of text
//           for the plot's top-left corner, e.g. that B's visible offset is set aside) }
//   Bins are about 0.25 wide, sized so the threshold falls on a bin edge.
//   toScreen(z, y): client position of (z, density) on the plot, or null until laid out.
// Marks: the svg carries data-reach; bars data-bar, data-lo, data-hi, data-count, data-rejected
// ('1' | '0'); the curve data-curve (data-df, '' for φ(z)); off-axis counts data-off="left|right"
// with data-count (the first also data-off-rejected: how many off the axis are rejected);
// data-cut="<threshold>" (one per side, while it lies on the axis).

import { h } from '../../framework/v1/ui-kit.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';
import { cutLabel, density, plotBox } from './gaussian-tails.js';

export const BIN = 0.25; // the nominal bin width; the Cuts (2, 3, 5) fall on its edges

export function zHistogram() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'repeats' });
  let view = null;
  let map = null;
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { zs, cut, reach, note, df = null } = view;
    const threshold = view.threshold ?? cut;
    const bin = threshold / Math.max(1, Math.round(threshold / BIN)); // the threshold on a bin edge
    const edge = bin * 1e-9; // rounding slack when comparing bin edges with the threshold
    svg.setAttribute('data-reach', String(reach));
    const n = zs.length;
    const tally = new Map();
    let left = 0;
    let right = 0;
    let offRejected = 0; // of the values off the axis, those beyond the threshold (all of them unless it lies off the axis too)
    for (const z of zs) {
      if (Math.abs(z) > reach && Math.abs(z) > threshold) offRejected += 1;
      if (z < -reach) left += 1;
      else if (z > reach) right += 1;
      else { const k = Math.floor(z / bin); tally.set(k, (tally.get(k) ?? 0) + 1); }
    }
    const top = n ? Math.max(0, ...[...tally.values()].map((c) => c / (n * bin))) : 0;
    const plot = plotBox(w, ht, font);
    map = frame(plot, [-reach, reach], [0, Math.max(0.45, top * 1.05)]);
    map.reach = reach;
    axes(svg, map, theme, { xLabel: `${df ? 't' : 'z'} of each repeat`, yLabel: 'Density', xStep: 5 });
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const clipId = `gs-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg.append(s('clipPath', { id: clipId }, s('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h })));
    const inside = s('g', { 'clip-path': `url(#${clipId})` });
    svg.append(inside);
    for (const [k, count] of [...tally].sort((a, b) => a[0] - b[0])) {
      const lo = k * bin;
      const hi = (k + 1) * bin;
      const d = count / (n * bin);
      const out = lo >= threshold - edge || hi <= -threshold + edge;
      inside.append(s('rect', { x: map.x(lo), y: map.y(d), width: Math.max(0.5, map.x(hi) - map.x(lo)), height: map.y(0) - map.y(d),
        fill: out ? translucent(theme.traces[1], 0.75) : translucent(theme.text, 0.35), stroke: theme.paper, 'stroke-width': 0.5,
        'data-bar': '', 'data-lo': lo, 'data-hi': hi, 'data-count': count, 'data-rejected': out ? '1' : '0' }));
    }
    // φ(z) (or Student's t) over the bars: what the 1000 values should follow.
    const f = density(df);
    const steps = Math.max(40, Math.ceil(plot.w / 2));
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const v = -reach + (2 * reach * i) / steps;
      d += `${i ? 'L' : 'M'}${map.x(v).toFixed(1)},${map.y(f(v)).toFixed(1)}`;
    }
    inside.append(s('path', { d, fill: 'none', stroke: theme.traces[0], 'stroke-width': 2.5, 'data-curve': '', 'data-df': df ?? '' }));
    if (cutLabel({ cut, threshold, df }, map, plot, font).inside) {
      for (const sign of [-1, 1]) {
        const x = map.x(sign * threshold);
        svg.append(s('line', { x1: x, x2: x, y1: plot.y, y2: map.y(0), stroke: theme.ink, 'stroke-width': 1.5,
          'stroke-dasharray': '6 4', 'data-cut': threshold }));
      }
    }
    // Values beyond the axis, counted at its ends. All are rejected unless t's threshold lies off the axis too; the left
    // count's data-off-rejected holds how many of both sides are.
    for (const [side, count] of [['left', left], ['right', right]]) {
      if (!count) continue;
      const x = side === 'left' ? plot.x + 4 : plot.x + plot.w - 4;
      svg.append(text(x, map.y(0) - font * 1.4, side === 'left' ? `← ${count}` : `${count} →`,
        { 'text-anchor': side === 'left' ? 'start' : 'end', fill: theme.traces[1], 'font-weight': 'bold', 'data-off': side, 'data-count': count,
          ...(side === 'left' || !left ? { 'data-off-rejected': offRejected } : {}) }));
    }
    const title = n ? `${n} repeats with H₀ true` : 'Repeat ×1000 to fill';
    svg.append(text(plot.x + plot.w / 2, plot.y - font * 0.7, title));
    // The note sits in the top-left corner, where φ is low, one line per item.
    if (note) {
      note.forEach((line, i) => svg.append(text(plot.x + 6, plot.y + font * (1 + 1.3 * i), line, { 'text-anchor': 'start', 'data-note': '' })));
    }
  }

  const box = svgBox(el, draw);
  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(z, y) {
      if (!map || !el.offsetParent) return null;
      const rect = box.svg.getBoundingClientRect();
      return { x: rect.left + map.x(z), y: rect.top + map.y(y) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
