// Particle Accelerators Tool, Linac Mode: the Displays, drawn from the engine's linac and run
// (DOM; no physics of their own beyond reading the engine's helpers).
//
//   linacColors(root) -> the plot theme plus the Linac's fixed colours (K, φ, + / − tubes, odd /
//       even gaps, forward / backward force)
//   drawTubes(cv, view)        the drift tubes to scale: tints, gaps, force arrows, arrival marks,
//                              the particle, a caption on the last arrival, a legend and scale bar
//   drawK(cv, view) -> n       K vs gap with the dashed design line; n is the gap points drawn
//   drawPhi(cv, view) -> n     φ vs gap, −180° … 180°, crest at 90°
//   drawGapVoltage(cv, view)   V_gap over one RF period for odd and even gaps, the arrivals and
//                              the sweeping cursor
//   renderTable(host, view, { page, onPage, onShow }) -> page   the paged tube table (DOM)
//   drawTable(cv, view)        the tube table on a canvas, for the Display's snapshot
//   formatSI(x, unit), formatLength(m), formatDegrees(deg)
//
// view: { colors, linac, run, at (linacAt now, or null with no particle), t, inject, zoom,
//   still (hide what flips every half period: reduced motion while playing), flash ({ n, k } or
//   null), particle, relativity, tableShown, tableLocked, tableSpeed ('mps' | 'beta') }.
// Every Display draws a prompt until the linac is built. The gap axes run 1 … N from Build.

import { themeVars } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { PARTICLES, gapVoltage, rfPhase } from '../engine.js';
import { fontOf, label, lineHeightOf, prepCanvas } from '../draw.js';

const FIXED = { plus: '#E2B3A6', minus: '#AFC2D6', odd: '#0E7C86', even: '#7A3E9D' };

export function linacColors(root) {
  const theme = plotTheme(root);
  const { green, red, orange } = themeVars(root, { green: '--fw-green', red: '--fw-red', orange: '--fw-orange' });
  return { ...theme, ...FIXED, K: theme.traces[0], phi: theme.traces[2], push: green, brake: red, offCrest: orange };
}

const gapColor = (colors, n) => (n % 2 ? colors.odd : colors.even);

// ── Formats ──

const PREFIXES = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
const minus = (s) => String(s).replace('-', '−');

export function formatSI(x, unit) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return `0 ${unit}`;
  const [scale, prefix] = PREFIXES.find(([s]) => Math.abs(x) >= s * 0.9995) ?? PREFIXES.at(-1);
  return `${minus((x / scale).toPrecision(3))} ${prefix}${unit}`;
}

export function formatLength(m) {
  if (!Number.isFinite(m)) return '—';
  if (m >= 1) return `${+m.toPrecision(3)} m`;
  if (m >= 0.01) return `${+(m * 100).toPrecision(3)} cm`;
  return `${+(m * 1000).toPrecision(3)} mm`;
}

export const formatDegrees = (deg) => `${minus(Math.round(deg))}°`;

// ── Shared drawing pieces ──

/** The prompt every Display shows until the linac is built. */
function unbuilt(ctx, W, H, colors) {
  label(ctx, 'Set the design, then press Build.', W / 2, H / 2, { color: colors.text, font: fontOf(colors), W });
}

function niceStep(span, n) {
  const raw = span / Math.max(1, n);
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999);
}

function ticks(lo, hi, n) {
  const step = niceStep(hi - lo, n);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push(+v.toPrecision(10));
  return out;
}

/** Gap ticks on first … N (first 0 or 1), whole numbers only, with N itself when there's room. */
function gapTicks(N, width, first = 1) {
  const step = Math.max(1, Math.ceil(niceStep(N - first || 1, Math.max(2, Math.floor(width / 48)))));
  const out = [first];
  for (let n = step; n <= N; n += step) if (n - first >= step / 2) out.push(n);
  if (out.at(-1) !== N && N - out.at(-1) >= step / 2) out.push(N);
  return out;
}

