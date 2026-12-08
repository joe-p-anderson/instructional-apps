// Diodes Tool: canvas drawing shared by the Modes' Displays and their Display plumbing. Drawn in
// CSS px on a canvas scaled for the device pixel ratio, so text is the plot-theme font size (13 px).
//
//   prepCanvas(cv, colors) -> { ctx, W, H, laidOut }  sizes the canvas to its box and clears it
//   prepOverlay(cv) -> ctx                     the same for a transparent overlay canvas
//   plotFrame(ctx, rect, xr, yr, { colors, xTitle, yTitle, xStep }) -> frame   grid, ticks, zero axes and
//       titles for fixed ranges xr, yr (xStep: a fixed x tick spacing, e.g. 90 for θ in degrees); frame = { X(v), Y(v), ix(px), iy(px), rect: { L, R, T, B } }
//   polyline(ctx, frame, pts, color, { width, dashed })   [{ x, y }] in plot units, clipped to the plot
//   dot(ctx, at, color, r)                     a filled marker at a canvas point, ringed in the background
//   centredText(ctx, text, at, colors)         a line of plot-font text centred on a canvas point
//   screenMapper(cv, frames, key) -> toScreen(x, y)   the Display contract's toScreen: the client
//       position of plot point (x, y) on cv, or null until frames[key] is laid out at its size
//   snapshotOf(cv, draw) -> async () => PNG data URL   redraws, then captures cv
//   redrawOnResize(root, draw) -> disconnect()         redraws whenever root changes size
//   paintSwatches(root, colors)               colours each .dd-swatch[data-color=key] with colors[key]

const PAD = { l: 58, r: 14, t: 12, b: 44 };

function niceStep(span, ticks = 5) {
  const raw = span / Math.max(1, ticks);
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 + 1e-9 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

const tickText = (v, step) => {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return (Math.abs(v) < step * 1e-6 ? 0 : v).toFixed(d).replace('-', '−');
};

const fontOf = (colors) => `${colors.font.size}px ${colors.font.family}`;

export function prepCanvas(cv, colors) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const W = r.width || 480; const H = r.height || 360; // a fallback size while hidden, for snapshots
  const w = Math.round(W * dpr); const hgt = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, W, H);
  return { ctx, W, H, laidOut: r.width > 0 };
}

/** Sizes an overlay canvas to its box and clears it to transparent, for drawing in CSS px. */
export function prepOverlay(cv) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const w = Math.round((r.width || 480) * dpr); const hgt = Math.round((r.height || 360) * dpr);
  if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function plotFrame(ctx, rect, [x0, x1], [y0, y1], { colors, xTitle, yTitle, xStep }) {
  const L = rect.x + PAD.l; const R = rect.x + rect.w - PAD.r;
  const T = rect.y + PAD.t; const B = rect.y + rect.h - PAD.b;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (R - L);
  const Y = (v) => B - ((v - y0) / (y1 - y0)) * (B - T);
  const ix = (px) => x0 + ((px - L) / (R - L)) * (x1 - x0);
  const iy = (py) => y0 + ((B - py) / (B - T)) * (y1 - y0);

  const xs = xStep ?? niceStep(x1 - x0, Math.max(2, (R - L) / 70));
  const ys = niceStep(y1 - y0, Math.max(2, (B - T) / 40));
  ctx.lineWidth = 1;
  ctx.font = fontOf(colors);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let v = Math.ceil(x0 / xs) * xs; v <= x1 + xs * 1e-9; v += xs) {
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(X(v), T); ctx.lineTo(X(v), B); ctx.stroke();
    ctx.fillText(tickText(v, xs), X(v), B + 5);
  }
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let v = Math.ceil(y0 / ys) * ys; v <= y1 + ys * 1e-9; v += ys) {
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(R, Y(v)); ctx.stroke();
    ctx.fillText(tickText(v, ys), L - 5, Y(v));
  }
  ctx.strokeStyle = colors.axis;
  if (x0 < 0 && x1 > 0) { ctx.beginPath(); ctx.moveTo(X(0), T); ctx.lineTo(X(0), B); ctx.stroke(); }
  if (y0 < 0 && y1 > 0) { ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(R, Y(0)); ctx.stroke(); }
  ctx.strokeRect(L, T, R - L, B - T);

  ctx.fillStyle = colors.text;
  if (xTitle) { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(xTitle, (L + R) / 2, B + PAD.b - 2); }
  if (yTitle) {
    ctx.save();
    ctx.translate(L - PAD.l + 2, (T + B) / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(yTitle, 0, 0);
    ctx.restore();
  }
  return { X, Y, ix, iy, rect: { L, R, T, B } };
}

export function polyline(ctx, frame, pts, color, { width = 2.5, dashed = false } = {}) {
  const { L, R, T, B } = frame.rect;
  ctx.save();
  ctx.beginPath(); ctx.rect(L, T, R - L, B - T); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([7, 5]);
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(frame.X(p.x), frame.Y(p.y)) : ctx.lineTo(frame.X(p.x), frame.Y(p.y))));
  ctx.stroke();
  ctx.restore();
}

export function dot(ctx, at, color, r = 6, ring = null) {
  ctx.save();
  if (ring) { ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(at.x, at.y, r + 2, 0, 2 * Math.PI); ctx.fill(); }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
}

export function centredText(ctx, text, at, colors) {
  ctx.save();
  ctx.font = fontOf(colors);
  ctx.fillStyle = colors.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, at.x, at.y);
  ctx.restore();
}

export const screenMapper = (cv, frames, key) => (x, y) => {
  const f = frames[key];
  if (!f) return null;
  const r = cv.getBoundingClientRect();
  if (Math.abs(r.width - cv.width / (globalThis.devicePixelRatio || 1)) > 1) return null;
  return { x: r.left + f.X(x), y: r.top + f.Y(y) };
};

export const snapshotOf = (cv, draw) => async () => { draw(); return cv.toDataURL('image/png'); };

export function redrawOnResize(root, draw) {
  const observer = new ResizeObserver(() => draw());
  observer.observe(root);
  return () => observer.disconnect();
}

export function paintSwatches(root, colors) {
  for (const el of root.querySelectorAll('.dd-swatch')) {
    if (el.classList.contains('dd-dashed')) el.style.borderTopColor = colors[el.dataset.color];
    else el.style.background = colors[el.dataset.color];
  }
}
