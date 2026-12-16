// Gaussian Statistics Tool, Tests Mode: g on a number line. The measured g with its ±1σ error
// bar, the value it is tested against, and between them a ruler marked in units of σ (σ_g in
// the one-sample test, √(σ_A² + σ_B²) in the two-sample test), so the disagreement reads as a
// count of σ rather than as "do the bars overlap".
//
// gLine() -> { el, render(view), snapshot(), toScreen(g), resize(), destroy() }
//   view: { g, sigma (the error bar, m/s²), reference, referenceLabel, unit (the ruler's σ, m/s²),
//           b (optional): { g, sigma }, estimated (optional: σ is the sample's s, so labels
//           write an italic s for σ) }
//   One sample: reference is 9.80, drawn as a line labelled referenceLabel. Two samples: pass b,
//   group B's g ± σ, drawn as a second error bar; reference is then b.g and the line is not drawn.
//   toScreen(g): client position of g (m/s²) on the axis, or null until laid out.
// Marks: data-mark="g" (data-g, data-sigma), data-mark="accepted" (data-g) or data-mark="gB"
// (data-g, data-sigma), the ruler data-mark="ruler" (data-from, data-to, data-unit) with one
// data-ruler-mark="k" per whole σ.

import { h } from '../../framework/v1/ui-kit.js';
import { sig } from '../../framework/v1/format.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';

export function gLine() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'g' });
  let view = null;
  let map = null;
  let theme = null;

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { g, sigma, referenceLabel, unit, b, estimated = false } = view;
    // σ, or an italic s when the test's σ is estimated from the sample (italic, so "2s" doesn't read as seconds).
    const sym = () => (estimated ? s('tspan', { 'font-style': 'italic' }, 's') : 'σ');
    const symText = (x, y, before, extra) => { const t = text(x, y, before, extra); t.append(sym()); return t; };
    const reference = b ? b.g : view.reference;
    const mid = (g + reference) / 2;
    const reach = Math.max(Math.abs(g - reference) / 2 + 1.6 * Math.max(sigma, unit, b ? b.sigma : 0), 4 * unit);
    const plot = { x: font * 1.2, y: font * 0.6, w: Math.max(20, w - font * 2.4), h: Math.max(20, ht - font * 0.6 - font * 3.4) };
    map = frame(plot, [mid - reach, mid + reach], [0, 1]);
    axes(svg, map, theme, { xLabel: 'g (m/s²)', yTicks: false });
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const yBar = plot.y + plot.h * (b ? 0.26 : 0.32);
    const yRuler = plot.y + plot.h * (b ? 0.8 : 0.72);
    const xr = map.x(reference);
    // g ± 1σ, labelled above.
    const errorBar = (attrs, v, sd, y, colour, label) => {
      const [x0, x1] = [map.x(v - sd), map.x(v + sd)];
      const mark = s('g', attrs);
      mark.append(s('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: colour, 'stroke-width': 2.5 }));
      for (const x of [x0, x1]) mark.append(s('line', { x1: x, x2: x, y1: y - 7, y2: y + 7, stroke: colour, 'stroke-width': 2.5 }));
      mark.append(s('circle', { cx: map.x(v), cy: y, r: 5, fill: colour, stroke: theme.paper, 'stroke-width': 1.5 }));
      mark.append(symText(map.x(v), y - font * 1.2, label, { fill: colour }));
      svg.append(mark);
    };
    if (b) {
      // Group B: a second error bar, with a faint line down to the ruler.
      const yB = plot.y + plot.h * 0.56;
      svg.append(s('line', { x1: xr, x2: xr, y1: yB, y2: yRuler, stroke: theme.traces[2], 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      errorBar({ 'data-mark': 'gB', 'data-g': b.g, 'data-sigma': b.sigma }, b.g, b.sigma, yB, theme.traces[2], 'B: g ± ');
    } else {
      // The accepted value: a line the height of the plot, labelled at its top.
      const acc = s('g', { 'data-mark': 'accepted', 'data-g': reference });
      acc.append(s('line', { x1: xr, x2: xr, y1: plot.y + font * 1.4, y2: plot.y + plot.h, stroke: theme.traces[1], 'stroke-width': 2 }));
      acc.append(text(xr, plot.y + font * 0.6, referenceLabel, { fill: theme.traces[1] }));
      svg.append(acc);
    }
    if (b) svg.append(s('line', { x1: map.x(g), x2: map.x(g), y1: yBar, y2: yRuler, stroke: theme.traces[0], 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
    errorBar({ 'data-mark': 'g', 'data-g': g, 'data-sigma': sigma }, g, sigma, yBar, theme.traces[0], b ? 'A: g ± ' : 'g ± ');

    // The ruler from g to the accepted value, one mark per whole σ.
    const dir = Math.sign(reference - g) || 1;
    const k = Math.abs(reference - g) / unit;
    const ruler = s('g', { 'data-mark': 'ruler', 'data-from': g, 'data-to': reference, 'data-unit': unit });
    ruler.append(s('line', { x1: map.x(g), x2: xr, y1: yRuler, y2: yRuler, stroke: theme.ink, 'stroke-width': 1.5 }));
    ruler.append(s('line', { x1: map.x(g), x2: map.x(g), y1: yRuler - 8, y2: yRuler + 8, stroke: theme.ink, 'stroke-width': 1.5 }));
    const step = Math.abs(map.x(g + unit) - map.x(g));
    const every = Math.max(1, Math.ceil((font * 2.4) / step)); // label every mark that has room
    if (step >= 3) {
      for (let i = 1; i <= Math.floor(k + 1e-9); i += 1) {
        const x = map.x(g + dir * i * unit);
        const m = s('g', { 'data-ruler-mark': i });
        m.append(s('line', { x1: x, x2: x, y1: yRuler - 5, y2: yRuler + 5, stroke: theme.ink, 'stroke-width': 1.5 }));
        if (i % every === 0 && Math.abs(x - xr) > font * 1.8) m.append(symText(x, yRuler + font * 1.1, `${i}`));
        ruler.append(m);
      }
    }
    ruler.append(symText((map.x(g) + xr) / 2, yRuler - font * 1.1, `${sig(k, 2)}`, { 'font-weight': 'bold', fill: theme.ink }));
    svg.append(ruler);
  }

  const box = svgBox(el, draw);
  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(g) {
      if (!map || !el.offsetParent) return null;
      const rect = box.svg.getBoundingClientRect();
      return { x: rect.left + map.x(g), y: rect.top + map.plot.y + map.plot.h / 2 };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