/** A plot frame: grid, ticks and axis titles. Returns the data → pixel maps. */
function axes(ctx, W, H, colors, { x, y, xLabel, yLabel, xTick = String, yTick = (v) => minus(+v.toPrecision(4)), m }) {
  const font = fontOf(colors);
  const X = (v) => m.l + ((v - x.lo) / (x.hi - x.lo)) * (W - m.l - m.r);
  const Y = (v) => m.t + ((y.hi - v) / (y.hi - y.lo)) * (H - m.t - m.b);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = colors.grid;
  for (const v of x.ticks) { ctx.beginPath(); ctx.moveTo(X(v), m.t); ctx.lineTo(X(v), H - m.b); ctx.stroke(); }
  for (const v of y.ticks) { ctx.beginPath(); ctx.moveTo(m.l, Y(v)); ctx.lineTo(W - m.r, Y(v)); ctx.stroke(); }
  ctx.strokeStyle = colors.axis;
  ctx.strokeRect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
  ctx.restore();
  const lineH = lineHeightOf(colors);
  for (const v of x.ticks) label(ctx, xTick(v), X(v), H - m.b + lineH * 0.6, { color: colors.text, font, W });
  for (const v of y.ticks) label(ctx, yTick(v), m.l - 5, Y(v), { color: colors.text, font, align: 'right', W });
  if (xLabel) label(ctx, xLabel, (m.l + W - m.r) / 2, H - lineH * 0.55, { color: colors.text, font, W });
  if (yLabel) {
    ctx.save();
    ctx.translate(lineH * 0.6, (m.t + H - m.b) / 2);
    ctx.rotate(-Math.PI / 2);
    label(ctx, yLabel, 0, 0, { color: colors.text, font });
    ctx.restore();
  }
  return { X, Y };
}

