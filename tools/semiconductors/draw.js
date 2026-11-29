// Semiconductors Tool: canvas drawing and Display plumbing shared by the Modes. Everything is
// drawn in CSS px on a canvas scaled for the device pixel ratio, so text sizes are what they say
// (the plot-theme font size, 13 px, and up).
//
//   prepCanvas(cv, colors) -> { ctx, W, H, laidOut }   sizes the canvas to its box and clears it
//   frame(rect, xr, yr) -> { X(v), Y(v), ix(px), iy(px), rect: { L, R, T, B } }
//       maps plot units ↔ canvas px inside rect { L, R, T, B } (canvas px)
//   energyAxis(ctx, f, colors, title)   the energy ticks and title down the left of frame f
//   text(ctx, s, at, colors, { color, align, baseline, size })   text at a canvas point
//   textWidth(ctx, s, colors, { size }) -> width                 what text() would draw, in px
//   subText(ctx, main, sub, at, colors, { color, size, subSize }) -> width   E_c-style symbols
//   line(ctx, a, b, color, { width, dashed })                    a line between canvas points
//   screenMapper(cv, get) -> toScreen(x, y)  the Display contract's toScreen for the frame get()
//       returns (null until the canvas is laid out at its size)
//   snapshotOf(cv, draw) -> async () => PNG data URL           redraws, then captures cv
//   redrawOnResize(root, draw) -> disconnect()                 redraws whenever root resizes
//   readsAsNumber(v) -> boolean   whether a Setup or saved value reads as a finite number (a
//       number or a numeric string; not null or '')

export const readsAsNumber = (v) => v !== null && v !== '' && Number.isFinite(Number(v));

export function prepCanvas(cv, colors) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const W = r.width || 640; const H = r.height || 400; // a fallback size while hidden, for snapshots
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

export function frame(rect, [x0, x1], [y0, y1]) {
  const { L, R, T, B } = rect;
  return {
    rect,
    X: (v) => L + ((v - x0) / (x1 - x0)) * (R - L),
    Y: (v) => B - ((v - y0) / (y1 - y0)) * (B - T),
    ix: (px) => x0 + ((px - L) / (R - L)) * (x1 - x0),
    iy: (py) => y0 + ((B - py) / (B - T)) * (y1 - y0),
    xr: [x0, x1],
    yr: [y0, y1],
  };
}

const fontOf = (colors, size = colors.font.size) => `${Math.max(13, size)}px ${colors.font.family}`;

export function text(ctx, s, at, colors, { color = colors.text, align = 'center', baseline = 'middle', size } = {}) {
  ctx.font = fontOf(colors, size);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, at.x, at.y);
}

// The width text(ctx, s, …, { size }) would draw.
export function textWidth(ctx, s, colors, { size } = {}) {
  ctx.font = fontOf(colors, size);
  return ctx.measureText(s).width;
}

// A symbol with a subscript, such as E_c: main at `size`, sub at `subSize` (both ≥ 13 px), drawn
// left-aligned from `at` on the middle baseline. Returns the width drawn.
export function subText(ctx, main, sub, at, colors, { color = colors.text, size = 16, subSize = 13 } = {}) {
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontOf(colors, size);
  ctx.fillText(main, at.x, at.y);
  const w = ctx.measureText(main).width;
  ctx.font = fontOf(colors, subSize);
  ctx.fillText(sub, at.x + w + 1, at.y + size * 0.3);
  return w + 1 + ctx.measureText(sub).width;
}

export function line(ctx, a, b, color, { width = 1, dashed = false } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.restore();
}

export function energyAxis(ctx, f, colors, title, step = 2) {
  const { L, T, B } = f.rect;
  const [y0, y1] = f.yr;
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) {
    line(ctx, { x: L - 4, y: f.Y(v) }, { x: L, y: f.Y(v) }, colors.axis);
    text(ctx, String(v).replace('-', '−'), { x: L - 7, y: f.Y(v) }, colors, { align: 'right' });
  }
  line(ctx, { x: L, y: T }, { x: L, y: B }, colors.axis);
  ctx.save();
  ctx.translate(14, (T + B) / 2); ctx.rotate(-Math.PI / 2);
  text(ctx, title, { x: 0, y: 0 }, colors);
  ctx.restore();
}

export const screenMapper = (cv, get) => (x, y) => {
  const f = get();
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
