// Particle Accelerators Tool, Synchrotron Mode: drawing the Displays (DOM canvas, no physics:
// everything drawn comes from the engine's run, passed in as a view).
//
//   drawRing(cv, colors, view)   the ring from above: 8 bending arcs (filled by B/B_max) and the
//       straights, the beam pipe as a band with one automatic labelled radial exaggeration (the
//       band's edge is the wall), the RF cavity (filled by cavity V), the beam's orbit at its
//       exaggerated offset x, the dot lapping counterclockwise, and a key.
//   drawPipe(cv, colors, view)   the pipe at true scale (−30 … +30 mm) with the beam's dot at x
//       and its recent trail.
//   drawRamps(cv, colors, view)  B(t), f_RF(t) and K(t), stacked: B and f with the needed value
//       as a pale band and a "% vs needed" callout at the play head; K with a dotted "no losses"
//       line. The bands, callouts and the line are revealable layers (view.layers).
//   drawLoss(cv, colors, view)   loss U and RF gain qV per turn against K, log-log: the beam's
//       loss curve, faint loss curves for the other particles (always drawn), the B_max limit as a
//       dashed vertical line and the radiation ceiling (loss = gain) as a labelled dot (both
//       revealable layers), and the beam's gain and loss now.
//
// view: { run, cur (the run at the play head), shown (samples to the play head, ending at cur),
//   lap (the dot's place round the ring, in laps), Bmax (T), particle, relativistic, V (cavity
//   volts), Vrange [lo, hi], ended (the play head is at the end), outcomeText,
//   layers: { neededB, neededF, noLosses, bMaxLine, ceilingDot }, colors: { K, B, f, U, ok } }

import { N_ARCS, PARTICLES, PARTICLE_IDS, STRAIGHT_PER_RHO, PIPE_HALF_WIDTH, circumference, radiationLoss } from '../engine.js';
import { fontOf, label, prepCanvas } from '../draw.js';

const PREFIX = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T', 15: 'P', 18: 'E' };

/** A value with an SI prefix and 3 significant figures: si(0.0123, 'T') -> '12.3 mT'. */
export function si(v, unit, digits = 3) {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return `0 ${unit}`;
  let e = Math.floor(Math.log10(Math.abs(v)) / 3) * 3;
  e = Math.max(-15, Math.min(18, e));
  return `${Number((v / 10 ** e).toPrecision(digits))} ${PREFIX[e]}${unit}`;
}

const fontPx = (colors, px, weight = '') => `${weight} ${Math.max(13, px)}px ${colors.font.family}`.trim();