function dot(ctx, x, y, r, fill, stroke = null, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function arrow(ctx, x0, x1, y, color, width = 2.5) {
  const dir = Math.sign(x1 - x0) || 1;
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1 - dir * 5, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 - dir * 7, y - 4.5); ctx.lineTo(x1 - dir * 7, y + 4.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function cross(ctx, x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
  ctx.restore();
}

/** The first text that fits in `width`, or the last one. */
function fitting(ctx, font, texts, width) {
  ctx.save();
  ctx.font = font;
  const t = texts.find((s) => ctx.measureText(s).width <= width) ?? texts.at(-1);
  ctx.restore();
  return t;
}

/** How an arrival went: on crest, off crest (still accelerated) or decelerated. */
export function arrivalKind(g) {
  if (g.dK < 0) return 'decelerated';
  return Math.abs(g.phi - 90) < 5 ? 'on crest' : 'off crest';
}

const arrivalColor = (colors, g) => ({ 'on crest': colors.push, 'off crest': colors.offCrest, decelerated: colors.brake })[arrivalKind(g)];

// ── Drift tubes ──

export function drawTubes(cv, view) {
  const { colors, linac, run, at } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  if (!linac) { unbuilt(ctx, W, H, colors); return; }
  const font = fontOf(colors);
  const lineH = lineHeightOf(colors);
  const sym = PARTICLES[view.particle].symbol;
  const q = Math.sign(PARTICLES[view.particle].charge);

  const left = 58; const right = 46;
  const capY = lineH * 0.6 + 2;
  const legendY = H - lineH * 0.6 - 2;
  const top = capY + lineH * 0.6 + lineH + 18; // caption, tube numbers, force arrows
  const bottom = legendY - lineH * 0.6 - 18; // arrival marks
  const th = Math.max(14, Math.min(46, bottom - top));
  const axisY = (top + bottom) / 2;

  const world = linac.totalLength + linac.exitLength;
  const scale = ((W - left - right) / linac.totalLength) * view.zoom;
  const span = (W - left - right) / scale;
  const viewL = view.zoom === 1 || !at ? 0 : Math.min(Math.max(at.x - span / 2, 0), Math.max(0, world - span));
  const sx = (x) => left + (x - viewL) * scale;

  // Source (the electrostatic first stage) and the beam line.
  ctx.save();
  ctx.fillStyle = colors.grid; ctx.strokeStyle = colors.axis;
  ctx.fillRect(4, axisY - th / 2, left - 20, th); ctx.strokeRect(4, axisY - th / 2, left - 20, th);
  ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(left - 16, axisY); ctx.lineTo(W - 6, axisY); ctx.stroke();
  ctx.restore();
  label(ctx, 'inj', 4 + (left - 20) / 2, axisY, { color: colors.text, font, W });

  const theta = rfPhase(run, view.t);
  const sinT = Math.sin((theta * Math.PI) / 180);
  ctx.save();
  ctx.beginPath(); ctx.rect(left - 6, 0, W - left - right + 12, H); ctx.clip();
  const gapPx = 8;
  for (const tube of linac.tubes) {
    const a = sx(tube.x0); const b = sx(tube.x1);
    if (b < left - 10 || a > W - right + 10) continue;
    const w = Math.max(1, b - a - gapPx);
    const U = (tube.n % 2 ? 1 : -1) * sinT; // the tube's potential, in units of V/2
    ctx.globalAlpha = view.still ? 1 : 0.35 + 0.65 * Math.abs(U);
    ctx.fillStyle = view.still ? colors.background : U > 0 ? colors.plus : colors.minus;
    ctx.fillRect(a + gapPx / 2, axisY - th / 2, w, th);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
    ctx.strokeRect(a + gapPx / 2, axisY - th / 2, w, th);
    if (!view.still && w >= 16) label(ctx, U > 0 ? '+' : '−', (a + b) / 2, axisY, { color: colors.ink, font: `bold ${font}` });
    const n = String(tube.n);
    ctx.font = font;
    if (w >= ctx.measureText(n).width + 6) label(ctx, n, (a + b) / 2, axisY - th / 2 - lineH * 0.55, { color: colors.text, font });
  }

  const crossed = at ? at.crossed : 0;
  for (const tube of linac.tubes) {
    const { n } = tube;
    const gx = sx(tube.x1);
    if (gx < left - 10 || gx > W - right + 10) continue;
    ctx.fillStyle = gapColor(colors, n);
    ctx.fillRect(gx - gapPx / 2 + 1, axisY - th / 2 - 3, gapPx - 2, th + 6);
    const Vg = gapVoltage(run, n, view.t) / (run.V || 1);
    const ay = axisY - th / 2 - lineH - 6;
    const wide = sx(tube.x1) - sx(tube.x0) > 30;
    if (!view.still && Math.abs(Vg) > 0.12) {
      if (!at) {
        // No particle: the field E in the gap, from the + tube to the − tube.
        const len = 4 + 10 * Math.abs(Vg);
        arrow(ctx, gx - Math.sign(Vg) * len, gx + Math.sign(Vg) * len, ay, colors.ink);
      } else if (wide || n === crossed || n === crossed + 1) {
        const f = q * Vg; // the force on the particle: forward when positive
        const len = 4 + 9 * Math.abs(f);
        arrow(ctx, gx - Math.sign(f) * len, gx + Math.sign(f) * len, ay, f > 0 ? colors.push : colors.brake);
      }
    }
    const g = run.gaps[n - 1];
    if (at && g && n <= crossed) {
      const my = axisY + th / 2 + 12;
      if (g.dK < 0) cross(ctx, gx, my, 5, colors.brake);
      else dot(ctx, gx, my, 5, arrivalColor(colors, g));
      if (view.flash && view.flash.n === n) {
        ctx.globalAlpha = view.flash.k;
        dot(ctx, gx, axisY, th / 2 + 4 + 8 * (1 - view.flash.k), null, g.dK < 0 ? colors.brake : colors.push, 3);
        ctx.globalAlpha = 1;
      }
    }
  }
  if (at) dot(ctx, sx(at.x), axisY, 6, at.fasterThanLight ? colors.brake : colors.ink, colors.background, 1.5);
  ctx.restore();
  label(ctx, 'out →', W - right + 4, axisY - th / 2 - lineH * 0.55, { color: colors.text, font, align: 'left', W });

  // Caption: the last arrival.
  const last = at && crossed ? run.gaps[crossed - 1] : null;
  let caption; let capColor = colors.text;
  if (!at) {
    const half = formatSI(1 / (2 * run.f), 's');
    caption = [`No particle injected: the tubes swap polarity every ${half}, and the field in every gap reverses with them`,
      `No particle: the tubes swap polarity every ${half}`, 'No particle: the RF alone'];
  } else if (last) {
    const kind = arrivalKind(last);
    const dK = `${last.dK >= 0 ? '+' : ''}${formatSI(last.dK, 'eV')}`;
    const stop = run.stoppedAt === last.n ? `; stopped at gap ${last.n}` : '';
    caption = [`Gap ${last.n} (${last.n % 2 ? 'odd' : 'even'}): arrived at φ = ${formatDegrees(last.phi)}, ${kind}, ΔK = ${dK}${stop}`,
      `Gap ${last.n}: φ = ${formatDegrees(last.phi)}, ${kind}, ΔK = ${dK}${stop}`, `Gap ${last.n}: φ = ${formatDegrees(last.phi)}, ${kind}`];
    if (kind === 'decelerated') capColor = colors.brake;
  } else {
    caption = [`Injected at ${formatSI(linac.Kinj, 'eV')}: press Play or Step ▶`, `Injected at ${formatSI(linac.Kinj, 'eV')}`];
  }
  label(ctx, fitting(ctx, font, caption, W - 12), 6, capY, { color: capColor, font, align: 'left', W });

  // Scale bar (right), then as much of the legend as fits (left).
  const target = 90 / scale;
  const nice = [1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]
    .find((v) => v >= target * 0.5) ?? 1e4;
  const bw = nice * scale;
  const x1 = W - 8;
  ctx.save();
  ctx.strokeStyle = colors.text; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1 - bw, legendY); ctx.lineTo(x1, legendY);
  ctx.moveTo(x1 - bw, legendY - 5); ctx.lineTo(x1 - bw, legendY + 5); ctx.moveTo(x1, legendY - 5); ctx.lineTo(x1, legendY + 5);
  ctx.stroke();
  ctx.font = font;
  const barText = formatLength(nice);
  const barLeft = x1 - bw - 6 - ctx.measureText(barText).width;
  ctx.restore();
  label(ctx, barText, x1 - bw - 6, legendY, { color: colors.text, font, align: 'right', W });

  const items = [
    [(x) => { ctx.fillStyle = colors.plus; ctx.fillRect(x, legendY - 6, 12, 12); ctx.fillStyle = colors.minus; ctx.fillRect(x + 14, legendY - 6, 12, 12); return 30; }, '+ / − tube'],
    [(x) => { ctx.fillStyle = colors.odd; ctx.fillRect(x, legendY - 8, 5, 16); ctx.fillStyle = colors.even; ctx.fillRect(x + 8, legendY - 8, 5, 16); return 17; }, 'odd / even gap'],
    at ? [(x) => { arrow(ctx, x, x + 20, legendY, colors.push); return 24; }, `force on ${sym}`]
      : [(x) => { arrow(ctx, x, x + 20, legendY, colors.ink); return 24; }, 'E in the gap'],
  ];
  let lx = 6;
  ctx.font = font;
  for (const [mark, text] of items) {
    const need = 34 + ctx.measureText(text).width;
    if (lx + need > barLeft - 8) break;
    const w = mark(lx);
    label(ctx, text, lx + w, legendY, { color: colors.text, font, align: 'left', W });
    ctx.font = font;
    lx += need + 12;
  }
}

// ── K vs gap ──

export function drawK(cv, view) {
  const { colors, linac, run, at } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  if (!linac) { unbuilt(ctx, W, H, colors); return 0; }
  const lineH = lineHeightOf(colors);
  const shown = run.gaps.slice(0, at ? at.crossed : 0);
  const top = Math.max(linac.designK.at(-1), ...run.gaps.map((g) => g.K));
  const [scale, prefix] = PREFIXES.find(([s]) => top >= s) ?? [1, ''];
  const yt = ticks(0, (top / scale) * 1.05, Math.max(2, Math.floor((H - 60) / 40)));
  const m = { l: 62, r: 14, t: 10, b: lineH * 2 + 8 };
  const { X, Y } = axes(ctx, W, H, colors, {
    x: { lo: 0, hi: linac.N, ticks: gapTicks(linac.N, W - m.l - m.r, 0) },
    y: { lo: 0, hi: yt.at(-1), ticks: yt },
    xLabel: 'gap n', yLabel: `K (${prefix}eV)`, m,
  });
  const font = fontOf(colors);
  // The design line, K_inj + n·qV₀: it stays put while the student detunes.
  ctx.save();
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(X(0), Y(linac.Kinj / scale));
  linac.designK.forEach((K, i) => ctx.lineTo(X(i + 1), Y(K / scale)));
  ctx.stroke();
  ctx.restore();
  label(ctx, 'design', X(linac.N) - 6, Y(linac.designK.at(-1) / scale) - lineH * 0.6, { color: colors.text, font, align: 'right', W });

  const pts = [[0, run.Kinj], ...shown.map((g) => [g.n, g.K])];
  ctx.save();
  ctx.strokeStyle = colors.K; ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([n, K], i) => (i ? ctx.lineTo(X(n), Y(K / scale)) : ctx.moveTo(X(n), Y(K / scale))));
  ctx.stroke();
  ctx.restore();
  for (const [n, K] of pts) dot(ctx, X(n), Y(K / scale), 3.5, colors.K);
  if (shown.length) { const [n, K] = pts.at(-1); dot(ctx, X(n), Y(K / scale), 6.5, null, colors.ink, 2); }
  return shown.length;
}

