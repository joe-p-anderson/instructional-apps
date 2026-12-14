// Particle Accelerators Tool: drawing helpers the Displays share (DOM). The canvas plumbing
// (prepCanvas, label, fontOf, redrawOnResize, canvasSnapshot) is framework v1's canvas.js.
//
//   niceStep(span, n) -> the least of 1, 2, 2.5, 5 × 10ᵏ at least span/n (within 0.1 %)
//   roundStep(span, n) -> 1, 2, 5 or 10 × 10ᵏ nearest span/n (the Cyclotron's axes)
//   niceTicks(lo, hi, n) -> { ticks, step }   the multiples of niceStep(hi − lo, n) in [lo, hi]
//   textPng(lines, colors) -> PNG data URL of text lines (a readout strip's snapshot), at one px
//       over the plot theme's font size
//   readoutLines(el, selector) -> the text of each element under el matching selector (default:
//       the metrics, notes and badges), skipping hidden ones: the lines for textPng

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
