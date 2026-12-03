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
//   lineHeightOf(colors) -> px                              that font's line height
//   textOf(colors) -> { colors, font, lineH }               the three together, as plotFrame, legend,
//       drawFizeauSchematic and drawMMSlab take them
//   readsAsNumber(v) -> boolean                             v is a number or numeric text (not null or
//       ''), as a Setup or saved value must be to be taken
//   clamp(v, lo, hi); tidy(v) rounds off float dust (12 significant digits); wrap(x, period)
//       -> x brought into [0, period) (an angle in degrees, a mark index)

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
export const lineHeightOf = (colors) => Math.max(13, colors.font.size) * 1.3;
export const textOf = (colors) => ({ colors, font: fontOf(colors), lineH: lineHeightOf(colors) });

export const readsAsNumber = (v) => v !== null && v !== '' && Number.isFinite(Number(v));

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const tidy = (v) => Number(v.toPrecision(12));
export const wrap = (x, period) => ((x % period) + period) % period;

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
