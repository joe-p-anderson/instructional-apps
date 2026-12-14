// Rutherford Scattering Tool: drawing plumbing the Displays share (DOM).
//
//   prepCanvas(cv, background) -> { ctx, W, H }   sizes cv to its box at the device pixel ratio,
//       clears it to `background`, and returns a context in CSS px; a hidden canvas draws at a
//       fallback size so a snapshot still has a picture
//   label(ctx, text, x, y, { color, font, align, baseline, W, pad })   fillText kept inside
//       [pad, W − pad] horizontally
//   fontOf(colors)                     the plot font (≥ 13 px, the Display text floor)
//   redrawOnResize(el, draw) -> disconnect()
//   canvasSnapshot(cv, draw) -> async () => PNG data URL
//   svgSnapshot(svg, draw, background) -> async () => PNG data URL of an SVG drawn with literal
//       colours (no CSS variables), rendered through an <img>
//   toolStyles() -> the <link> to rutherford.css (every rule in it is scoped to .rf-tool)

import { h } from '../../framework/v1/ui-kit.js';

export function prepCanvas(cv, background) {
  const r = cv.getBoundingClientRect();
  const dpr = globalThis.devicePixelRatio || 1;
  const W = r.width || 480; const H = r.height || 300;
  const w = Math.round(W * dpr); const hgt = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  return { ctx, W, H };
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

export function redrawOnResize(el, draw) {
  const observer = new ResizeObserver(() => draw());
  observer.observe(el);
  return () => observer.disconnect();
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

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./rutherford.css', import.meta.url).href });
