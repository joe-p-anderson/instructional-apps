// Semiconductors Tool: the real-space row, a strip under a band diagram showing where the charges
// are. A faint grid of neutral host atoms; dopants as substitutions in it, drawn ⊕ (donor) and
// ⊖ (acceptor); and behind them the mobile charge that balances the ions, as a faint continuous
// carrier wash (blue for electrons, a paler rose for holes), never as individual marks. Charge
// appears only here, never on the band diagram's dopant levels.
//
// Ion counts and wash opacities track the engine's densities on its display scale (engine
// displayLevel), so a minority that is a billion times rarer than the majority still shows as a
// fainter wash rather than none at all, while an intrinsic slab's two washes match. Everything is
// given per x, so the same row sits under Bulk's uniform slab or under the Junction's band diagram
// (ticket 06) on a shared x-axis: give the row a frame with the diagram's x range and its own L
// and R. The wash is also scaled by how much of the local ion charge the carriers cover,
// min(1, (n + p) / (N_D + N_A)) (1 with no ions): 1 in any neutral slab, so Bulk is unchanged,
// and falling exponentially into a depletion region, so there the ions stand with no wash behind
// them. (The log display scale alone would leave a wash about half the majority's in the middle
// of the junction, where n = p = n_i.)
//
//   uniformRow(stats) -> sample        a sample for one uniform slab (engine bulkStatistics)
//   rowScene(f, sample, look) -> scene the marks, in canvas px. f is a frame (draw.js) whose rect
//       is the row and whose x range is the band diagram's; sample(x) -> { Nd, Na, n, p } gives the
//       ionized donor and acceptor densities and the electron and hole densities at x (the
//       engine's units: fractions of a band's states). Ions sit on a fixed grid of pitch
//       look.row.pitch (px), and each site is substituted where its fixed threshold (a
//       low-discrepancy sequence) falls under the local share, so raising a density only adds ions
//       and the ones drawn keep their places. The wash is sampled every look.row.wash.step px.
//   rowGeometry(scene) -> { rect, pitch, counts: { hosts, donors, acceptors },
//       sites: [{ x, y, kind: 'host' | 'donor' | 'acceptor' }],
//       wash: [{ L, R, electron, hole }] }   JSON-safe; counts.hosts counts the neutral host atoms
//       left. wash tiles the row from rect.L to rect.R; electron and hole are each strip's wash
//       level in [0, 1] (displayLevel(density)^gamma times the cover above; the drawn opacity is
//       that times its alpha).
//   drawRow(ctx, scene, look)          draws the wash, the lattice and the ions (both views alike:
//       the row is a real-space picture, not part of the water metaphor). The ⊕/⊖ signs are drawn
//       as strokes, not text.
//   drawRowLegend(ctx, at, look, colors, { maxX, lineH }) -> { width, lines }   the key (donor
//       ion, acceptor ion, electrons, holes) from canvas point at (left, middle of its first
//       line), wrapping onto lines lineH (20) px apart where an item would pass maxX
//   rowLegendLines(ctx, at, look, colors, { maxX, lineH }) -> lines   how many lines it takes
// Styling knobs: STYLE.row in water-style.js.

import { displayLevel } from './engine.js';
import { text, textWidth } from './draw.js';

const TAU = 2 * Math.PI;
const frac = (v) => v - Math.floor(v);
const GOLDEN = 0.6180339887498949;
const round6 = (v) => Math.round(v * 1e6) / 1e6;

export const uniformRow = (stats) => {
  const at = { Nd: stats.Nd ?? 0, Na: stats.Na ?? 0, n: stats.n, p: stats.p };
  return () => at;
};

// How much of the local ion charge the mobile carriers cover: (n + p) / (N_D + N_A), at most 1
// (1 with no ions). It is 1 in a neutral region and falls exponentially into a depletion region,
// where the carriers are scarce next to the ions.
const coverOf = ({ Nd = 0, Na = 0, n, p }) => (Nd + Na > 0 ? Math.min(1, (n + p) / (Nd + Na)) : 1);

export function rowScene(f, sample, look) {
  const { L, R, T, B } = f.rect;
  const st = look.row;
  const pitch = st.pitch;
  const cols = Math.max(1, Math.floor((R - L) / pitch - 0.5));
  const rows = Math.max(1, Math.floor((B - T) / pitch));
  const x0 = L + (R - L - (cols - 1) * pitch) / 2;
  const y0 = T + (B - T - (rows - 1) * pitch) / 2;
  const at = (px) => sample(f.ix(px));
  const sites = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const k = c * rows + r;
      const x = x0 + c * pitch; const y = y0 + r * pitch;
      const d = at(x);
      // A substitution where the site's threshold falls under the local dopant share.
      const sd = st.dopantShare * displayLevel(d.Nd);
      const sa = st.dopantShare * displayLevel(d.Na);
      const td = frac(k * GOLDEN);
      sites.push({ x, y, kind: td < sd ? 'donor' : td < sd + sa ? 'acceptor' : 'host' });
    }
  }
  // The carrier wash, strip by strip, each sampled at its middle.
  const w = st.wash;
  const level = (v, cover) => round6(displayLevel(v) ** w.gamma * cover);
  const wash = [];
  for (let a = L; a < R; a += w.step) {
    const b = Math.min(R, a + w.step);
    const d = at((a + b) / 2);
    const cover = coverOf(d);
    wash.push({ L: a, R: b, electron: level(d.n, cover), hole: level(d.p, cover) });
  }
  return { f, pitch, sites, wash };
}