function dot(ctx, x, y, fill, ink, r = 4.5) {
  ctx.save();
  ctx.fillStyle = fill; ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* ── Ring view ── */

/** The ring in units of the arc radius, traced counterclockwise on screen from the middle of the
 *  right-hand straight (the RF cavity): points { x, y, a (heading), s (path length) }. */
const RING = (() => {
  const pts = []; const mags = [];
  let x = 0; let y = 0; let a = Math.PI / 2; let s = 0;
  const push = () => pts.push({ x, y, a, s });
  const straight = (len) => { for (let i = 0; i < 8; i++) { const d = len / 8; x += d * Math.cos(a); y -= d * Math.sin(a); s += d; push(); } };
  const arc = () => {
    const i0 = pts.length - 1; const d = (2 * Math.PI) / N_ARCS / 24;
    for (let i = 0; i < 24; i++) { a += d / 2; x += d * Math.cos(a); y -= d * Math.sin(a); a += d / 2; s += d; push(); }
    mags.push([i0, pts.length - 1]);
  };
  push(); straight(STRAIGHT_PER_RHO / 2);
  for (let k = 0; k < N_ARCS; k++) { arc(); straight(k === N_ARCS - 1 ? STRAIGHT_PER_RHO / 2 : STRAIGHT_PER_RHO); }
  const xs = pts.map((p) => p.x); const ys = pts.map((p) => p.y);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2; const my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = Math.max(Math.max(...xs) - mx, Math.max(...ys) - my);
  return { pts, mags, len: s, mx, my, half };
})();

export function drawRing(cv, colors, view) {
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const { run, cur, Bmax, V, Vrange } = view;
  const font = fontOf(colors);
  const c = view.colors;
  label(ctx, 'Ring (top view)', 10, 14, { color: colors.ink, font: fontPx(colors, 14, 'bold'), align: 'left', W });

  const keyH = 44; // the key and the scale note under the ring
  const cx = W / 2; const cy = 26 + (H - 26 - keyH - 24) / 2;
  // The magnets reach 0.09R + 6 px past the ring's outline (the pipe band plus a margin).
  const R = Math.max(20, Math.min((W / 2 - 14) / 1.09, ((H - 26 - keyH - 24) / 2 - 8) / 1.09));
  const g = RING;
  const sc = R / g.half; // px per arc radius
  const pxPerM = sc / run.rho; // true scale
  const aPx = Math.max(4, 0.09 * R); // the pipe's half-width on screen: the automatic exaggeration
  const factor = aPx / (PIPE_HALF_WIDTH * pxPerM);
  const at = (i, off = 0) => { const p = g.pts[i]; return [cx + (p.x - g.mx) * sc + off * Math.sin(p.a), cy + (p.y - g.my) * sc + off * Math.cos(p.a)]; };
  const trace = (i0, i1, off) => { for (let i = i0; i <= i1; i++) { const [x, y] = at(i, off); if (i === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } };
  const loop = (off, style) => {
    ctx.save(); Object.assign(ctx, style); ctx.setLineDash(style.dash || []);
    ctx.beginPath(); trace(0, g.pts.length - 1, off); ctx.closePath(); ctx.stroke(); ctx.restore();
  };

  // Bending magnets, filled by B / B_max.
  const fB = Math.max(0, Math.min(1, cur.B / Bmax));
  const mw = aPx * 2 + 12;
  for (const [i0, i1] of g.mags) {
    ctx.beginPath(); trace(i0, i1, mw / 2);
    for (let i = i1; i >= i0; i--) { const [x, y] = at(i, -mw / 2); ctx.lineTo(x, y); }
    ctx.closePath();
    ctx.save(); ctx.fillStyle = colors.background; ctx.fill(); ctx.globalAlpha = 0.08 + 0.92 * fB; ctx.fillStyle = c.B; ctx.fill(); ctx.restore();
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // The pipe band, its walls and the design orbit.
  loop(0, { strokeStyle: colors.muted, globalAlpha: 0.5, lineWidth: aPx * 2, lineJoin: 'round' });
  for (const o of [aPx, -aPx]) loop(o, { strokeStyle: colors.axis, lineWidth: 1.5 });
  loop(0, { strokeStyle: colors.text, lineWidth: 1, dash: [5, 5] });

  // The RF cavity in the right-hand straight, filled by cavity V (log scale over its slider).
  const fV = Math.max(0, Math.min(1, Math.log(V / Vrange[0]) / Math.log(Vrange[1] / Vrange[0])));
  const cavW = aPx * 2 + 14; const cavH = 26;
  const [kx, ky] = at(0);
  const accel = cur.gain > 0;
  ctx.save(); ctx.fillStyle = colors.background; ctx.fillRect(kx - cavW / 2, ky - cavH / 2, cavW, cavH);
  ctx.globalAlpha = 0.08 + 0.92 * fV; ctx.fillStyle = c.f; ctx.fillRect(kx - cavW / 2, ky - cavH / 2, cavW, cavH); ctx.restore();
  ctx.save(); ctx.strokeStyle = accel ? colors.ink : c.B; ctx.lineWidth = 1.5; if (!accel) ctx.setLineDash([4, 3]);
  ctx.strokeRect(kx - cavW / 2, ky - cavH / 2, cavW, cavH); ctx.restore();
  label(ctx, 'RF cavity', kx - cavW / 2 - 6, ky, { color: colors.ink, font, align: 'right', W });

  // The beam's orbit at its exaggerated offset, and the dot lapping counterclockwise.
  const off = Math.max(-aPx - 6, Math.min(aPx + 6, cur.x * pxPerM * factor));
  loop(off, { strokeStyle: c.K, lineWidth: 2, globalAlpha: 0.85, lineJoin: 'round' });
  const s = (((view.lap % 1) + 1) % 1) * g.len;
  let i = 0; while (i < g.pts.length - 2 && g.pts[i + 1].s <= s) i++;
  const p0 = at(i, off); const p1 = at(i + 1, off);
  const u = (s - g.pts[i].s) / ((g.pts[i + 1].s - g.pts[i].s) || 1);
  const [px, py] = [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u];
  if (view.ended && run.outcome.id === 'hitWall') {
    ctx.save(); ctx.strokeStyle = c.B; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(px - 7, py - 7); ctx.lineTo(px + 7, py + 7); ctx.moveTo(px + 7, py - 7); ctx.lineTo(px - 7, py + 7); ctx.stroke(); ctx.restore();
  } else dot(ctx, px, py, c.K, colors.ink, 6);

  // The middle: turn, K and x; the outcome once the run has ended.
  const lh = Math.max(13, colors.font.size) * 1.45;
  if (R > 3 * lh) {
    label(ctx, `Turn ${Math.floor(cur.n).toLocaleString('en-US')}`, cx, cy - lh, { color: colors.ink, font: fontPx(colors, 15, 'bold'), W });
    label(ctx, `K = ${si(cur.K, 'eV')}`, cx, cy, { color: c.K, font: fontPx(colors, 15), W });
    label(ctx, `x = ${si(cur.x, 'm')}`, cx, cy + lh, { color: colors.text, font, W });
  }
  if (R > 4 * lh) label(ctx, `radial ×${Number(factor.toPrecision(2)).toLocaleString('en-US')}`, cx, cy - R + mw + lh, { color: colors.text, font, W });
  if (view.ended && view.outcomeText && R > 4 * lh) {
    label(ctx, view.outcomeText, cx, cy + 2.2 * lh, { color: run.outcome.id === 'bMaxReached' ? c.ok : c.B, font: fontPx(colors, 14, 'bold'), W });
  }

  // The key and the scale note.
  const swatch = (y, color, frac) => {
    ctx.save(); ctx.fillStyle = colors.background; ctx.fillRect(10, y - 7, 14, 14);
    ctx.globalAlpha = 0.08 + 0.92 * frac; ctx.fillStyle = color; ctx.fillRect(10, y - 7, 14, 14); ctx.restore();
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1; ctx.strokeRect(10, y - 7, 14, 14);
  };
  const y2 = H - 30; const y1 = y2 - 20;
  swatch(y1, c.B, fB);
  label(ctx, `Magnets: B = ${si(cur.B, 'T')} (${Math.round(100 * fB)}% of B_max ${si(Bmax, 'T')})`, 30, y1, { color: colors.ink, font, align: 'left', W });
  swatch(y2, c.f, fV);
  label(ctx, `RF cavity: V = ${si(V, 'V')}${accel ? '' : ', decelerating phase'}`, 30, y2, { color: colors.ink, font, align: 'left', W });
  label(ctx, `ρ = ${si(run.rho, 'm')}, C = ${si(circumference(run.rho), 'm')}; pipe ±30 mm, radial ×${Number(factor.toPrecision(2))}`,
    10, H - 10, { color: colors.text, font, align: 'left', W });
}

/* ── Pipe strip ── */

export function drawPipe(cv, colors, view) {
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const font = fontOf(colors);
  const c = view.colors;
  label(ctx, 'Beam position x (mm), true scale', 10, 12, { color: colors.ink, font: fontPx(colors, 14, 'bold'), align: 'left', W });
  const L = 40; const Rr = W - 40; const y0 = Math.min(H - 24, 42);
  const X = (mm) => L + ((mm + 30) / 60) * (Rr - L);
  ctx.save(); ctx.fillStyle = colors.muted; ctx.globalAlpha = 0.5; ctx.fillRect(L, y0 - 9, Rr - L, 18); ctx.restore();
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 3;
  for (const mm of [-30, 30]) { ctx.beginPath(); ctx.moveTo(X(mm), y0 - 13); ctx.lineTo(X(mm), y0 + 13); ctx.stroke(); }
  ctx.save(); ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.strokeStyle = colors.text;
  ctx.beginPath(); ctx.moveTo(X(0), y0 - 11); ctx.lineTo(X(0), y0 + 11); ctx.stroke(); ctx.restore();
  for (const mm of [-30, -15, 0, 15, 30]) label(ctx, `${mm}`, X(mm), y0 + 22, { color: colors.text, font, W });
  label(ctx, 'outer wall', Rr, 12, { color: colors.text, font, align: 'right', W });
  const trail = view.shown.slice(-40);
  trail.forEach((s, i) => {
    const mm = Math.max(-34, Math.min(34, s.x * 1000));
    ctx.save(); ctx.globalAlpha = 0.15 + (0.85 * (i + 1)) / trail.length;
    dot(ctx, X(mm), y0, c.K, colors.ink, i === trail.length - 1 ? 6 : 3); ctx.restore();
  });
}

/* ── Ramp plots ── */

function niceTicks(lo, hi, count) {
  const span = hi - lo || 1;
  const step0 = span / count; const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return { ticks: out, step };
}

/** A linear axis with an SI prefix chosen from its largest value. */
function axis(lo, hi, unit, count) {
  const big = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
  const e = Math.max(-15, Math.min(18, Math.floor(Math.log10(big) / 3) * 3));
  const scale = 10 ** -e;
  const { ticks, step } = niceTicks(lo * scale, hi * scale, count);
  const decimals = Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9)));
  return { lo, hi, unit: `${PREFIX[e]}${unit}`, ticks: ticks.map((t) => ({ v: t / scale, text: t.toFixed(decimals) })) };
}

