// Gaussian Statistics Tool, Tests Mode: the standard Gaussian φ(z) with the test's z marked, the
// two tails beyond ±|z| shaded (their area is the two-tailed p) and the Cut drawn at ±Cut.
//
// gaussianTails() -> { el, render(view), snapshot(), toScreen(z, y), resize(), destroy() }
//   view: { z, cut } (the shaded tails' area is the two-tailed p, read out beside the Display)
//   The axis runs over ±5.8, wider when |z| lies beyond (zReach; the svg carries data-reach).
//   phi, zReach and plotBox are shared with Repeat's histogram (z-histogram.js).
//   toScreen(z, y): client position of (z, φ) on the plot, or null until laid out.
// Marks: data-tail="left|right" (shaded areas), data-cut="<cut>" (one per side), data-mark="z".

import { h } from '../../framework/v1/ui-kit.js';
import { sig } from '../../framework/v1/format.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

/** φ(z), the standard Gaussian's density. */
export const phi = (z) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/** The half-width of the z axis for a test's z: ±5.8, wider when |z| lies beyond. Repeat's histogram shares it. */
export const zReach = (z) => Math.max(5.8, Math.abs(z) * 1.08);

/** The plot area inside a w × h Display, the same for this Display and Repeat's histogram so their axes match. */
export const plotBox = (w, h, font) => ({ x: font * 4.6, y: font * 1.8, w: Math.max(20, w - font * 4.6 - 10), h: Math.max(20, h - font * 1.8 - font * 3.4) });

export function gaussianTails() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'gaussian' });
  let view = null;
  let map = null;
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { z, cut } = view;
    const reach = zReach(z);
    svg.setAttribute('data-reach', String(reach));
    const plot = plotBox(w, ht, font);
    map = frame(plot, [-reach, reach], [0, 0.45]);
    axes(svg, map, theme, { xLabel: 'z (σ from H₀)', yLabel: 'φ(z)' });
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const steps = Math.max(40, Math.ceil(plot.w / 2));
    const path = (from, to, closed) => {
      let d = '';
      for (let i = 0; i <= steps; i += 1) {
        const v = from + ((to - from) * i) / steps;
        d += `${i ? 'L' : 'M'}${map.x(v).toFixed(1)},${map.y(phi(v)).toFixed(1)}`;
      }
      if (!closed) return d;
      const base = map.y(0).toFixed(1);
      return `M${map.x(from).toFixed(1)},${base}${d.replace(/^M/, 'L')}L${map.x(to).toFixed(1)},${base}Z`;
    };
    // The tails beyond ±|z|: their area is p.
    const a = Math.abs(z);
    const fill = translucent(theme.traces[1], 0.4);
    svg.append(s('path', { d: path(-reach, -a, true), fill, stroke: 'none', 'data-tail': 'left' }));
    svg.append(s('path', { d: path(a, reach, true), fill, stroke: 'none', 'data-tail': 'right' }));
    svg.append(s('path', { d: path(-reach, reach, false), fill: 'none', stroke: theme.traces[0], 'stroke-width': 2.5 }));

    // The Cut at ±cut.
    for (const sign of [-1, 1]) {
      const x = map.x(sign * cut);
      svg.append(s('line', { x1: x, x2: x, y1: plot.y, y2: map.y(0), stroke: theme.ink, 'stroke-width': 1.5,
        'stroke-dasharray': '6 4', 'data-cut': cut }));
    }
    svg.append(text(map.x(cut), plot.y - font * 0.7, `Cut ±${cut}σ`, { 'text-anchor': 'middle' }));

    // z itself.
    const xz = map.x(z);
    svg.append(s('line', { x1: xz, x2: xz, y1: map.y(0), y2: map.y(0.415), stroke: theme.traces[1], 'stroke-width': 2.5, 'data-mark': 'z' }));
    const left = z > 0;
    svg.append(text(xz + (left ? -6 : 6), map.y(0.432), `z = ${sig(z, 3)}`,
      { 'text-anchor': left ? 'end' : 'start', fill: theme.traces[1], 'font-weight': 'bold' }));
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
