// Aether Tool: the canvas plot the experiment Modes share (Fizeau's ΔN_rev against v now; the
// Michelson–Morley reading against θ later). Drawing only: the Mode owns the canvas and the data.
//
//   MODEL_STYLE[id] -> { color, dash }   each Model's line style, the same in every plot
//   plotFrame(ctx, W, H, { x, y, colors, font, lineH }) -> frame
//       draws the grid, ticks and axis titles; x and y are { min, max, step, title, format? }.
//       frame: { X(v), Y(v) (data → canvas px), left, right, top, bottom, clip(fn) }; clip runs
//       fn() with drawing clipped to the plot box.
//   strokeSeries(ctx, frame, points, { color, width, dash, alpha })   a polyline through data
//       points [[x, y], ...], clipped to the box
//   dots(ctx, frame, points, { color, r })   filled markers at data points, clipped
//   legend(ctx, frame, entries, { colors, font, lineH, corner })   a boxed key in the plot's
//       top-left (corner 'tl') or top-right ('tr') corner; entries [{ label, color, dash }]

import { label } from './draw.js';

export const MODEL_STYLE = Object.freeze({
  stationary: Object.freeze({ color: '#6b7280', dash: [] }),
  total: Object.freeze({ color: '#d97706', dash: [] }),
  fresnel: Object.freeze({ color: '#1d4ed8', dash: [] }),
  lorentz: Object.freeze({ color: '#15803d', dash: [7, 6] }),
});

const ticksOf = ({ min, max, step }) => {
  const out = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + 1e-9; k += 1) out.push(Number((k * step).toPrecision(10)));
  return out;
};

const minus = (t) => t.replace('-', '−');

export function plotFrame(ctx, W, H, { x, y, colors, font, lineH = 17 }) {
  ctx.font = font;
  const fmtX = x.format ?? ((v) => minus(String(v)));
  const fmtY = y.format ?? ((v) => minus(String(v)));
  const yTicks = ticksOf(y);
  const yLabelW = Math.max(...yTicks.map((t) => ctx.measureText(fmtY(t)).width));
  const left = Math.round(lineH * 1.4 + yLabelW + 8);
  const right = W - 12;
  const top = 10;
  const bottom = H - Math.round(lineH * 2.4);
  const X = (v) => left + ((v - x.min) / (x.max - x.min)) * (right - left);
  const Y = (v) => bottom - ((v - y.min) / (y.max - y.min)) * (bottom - top);
  const seg = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = colors.grid;
  for (const t of ticksOf(x)) seg(X(t), top, X(t), bottom);
  for (const t of yTicks) seg(left, Y(t), right, Y(t));
  ctx.strokeStyle = colors.axis;
  ctx.lineWidth = 1.25;
  seg(left, bottom, right, bottom);
  seg(left, top, left, bottom);
  ctx.restore();

  const text = { color: colors.text, font, W };
  for (const t of ticksOf(x)) label(ctx, fmtX(t), X(t), bottom + 4, { ...text, baseline: 'top' });
  for (const t of yTicks) label(ctx, fmtY(t), left - 6, Y(t), { ...text, align: 'right' });
  label(ctx, x.title, (left + right) / 2, H - 4, { ...text, baseline: 'bottom' });
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.translate(4, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(y.title, 0, 0);
  ctx.restore();

  const clip = (fn) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    try { fn(); } finally { ctx.restore(); }
  };
  return { X, Y, left, right, top, bottom, clip };
}

export function strokeSeries(ctx, frame, points, { color, width = 2.25, dash = [], alpha = 1 } = {}) {
  frame.clip(() => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.setLineDash(dash);
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(frame.X(px), frame.Y(py)) : ctx.moveTo(frame.X(px), frame.Y(py))));
    ctx.stroke();
  });
}

export function dots(ctx, frame, points, { color, r = 4 } = {}) {
  frame.clip(() => {
    ctx.fillStyle = color;
    for (const [px, py] of points) {
      ctx.beginPath(); ctx.arc(frame.X(px), frame.Y(py), r, 0, 2 * Math.PI); ctx.fill();
    }
  });
}

export function legend(ctx, frame, entries, { colors, font, lineH = 17, corner = 'tl' }) {
  if (!entries.length) return;
  ctx.save();
  ctx.font = font;
  const swatch = 22;
  const w = swatch + 14 + Math.max(...entries.map((e) => ctx.measureText(e.label).width));
  const h = entries.length * lineH + 8;
  const x0 = corner === 'tr' ? frame.right - w - 6 : frame.left + 6;
  const y0 = frame.top + 6;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = colors.background;
  ctx.fillRect(x0, y0, w, h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  entries.forEach((e, i) => {
    const y = y0 + 4 + lineH * (i + 0.5);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(e.dash ?? []);
    ctx.beginPath(); ctx.moveTo(x0 + 6, y); ctx.lineTo(x0 + 6 + swatch, y); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, e.label, x0 + swatch + 10, y, { color: colors.text, font, align: 'left' });
  });
  ctx.restore();
}