// ── φ vs gap ──

export function drawPhi(cv, view) {
  const { colors, linac, run, at } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  if (!linac) { unbuilt(ctx, W, H, colors); return 0; }
  const lineH = lineHeightOf(colors);
  const font = fontOf(colors);
  const shown = run.gaps.slice(0, at ? at.crossed : 0);
  const m = { l: 56, r: 14, t: 10, b: lineH * 2 + 8 };
  const pad = 0.5;
  const { X, Y } = axes(ctx, W, H, colors, {
    x: { lo: 1 - pad, hi: linac.N + pad, ticks: gapTicks(linac.N, W - m.l - m.r) },
    y: { lo: -180, hi: 180, ticks: [-180, -90, 0, 90, 180] },
    xLabel: 'gap n', yLabel: 'φ at arrival (°)', m,
  });
  // Below 0° the gap decelerates (sin φ < 0).
  ctx.save();
  ctx.globalAlpha = 0.1; ctx.fillStyle = colors.brake;
  ctx.fillRect(m.l, Y(0), W - m.l - m.r, Y(-180) - Y(0));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(m.l, Y(90)); ctx.lineTo(W - m.r, Y(90)); ctx.stroke();
  ctx.restore();
  label(ctx, 'crest 90°', W - m.r - 4, Y(90) - lineH * 0.6, { color: colors.text, font, align: 'right', W });
  label(ctx, 'decelerating', m.l + 6, Y(-180) - lineH * 0.6, { color: colors.brake, font, align: 'left', W });

  ctx.save();
  ctx.strokeStyle = colors.phi; ctx.lineWidth = 1.5;
  for (let i = 1; i < shown.length; i += 1) {
    const a = shown[i - 1]; const b = shown[i];
    if (Math.abs(b.phi - a.phi) >= 180) continue; // a wrap: no line across the seam
    ctx.beginPath(); ctx.moveTo(X(a.n), Y(a.phi)); ctx.lineTo(X(b.n), Y(b.phi)); ctx.stroke();
  }
  ctx.restore();
  for (const g of shown) dot(ctx, X(g.n), Y(g.phi), 4, gapColor(colors, g.n), g.dK < 0 ? colors.brake : null, 2);
  if (shown.length) { const g = shown.at(-1); dot(ctx, X(g.n), Y(g.phi), 7, null, colors.ink, 2); }
  return shown.length;
}

