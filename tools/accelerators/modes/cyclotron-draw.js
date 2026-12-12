// Particle Accelerators Tool, Cyclotron Mode: the canvas Displays (DOM, drawing only). Every
// number comes from the engine's run (../cyclotron.js) or the Mode's view; nothing here is physics.
//
//   drawDees(cv, colors, view)     top-down dees, extraction circle, injection ◆, gap arrows, spiral
//   drawEnergy(cv, colors, view)   K vs turn, with the "all on crest" line and K_max
//   drawGapVoltage(cv, colors, view), drawPhase(cv, colors, view), drawFrequency(cv, colors, view)
//                                  the three tabs of the cell under it
//
// view: { run, pos (crossings, fractional), inject, rf (RF cycles, inject off), calm (hide what
//   flips every half cycle), sign (+1 / −1, the charge), symbol, V (volts), fRF (Hz, the set
//   value), Rext (m) }
// colors: plotTheme() plus { green, red, plus, minus, odd, even }.

import { fontOf, label, prepCanvas } from '../draw.js';
import { formatEnergy } from '../format.js';

export const ARRIVALS = 40;
export const EXTRACT = 0.8; // R_ext / R: the dees are drawn at R = R_ext / 0.8
const NONE = 'no particle injected';

const PREFIXES = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']];
/** [value text, prefixed unit, scale] at `digits` significant figures. */
export function prefixed(x, unit, digits = 3) {
  if (!Number.isFinite(x)) return ['—', unit, 1];
  if (x === 0) return ['0', unit, 1];
  const [scale, p] = PREFIXES.find(([s]) => Math.abs(x) >= s * 0.9995) ?? PREFIXES.at(-1);
  return [String(Number((x / scale).toPrecision(digits))), p + unit, scale];
}
export const si = (x, unit, digits = 3) => { const [t, u] = prefixed(x, unit, digits); return `${t} ${u}`; };

const bold = (colors) => `bold ${Math.max(14, colors.font.size + 1)}px ${colors.font.family}`;
const minus = (s) => String(s).replace('-', '−');

