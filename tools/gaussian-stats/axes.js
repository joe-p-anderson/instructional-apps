// Gaussian Statistics Tool: plain x–y plotting pieces for the SVG Displays of continuous shapes
// (Flip and slide, the binned histogram). No state: each call draws into the svg it is given.
//
//   niceStep(span, count)        a 1, 2 or 5 × 10^k step giving about `count` ticks over span
//   frame(plot, [x0, x1], [y0, y1]) -> { plot, x(v), y(v), ix(px) }  linear maps, data <-> svg px
//   axes(svg, f, theme, { xLabel, yLabel, xTicks = true, yTicks = true, yFormat, xStep })  grid, ticks,
//                                labels; xStep (optional) is the x tick step when it leaves room for the labels
//   curvePath(f, x0, dx, values, { closed })   an SVG path through (x0 + k·dx, values[k]), thinned
//                                to about two points per pixel; closed adds the baseline (a fill)
//   functionPath(f, fn, from, to, { steps, closed })   curvePath through fn(x) at steps + 1 points
//                                from `from` to `to` (default steps: about one per two pixels)

import { tick } from '../../framework/v1/format.js';
import { s, svgText } from './svg.js';

export function niceStep(span, count = 5) {
  const raw = span / Math.max(1, count);
  if (!(raw > 0)) return 1;
  const decade = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * decade).find((v) => v >= raw * (1 - 1e-9));
}

export function frame(plot, [x0, x1], [y0, y1]) {
  const sx = plot.w / (x1 - x0 || 1);
  const sy = plot.h / (y1 - y0 || 1);
  return {
    plot,
    xr: [x0, x1],
    yr: [y0, y1],
    x: (v) => plot.x + (v - x0) * sx,
    y: (v) => plot.y + plot.h - (v - y0) * sy,
    ix: (px) => x0 + (px - plot.x) / sx,
  };
}

export function axes(svg, f, theme, { xLabel, yLabel, xTicks = true, yTicks = true, yFormat, xStep } = {}) {
  const { plot, xr, yr } = f;
  const font = theme.font.size;
  const text = svgText(theme);
  svg.append(s('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h, fill: theme.background }));
  if (xTicks) {
    const auto = niceStep(xr[1] - xr[0], Math.max(2, Math.floor(plot.w / (font * 6))));
    const step = xStep && (xStep * plot.w) / (xr[1] - xr[0]) >= font * 3 ? Math.min(xStep, auto) : auto;
    for (let v = Math.ceil(xr[0] / step) * step; v <= xr[1] + step * 1e-9; v += step) {
      svg.append(s('line', { x1: f.x(v), x2: f.x(v), y1: plot.y, y2: plot.y + plot.h, stroke: theme.grid, 'stroke-width': 1 }));
      svg.append(text(f.x(v), plot.y + plot.h + font * 0.9, tick(v, step)));
    }
  }
  if (yTicks) {
    const step = niceStep(yr[1] - yr[0], Math.max(1, Math.floor(plot.h / (font * 2.2))));
    for (let v = Math.ceil(yr[0] / step) * step; v <= yr[1] + step * 1e-9; v += step) {
      svg.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: f.y(v), y2: f.y(v), stroke: theme.grid, 'stroke-width': 1 }));
      svg.append(text(plot.x - 5, f.y(v), yFormat ? yFormat(v, step) : tick(v, step), { 'text-anchor': 'end' }));
    }
  }
  if (xLabel) svg.append(text(plot.x + plot.w / 2, plot.y + plot.h + font * 2.3, xLabel, { 'font-style': 'italic' }));
  if (yLabel) {
    const yMid = plot.y + plot.h / 2;
    svg.append(text(font * 0.8, yMid, yLabel, { 'font-style': 'italic', transform: `rotate(-90 ${font * 0.8} ${yMid})` }));
  }
  svg.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: plot.y + plot.h, y2: plot.y + plot.h, stroke: theme.axis, 'stroke-width': 1.5 }));
  svg.append(s('line', { x1: plot.x, x2: plot.x, y1: plot.y, y2: plot.y + plot.h, stroke: theme.axis, 'stroke-width': 1.5 }));
}

export function functionPath(f, fn, from, to, { steps = Math.max(1, Math.ceil(Math.abs(f.x(to) - f.x(from)) / 2)), closed = false } = {}) {
  const dx = (to - from) / steps;
  return curvePath(f, from, dx, Array.from({ length: steps + 1 }, (_, i) => fn(from + i * dx)), { closed });
}

export function curvePath(f, x0, dx, values, { closed = false } = {}) {
  const n = values.length;
  if (!n) return '';
  const stride = Math.max(1, Math.floor(n / (2 * f.plot.w)));
  const pts = [];
  for (let k = 0; k < n; k += stride) pts.push([f.x(x0 + k * dx), f.y(values[k])]);
  if ((n - 1) % stride) pts.push([f.x(x0 + (n - 1) * dx), f.y(values[n - 1])]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  if (!closed) return line;
  const base = f.y(0).toFixed(1);
  return `M${pts[0][0].toFixed(1)},${base}${line.replace(/^M/, 'L')}L${pts.at(-1)[0].toFixed(1)},${base}Z`;
}