// ── Gap voltage ──

export function drawGapVoltage(cv, view) {
  const { colors, linac, run, at } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  if (!linac) { unbuilt(ctx, W, H, colors); return; }
  const lineH = lineHeightOf(colors);
  const font = fontOf(colors);
  const q = Math.sign(PARTICLES[view.particle].charge);
  const sym = PARTICLES[view.particle].symbol;
  const Vref = Math.max(run.V, linac.V0) / 1e3 || 1; // kV
  const yt = ticks(-Vref * 1.1, Vref * 1.1, 4);
  const yEdge = Math.max(-yt[0], yt.at(-1)) * 1.12; // the ends clear of the tick labels
  const m = { l: 58, r: 16, t: lineH * 2.6, b: lineH * 3 + 6 };
  const T = 1 / run.f;
  const { X, Y } = axes(ctx, W, H, colors, {
    x: { lo: -180, hi: 180, ticks: [-180, -90, 0, 90, 180] },
    y: { lo: -yEdge, hi: yEdge, ticks: yt },
    xTick: (v) => `${minus(v)}°`,
    xLabel: `RF phase (period ${formatSI(T, 's')})`, yLabel: 'V_gap (kV)', m,
  });
  // Time within the period under the phase ticks.
  for (const th of [-180, -90, 0, 90, 180]) {
    if (W < 360 && Math.abs(th) === 90) continue;
    label(ctx, formatSI((th / 360) * T, 's'), X(th), H - m.b + lineH * 1.6, { color: colors.text, font, W });
  }
  const Vg = (odd, th) => (odd ? 1 : -1) * (run.V / 1e3) * Math.sin((th * Math.PI) / 180);
  // The half of each curve that accelerates this particle, shaded (it flips for a negative one).
  for (const odd of [1, 0]) {
    const from = q * (odd ? 1 : -1) > 0 ? 0 : -180;
    ctx.save();
    ctx.globalAlpha = 0.16; ctx.fillStyle = odd ? colors.odd : colors.even;
    ctx.beginPath(); ctx.moveTo(X(from), Y(0));
    for (let th = from; th <= from + 180; th += 3) ctx.lineTo(X(th), Y(Vg(odd, th)));
    ctx.lineTo(X(from + 180), Y(0)); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = colors.axis; ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(W - m.r, Y(0)); ctx.stroke();
  for (const odd of [1, 0]) {
    ctx.strokeStyle = odd ? colors.odd : colors.even; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let th = -180; th <= 180; th += 3) (th === -180 ? ctx.moveTo(X(th), Y(Vg(odd, th))) : ctx.lineTo(X(th), Y(Vg(odd, th))));
    ctx.stroke();
    // The crest for this particle.
    const crest = q * (odd ? 1 : -1) > 0 ? 90 : -90;
    ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(crest), Y(0)); ctx.lineTo(X(crest), Y(Vg(odd, crest))); ctx.stroke();
    ctx.setLineDash([]);
    const above = Vg(odd, crest) > 0;
    label(ctx, 'crest', X(crest), Y(Vg(odd, crest)) + (above ? -lineH * 0.6 : lineH * 0.6), { color: odd ? colors.odd : colors.even, font, W });
  }
  ctx.restore();

  // Each arrival on its gap's curve: on the crest when tuned, drifting when detuned.
  const shown = run.gaps.slice(0, at ? at.crossed : 0);
  shown.forEach((g, i) => {
    const th = rfPhase(run, g.t);
    const x = X(th); const y = Y(gapVoltage(run, g.n, g.t) / 1e3);
    const latest = i === shown.length - 1;
    dot(ctx, x, y, latest ? 6 : 4.5, gapColor(colors, g.n), g.dK < 0 ? colors.brake : colors.background, g.dK < 0 ? 2.5 : 1.2);
    if (latest) {
      dot(ctx, x, y, 10, null, colors.ink, 1.6);
      label(ctx, `gap ${g.n}`, x + (th > 120 ? -14 : 14), y + (y < Y(0) ? lineH : -lineH), { color: colors.ink, font, align: th > 120 ? 'right' : 'left', W });
    }
  });
  // The cursor: the RF phase now.
  if (!view.still) {
    const th = rfPhase(run, view.t);
    ctx.save();
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(th), m.t); ctx.lineTo(X(th), H - m.b); ctx.stroke();
    ctx.restore();
    for (const odd of [1, 0]) dot(ctx, X(th), Y(Vg(odd, th)), 3, colors.ink);
  }
  // Legend.
  const ly = lineH * 0.7;
  let lx = m.l;
  ctx.font = font;
  for (const [color, text] of [[colors.odd, 'odd gaps'], [colors.even, 'even gaps']]) {
    ctx.fillStyle = color; ctx.fillRect(lx, ly - 2, 14, 4);
    label(ctx, text, lx + 18, ly, { color: colors.text, font, align: 'left', W });
    ctx.font = font;
    lx += 18 + ctx.measureText(text).width + 14;
  }
  const shade = `shaded: accelerates ${sym}`;
  if (lx + ctx.measureText(shade).width < W - 6) label(ctx, shade, lx, ly, { color: colors.text, font, align: 'left', W });
}

