// Particle Accelerators Tool: canvas plumbing the Displays share (DOM).
//
//   prepCanvas(cv, background) -> { ctx, W, H }   sizes cv to its box at the device pixel ratio,
//       clears it to `background`, and returns a context in CSS px; a hidden canvas draws at a
//       fallback size so a snapshot still has a picture
//   label(ctx, text, x, y, { color, font, align, baseline, W, pad })   fillText kept inside
//       [pad, W − pad] horizontally
//   fontOf(colors), lineHeightOf(colors)    the plot font (≥ 13 px) and its line height
//   niceStep(span, n) -> the least of 1, 2, 2.5, 5 × 10ᵏ at least span/n (within 0.1 %)
//   roundStep(span, n) -> 1, 2, 5 or 10 × 10ᵏ nearest span/n (the Cyclotron's axes)
//   niceTicks(lo, hi, n) -> { ticks, step }   the multiples of niceStep(hi − lo, n) in [lo, hi]
//   redrawOnResize(root, draw) -> disconnect()
//   snapshotOf(cv, draw) -> async () => PNG data URL
//   textPng(lines, colors) -> PNG data URL of text lines (a readout strip's snapshot), at one px
//       over the plot theme's font size
//   readoutLines(el, selector) -> the text of each element under el matching selector (default:
//       the metrics, notes and badges), skipping hidden ones: the lines for textPng
//   toolStyles() -> the <link> to accelerators.css (every rule in it is scoped to .acc-tool)

import { h } from '../../framework/v1/ui-kit.js';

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
  return { ctx, W, H };
}

export const fontOf = (colors) => `${Math.max(13, colors.font.size)}px ${colors.font.family}`;
export const lineHeightOf = (colors) => Math.max(13, colors.font.size) * 1.3;

export function niceStep(span, n) {
  const raw = span / Math.max(1, n);
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999);
}

export function roundStep(span, n) {
  const raw = span / n; const p = 10 ** Math.floor(Math.log10(raw)); const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

export function niceTicks(lo, hi, n) {
  const step = niceStep(hi - lo || 1, n);
  const ticks = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) ticks.push(+v.toPrecision(10));
  return { ticks, step };
}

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

export function textPng(lines, colors) {
  const cv = document.createElement('canvas');
  const size = Math.max(13, colors.font.size) + 1;
  const font = `${size}px ${colors.font.family}`;
  const lineH = Math.round(size * 1.6);
  const measure = cv.getContext('2d');
  measure.font = font;
  cv.width = Math.max(420, Math.ceil(Math.max(0, ...lines.map((t) => measure.measureText(t).width))) + 20);
  cv.height = lineH * lines.length + 16;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = colors.background; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = colors.ink; ctx.font = font; ctx.textBaseline = 'top';
  lines.forEach((t, j) => ctx.fillText(t, 10, 8 + lineH * j));
  return cv.toDataURL('image/png');
}

const READOUT_PARTS = '.fw-metric, .acc-note, .acc-ftl-badge, .acc-stopped-badge';
export function readoutLines(el, selector = READOUT_PARTS) {
  return [...el.querySelectorAll(selector)]
    .filter((node) => !node.closest('[hidden]') && !node.parentElement.closest(selector))
    .map((node) => node.textContent.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./accelerators.css', import.meta.url).href });
