// Gaussian Statistics Tool, Tests Mode: the standard Gaussian φ(z) with the test's z marked, the
// two tails beyond ±|z| shaded (their area is the two-tailed p) and the Cut drawn at ±Cut. With
// t (ticket 11) the curve is Student's t with its degrees of freedom and the Cut sits at the t
// with the same α, further out.
//
// gaussianTails() -> { el, render(view), snapshot(), toScreen(z, y), resize(), destroy() }
//   view: { z (the statistic: z, or t), cut (σ), threshold (where the Cut falls on this axis:
//           cut, or t's threshold; default cut), df (Student's t d.o.f., or null for the
//           Gaussian), estimated (σ is the sample's s: the axis says "estimated σ") }
//   The axis runs over ±5.8, wider when |z| or the threshold lies beyond (testReach; the svg
//   carries data-reach). A threshold beyond the axis's cap is named, not drawn.
//   phi, density, testReach and plotBox are shared with Repeat's histogram (z-histogram.js).
//   toScreen(z, y): client position of (z, density) on the plot, or null until laid out.
// Marks: data-tail="left|right" (shaded areas), data-curve (data-df: the d.o.f., '' for the
// Gaussian), data-cut="<threshold>" (one per side), data-mark="z".

import { h } from '../../framework/v1/ui-kit.js';
import { studentPdf } from './hypothesis-tests.js';
import { sig } from '../../framework/v1/format.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

/** φ(z), the standard Gaussian's density. */
export const phi = (z) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/** The curve the statistic follows under H₀: φ(z), or Student's t with df degrees of freedom. */
export const density = (df) => (df ? (v) => studentPdf(v, df) : phi);

/** The half-width of the z axis for a test's z: ±5.8, wider when |z| lies beyond. Repeat's histogram shares it. */
export const zReach = (z) => Math.max(5.8, Math.abs(z) * 1.08);

/** How far out the axis reaches to show a Cut's threshold (beyond this it is named, not drawn). */
const THRESHOLD_REACH = 16;

/** The axis half-width for a test: zReach, widened to show the Cut's threshold up to a cap. Repeat's histogram shares it. */
export const testReach = (z, threshold = 0) => Math.max(zReach(z), Math.min(threshold * 1.12, THRESHOLD_REACH));

/**
 * The Cut's label: 'Cut ±2σ', or for t 'Cut ±2.87 (α of 2σ)' ('Cut ±236: off the axis' beyond the
 * axis); centred on the Cut but kept inside the plot (text at 13 px is under 0.6 em per character).
 */
export function cutLabel({ cut, threshold, df }, map, plot, font) {
  const inside = threshold <= map.reach;
  const str = !df ? `Cut ±${cut}σ` : inside ? `Cut ±${sig(threshold, 3)} (α of ${cut}σ)` : `Cut ±${sig(threshold, 3)}: off the axis`;
  const half = (str.length * font * 0.6) / 2;
  const x = inside ? map.x(threshold) : plot.x + plot.w;
  return { str, x: Math.min(Math.max(x, plot.x + half), plot.x + plot.w - half), inside };
}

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
    const { z, cut, df = null, estimated = false } = view;
    const threshold = view.threshold ?? cut;
    const f = density(df);
    const reach = testReach(z, threshold);
    svg.setAttribute('data-reach', String(reach));
    const plot = plotBox(w, ht, font);
    map = frame(plot, [-reach, reach], [0, 0.45]);
    map.reach = reach;
    const stat = df ? 't' : 'z';
    axes(svg, map, theme, { xLabel: `${stat} (${estimated ? 'estimated σ' : 'σ'} from H₀)`, yLabel: df ? `f(t), ${df} d.o.f.` : 'φ(z)', xStep: 5 });
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const steps = Math.max(40, Math.ceil(plot.w / 2));
    const path = (from, to, closed) => {
      let d = '';
      for (let i = 0; i <= steps; i += 1) {
        const v = from + ((to - from) * i) / steps;
        d += `${i ? 'L' : 'M'}${map.x(v).toFixed(1)},${map.y(f(v)).toFixed(1)}`;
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
    svg.append(s('path', { d: path(-reach, reach, false), fill: 'none', stroke: theme.traces[0], 'stroke-width': 2.5,
      'data-curve': '', 'data-df': df ?? '' }));

    // The Cut at ±threshold (±cut, or t's threshold with the same α).
    const label = cutLabel({ cut, threshold, df }, map, plot, font);
    if (label.inside) {
      for (const sign of [-1, 1]) {
        const x = map.x(sign * threshold);
        svg.append(s('line', { x1: x, x2: x, y1: plot.y, y2: map.y(0), stroke: theme.ink, 'stroke-width': 1.5,
          'stroke-dasharray': '6 4', 'data-cut': threshold }));
      }
    }
    svg.append(text(label.x, plot.y - font * 0.7, label.str, { 'text-anchor': 'middle' }));

    // z itself.
    const xz = map.x(z);
    svg.append(s('line', { x1: xz, x2: xz, y1: map.y(0), y2: map.y(0.415), stroke: theme.traces[1], 'stroke-width': 2.5, 'data-mark': 'z' }));
    const left = z > 0;
    svg.append(text(xz + (left ? -6 : 6), map.y(0.432), `${stat} = ${sig(z, 3)}`,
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
