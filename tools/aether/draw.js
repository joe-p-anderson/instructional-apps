// Aether Tool: canvas plumbing the Displays share (DOM).
//
//   prepCanvas(cv, background) -> { ctx, W, H, laidOut }   sizes cv to its box at the device
//       pixel ratio, clears it to `background` and returns a context in CSS px (W × H); a hidden
//       canvas draws at a fallback size so a snapshot still has a picture
//   label(ctx, text, x, y, { color, font, align, baseline, W, pad })   fillText kept inside
//       [pad, W − pad] horizontally, so a label near an edge slides in instead of clipping
//   redrawOnResize(root, draw) -> disconnect()             redraws whenever root changes size
//   snapshotOf(cv, draw) -> async () => PNG data URL       redraws, then captures cv
//   fontOf(colors) -> CSS font string                       the plot font (≥ 13 px by token)

export function prepCanvas(cv, background) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const W = r.width || 480; const H = r.height || 360;
  const w = Math.round(W * dpr); const hgt = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  return { ctx, W, H, laidOut: r.width > 0 };
}

export const fontOf = (colors) => `${Math.max(13, colors.font.size)}px ${colors.font.family}`;

export function label(ctx, text, x, y, { color, font, align = 'center', baseline = 'middle', W = Infinity, pad = 4 } = {}) {
  ctx.save();
  if (font) ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = baseline;
  const w = ctx.measureText(text).width;
  let left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  left = Math.max(pad, Math.min(W - pad - w, left));
  ctx.textAlign = 'left';
  ctx.fillText(text, left, y);
  ctx.restore();
}

export function redrawOnResize(root, draw) {
  const observer = new ResizeObserver(() => draw());
  observer.observe(root);
  return () => observer.disconnect();
}

export const snapshotOf = (cv, draw) => async () => { draw(); return cv.toDataURL('image/png'); };