function niceStep(span, n) {
  const raw = span / n; const p = 10 ** Math.floor(Math.log10(raw)); const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
const xMaxFor = (cur) => { const t = Math.max(cur / 2, 1); const s = niceStep(t, 4); return Math.max(5, Math.ceil(t / s) * s); };

/** Up to ~1200 samples of fn(i) for entries 0 … cur, at x = turn = crossing/2. */
function samples(run, cur, fn) {
  const stride = Math.max(1, Math.ceil((cur + 1) / 1200)); const x = []; const y = [];
  for (let i = 0; i <= cur; i += stride) { x.push(run.crossing[i] / 2); y.push(fn(i)); }
  if (cur % stride !== 0) { x.push(run.crossing[cur] / 2); y.push(fn(cur)); }
  return { x, y };
}

/** A line plot against turn. o: { title, note, xMax, yMin, yMax, yTicks, yFmt, band, series, hlines } */
function plot(cv, colors, o) {
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const font = fontOf(colors);
  ctx.font = bold(colors); const tw = ctx.measureText(o.title).width;
  const L = 62; const Rm = 14; const Bm = 40;
  // The note: the first of its forms (longest first) that fits beside or under the title.
  ctx.font = font;
  const notes = [o.note ?? []].flat();
  const note = notes.find((n) => ctx.measureText(n).width <= W - L - Rm) ?? notes.at(-1);
  const nw = note ? ctx.measureText(note).width : 0;
  const twoRows = tw + nw + 16 > W - L - Rm; const T = twoRows ? 46 : 28;
  const pw = W - L - Rm; const ph = H - T - Bm;
  if (pw < 20 || ph < 20) return;
  const X = (x) => L + (pw * x) / o.xMax; const Y = (y) => T + ph * (1 - (y - o.yMin) / (o.yMax - o.yMin));
  ctx.fillStyle = colors.background; ctx.fillRect(L, T, pw, ph);
  if (o.band) {
    ctx.save(); ctx.globalAlpha = 0.1; ctx.fillStyle = o.band.color;
    ctx.fillRect(L, Y(o.band.y1), pw, Y(o.band.y0) - Y(o.band.y1)); ctx.restore();
  }
  ctx.font = font; ctx.lineWidth = 1;
  const ys = o.yTicks ?? (() => {
    const s = niceStep(o.yMax - o.yMin, 4); const out = [];
    for (let v = Math.ceil(o.yMin / s) * s; v <= o.yMax + 1e-9 * s; v += s) out.push(v);
    return out;
  })();
  for (const v of ys) {
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke();
    label(ctx, minus(o.yFmt(v)), L - 6, Y(v), { color: colors.text, font, align: 'right', W });
  }
  const xs = niceStep(o.xMax, Math.max(2, Math.floor(pw / 90)));
  for (let v = 0; v <= o.xMax + 1e-9; v += xs) {
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(X(v), T); ctx.lineTo(X(v), T + ph); ctx.stroke();
    label(ctx, v >= 1e5 ? v.toExponential(0) : String(Number(v.toPrecision(6))), X(v), T + ph + 4,
      { color: colors.text, font, baseline: 'top', W });
  }
  label(ctx, 'turn', L + pw, T + ph + 22, { color: colors.text, font, align: 'right', baseline: 'top', W });
  for (const hl of o.hlines ?? []) {
    if (!(hl.y >= o.yMin && hl.y <= o.yMax)) continue;
    ctx.strokeStyle = hl.color; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(L, Y(hl.y)); ctx.lineTo(L + pw, Y(hl.y)); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, hl.label, L + pw - 4, Y(hl.y) - 3, { color: colors.text, font, align: 'right', baseline: 'bottom', W });
  }
  ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
  for (const s of o.series) {
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.lw ?? 2;
    if (s.dots) {
      for (let j = 0; j < s.x.length; j++) { ctx.beginPath(); ctx.arc(X(s.x[j]), Y(s.y[j]), 1.8, 0, 7); ctx.fill(); }
    } else {
      ctx.setLineDash(s.dash ?? []); ctx.beginPath();
      for (let j = 0; j < s.x.length; j++) ctx[j ? 'lineTo' : 'moveTo'](X(s.x[j]), Y(s.y[j]));
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  ctx.restore();
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 1; ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
  label(ctx, o.title, twoRows ? 10 : L, twoRows ? 14 : T - 12, { color: colors.ink, font: bold(colors), align: 'left', W });
  if (note) label(ctx, note, L + pw, twoRows ? 34 : T - 12, { color: colors.text, font, align: 'right', W });
}

const current = (view) => Math.min(Math.floor(view.pos), view.run.n - 1);
const xMaxAt = (view, cur) => (view.inject ? xMaxFor(view.run.crossing[cur]) : 5);

export function drawEnergy(cv, colors, view) {
  const { run, inject } = view;
  const cur = current(view);
  const top = Math.max(run.Kmax, inject ? run.Kpeak : 0) * 1.08;
  const [, unit, scale] = prefixed(top / 1.08, 'eV');
  const peakNow = cur >= run.peakIndex ? run.Kpeak : run.K[cur];
  const xEnd = Math.max(0, (run.Kmax / run.gain - 1) / 2);
  const crest = { x: [0, xEnd], y: [run.gain / scale, run.Kmax / scale], color: colors.text, lw: 1.5, dash: [6, 4] };
  plot(cv, colors, {
    title: `K (${unit})`,
    note: inject
      ? [`now ${formatEnergy(run.K[cur])} · peak ${formatEnergy(peakNow)} · dashed: all on crest`,
        `now ${formatEnergy(run.K[cur])} · dashed: all on crest`, 'dashed: all on crest']
      : NONE,
    xMax: xMaxAt(view, cur), yMin: 0, yMax: top / scale, yFmt: (v) => String(Number(v.toPrecision(4))),
    series: inject ? [crest, { ...samples(run, cur, (i) => run.K[i] / scale), color: colors.traces[0] }] : [],
    hlines: [{ y: run.Kmax / scale, color: colors.ink, label: 'K_max = q²B²R_ext²/2m' }],
  });
}

export function drawPhase(cv, colors, view) {
  const { run, inject } = view;
  const cur = current(view);
  plot(cv, colors, {
    title: 'φ at gap (°)', note: inject ? 'shaded: accelerating' : NONE,
    xMax: xMaxAt(view, cur), yMin: -180, yMax: 180, yTicks: [-180, -90, 0, 90, 180], yFmt: String,
    band: { y0: 0, y1: 180, color: colors.green },
    series: inject ? [{ ...samples(run, cur, (i) => run.phi[i]), color: colors.traces[1], dots: true }] : [],
    hlines: [{ y: 90, color: colors.text, label: 'crest' }],
  });
}

export function drawFrequency(cv, colors, view) {
  const { run, inject } = view;
  const cur = current(view);
  const fc = run.fc;
  const [, unit, scale] = prefixed(fc, 'Hz', 5);
  const a = samples(run, cur, (i) => run.fRF[i] / scale);
  const b = samples(run, cur, (i) => run.fOrbit[i] / scale);
  const fRFnow = inject ? run.fRF[cur] : view.fRF;
  let lo = Math.min(fc, fRFnow) / scale; let hi = Math.max(fc, fRFnow) / scale;
  if (inject) for (const v of [...a.y, ...b.y]) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const half = Math.max((hi - lo) * 0.56, (0.002 * fc) / scale); // at least ±0.2 % of f_c
  const mid = (hi + lo) / 2; lo = mid - half; hi = mid + half;
  const dec = Math.max(0, 1 - Math.floor(Math.log10((hi - lo) / 4)));
  plot(cv, colors, {
    title: `f (${unit})`,
    note: inject
      ? [`orange f_RF ${si(run.fRF[cur], 'Hz', 6)} · green f_orbit ${si(run.fOrbit[cur], 'Hz', 6)}`, 'orange f_RF · green f_orbit']
      : `f_RF ${si(view.fRF, 'Hz', 6)}`,
    xMax: xMaxAt(view, cur), yMin: lo, yMax: hi, yFmt: (v) => v.toFixed(dec),
    series: inject ? [{ ...a, color: colors.traces[2], lw: 4 }, { ...b, color: colors.green }] : [],
    hlines: [{ y: fc / scale, color: colors.text, label: 'f_c = qB/2πm' }],
  });
}

/** The RF phase now, in degrees: θ_i plus the advance since crossing i. */
export function rfPhaseNow(view) {
  if (!view.inject) return 360 * view.rf + 90; // E across the gap = cos(2π·rf) = sin θ
  const { run } = view;
  const i = current(view); const frac = Math.min(view.pos - i, 1);
  return run.theta[i] + (frac * 180 * run.fRF[i]) / run.fOrbit[i];
}
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export function drawGapVoltage(cv, colors, view) {
  const { run, inject, sign } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const font = fontOf(colors);
  const L = 58; const Rm = 22; const T = 48; const Bm = 56; const pw = W - L - Rm; const ph = H - T - Bm;
  if (pw < 40 || ph < 30) return;
  const Vk = view.V / 1e3;
  const s = niceStep(Vk * 1.12, 2); const top = s * Math.ceil((Vk * 1.12) / s);
  const X = (th) => L + (pw * (th + 180)) / 360; const Y = (v) => T + ph * (1 - (v + top) / (2 * top));
  // The voltage along the crossing, times the charge's sign: odd crossings (1st, 3rd, …) one way,
  // even ones back, so the two curves are opposite. The shaded lobes are where each crossing
  // speeds the particle up (θ in 0…180° for odd crossings, −180…0° for even ones), for either sign.
  const vGap = (odd, th) => sign * Vk * (odd ? 1 : -1) * Math.sin((th * Math.PI) / 180);
  const colOf = (odd) => (odd ? colors.odd : colors.even);
  for (const odd of [1, 0]) {
    const a0 = odd ? 0 : -180;
    ctx.beginPath(); ctx.moveTo(X(a0), Y(0));
    for (let th = a0; th <= a0 + 180; th += 3) ctx.lineTo(X(th), Y(vGap(odd, th)));
    ctx.lineTo(X(a0 + 180), Y(0)); ctx.closePath();
    ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = colOf(odd); ctx.fill(); ctx.restore();
  }
  const f = inject ? run.fRF[current(view)] : view.fRF;
  ctx.lineWidth = 1;
  for (const th of [-180, -90, 0, 90, 180]) {
    ctx.strokeStyle = colors.grid; ctx.beginPath(); ctx.moveTo(X(th), T); ctx.lineTo(X(th), T + ph); ctx.stroke();
    label(ctx, `${minus(th)}°`, X(th), T + ph + 4, { color: colors.text, font, baseline: 'top', W });
    if (pw >= 300 || Math.abs(th) === 180) {
      label(ctx, minus(si(th / 360 / f, 's')), X(th), T + ph + 21, { color: colors.text, font, baseline: 'top', W });
    }
  }
  for (const v of [-top, -top / 2, 0, top / 2, top]) {
    ctx.strokeStyle = v ? colors.grid : colors.axis; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke();
    label(ctx, minus(Number(v.toPrecision(4))), L - 6, Y(v), { color: colors.text, font, align: 'right', W });
  }
  ctx.strokeStyle = colors.axis; ctx.strokeRect(L + 0.5, T + 0.5, pw, ph);
  for (const [odd, th] of [[1, 90], [0, -90]]) {
    const yc = Y(vGap(odd, th));
    ctx.strokeStyle = colOf(odd); ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(X(th), Y(0)); ctx.lineTo(X(th), yc); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, 'crest', X(th), yc < Y(0) ? yc - 10 : yc + 10, { color: colOf(odd), font, W });
  }
  for (const odd of [1, 0]) {
    ctx.strokeStyle = colOf(odd); ctx.lineWidth = 2.2; ctx.beginPath();
    for (let th = -180; th <= 180; th += 3) ctx[th > -180 ? 'lineTo' : 'moveTo'](X(th), Y(vGap(odd, th)));
    ctx.stroke();
  }
  if (inject) {
    const last = current(view);
    for (let i = Math.max(0, last - ARRIVALS + 1); i <= last; i++) {
      const odd = i % 2 === 0 ? 1 : 0; const th = run.theta[i]; const x = X(th); const y = Y(vGap(odd, th));
      const latest = i === last && !view.calm; const decel = Math.sin((run.phi[i] * Math.PI) / 180) < 0;
      ctx.save();
      ctx.globalAlpha = latest ? 1 : 0.25 + 0.75 * (1 - (last - i) / ARRIVALS);
      ctx.fillStyle = colOf(odd); ctx.strokeStyle = decel ? colors.red : colors.background; ctx.lineWidth = decel ? 2.5 : 1.2;
      ctx.beginPath(); ctx.arc(x, y, latest ? 6 : 4.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (latest) {
        ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke();
        const right = th > 100;
        label(ctx, `crossing ${run.crossing[i] + 1}`, x + (right ? -14 : 14), y + (y < Y(0) ? 22 : -16),
          { color: colors.ink, font, align: right ? 'right' : 'left', W });
      }
    }
  }
  if (!view.calm) {
    const th = wrap(rfPhaseNow(view));
    ctx.strokeStyle = colors.ink; ctx.fillStyle = colors.ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(th), T); ctx.lineTo(X(th), T + ph); ctx.stroke();
    for (const odd of [1, 0]) { ctx.beginPath(); ctx.arc(X(th), Y(vGap(odd, th)), 3, 0, 7); ctx.fill(); }
  }
  // Legend and axis titles.
  ctx.font = font;
  const into = (odd) => ((odd === 1) === (sign > 0) ? 'right' : 'left');
  const oddText = `odd crossings (into ${into(1)} dee)`;
  ctx.fillStyle = colors.odd; ctx.fillRect(L, 12, 14, 4);
  label(ctx, oddText, L + 19, 14, { color: colors.text, font, align: 'left', W });
  let x2 = L + 19 + ctx.measureText(oddText).width + 14;
  if (x2 + 19 + ctx.measureText('even').width > W - 4) x2 = 10; // no room: 'even' goes on the left edge…
  const y2 = x2 === 10 ? 31 : 14; // …of the next line
  ctx.fillStyle = colors.even; ctx.fillRect(x2, y2 - 2, 14, 4);
  label(ctx, 'even', x2 + 19, y2, { color: colors.text, font, align: 'left', W });
  const shaded = [`shaded: accelerates ${view.symbol}${inject ? ` · dots: last ${ARRIVALS} crossings` : ` · ${NONE}`}`,
    `shaded: accelerates ${view.symbol}`];
  const sx = y2 === 31 ? x2 + 19 + ctx.measureText('even').width + 14 : L;
  label(ctx, shaded.find((t) => sx + ctx.measureText(t).width <= W - 4) ?? shaded[1], sx, 31,
    { color: colors.text, font, align: 'left', W });
  label(ctx, `RF phase (period T = ${si(1 / f, 's')})`, L + pw / 2, H - 10, { color: colors.text, font, W });
  ctx.save(); ctx.translate(14, T + ph / 2); ctx.rotate(-Math.PI / 2);
  label(ctx, 'V_gap (kV)', 0, 0, { color: colors.text, font });
  ctx.restore();
}

// ── The dees and the spiral ──

/** Semicircle i (crossing i to i + 1) as a path; even ones go into the right dee (mirrored for −). */
function arcPath(ctx, run, i, v) {
  const r = run.r[i] * v.k; const cy = v.cy - run.centre[i] * v.k;
  const even = i % 2 === 0;
  const a0 = even ? -Math.PI / 2 : Math.PI / 2;
  ctx.moveTo(v.cx + r * Math.cos(a0), cy + r * Math.sin(a0));
  ctx.arc(v.cx, cy, r, a0, a0 + Math.PI * v.sx, v.sx < 0);
}
function particleAt(run, pos, v) {
  const i = Math.floor(pos); const f = pos - i;
  const r = run.r[i] * v.k; const cy = v.cy - run.centre[i] * v.k;
  const a = (i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2) + (v.sx > 0 ? 1 : -1) * Math.PI * f;
  return [v.cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export function drawDees(cv, colors, view) {
  const { run, inject, calm } = view;
  const { ctx, W, H } = prepCanvas(cv, colors.background);
  const font = fontOf(colors);
  const R = view.Rext / EXTRACT;
  const top = 30;
  const rad = Math.max(10, Math.min(W / 2 - 14, (H - top) / 2 - 10));
  const v = { cx: W / 2, cy: top + (H - top) / 2, k: rad / R, sx: view.sign };
  const gapPx = Math.max(6, Math.min(14, rad * 0.04));
  const cur = current(view); const frac = view.pos - cur;

  // E across the gap, + to the right (sin of the RF phase), and the force on the particle along the
  // crossing it is nearest (> 0 speeds it up).
  const th = (rfPhaseNow(view) * Math.PI) / 180;
  const E = Math.sin(th);
  let push = 0;
  if (inject) {
    const ph = ((run.phi[cur] + (frac * 180 * run.fRF[cur]) / run.fOrbit[cur]) * Math.PI) / 180;
    push = frac < 0.5 ? Math.sin(ph) : -Math.sin(ph);
  }

  ctx.lineWidth = 1.5; ctx.strokeStyle = colors.axis;
  for (const side of [1, -1]) {
    const U = -side * E; // the right dee is − while E points right
    ctx.beginPath();
    ctx.arc(v.cx + (side * gapPx) / 2, v.cy, rad, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : (3 * Math.PI) / 2);
    ctx.closePath();
    ctx.fillStyle = colors.background; ctx.fill();
    ctx.save();
    if (calm) { ctx.fillStyle = colors.muted; ctx.globalAlpha = 0.35; } else {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(U); ctx.fillStyle = U > 0 ? colors.plus : colors.minus;
    }
    ctx.fill(); ctx.restore(); ctx.stroke();
    if (!calm && rad > 40) {
      label(ctx, U > 0 ? '+' : '−', v.cx + side * 0.55 * rad, v.cy + 0.7 * rad,
        { color: colors.ink, font: `bold 20px ${colors.font.family}`, W });
    }
  }
  if (inject) {
    const iy = v.cy - run.yInj * v.k;
    ctx.fillStyle = colors.ink; ctx.beginPath();
    ctx.moveTo(v.cx, iy - 5); ctx.lineTo(v.cx + 5, iy); ctx.lineTo(v.cx, iy + 5); ctx.lineTo(v.cx - 5, iy); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = colors.text; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(v.cx, v.cy, EXTRACT * rad, 0, 7); ctx.stroke(); ctx.setLineDash([]);

  // Gap arrows: E with no particle; with one, the force on it (green speeds it up, red slows it).
  if (!calm && (inject || Math.abs(E) > 0.08)) {
    const col = inject ? (push >= 0 ? colors.green : colors.red) : colors.ink;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.5;
    const dir = Math.sign(inject ? view.sign * E : E) || 1;
    const half = Math.abs(E) * gapPx * 1.4 + 1;
    for (const yy of [-0.6, -0.2, 0.2, 0.6]) {
      const ay = v.cy + yy * rad;
      ctx.beginPath(); ctx.moveTo(v.cx - dir * half, ay); ctx.lineTo(v.cx + dir * half, ay); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(v.cx + dir * (half + 4), ay); ctx.lineTo(v.cx + dir * (half - 3), ay - 4);
      ctx.lineTo(v.cx + dir * (half - 3), ay + 4); ctx.fill();
    }
  }

  let caption = '';
  if (inject && run.n >= 2) {
    const last = Math.min(cur, run.n - 2);
    const jj = Math.min(last, run.peakIndex);
    // Decimate: every k-th turn, so lines stay ≥ 3 px apart (from the mean spacing between turns).
    const spacing = jj >= 2 ? (run.r[jj] / (jj / 2)) * v.k : 99;
    let stride = Math.max(1, Math.ceil(3 / Math.max(spacing, 1e-6)));
    stride = Math.max(stride, Math.ceil(last / 2 / 1500));
    const fullFrom = Math.max(0, last - 5);
    ctx.save(); ctx.strokeStyle = colors.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < fullFrom; i++) if (Math.floor(i / 2) % stride === 0) arcPath(ctx, run, i, v);
    ctx.stroke(); ctx.restore();
    ctx.strokeStyle = colors.traces[0]; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = fullFrom; i < last; i++) arcPath(ctx, run, i, v);
    ctx.stroke();
    const turnStride = stride * run.stride; // a coarse run keeps every run.stride-th turn
    caption = turnStride > 1 ? `every ${ordinal(turnStride)} turn drawn, the last ones in full` : 'every turn drawn';
    if (!calm && cur < run.n - 1) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.beginPath(); arcPath(ctx, run, cur, v); ctx.stroke(); ctx.restore();
      const [px, py] = particleAt(run, view.pos, v);
      ctx.fillStyle = colors.ink; ctx.strokeStyle = colors.background; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill(); ctx.stroke();
    }
  }

  // Captions on the left, the key on the right (or under the captions when it is narrow).
  label(ctx, 'Top-down: dees and spiral', 10, 16, { color: colors.ink, font: bold(colors), align: 'left', W });
  const left = inject ? [caption] : ['No particle: the dees swap polarity', `every ${si(1 / (2 * view.fRF), 's')}, and E reverses`];
  if (calm) left.push('Fields and particle hidden at this speed');
  const cm = (m) => (m < 1 ? `${Number((m * 100).toPrecision(3))} cm` : `${Number(m.toPrecision(3))} m`);
  const key = [`R = R_ext/0.8 = ${cm(R)}`, `R_ext = ${cm(view.Rext)} (dashed)`, ...(inject ? ['◆ injection point'] : [])];
  ctx.font = font;
  const wide = (a) => Math.max(0, ...a.map((s) => ctx.measureText(s).width));
  const under = wide(left) + wide(key) + 30 > W;
  left.filter(Boolean).forEach((s, j) => label(ctx, s, 10, 36 + 18 * j, { color: colors.text, font, align: 'left', W }));
  key.forEach((s, j) => label(ctx, s, under ? 10 : W - 10, (under ? 36 + 18 * left.length : 36) + 18 * j,
    { color: colors.text, font, align: under ? 'left' : 'right', W }));
}

const ordinal = (n) => {
  const t = n % 100; const sfx = t >= 11 && t <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${sfx}`;
};