/** One plot in the box { x, y, w, h }: frame, ticks, title, legend, then draw(ctx, X, Y, box). */
function plot(ctx, colors, box, { title, xAxis, yAxis, xLabel, legend, draw }) {
  const font = fontOf(colors);
  ctx.font = font;
  const L = box.x + 14 + Math.max(24, ...yAxis.ticks.map((t) => ctx.measureText(t.text).width)) + 6;
  const R = box.x + box.w - 10; const T = box.y + 22; const B = box.y + box.h - (xLabel ? 34 : 20);
  const pw = R - L; const ph = B - T;
  if (pw < 40 || ph < 20) return;
  const X = (v) => L + ((v - xAxis.lo) / (xAxis.hi - xAxis.lo || 1)) * pw;
  const Y = (v) => B - ((v - yAxis.lo) / (yAxis.hi - yAxis.lo || 1)) * ph;
  ctx.lineWidth = 1;
  const maxY = Math.max(2, Math.floor(ph / 18));
  const ys = Math.max(1, Math.ceil(yAxis.ticks.length / maxY));
  yAxis.ticks.forEach((t, i) => {
    const py = Y(t.v);
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(L, py); ctx.lineTo(R, py); ctx.stroke();
    if (i % ys === 0) label(ctx, t.text, L - 4, py, { color: colors.text, font, align: 'right' });
  });
  const maxX = Math.max(2, Math.floor(pw / 60));
  const xs = Math.max(1, Math.ceil(xAxis.ticks.length / maxX));
  xAxis.ticks.forEach((t, i) => {
    const px = X(t.v);
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(px, T); ctx.lineTo(px, B); ctx.stroke();
    if (xLabel && i % xs === 0) label(ctx, t.text, px, B + 10, { color: colors.text, font, W: box.x + box.w });
  });
  ctx.strokeStyle = colors.axis; ctx.strokeRect(L, T, pw, ph);
  if (xLabel) label(ctx, xLabel, (L + R) / 2, B + 26, { color: colors.text, font, W: box.x + box.w });
  ctx.save(); ctx.translate(box.x + 8, (T + B) / 2); ctx.rotate(-Math.PI / 2);
  label(ctx, `(${yAxis.unit})`, 0, 0, { color: colors.text, font }); ctx.restore();
  label(ctx, title, L, box.y + 10, { color: colors.ink, font: fontPx(colors, 14, 'bold'), align: 'left' });
  // The legend, right-aligned on the title's line.
  let lx = R; const ly = box.y + 10;
  for (const it of [...legend].reverse()) {
    ctx.font = font; const w = ctx.measureText(it.label).width;
    label(ctx, it.label, lx, ly, { color: colors.text, font, align: 'right' });
    lx -= w + 6;
    ctx.save(); ctx.strokeStyle = it.color; ctx.lineWidth = it.width || 2; ctx.globalAlpha = it.alpha ?? 1; ctx.setLineDash(it.dash || []);
    ctx.beginPath(); ctx.moveTo(lx - 20, ly); ctx.lineTo(lx, ly); ctx.stroke(); ctx.restore();
    lx -= 30;
  }
  ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
  draw(ctx, X, Y, { L, T, pw, ph });
  ctx.restore();
}

