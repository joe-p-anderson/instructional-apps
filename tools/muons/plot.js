// Muon Time Dilation Tool: the canvas plots of the Detector setup Mode (range in iron, v/c and γ,
// each against E/m_μc², after the paper's Figs. 7 and 8). Drawing only: the Mode owns the canvas.
//
//   drawPlot(ctx, W, H, spec, text)
//     spec: { x, y, top?, curve(E) -> y, hlines?: [{ y, label, color, dash }], band?: { lo, hi },
//             bandColor }
//       x, y: { min, max, step, minor, title, format? }; top: a second x axis { title, ticks:
//       [{ x, label }] } (the energy in joules); band: the Energy band, shaded as a strip on the
//       energy axis and faintly up the plot.
//     text: { colors, font, lineH } (colors from plotTheme)

import { label } from './draw.js';

const ticksOf = (min, max, step) => {
  const out = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + 1e-9; k += 1) out.push(Number((k * step).toPrecision(10)));
  return out;
};

export function drawPlot(ctx, W, H, spec, { colors, font, lineH }) {
  const { x, y, top } = spec;
  ctx.font = font;
  const fmtX = x.format ?? String;
  const fmtY = y.format ?? String;
  const yTicks = ticksOf(y.min, y.max, y.step);
  const yLabelW = Math.max(...yTicks.map((t) => ctx.measureText(fmtY(t)).width));
  const left = Math.round(lineH * 1.4 + yLabelW + 10);
  const right = W - 14;
  const plotTop = top ? Math.round(lineH * 2.6) : 12;
  const bottom = H - Math.round(lineH * 2.5);
  const X = (v) => left + ((v - x.min) / (x.max - x.min)) * (right - left);
  const Y = (v) => bottom - ((v - y.min) / (y.max - y.min)) * (bottom - plotTop);
  const seg = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  const clip = (fn) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(left, plotTop, right - left, bottom - plotTop); ctx.clip();
    try { fn(); } finally { ctx.restore(); }
  };

  // Grid: minor lines faint, major lines stronger.
  ctx.save();
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 0.5;
  for (const t of ticksOf(x.min, x.max, x.minor)) seg(X(t), plotTop, X(t), bottom);
  for (const t of ticksOf(y.min, y.max, y.minor)) seg(left, Y(t), right, Y(t));
  ctx.lineWidth = 1.2;
  for (const t of ticksOf(x.min, x.max, x.step)) seg(X(t), plotTop, X(t), bottom);
  for (const t of yTicks) seg(left, Y(t), right, Y(t));
  ctx.restore();

  // The Energy band: faint up the plot, solid on the energy axis.
  if (spec.band) {
    const x0 = X(Math.max(x.min, spec.band.lo));
    const x1 = Math.max(x0 + 2, X(Math.min(x.max, spec.band.hi)));
    ctx.save();
    ctx.fillStyle = spec.bandColor;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(x0, plotTop, x1 - x0, bottom - plotTop);
    ctx.globalAlpha = 1;
    ctx.fillRect(x0, bottom - 8, x1 - x0, 8);
    ctx.restore();
  }

  // The curve.
  clip(() => {
    ctx.strokeStyle = colors.traces[0];
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 600; i += 1) {
      const xv = x.min + ((x.max - x.min) * i) / 600;
      const yv = spec.curve(xv);
      if (!Number.isFinite(yv)) { pen = false; continue; }
      if (pen) ctx.lineTo(X(xv), Y(yv)); else ctx.moveTo(X(xv), Y(yv));
      pen = true;
    }
    ctx.stroke();
  });

  // Horizontal lines (the iron and the iron plus the plastic), labelled at the right.
  for (const hl of spec.hlines ?? []) {
    if (hl.y < y.min || hl.y > y.max) continue;
    clip(() => {
      ctx.strokeStyle = hl.color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(hl.dash ?? []);
      seg(left, Y(hl.y), right, Y(hl.y));
    });
    label(ctx, hl.label, right - 6, Y(hl.y) + (hl.below ? 4 : -4),
      { color: hl.color, font, align: 'right', baseline: hl.below ? 'top' : 'bottom', W });
  }

  // Axes, ticks and titles.
  ctx.save();
  ctx.strokeStyle = colors.axis;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(left, plotTop, right - left, bottom - plotTop);
  ctx.restore();
  const text = { color: colors.text, font, W };
  for (const t of ticksOf(x.min, x.max, x.step)) label(ctx, fmtX(t), X(t), bottom + 4, { ...text, baseline: 'top' });
  for (const t of yTicks) label(ctx, fmtY(t), left - 6, Y(t), { ...text, align: 'right' });
  label(ctx, x.title, (left + right) / 2, H - 4, { ...text, baseline: 'bottom' });
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.translate(4, (plotTop + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(y.title, 0, 0);
  ctx.restore();

  if (top) {
    ctx.save();
    ctx.strokeStyle = colors.axis;
    for (const t of top.ticks) seg(X(t.x), plotTop, X(t.x), plotTop - 5);
    ctx.restore();
    for (const t of top.ticks) label(ctx, t.label, X(t.x), plotTop - 7, { ...text, baseline: 'bottom' });
    label(ctx, top.title, (left + right) / 2, 2, { ...text, baseline: 'top' });
  }
}