// ── Tube table ──

const ROW_H = 22;

function tableRows(view) {
  const { linac, run, at } = view;
  const crossed = at ? at.crossed : 0;
  const inside = at && at.t > run.tEntry && at.t < run.tEnd;
  return linac.tubes.map((tube) => {
    const g = run.gaps[tube.n - 1];
    return {
      n: tube.n,
      L: formatLength(tube.L),
      v: view.tableSpeed === 'beta' ? tube.beta.toPrecision(3) : String(+(tube.v / 1e6).toPrecision(3)),
      fasterThanLight: tube.beta > 1,
      K: formatSI(tube.K, 'eV'),
      wrong: Boolean(g && tube.n <= crossed && g.dK < 0),
      current: Boolean(inside && tube.n === crossed + 1),
    };
  });
}

const speedHead = (view) => (view.tableSpeed === 'beta' ? 'β<sub>n</sub>' : 'v<sub>n</sub> (m/µs)');

export function renderTable(host, view, { page, onPage, onShow }) {
  host.replaceChildren();
  const { linac } = view;
  if (!linac) {
    host.append(Object.assign(document.createElement('div'), { className: 'acc-table-note', textContent: 'Set the design, then press Build.' }));
    return 0;
  }
  if (!view.tableShown) {
    const note = document.createElement('div');
    note.className = 'acc-table-note acc-table-hidden';
    if (view.tableLocked) {
      note.innerHTML = '<b>Tube table hidden 🔒</b><div>Compute L<sub>n</sub>, v<sub>n</sub> and K<sub>n</sub> for each tube yourself; the table and the total length appear when you submit.</div>';
    } else {
      note.innerHTML = '<b>Tube table hidden</b><div>Work out L<sub>n</sub> = v<sub>n</sub>/2f for each tube, then check.</div>';
      const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'fw-button', textContent: 'Show tube table' });
      btn.addEventListener('click', onShow);
      note.append(btn);
    }
    host.append(note);
    return 0;
  }
  const { width, height } = host.getBoundingClientRect();
  const rowsFit = Math.max(3, Math.floor((height - 12 - ROW_H * 2 - 28) / ROW_H)); // the head may wrap to two lines
  const blocks = Math.max(1, Math.min(4, Math.floor((width + 14) / (230 + 14))));
  const perPage = rowsFit * blocks;
  const pages = Math.ceil(linac.N / perPage);
  const rows = tableRows(view);
  const current = rows.find((r) => r.current);
  let p = page;
  if (p == null) p = current ? Math.floor((current.n - 1) / perPage) : 0;
  p = Math.max(0, Math.min(p, pages - 1));
  const start = p * perPage;

  const wrap = document.createElement('div');
  wrap.className = 'acc-table-blocks';
  for (let b = 0; b < blocks; b += 1) {
    const slice = rows.slice(start + b * rowsFit, start + (b + 1) * rowsFit);
    if (!slice.length) break;
    const table = document.createElement('table');
    table.className = 'acc-table';
    table.innerHTML = `<thead><tr><th>n</th><th>L<sub>n</sub></th><th>${speedHead(view)}</th><th>K<sub>n</sub></th></tr></thead>`;
    const body = document.createElement('tbody');
    for (const r of slice) {
      const tr = document.createElement('tr');
      if (r.current) tr.className = 'acc-current';
      if (r.wrong) tr.classList.add('acc-wrong');
      for (const [text, ftl] of [[r.wrong ? `${r.n} ✕` : String(r.n)], [r.L], [r.v, r.fasterThanLight], [r.K]]) {
        const td = document.createElement('td');
        td.textContent = text;
        if (ftl) td.dataset.ftl = 'true';
        tr.append(td);
      }
      body.append(tr);
    }
    table.append(body);
    wrap.append(table);
  }
  const foot = document.createElement('div');
  foot.className = 'acc-table-foot';
  foot.innerHTML = `<span>Total length <b>${formatLength(linac.totalLength)}</b></span>`;
  if (pages > 1) {
    const pager = document.createElement('span');
    pager.className = 'acc-pager';
    const btn = (text, name, delta, disabled) => {
      const el = Object.assign(document.createElement('button'), { type: 'button', textContent: text, disabled });
      el.setAttribute('aria-label', name);
      el.addEventListener('click', () => onPage(p + delta));
      return el;
    };
    pager.append(btn('‹', 'Earlier tubes', -1, p === 0),
      Object.assign(document.createElement('span'), { textContent: `${start + 1}–${Math.min(linac.N, start + perPage)} of ${linac.N}` }),
      btn('›', 'Later tubes', 1, p >= pages - 1));
    foot.append(pager);
  }
  host.append(wrap, foot);
  return p;
}

