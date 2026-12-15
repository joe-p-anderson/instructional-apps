// Gaussian Statistics Tool: the sum histogram for continuous shapes (Flip and slide). Sampled
// X + Y in bins of width w, drawn as densities (count / (n·w), ms⁻¹) so they sit on the same
// axis as the exact curve h(z) of X + Y. The curve is drawn only over the stretches of z already
// visited (the trace grows as the student moves z), with z marked and h(z) as a dot.
// z itself is a kit handle the Mode makes and puts in `layer`, on the axis at z.
//
// binnedHistogram() -> { el, layer, render(view), snapshot(), toScreen(z, d), fromScreenX(cx),
//   resize(), destroy() }
//   view: { range: [lo, hi] (ms), w (bin width, ms), tally: Map(bin k -> count) for bins
//           [k·w, (k + 1)·w), n, curve(z) -> h(z) (ms⁻¹), peak (max of h), visited: [[from, to], …],
//           z, hz, band (optional: { lo, hi, count }, the Joint plane's band, whose bar is
//           highlighted) }
//   toScreen(z, d): client position of (z ms, d ms⁻¹), or null until laid out; fromScreenX(cx): z
//   at a client x. onDraw (optional, set by the Mode) runs after each draw, e.g. to place the handle.
// Bars carry data-bar="sampled", data-lo, data-hi, data-density, data-count; each visited
// stretch is a path with data-trace="h", data-from and data-to. The band's bar (drawn even when
// empty) also has data-band-bar.

import { h } from '../../framework/v1/ui-kit.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

export function binnedHistogram() {
  const layer = h('div', { class: 'fw-handle-layer' });
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'sum', 'data-histogram': 'binned' });
  let view = null;
  let map = null;
  let theme = null;
  const api = { onDraw: null };

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { range: [lo, hi], tally, n } = view;
    const bars = [];
    let topBar = 0;
    if (n) {
      for (const [k, count] of tally) {
        const density = count / (n * view.w);
        bars.push({ lo: k * view.w, hi: (k + 1) * view.w, density, count });
        topBar = Math.max(topBar, density);
      }
    }
    const yMax = Math.max(view.peak, topBar) * 1.12 || 1;
    const plot = { x: font * 5.4, y: font * 0.8, w: Math.max(20, w - font * 5.4 - 10), h: Math.max(20, ht - font * 0.8 - font * 3.4) };
    map = frame(plot, [lo, hi], [0, yMax]);
    axes(svg, map, theme, { xLabel: 'Sum z = x + y (ms)', yLabel: 'Density (ms⁻¹)' });

    const clipId = `gs-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg.append(s('clipPath', { id: clipId }, s('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h })));
    const inside = s('g', { 'clip-path': `url(#${clipId})` });
    svg.append(inside);
    const { band } = view;
    if (band) { // the band's column, faint, so it shows even with no samples in it
      inside.append(s('rect', { x: map.x(band.lo), y: plot.y, width: Math.max(1, map.x(band.hi) - map.x(band.lo)), height: plot.h,
        fill: translucent(theme.traces[1], 0.12) }));
      if (!bars.some((b) => b.lo === band.lo)) bars.push({ lo: band.lo, hi: band.hi, density: 0, count: 0 });
    }
    for (const b of bars) {
      const inBand = band && b.lo === band.lo;
      inside.append(s('rect', { x: map.x(b.lo), y: map.y(b.density), width: Math.max(0.5, map.x(b.hi) - map.x(b.lo)),
        height: map.y(0) - map.y(b.density), fill: inBand ? theme.traces[1] : translucent(theme.text, 0.35), stroke: theme.paper,
        'stroke-width': 0.5, 'data-bar': 'sampled', 'data-lo': b.lo, 'data-hi': b.hi, 'data-density': b.density, 'data-count': b.count,
        'data-band-bar': inBand ? '' : null }));
    }
    // The curve of the sum, only where z has been.
    const pxPerMs = plot.w / (hi - lo);
    for (const [from, to] of view.visited) {
      const steps = Math.max(1, Math.ceil(((to - from) * pxPerMs) / 2));
      let d = '';
      for (let i = 0; i <= steps; i += 1) {
        const z = from + ((to - from) * i) / steps;
        d += `${i ? 'L' : 'M'}${map.x(z).toFixed(1)},${map.y(view.curve(z)).toFixed(1)}`;
      }
      inside.append(s('path', { d, fill: 'none', stroke: theme.traces[2], 'stroke-width': 3, 'stroke-linecap': 'round',
        'data-trace': 'h', 'data-from': from, 'data-to': to }));
    }
    // z, and h(z) on the curve.
    inside.append(s('line', { x1: map.x(view.z), x2: map.x(view.z), y1: map.y(0), y2: map.y(view.hz),
      stroke: theme.ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
    inside.append(s('circle', { cx: map.x(view.z), cy: map.y(view.hz), r: 4.5, fill: theme.traces[2], stroke: theme.paper, 'stroke-width': 1.5 }));
    svg.append(s('path', { d: `M${map.x(view.z)},${map.y(0) - 1}l-8,12h16z`, fill: theme.ink, 'data-marker': 'z' }));
    api.onDraw?.();
  }

  const box = svgBox(el, draw);
  el.append(layer);

  return Object.assign(api, {
    el,
    layer,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(z, d) {
      if (!map || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + map.x(z), y: r.top + map.y(d) };
    },
    fromScreenX(cx) {
      if (!map) return null;
      return map.ix(cx - box.svg.getBoundingClientRect().left);
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  });
}
