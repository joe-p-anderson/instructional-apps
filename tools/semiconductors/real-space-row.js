// Semiconductors Tool: the real-space row, a strip under a band diagram showing where the charges
// are. A faint grid of neutral host atoms; dopants as substitutions in it, drawn ⊕ (donor) and
// ⊖ (acceptor); the mobile carriers as electron dots and hole circles between the atoms. Charge
// appears only here, never on the band diagram's dopant levels.
//
// Counts track the engine's densities on its display scale (engine displayLevel), so a minority
// that is a billion times rarer than the majority still shows as visibly fewer, not as none at
// all, while an intrinsic slab's electrons and holes match. Everything is given per x, so the
// same row sits under Bulk's uniform slab or under the Junction's band diagram (ticket 06) on a
// shared x-axis: give the row a frame with the diagram's x range and its own L and R.
//
//   uniformRow(stats) -> sample        a sample for one uniform slab (engine bulkStatistics)
//   rowScene(f, sample, look) -> scene the marks, in canvas px. f is a frame (draw.js) whose rect
//       is the row and whose x range is the band diagram's; sample(x) -> { Nd, Na, n, p } gives the
//       ionized donor and acceptor densities and the electron and hole densities at x (the
//       engine's units: fractions of a band's states). Marks sit on a fixed grid of pitch
//       look.row.pitch (px), and each slot is filled where its fixed threshold (a low-discrepancy
//       sequence) falls under the local share, so raising a density only adds marks and the ones
//       drawn keep their places. Holes use the electrons' thresholds in reverse order, so equal
//       densities give equal counts without pairing every hole with an electron.
//   rowGeometry(scene) -> { rect, pitch, counts: { hosts, donors, acceptors, electrons, holes },
//       sites: [{ x, y, kind: 'host' | 'donor' | 'acceptor' }], electrons: [{ x, y }],
//       holes: [{ x, y }] }   JSON-safe; counts.hosts counts the neutral host atoms left
//   drawRow(ctx, scene, look)          draws the lattice, the ions and the carriers (both views
//       alike: the row is a real-space picture, not part of the water metaphor). The ⊕/⊖ signs
//       are drawn as strokes, not text.
//   drawRowLegend(ctx, at, look, colors) -> width   a one-line key (donor ion, acceptor ion,
//       electron, hole) from canvas point at (left, middle)
// Styling knobs: STYLE.row in water-style.js.

import { displayLevel } from './engine.js';
import { text } from './draw.js';

const TAU = 2 * Math.PI;
const frac = (v) => v - Math.floor(v);
const GOLDEN = 0.6180339887498949;
const SILVER = 0.41421356237309515;
// A small, fixed wobble so carriers don't line up like the lattice.
const wobble = (k, salt) => frac(Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453) - 0.5;

export const uniformRow = (stats) => {
  const at = { Nd: stats.Nd ?? 0, Na: stats.Na ?? 0, n: stats.n, p: stats.p };
  return () => at;
};

export function rowScene(f, sample, look) {
  const { L, R, T, B } = f.rect;
  const st = look.row;
  const pitch = st.pitch;
  // At least ¾ pitch of margin each side, so the carriers half a pitch out stay inside the row.
  const cols = Math.max(1, Math.floor((R - L) / pitch - 0.5));
  const rows = Math.max(1, Math.floor((B - T) / pitch));
  const x0 = L + (R - L - (cols - 1) * pitch) / 2;
  const y0 = T + (B - T - (rows - 1) * pitch) / 2;
  const K = cols * rows;
  const at = (px) => sample(f.ix(px));
  const sites = []; const electrons = []; const holes = [];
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
      // Carriers between the atoms: electrons half a pitch right of a site, holes half a pitch
      // left, nudged off the grid lines; each by its own density there.
      const ex = x + pitch / 2; const hx = x - pitch / 2;
      const jy = (salt) => y + pitch * st.wobble * wobble(k, salt);
      if (frac(k * SILVER) < st.carrierShare * displayLevel(at(ex).n)) electrons.push({ x: ex, y: jy(1) });
      if (frac((K - 1 - k) * SILVER) < st.carrierShare * displayLevel(at(hx).p)) holes.push({ x: hx, y: jy(2) });
    }
  }
  return { f, pitch, sites, electrons, holes };
}

export function rowGeometry(scene) {
  const { L, R, T, B } = scene.f.rect;
  const count = (kind) => scene.sites.filter((s) => s.kind === kind).length;
  return {
    rect: { L, R, T, B }, pitch: scene.pitch,
    counts: { hosts: count('host'), donors: count('donor'), acceptors: count('acceptor'),
      electrons: scene.electrons.length, holes: scene.holes.length },
    sites: scene.sites.map((s) => ({ ...s })),
    electrons: scene.electrons.map((m) => ({ ...m })),
    holes: scene.holes.map((m) => ({ ...m })),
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

function electron(ctx, x, y, st) {
  circle(ctx, x, y, st.electron.radius); ctx.fillStyle = st.electron.color; ctx.fill();
}

function hole(ctx, x, y, st, colors) {
  circle(ctx, x, y, st.hole.radius);
  ctx.fillStyle = colors.background; ctx.fill();
  ctx.strokeStyle = st.hole.color; ctx.lineWidth = st.hole.width; ctx.stroke();
}

export function drawRow(ctx, scene, look) {
  const st = look.row; const colors = look.theme;
  const { L, R, T, B } = scene.f.rect;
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
  for (const m of scene.holes) hole(ctx, m.x, m.y, st, colors);
  for (const m of scene.electrons) electron(ctx, m.x, m.y, st);
}

export function drawRowLegend(ctx, at, look, colors) {
  const st = look.row;
  let x = at.x; const { y } = at;
  const gap = 8; const after = 16;
  const items = [
    ['donor ion', (cx) => ion(ctx, cx, y, 'donor', st, colors), st.ion.radius],
    ['acceptor ion', (cx) => ion(ctx, cx, y, 'acceptor', st, colors), st.ion.radius],
    ['electron', (cx) => electron(ctx, cx, y, st), st.electron.radius],
    ['hole', (cx) => hole(ctx, cx, y, st, colors), st.hole.radius],
  ];
  for (const [label, mark, r] of items) {
    mark(x + r);
    x += 2 * r + gap;
    text(ctx, label, { x, y }, colors, { align: 'left' });
    x += ctx.measureText(label).width + after;
  }
  return x - at.x - after;
}