function line(ctx, pts, X, Y, { color, width = 2, dash = [], alpha = 1 }) {
  if (!pts.length) return;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(X(a), Y(b)) : ctx.moveTo(X(a), Y(b)))); ctx.stroke(); ctx.restore();
}

export function drawRamps(cv, colors, view) {
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const { run, cur, shown, layers } = view;
  const c = view.colors;
  const specs = [
    { title: 'B(t)', unit: 'T', color: c.B, val: (s) => s.B, need: (s) => s.Bneeded, layer: layers.neededB, needLabel: 'needed p/qρ' },
    { title: 'RF frequency f(t)', unit: 'Hz', color: c.f, val: (s) => s.fRF, need: (s) => s.fNeeded, layer: layers.neededF, needLabel: 'needed v/C' },
    { title: 'K(t)', unit: 'eV', color: c.K, val: (s) => s.K, need: (s) => s.Knoloss, layer: layers.noLosses, dotted: true, needLabel: 'no losses' },
  ];
  const tEnd = Math.max(run.tEnd, 1e-12);
  const xAxis = axis(0, tEnd, 's', 5);
  const rowH = H / 3;
  specs.forEach((sp, row) => {
    let lo = Infinity; let hi = -Infinity;
    for (const s of run.samples) {
      const vs = sp.layer ? [sp.val(s), sp.need(s)] : [sp.val(s)];
      for (const v of vs) { if (v < lo) lo = v; if (v > hi) hi = v; }
    }
    if (hi - lo < Math.abs(hi) * 1e-9 || hi === lo) { const d = Math.abs(hi) * 0.01 || 1; hi += d; lo -= d; }
    const pad = (hi - lo) * 0.08; hi += pad; lo -= pad;
    const yAxis = axis(lo, hi, sp.unit, Math.max(2, Math.floor((rowH - 50) / 20)));
    const last = row === specs.length - 1;
    const legend = [{ label: sp.title.startsWith('RF') ? 'f_RF' : sp.title[0], color: sp.color }];
    if (sp.layer) legend.push(sp.dotted ? { label: sp.needLabel, color: sp.color, dash: [2, 4] } : { label: sp.needLabel, color: sp.color, width: 8, alpha: 0.3 });
    plot(ctx, colors, { x: 0, y: row * rowH, w: W, h: rowH }, {
      title: sp.title, xAxis, yAxis, xLabel: last ? `t (${xAxis.unit})` : null, legend,
      draw(ctx2, X, Y, box) {
        const valPts = shown.map((s) => [s.t, sp.val(s)]);
        const needPts = shown.map((s) => [s.t, sp.need(s)]);
        if (sp.layer && sp.dotted) line(ctx2, needPts, X, Y, { color: sp.color, dash: [2, 4], width: 2 });
        else if (sp.layer) line(ctx2, needPts, X, Y, { color: sp.color, width: 9, alpha: 0.28 });
        line(ctx2, valPts, X, Y, { color: sp.color, width: 2.2 });
        const v = sp.val(cur); const nd = sp.need(cur);
        dot(ctx2, X(cur.t), Y(v), sp.color, colors.ink);
        if (sp.layer && !sp.dotted && nd) {
          const pct = (v / nd - 1) * 100;
          if (Math.abs(pct) >= 0.1) {
            const xx = X(cur.t); const y1 = Y(v); const y2 = Y(nd);
            ctx2.strokeStyle = colors.ink; ctx2.lineWidth = 1.2; ctx2.beginPath(); ctx2.moveTo(xx, y1); ctx2.lineTo(xx, y2); ctx2.stroke();
            const text = `${pct > 0 ? '+' : '−'}${Number(Math.abs(pct).toPrecision(2))}% vs needed`;
            const right = xx > box.L + box.pw * 0.6;
            const ty = Math.max(box.T + 10, Math.min(box.T + box.ph - 10, (y1 + y2) / 2));
            label(ctx2, text, xx + (right ? -6 : 6), ty, { color: colors.ink, font: fontPx(colors, 13, 'bold'), align: right ? 'right' : 'left' });
          }
        }
      },
    });
  });
}