export function rowGeometry(scene) {
  const { L, R, T, B } = scene.f.rect;
  const count = (kind) => scene.sites.filter((s) => s.kind === kind).length;
  return {
    rect: { L, R, T, B }, pitch: scene.pitch,
    counts: { hosts: count('host'), donors: count('donor'), acceptors: count('acceptor') },
    sites: scene.sites.map((s) => ({ ...s })),
    wash: scene.wash.map((s) => ({ ...s })),
  };
}

function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

function ion(ctx, x, y, kind, st, colors) {
  const s = st.ion;
  circle(ctx, x, y, s.radius);
  ctx.fillStyle = colors.background; ctx.fill();
  ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.stroke();
  const a = s.radius * 0.55;
  ctx.beginPath();
  ctx.moveTo(x - a, y); ctx.lineTo(x + a, y);
  if (kind === 'donor') { ctx.moveTo(x, y - a); ctx.lineTo(x, y + a); }
  ctx.stroke();
}

// The wash over one rectangle: stripes alternating electron (even) and hole (odd), from y = T.
function washRect(ctx, L, R, T, B, levels, w) {
  for (let y = T, i = 0; y < B; y += w.stripe, i++) {
    const carrier = i % 2 ? 'hole' : 'electron';
    const a = w[carrier].alpha * levels[carrier];
    if (!(a > 0)) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = w[carrier].color;
    ctx.fillRect(L, y, R - L, Math.min(w.stripe, B - y));
  }
}

export function drawRow(ctx, scene, look) {
  const st = look.row; const colors = look.theme;
  const { L, R, T, B } = scene.f.rect;
  ctx.save();
  for (const s of scene.wash) washRect(ctx, s.L, s.R, T + 1, B - 1, s, st.wash);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = st.frame.alpha; ctx.strokeStyle = st.frame.color; ctx.lineWidth = 1;
  ctx.strokeRect(L + 0.5, T + 0.5, R - L - 1, B - T - 1);
  ctx.restore();
  // The host lattice, faint and neutral.
  ctx.save();
  ctx.globalAlpha = st.host.alpha;
  for (const s of scene.sites) {
    if (s.kind !== 'host') continue;
    circle(ctx, s.x, s.y, st.host.radius); ctx.fillStyle = st.host.color; ctx.fill();
  }
  ctx.restore();
  for (const s of scene.sites) if (s.kind !== 'host') ion(ctx, s.x, s.y, s.kind, st, colors);
}

const LEGEND = { gap: 8, after: 16 };

// Where each key item goes, wrapping onto a new line (lineH px lower) past maxX.
function legendLayout(ctx, at, look, colors, { maxX = Infinity, lineH = 20 } = {}) {
  const st = look.row; const w = st.wash;
  // A key item too wide for a line of its own drops "ion".
  const items = [
    { label: 'donor ion', short: 'donor', kind: 'donor', r: st.ion.radius },
    { label: 'acceptor ion', short: 'acceptor', kind: 'acceptor', r: st.ion.radius },
    { label: 'electrons', kind: 'electron', r: w.swatch / 2 },
    { label: 'holes', kind: 'hole', r: w.swatch / 2 },
  ];
  let x = at.x; let line = 0; let width = 0;
  for (const it of items) {
    const spanOf = (s) => 2 * it.r + LEGEND.gap + textWidth(ctx, s, colors);
    if (it.short && at.x + spanOf(it.label) > maxX) it.label = it.short;
    const span = spanOf(it.label);
    if (x > at.x && x + span > maxX) { x = at.x; line += 1; }
    Object.assign(it, { x, y: at.y + line * lineH });
    width = Math.max(width, x + span - at.x);
    x += span + LEGEND.after;
  }
  return { items, lines: line + 1, width };
}

export const rowLegendLines = (ctx, at, look, colors, opts) => legendLayout(ctx, at, look, colors, opts).lines;

export function drawRowLegend(ctx, at, look, colors, opts) {
  const st = look.row; const w = st.wash;
  const { items, lines, width } = legendLayout(ctx, at, look, colors, opts);
  for (const { label, kind, r, x, y } of items) {
    if (kind === 'donor' || kind === 'acceptor') ion(ctx, x + r, y, kind, st, colors);
    else {
      ctx.save();
      ctx.fillStyle = w[kind].color; ctx.globalAlpha = w[kind].alpha;
      ctx.fillRect(x, y - 6, w.swatch, 12);
      ctx.restore();
    }
    text(ctx, label, { x: x + 2 * r + LEGEND.gap, y }, colors, { align: 'left' });
  }
  return { width, lines };
}
