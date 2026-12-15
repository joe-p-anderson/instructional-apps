// Gaussian Statistics Tool: the Joint plane Picture. A scatter of the Mode's sampled (x, y)
// pairs, with the band lo ≤ x + y < hi: the sum histogram's bin holding z, so the band is one
// bin wide and the points in it are exactly the draws counted in that bar. The band is moved by
// z (the handle on the binned histogram); this Picture only draws what it is given.
//
// jointPlane() -> { el, render(view), snapshot(), toScreen(x, y), resize(), destroy() }
//   view: { points: { x, y } (Float64Arrays), n, key (changes whenever the points do),
//           xRange, yRange: [lo, hi] (ms), band: { k, w, lo, hi, count } (engine createPairSet band(z)) }
//   toScreen(x, y) is the client position of (x ms, y ms), or null until laid out.
// So tens of thousands of points stay quick, every point is painted once into a canvas, kept as
// an <image> in the SVG (so snapshots carry it) until the points or the size change; only the
// band's points are redrawn as z moves (one path, data-points="band"). Points shrink and fade as
// n grows so dense regions stay readable. With no samples the plane says to draw some.
// DOM hooks: el's data-points (n), data-band-lo, data-band-hi, data-band-count; the band is a
// polygon with data-band.

import { h } from '../../framework/v1/ui-kit.js';
import { axes, frame } from './axes.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';
import { translucent } from './colour.js';

/** Thin-space thousands: 10000 -> '10 000'. */
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Point size (CSS px) and opacity for n points: big and solid when few, small and faint when many. */
function dot(n) {
  return { size: n < 2000 ? 3 : n < 20000 ? 2 : 1.5, alpha: Math.min(0.9, Math.max(0.12, 40 / Math.sqrt(n || 1))) };
}

export function jointPlane() {
  const el = h('div', { class: 'fw-display gs-display', 'data-display': 'picture', 'data-picture': 'joint',
    role: 'img', 'aria-label': 'Joint plane: sampled (x, y) points and the band x + y = z' });
  let view = null;
  let map = null; // the plot's frame from the last draw
  let theme = null;
  let cache = { key: '', href: '' };

  /** The PNG of every point, painted at 2× into a canvas the size of the plot. */
  function pointsImage(plot, f, colour) {
    const key = `${view.key}|${plot.w}x${plot.h}|${f.xr}|${f.yr}|${colour}`;
    if (cache.key === key) return cache.href;
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(plot.w * scale);
    canvas.height = Math.ceil(plot.h * scale);
    const ctx = canvas.getContext('2d');
    const { size, alpha } = dot(view.n);
    ctx.fillStyle = colour;
    ctx.globalAlpha = alpha;
    const d = size * scale;
    const { x, y } = view.points;
    for (let i = 0; i < x.length; i += 1) {
      ctx.fillRect((f.x(x[i]) - plot.x) * scale - d / 2, (f.y(y[i]) - plot.y) * scale - d / 2, d, d);
    }
    cache = { key, href: canvas.toDataURL('image/png') };
    return cache.href;
  }

  function draw(svg, { w, h: ht }) {
    theme = drawTheme(el);
    if (!view) return;
    const font = theme.font.size;
    const { band, n } = view;
    el.dataset.points = n;
    el.dataset.bandLo = band.lo;
    el.dataset.bandHi = band.hi;
    el.dataset.bandCount = band.count;
    el.setAttribute('aria-label', n
      ? `Joint plane: ${band.count} of ${n} sampled (x, y) points in the band x + y = z`
      : 'Joint plane: no samples yet');

    const top = font * 2;
    const plot = { x: font * 5.4, y: top, w: Math.max(20, w - font * 5.4 - 10), h: Math.max(20, ht - top - font * 3.4) };
    const f = frame(plot, view.xRange, view.yRange);
    map = f;
    axes(svg, f, theme, { xLabel: 'x (ms)', yLabel: 'y (ms)' });
    const text = (x, y, str, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'dominant-baseline': 'central', ...extra }, str);

    const clipId = `gs-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg.append(s('clipPath', { id: clipId }, s('rect', { x: plot.x, y: plot.y, width: plot.w, height: plot.h })));
    const inside = s('g', { 'clip-path': `url(#${clipId})` });
    svg.append(inside);

    // The band lo ≤ x + y < hi: a strip running down at 45° in data, clipped to the plot.
    const [x0, x1] = view.xRange;
    const far = 10 * ((x1 - x0) + (view.yRange[1] - view.yRange[0]));
    const a = x0 - far;
    const b = x1 + far;
    const corner = (x, sum) => `${f.x(x).toFixed(1)},${f.y(sum - x).toFixed(1)}`;
    const colour = theme.traces[1];
    inside.append(s('polygon', { points: [corner(a, band.lo), corner(b, band.lo), corner(b, band.hi), corner(a, band.hi)].join(' '),
      fill: translucent(colour, 0.18), stroke: colour, 'stroke-width': 1.5, 'data-band': '' }));

    if (n) {
      inside.append(s('image', { x: plot.x, y: plot.y, width: plot.w, height: plot.h, preserveAspectRatio: 'none',
        href: pointsImage(plot, f, theme.text), 'data-points': 'all' }));
      // The band's points, marked in the band's colour.
      const { size } = dot(n);
      const d = Math.max(2.5, size + 1);
      const { x, y } = view.points;
      let path = '';
      for (let i = 0; i < x.length; i += 1) {
        if (Math.floor((x[i] + y[i]) / band.w) === band.k) { // as the histogram bins it
          path += `M${(f.x(x[i]) - d / 2).toFixed(1)} ${(f.y(y[i]) - d / 2).toFixed(1)}h${d}v${d}h${-d}z`;
        }
      }
      inside.append(s('path', { d: path, fill: colour, 'data-points': 'band' }));
      svg.append(text(plot.x, top / 2, `${grouped(band.count)} of ${grouped(n)} in the band`, { fill: theme.ink }));
    } else {
      svg.append(text(plot.x + plot.w / 2, plot.y + plot.h / 2, 'Draw samples to see the points',
        { 'text-anchor': 'middle', fill: theme.ink }));
    }
  }

  const box = svgBox(el, draw);

  return {
    el,
    render(next) { if (next) view = next; box.redraw(); },
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    toScreen(x, y) {
      if (!map || !el.offsetParent) return null;
      const r = box.svg.getBoundingClientRect();
      return { x: r.left + map.f.x(x), y: r.top + map.f.y(y) };
    },
    resize: () => box.redraw(),
    destroy: () => box.disconnect(),
  };
}
