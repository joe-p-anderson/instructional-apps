// Gaussian Statistics Tool: the Flip and slide Picture. Above, f(x) (the density of X) with
// g(z − x) over it: Y's density flipped and slid to z. Below, in its own strip with its own axis
// (ms⁻²), their product f(x)·g(z − x), shaded: its area is h(z), the density of X + Y at z.
// It draws only what the engine's flipAndSlide() gives it; z is moved on the sum histogram.
//
// flipSlide() -> { el, render(view), snapshot(), toScreen(x, y), resize(), destroy() }
//   view: { slide (engine flipAndSlide over the window), z, hz, window: [lo, hi] (ms),
//           densityMax (top of the upper axis, ms⁻¹), productMax (top of the strip, ms⁻²) }
//   toScreen(x, y) is the client position of (x ms, y ms⁻¹) on the upper plot, or null.
// The curves are paths with data-curve="f" | "g" | "product"; the strip is a <g data-strip="product">.

import { h } from '../../framework/v1/ui-kit.js';
import { sig, tick } from '../../framework/v1/format.js';
import { axes, curvePath, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUPERSCRIPT[c] ?? c).join('');

export function flipSlide() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'picture', 'data-picture': 'slide',
    role: 'img', 'aria-label': 'Flip and slide: f(x), g(z − x) and their product' });
  let view = null;
  let top = null; // the upper plot's frame, from the last draw
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { slide, window: [lo, hi] } = view;
    const left = font * 5.4;
    const right = 10;
    const gap = font * 1.9;
    const avail = ht - font * 0.8 - gap - font * 3.2;
    const upperH = Math.max(20, avail * 0.6);
    const lowerH = Math.max(16, avail - upperH);
    const plotW = Math.max(20, w - left - right);
    top = frame({ x: left, y: font * 0.8, w: plotW, h: upperH }, [lo, hi], [0, view.densityMax]);
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'dominant-baseline': 'central', ...extra }, str);

    // Upper plot: f(x), and g(z − x) over it.
    const upper = s('g', { 'data-strip': 'shapes' });
    svg.append(upper);
    axes(upper, top, theme, { yLabel: 'Density (ms⁻¹)' });
    upper.append(s('path', { d: curvePath(top, slide.x0, slide.dx, slide.f, { closed: true }), 'data-curve': 'f',
      fill: translucent(theme.traces[0], 0.25), stroke: theme.traces[0], 'stroke-width': 2 }));
    upper.append(s('path', { d: curvePath(top, slide.x0, slide.dx, slide.g), 'data-curve': 'g',
      fill: 'none', stroke: theme.traces[1], 'stroke-width': 2.5 }));
    upper.append(text(top.plot.x + top.plot.w - 6, top.plot.y + font * 0.9, 'f(x)',
      { 'text-anchor': 'end', fill: theme.traces[0], 'font-style': 'italic', 'font-weight': 'bold' }));
    upper.append(text(top.plot.x + top.plot.w - 6, top.plot.y + font * 2.3, 'g(z − x)',
      { 'text-anchor': 'end', fill: theme.traces[1], 'font-style': 'italic', 'font-weight': 'bold' }));

    // The strip: f(x)·g(z − x) on its own axis, in units of 10ᵏ ms⁻².
    const e = Math.floor(Math.log10(view.productMax || 1));
    const scale = 10 ** e;
    const bottom = frame({ x: left, y: top.plot.y + upperH + gap, w: plotW, h: lowerH }, [lo, hi], [0, view.productMax / scale]);
    const strip = s('g', { 'data-strip': 'product' });
    svg.append(strip);
    axes(strip, bottom, theme, { xLabel: 'x (ms)', yFormat: (v, step) => tick(v, step) });
    const unit = e === 0 ? 'ms⁻²' : `10${sup(e)} ms⁻²`;
    const yMid = bottom.plot.y + bottom.plot.h / 2;
    if (bottom.plot.h >= font * 6) { // the unit along the axis, where it fits; it is in the caption too
      strip.append(text(font * 0.8, yMid, unit, { 'text-anchor': 'middle', 'font-style': 'italic',
        transform: `rotate(-90 ${font * 0.8} ${yMid})` }));
    }
    strip.append(s('path', { d: curvePath(bottom, slide.x0, slide.dx, slide.product.map((v) => v / scale), { closed: true }),
      'data-curve': 'product', fill: translucent(theme.traces[2], 0.45), stroke: theme.traces[2], 'stroke-width': 1.5 }));
    strip.append(text(bottom.plot.x + 6, bottom.plot.y + font * 0.9,
      `f·g (${unit}); its area h(z) = ${sig(view.hz, 3)} ms⁻¹`,
      { 'text-anchor': 'start', fill: theme.ink }));
  }

  const box = svgBox(el, draw);

  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(x, y) {
      if (!top || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + top.x(x), y: r.top + top.y(y) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
