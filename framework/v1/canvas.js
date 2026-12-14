// Framework v1: canvas plumbing for a Tool's Displays, and their snapshots (DOM). A Tool's own
// drawing (its plot frames, ticks, text with subscripts) stays in the Tool.
//
//   prepCanvas(cv, background, { fallback = [480, 360] }) -> { ctx, W, H, laidOut }   sizes cv to
//       its box at the device pixel ratio, clears it, fills `background` and returns a context in
//       CSS px (W × H). A hidden canvas (a zero-size box) draws at `fallback` so a snapshot still
//       has a picture; laidOut says whether it had a box of its own.
//   redrawOnResize(el, draw) -> disconnect()   calls draw() whenever el changes size
//   fontOf(colors) -> CSS font string          the plot font (colors from plotTheme), never below
//       the 13 px Display text floor
//   lineHeightOf(colors) -> px                 that font's line height
//   label(ctx, text, x, y, { color, font, align, baseline, W, pad })   fillText kept inside
//       [pad, W − pad] horizontally, so a label near an edge slides in instead of clipping; align
//       'left' | 'center' | 'right' places it about x
//   canvasSnapshot(cv, draw) -> async () => PNG data URL   redraws, then captures cv: a
//       Display's snapshot()
//   svgSnapshot(svg, draw, background) -> async () => PNG data URL   the same for an SVG drawn
//       with literal colours (no CSS variables), rendered through an <img> at twice its size

const TEXT_FLOOR = 13; // px: no Display text is smaller

export function prepCanvas(cv, background, { fallback = [480, 360] } = {}) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const W = r.width || fallback[0]; const H = r.height || fallback[1];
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

export function redrawOnResize(el, draw) {
  const observer = new ResizeObserver(() => draw());
  observer.observe(el);
  return () => observer.disconnect();
}

export const fontOf = (colors) => `${Math.max(TEXT_FLOOR, colors.font.size)}px ${colors.font.family}`;
export const lineHeightOf = (colors) => Math.max(TEXT_FLOOR, colors.font.size) * 1.3;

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

export const canvasSnapshot = (cv, draw) => async () => { draw(); return cv.toDataURL('image/png'); };

export const svgSnapshot = (svg, draw, background) => async () => {
  draw();
  const r = svg.getBoundingClientRect();
  const W = Math.round(r.width) || 640; const H = Math.round(r.height) || 472;
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', W);
  copy.setAttribute('height', H);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = W * 2; cv.height = H * 2;
    const ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    return cv.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
};
