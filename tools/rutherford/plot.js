// Rutherford Scattering Tool: the log tab's plot (DOM, canvas): counts ÷ beam charge (counts per
// µC) against the arm angle θ, 0–180°, with ±√N bars, on a log or linear axis, one colour per
// setup (./log.js setupOf), and hollow points for Measurements that had the rate-high light on.
// Nothing else that sets the scattering is divided out, and no model curve is drawn.
//
//   createPlot() -> { el, canvas, draw(measurements, { logY, colors }) }
//     el       the canvas over a legend (one swatch per setup, plus 'rate high' when one is hollow)
//     colors   plotTheme(root) plus `series`: the colours setups take in turn
//   On a log axis a Measurement with no counts has no point.

import { h } from '../../framework/v1/ui-kit.js';
import { fontOf, label, prepCanvas } from '../../framework/v1/canvas.js';
import { setupOf } from './log.js';

const M = { l: 70, r: 14, t: 12, b: 44 };

/** About five round steps (1, 2 or 5 × 10ⁿ) from 0 to past `top`. */
function linearTicks(top) {
  const raw = top / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw);
  const n = Math.ceil(top / step);
  return Array.from({ length: n + 1 }, (_, i) => i * step);
}

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const powerOfTen = (v) => `10${[...String(Math.round(Math.log10(v)))].map((c) => SUPERSCRIPT[c]).join('')}`;
const plainNumber = (v) => Number(v.toPrecision(4)).toLocaleString('en-US');

export function createPlot() {
  const canvas = h('canvas', { class: 'rf-plot-canvas', role: 'img', 'aria-label': 'Counts per µC of beam charge against the arm angle θ' });
  const legend = h('div', { class: 'rf-legend' });
  const el = h('div', { class: 'rf-plot' }, canvas, legend);

  function draw(measurements, { logY, colors }) {
    const { ctx, W, H } = prepCanvas(canvas, colors.background, { fallback: [480, 300] });
    const font = fontOf(colors);
    const x0 = M.l; const x1 = W - M.r; const y0 = H - M.b; const y1 = M.t;
    const X = (th) => x0 + (th / 180) * (x1 - x0);
    const keys = [];
    const pts = measurements.filter((m) => !logY || m.counts > 0).map((m) => {
      const { key, name } = setupOf(m);
      if (!keys.some((k) => k.key === key)) keys.push({ key, name });
      return { m, key, y: m.counts / m.charge, e: Math.sqrt(m.counts) / m.charge };
    });
    const colorOf = (key) => colors.series[keys.findIndex((k) => k.key === key) % colors.series.length];

    // Y scale
    let Y; let ticks;
    if (pts.length) {
      const hi = Math.max(...pts.map((p) => p.y + p.e));
      if (logY) {
        const lo = Math.min(...pts.map((p) => Math.max(p.y - p.e, p.y * 0.3)));
        const a = Math.floor(Math.log10(lo)); const c = Math.max(a + 1, Math.ceil(Math.log10(hi)));
        Y = (v) => y0 - ((Math.log10(Math.max(v, 10 ** a)) - a) / (c - a)) * (y0 - y1);
        ticks = Array.from({ length: c - a + 1 }, (_, i) => 10 ** (a + i));
      } else {
        ticks = linearTicks(hi * 1.05);
        const top = ticks[ticks.length - 1];
        Y = (v) => y0 - (v / top) * (y0 - y1);
      }
    }

    // Grid, axes and labels
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    for (let th = 0; th <= 180; th += 30) {
      ctx.beginPath(); ctx.moveTo(X(th), y1); ctx.lineTo(X(th), y0); ctx.stroke();
      label(ctx, `${th}°`, X(th), y0 + 12, { color: colors.text, font, W });
    }
    for (const v of ticks ?? []) {
      ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke();
      label(ctx, logY ? powerOfTen(v) : plainNumber(v), x0 - 6, Y(v), { color: colors.text, font, align: 'right', W });
    }
    ctx.strokeStyle = colors.axis;
    ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);
    label(ctx, 'arm angle θ (lab)', (x0 + x1) / 2, H - 10, { color: colors.text, font, W });
    ctx.save();
    ctx.translate(14, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    label(ctx, 'counts / µC', 0, 0, { color: colors.text, font });
    ctx.restore();

    if (!pts.length) {
      label(ctx, 'No Measurements yet', (x0 + x1) / 2, (y0 + y1) / 2, { color: colors.text, font, W });
    }
    for (const p of pts) {
      const x = X(p.m.angle); const c = colorOf(p.key);
      const ya = Y(Math.max(p.y - p.e, 1e-300)); const yb = Y(p.y + p.e);
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, ya); ctx.lineTo(x, yb);
      ctx.moveTo(x - 3, ya); ctx.lineTo(x + 3, ya);
      ctx.moveTo(x - 3, yb); ctx.lineTo(x + 3, yb);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, Y(p.y), 4, 0, 2 * Math.PI);
      ctx.fillStyle = p.m.rateHigh ? colors.background : c;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const swatch = (style) => h('i', { class: 'rf-swatch', style });
    legend.replaceChildren(...keys.map((k) => h('span', {}, swatch(`background:${colorOf(k.key)}`), k.name)),
      ...(pts.some((p) => p.m.rateHigh) ? [h('span', {}, swatch(`border:1.5px solid ${colors.text}`), 'rate high')] : []));
  }

  return { el, canvas, draw };
}