export function drawTable(cv, view) {
  const { colors, linac } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  if (!linac) { unbuilt(ctx, W, H, colors); return; }
  const font = fontOf(colors);
  if (!view.tableShown) { label(ctx, 'Tube table hidden', W / 2, H / 2, { color: colors.text, font, W }); return; }
  const lineH = lineHeightOf(colors);
  const cols = [0.12, 0.37, 0.64, 0.92].map((f) => f * W);
  const head = ['n', 'L_n', view.tableSpeed === 'beta' ? 'β_n' : 'v_n (m/µs)', 'K_n'];
  head.forEach((text, i) => label(ctx, text, cols[i], lineH, { color: colors.text, font, align: 'right', W }));
  const rows = tableRows(view);
  const fit = Math.max(1, Math.floor((H - lineH * 3.5) / lineH));
  rows.slice(0, fit).forEach((r, i) => {
    const y = lineH * (2.2 + i);
    [r.wrong ? `${r.n} ✕` : String(r.n), r.L, r.v, r.K].forEach((text, c) => label(ctx, text, cols[c], y, {
      color: (c === 0 && r.wrong) || (c === 2 && r.fasterThanLight) ? colors.brake : colors.ink, font, align: 'right', W }));
  });
  const more = rows.length > fit ? ` (tubes 1–${fit} of ${rows.length})` : '';
  label(ctx, `Total length ${formatLength(linac.totalLength)}${more}`, 8, H - lineH * 0.7, { color: colors.text, font, align: 'left', W });
}