/* ── Loss vs gain per turn ── */

/** A log axis over [lo, hi] in decades: lo and hi are log10 values, ticks at each decade. */
function logAxis(lo, hi, unit) {
  const a = Math.log10(lo); const b = Math.log10(hi);
  const ticks = [];
  for (let k = Math.ceil(a); k <= Math.floor(b); k++) ticks.push({ v: k, text: si(10 ** k, '').replace(' ', '') });
  return { lo: a, hi: b, unit, ticks };
}

export function drawLoss(cv, colors, view) {
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const { run, cur, layers, particle, relativistic } = view;
  const c = view.colors;
  const g = run.gainMax;
  const K0 = run.samples[0].K;
  const Kmin = K0 / 3;
  const Kmax = Math.max(Math.min(run.Ktarget, 1e30), run.outcome.K, K0 * 10) * 4;
  const N = 160;
  const curve = (pid) => Array.from({ length: N + 1 }, (_, i) => {
    const K = Kmin * (Kmax / Kmin) ** (i / N);
    return [K, radiationLoss(pid, K, run.rho, relativistic)];
  });
  const main = curve(particle);
  const ghosts = PARTICLE_IDS.filter((pid) => pid !== particle).map((pid) => ({ pid, pts: curve(pid) }));
  // The beam's own curve always shows (down to 10⁻²⁰ of the gain); the faint ones down to 10⁻¹².
  const ylo = Math.max(g * 1e-20, Math.min(g, main[0][1], Math.max(g * 1e-12, ...ghosts.map((gh) => gh.pts[0][1]))));
  const yhi = Math.max(g * 30, Math.min(main.at(-1)[1] * 2, g * 1e6));
  const xAxis = logAxis(Kmin, Kmax, 'eV');
  const yAxis = logAxis(ylo, yhi, 'eV per turn');
  const lx = (K) => Math.log10(K); const ly = (U) => Math.log10(Math.max(U, ylo / 10));
  const legend = [{ label: 'RF gain qV', color: c.f }, { label: `loss U (${PARTICLES[particle].symbol})`, color: c.U }];
  if (layers.bMaxLine) legend.push({ label: 'B_max', color: c.B, dash: [7, 4] });
  const font = fontOf(colors);
  plot(ctx, colors, { x: 0, y: 0, w: W, h: H }, {
    title: 'Energy per turn vs K', xAxis, yAxis, xLabel: `K (eV), log; ${relativistic ? 'Liénard' : 'Larmor'}`, legend,
    draw(ctx2, X, Y, box) {
      const XX = (K) => X(lx(K)); const YY = (U) => Y(ly(U));
      const toXY = (pts) => pts.map(([K, U]) => [lx(K), ly(U)]);
      const used = []; // label heights taken, so near-coincident curves don't print over each other
      for (const gh of ghosts) {
        line(ctx2, toXY(gh.pts), X, Y, { color: c.U, width: 1.5, alpha: 0.3 });
        const lastIn = gh.pts.filter(([, U]) => U <= yhi && U >= ylo).at(-1);
        if (!lastIn) continue;
        let y = Math.max(box.T + 10, YY(lastIn[1]) - 9);
        while (used.some((u) => Math.abs(u - y) < 15)) y += 15;
        used.push(y);
        label(ctx2, PARTICLES[gh.pid].symbol, Math.min(XX(lastIn[0]) - 4, box.L + box.pw - 6), y, { color: colors.text, font, align: 'right' });
      }
      line(ctx2, [[lx(Kmin), ly(g)], [lx(Kmax), ly(g)]], X, Y, { color: c.f, width: 2 });
      line(ctx2, toXY(main), X, Y, { color: c.U, width: 2.4 });
      if (layers.bMaxLine && run.Ktarget < Kmax) {
        const xb = XX(run.Ktarget); const right = xb > box.L + box.pw * 0.65;
        line(ctx2, [[lx(run.Ktarget), yAxis.lo], [lx(run.Ktarget), yAxis.hi]], X, Y, { color: c.B, width: 2, dash: [7, 4] });
        label(ctx2, `B_max: K = ${si(run.Ktarget, 'eV')}`, xb + (right ? -6 : 6), box.T + 12, { color: c.B, font, align: right ? 'right' : 'left' });
      }
      if (layers.ceilingDot && run.Kceiling < Kmax && run.Kceiling > Kmin) {
        const xc = XX(run.Kceiling); const yc = YY(g);
        dot(ctx2, xc, yc, colors.background, colors.ink, 6);
        const right = xc > box.L + box.pw * 0.3;
        label(ctx2, `radiation ceiling ${si(run.Kceiling, 'eV')}`, xc + (right ? -10 : 10), yc - 14, { color: colors.ink, font: fontPx(colors, 13, 'bold'), align: right ? 'right' : 'left' });
      }
      // The beam now: its gain and its loss at the current K.
      const xk = XX(Math.max(cur.K, Kmin));
      dot(ctx2, xk, YY(Math.max(cur.gain, ylo)), c.f, colors.ink);
      dot(ctx2, xk, YY(cur.loss), c.U, colors.ink);
    },
  });
}
