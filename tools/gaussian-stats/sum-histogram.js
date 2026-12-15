// Gaussian Statistics Tool: the sum histogram of the Dice grid. For each sum s it can draw two
// bars on one scale, "ways out of 36": the counted bar (the number of grid cells with that sum,
// drawn only once s has been picked) and the sampled bar (the fraction of samples of X + Y with
// that sum, times 36, so it compares directly with the count). The chosen s is shaded. Clicking
// a column picks its sum; the plot is also a keyboard slider over s (sum-picker.js).
//
// sumHistogram({ sums, counts, total, get, pick, enabled }) -> { el, render(data), snapshot(),
//   toScreen(s, ways), resize(), destroy() }
//   sums, counts, total   the exact counts (engine diceCounts())
//   get() -> chosen s; pick(s) sets it; enabled() -> may the student pick now
//   render({ picked: Set of sums, tally: Map(sum -> samples), n })   redraw with these
//   toScreen(s, ways)     client position of the point at sum s and height `ways`, or null
// Bars carry data-bar="counted"|"sampled", data-sum and data-ways (the drawn height).

import { h } from '../../framework/v1/ui-kit.js';
import { tick } from '../../framework/v1/format.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { sumPicker } from './sum-picker.js';
import { translucent } from './colour.js';

export function sumHistogram({ sums, counts, total, get, pick, enabled }) {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'sum' });
  const lo = sums[0];
  const hi = sums.at(-1);
  let data = { picked: new Set(), tally: new Map(), n: 0 };
  let map = null; // { xOf(s), yOf(ways), bw, plot: { x, y, w, h } } from the last draw
  let theme = null;

  const sampledWays = (sum) => (data.n ? (total * (data.tally.get(sum) ?? 0)) / data.n : 0);

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    const font = theme.font.size;
    const plot = { x: font * 4, y: font * 1.2, w: 0, h: 0 };
    plot.w = Math.max(10, w - plot.x - 10);
    plot.h = Math.max(10, ht - plot.y - font * 3.4);
    let top = Math.max(...counts);
    for (const sum of sums) top = Math.max(top, sampledWays(sum));
    const yMax = Math.ceil(top * 1.12);
    const bw = plot.w / sums.length;
    const xOf = (sum) => plot.x + (sum - lo + 0.5) * bw;
    const yOf = (ways) => plot.y + plot.h * (1 - ways / yMax);
    map = { xOf, yOf, bw, plot };
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, str);

    const chosen = get();
    svg.append(s('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h, fill: theme.background }));
    svg.append(s('rect', { x: xOf(chosen) - bw / 2, y: plot.y, width: bw, height: plot.h,
      fill: translucent(theme.traces[0], 0.1), 'data-chosen': chosen }));

    const step = plot.h / yMax < font * 1.4 ? Math.ceil((font * 1.4 * yMax) / plot.h) : 1;
    for (let v = 0; v <= yMax; v += step) {
      svg.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: yOf(v), y2: yOf(v), stroke: theme.grid, 'stroke-width': 1 }));
      svg.append(text(plot.x - 6, yOf(v), tick(v, step), { 'text-anchor': 'end' }));
    }
    for (const sum of sums) {
      svg.append(text(xOf(sum), plot.y + plot.h + font * 0.9, String(sum),
        { 'font-weight': sum === chosen ? 'bold' : null, fill: sum === chosen ? theme.ink : theme.text }));
    }
    svg.append(text(plot.x + plot.w / 2, plot.y + plot.h + font * 2.4, 'Sum s = x + y', { 'font-style': 'italic' }));
    const yMid = plot.y + plot.h / 2;
    svg.append(text(font * 0.8, yMid, `Ways out of ${total}`, { 'font-style': 'italic', transform: `rotate(-90 ${font * 0.8} ${yMid})` }));

    const countLabels = [];
    sums.forEach((sum, i) => {
      if (!data.picked.has(sum)) return;
      const c = counts[i];
      svg.append(s('rect', { x: xOf(sum) - bw * 0.4, y: yOf(c), width: bw * 0.8, height: yOf(0) - yOf(c),
        fill: translucent(theme.traces[0], 0.22), stroke: theme.traces[0], 'stroke-width': 2,
        'data-bar': 'counted', 'data-sum': sum, 'data-ways': c }));
      countLabels.push(text(xOf(sum), yOf(Math.max(c, sampledWays(sum))) - font * 0.8, String(c),
        { fill: theme.traces[0], 'font-weight': 'bold' }));
    });
    if (data.n) {
      for (const sum of sums) {
        const ways = sampledWays(sum);
        if (!ways) continue;
        svg.append(s('rect', { x: xOf(sum) - bw * 0.18, y: yOf(ways), width: bw * 0.36, height: yOf(0) - yOf(ways),
          fill: translucent(theme.traces[1], 0.8), 'data-bar': 'sampled', 'data-sum': sum, 'data-ways': ways }));
      }
    }
    svg.append(...countLabels);
    svg.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: yOf(0), y2: yOf(0), stroke: theme.axis, 'stroke-width': 1.5 }));
    svg.append(s('line', { x1: plot.x, x2: plot.x, y1: plot.y, y2: yOf(0), stroke: theme.axis, 'stroke-width': 1.5 }));
  }

  const box = svgBox(el, draw);
  box.svg.style.cursor = 'pointer';
  const picker = sumPicker(box.svg, { name: 'Sum s on the histogram', min: lo, max: hi, get, pick, enabled,
    valueText: (v) => `s = ${v}`.concat(data.picked.has(v) ? `: ${counts[v - lo]} of ${total} ways` : '') });
  box.svg.addEventListener('click', (e) => {
    if (!map || !enabled()) return;
    const r = box.svg.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const { plot, bw } = map;
    if (x < plot.x || x > plot.x + plot.w || y < plot.y || y > plot.y + plot.h + 20) return;
    const sum = Math.min(hi, Math.max(lo, lo + Math.floor((x - plot.x) / bw)));
    if (sum !== get()) pick(sum);
  });

  return {
    el,
    render(next = data) { data = next; box.redraw(); picker.sync(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(sum, ways) {
      if (!map || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + map.xOf(sum), y: r.top + map.yOf(ways) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
