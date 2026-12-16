// Gaussian Statistics Tool: the CLT Mode's width against n. A point for each n the student has
// drawn 100 or more samples at (the sampled σ of the quantity shown), and the √n rule, a
// Revealable layer: σ·√n for the sum, σ/√n for the mean and 1 for z, from the parent's σ.
// Students find the rule from the points before it is revealed, so it starts off.
//
// widthPlot({ value = false, onChange }) -> { el, control, shown(), render(view), snapshot(),
//   toScreen(n, σ), resize(), destroy() }
//   control is the toggle 'sqrtN' ("Show √n rule"), a Control for Task hide and show lists:
//     unticking or hiding it removes the rule and its label (nothing else on the plot changes).
//     It publishes no State: σ·√n and σ/√n stay in the Mode's State.
//   onChange(on) runs after it is ticked or unticked (by the student or set()) and after hide/show.
//   view: { quantity: 'sum' | 'mean' | 'z', n (the n on show), sigmaParent, unit ('' or 'ms'),
//     points: [{ n, sigma }] }
// DOM hooks: el is .fw-display[data-display="width"]; points circle[data-point][data-n]
//   [data-sigma]; the rule path[data-rule=<quantity>] and its label text[data-rule-label].

import { h, toggle } from '../../framework/v1/ui-kit.js';
import { axes, curvePath, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';

/** The rule's σ at n, for each quantity, from the parent's σ. */
const RULES = {
  sum: { at: (sigma, n) => sigma * Math.sqrt(n), label: '√n·σ' },
  mean: { at: (sigma, n) => sigma / Math.sqrt(n), label: 'σ/√n' },
  z: { at: () => 1, label: 'σ = 1' },
};
const X_MAX = [5, 10, 20, 30, 50];

export function widthPlot({ value = false, onChange = () => {} }) {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'width', role: 'img', 'aria-label': 'Width against n' });
  let view = null;
  let map = null;
  let theme = null;
  const control = toggle({ id: 'sqrtN', name: 'Show √n rule', label: 'Show √n rule', value,
    onChange: () => { box.redraw(); onChange(control.get()); },
    onHide: () => { box.redraw(); onChange(control.get()); } });
  const shown = () => control.get() && !control.isHidden();

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { quantity, n, sigmaParent, unit, points } = view;
    const rule = RULES[quantity];
    const reach = Math.max(n, ...points.map((p) => p.n));
    const xMax = X_MAX.find((v) => v >= reach) ?? X_MAX.at(-1);
    const ruleAt = (k) => rule.at(sigmaParent, k);
    let top = Math.max(ruleAt(1), ...points.map((p) => p.sigma));
    if (shown()) top = Math.max(top, ruleAt(xMax));
    const left = font * 4;
    const plot = { x: left, y: font * 0.8, w: Math.max(20, w - left - 10), h: Math.max(20, ht - font * 0.8 - font * 3.4) };
    map = frame(plot, [0, xMax], [0, top * 1.15]);
    const what = { sum: 'the sum', mean: 'the mean', z: 'z' }[quantity];
    const u = unit && quantity !== 'z' ? ` (${unit})` : '';
    axes(svg, map, theme, { xLabel: 'n', yLabel: `σ of ${what}${u}` });

    if (shown()) {
      const steps = Math.max(2, Math.ceil(plot.w / 2));
      const x0 = 1;
      const dx = (xMax - x0) / steps;
      const values = Array.from({ length: steps + 1 }, (_, i) => ruleAt(x0 + i * dx));
      svg.append(s('path', { d: curvePath(map, x0, dx, values), fill: 'none', stroke: theme.traces[1], 'stroke-width': 2,
        'stroke-dasharray': '6 4', 'data-rule': quantity }));
      // The label sits above the curve, 60% of the way along, where the points leave room.
      const at = 0.6 * xMax;
      const y = Math.max(plot.y + font, map.y(ruleAt(at)) - font * 1.1);
      svg.append(s('text', { x: map.x(at), y, 'font-family': theme.font.family, 'font-size': font,
        fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'data-rule-label': '' }, rule.label));
    }
    for (const p of points) {
      const current = p.n === n;
      svg.append(s('circle', { cx: map.x(p.n), cy: map.y(p.sigma), r: current ? 6 : 4.5, fill: theme.traces[0],
        stroke: current ? theme.ink : theme.paper, 'stroke-width': current ? 2 : 1.5,
        'data-point': '', 'data-n': p.n, 'data-sigma': p.sigma }));
    }
  }

  const box = svgBox(el, draw);

  return {
    el,
    control,
    shown,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(n, sigma) {
      if (!map || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + map.x(n), y: r.top + map.y(sigma) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
