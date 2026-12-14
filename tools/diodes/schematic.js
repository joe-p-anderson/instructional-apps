// Diodes Tool: the circuits both Modes draw, from a layout in schematic units (scaled uniformly to
// fit the canvas and centred), and the moving current dots drawn over them. No physics: the Mode
// says what to show.
//
// LAYOUTS[circuitId] = {
//   size: [w, h]                          the drawing's extent, in schematic units
//   source: { x, y, r }                   (bridge) the source's circle on the primary, + at the top
//   coils: [{ x, y0, y1, dir }]           (bridge) the transformer's windings: bumps toward dir (±1)
//   core: [[x, y0, y1], …]                (bridge) the transformer's core lines
//   load: { a: [x, y], b: [x, y] }        the resistor, from its + end (v_out's +) to its − end
//   diodes: { [id]: { a, k, tag, align?, value } }  anode and cathode ends (at any angle), where its
//       name/assumption tag goes (centred, or with align 'left' / 'right' its end at that point) and
//       (optional) its value label
//   wires: [[[x, y], ...], ...]           every wire, as polylines
//   grounds: [[x, y], ...]                ground symbols, hanging below each point
//   dots: [[x, y], ...]                   junction dots
//   tags: { vin?, vout }                  the V_in / V_out net tags { x, y, w, h }: a tag is a
//       voltage measured to ground, outlined in that voltage's colour (its probe)
//   probe: { plus, minus, line: [x, y0, y1], name }   (bridge) V_in's floating probe: + and − marks
//       across the transformer's secondary joined by a line, and V_in's label beside the line's
//       middle on two lines (the name, then the value), all in V_in's colour; it has no ground
//   labels: { vin?, R, vout, plus?, minus? }  where the value labels go (left aligned); the bridge
//       has no vin: its V_in label is the probe's
//   path: { [key]: [wire index] }         the wires a conducting path takes
//   flow: { [key]: [[[x, y], ...], ...] } that path for the current dots, as polylines in the
//       direction of conventional current (a gap between two polylines is current through ground)
// }   'half': Vin tag → D1 → a node with the Vout tag → R down to ground (key 'fwd').
//     'bridge': a grounded source drives a 1:1 transformer whose secondary floats; it feeds the
//     diamond bridge's top (a) and bottom (b) nodes. The left node (the anodes of D3 and D4) is
//     grounded; the right node (the cathodes of D1 and D2) is V_out, through R to ground. The
//     secondary has no center tap to ground on purpose: with the left node grounded too, one
//     would let D4 (or D3) short half the winding. Keys
//     'pos' (D1, D4 conduct) and 'neg' (D2, D3).
// MARKS[circuitId] = { [diodeId]: a point inside the diode's triangle, wire: a point on a wire
//   every conducting path takes (through the load) } — for tests that check colours. The bridge
//   adds pos and neg: a point on a diode lead only the positive (D1) or only the negative (D2)
//   half-cycle's path takes.
//
//   drawSchematic(ctx, { W, H }, circuitId, view, colors) -> frame
//       view = { diodes: { [id]: { look: 'plain'|'on'|'off'|'unset'|'flagged', tag, value } },
//         path: a key of path (drawn as the current path) or null,
//         labels: { vin, R, vout }: text for each label, or null to leave it out; '_word' is a
//           subscript, as in 'V_in = 2.00 V' (draw.js subText) }
//       colors = the plot theme plus { current, flag, diode, resistor, vin, vout }.
//       frame = { X(x), Y(y), s (px per unit) }: schematic units to canvas CSS px.
//   drawFlow(ctx, frame, circuitId, key, offset, colors, { still, dir }) the current dots along
//       flow[key], `offset` units along it (still: arrowheads that do not move, for reduced
//       motion, pointing along the path for dir 1 and against it for dir −1)
//   flowSpeed(I) -> units per second for a current I in A (0 below 1 µA: no visible current)
//   diodeRect(frame, circuitId, id) -> { left, top, width, height }   the diode's click target
//       in canvas CSS px

import { subText } from './draw.js';
import { fixed } from '../../framework/v1/format.js';

const DIODE = { len: 12, half: 5.5 }; // triangle length and half-width, in units
const SPACING = 12; // units between current dots
const STILL_SPACING = 18;

export const LAYOUTS = Object.freeze({
  half: {
    size: [164, 76],
    load: { a: [100, 30], b: [100, 54] },
    diodes: { D1: { a: [46, 19], k: [70, 19], tag: [58, 9], value: [58, 30] } },
    wires: [
      [[26, 19], [46, 19]], // 0: Vin to D1
      [[70, 19], [100, 19]], // 1: D1 to the output node
      [[100, 19], [116, 19]], // 2: the node to the Vout tag
      [[100, 19], [100, 30]], // 3: the node to R
      [[100, 54], [100, 62]], // 4: R to ground
    ],
    grounds: [[100, 62]],
    dots: [[100, 19]],
    tags: { vin: { x: 4, y: 14, w: 22, h: 10 }, vout: { x: 116, y: 14, w: 26, h: 10 } },
    labels: { vin: [4, 42], R: [106, 42], vout: [116, 7] },
    path: { fwd: [0, 1, 3, 4] },
    flow: { fwd: [[[26, 19], [100, 19], [100, 62]]] },
  },
  // Nodes: a the top (139, 20), b the bottom (139, 80), the left (111, 50) grounded, the right
  // (167, 50) to the output node (194, 50). Between the secondary (x 58) and the left node's
  // ground (x 100) is room for V_in's probe line and its two-line label.
  bridge: {
    size: [266, 104],
    source: { x: 18, y: 50, r: 9 },
    coils: [{ x: 42, y0: 28, y1: 72, dir: 1 }, { x: 58, y0: 28, y1: 72, dir: -1 }],
    core: [[48, 24, 76], [52, 24, 76]],
    load: { a: [194, 60], b: [194, 82] },
    diodes: {
      D3: { a: [111, 50], k: [139, 20], tag: [120, 29], align: 'right' },
      D1: { a: [139, 20], k: [167, 50], tag: [158, 29], align: 'left' },
      D4: { a: [111, 50], k: [139, 80], tag: [120, 71], align: 'right' },
      D2: { a: [139, 80], k: [167, 50], tag: [158, 71], align: 'left' },
    },
    wires: [
      [[18, 41], [18, 20], [42, 20], [42, 28]], // 0: the primary, top
      [[18, 59], [18, 80], [42, 80], [42, 72]], // 1: the primary, bottom
      [[58, 28], [58, 20], [139, 20]], // 2: the secondary to a
      [[58, 72], [58, 80], [139, 80]], // 3: the secondary to b
      [[111, 50], [100, 50], [100, 58]], // 4: the left node to ground
      [[167, 50], [194, 50]], // 5: the right node to the output node
      [[194, 50], [200, 50]], // 6: the output node to the Vout tag
      [[194, 50], [194, 60]], // 7: the output node to R
      [[194, 82], [194, 88]], // 8: R to ground
      [[30, 80], [30, 86]], // 9: the primary to ground
    ],
    grounds: [[30, 86], [100, 58], [194, 88]],
    dots: [[139, 20], [139, 80], [111, 50], [167, 50], [194, 50], [30, 80]],
    tags: { vout: { x: 200, y: 45, w: 26, h: 10 } },
    probe: { plus: [66, 31], minus: [66, 69], line: [66, 35, 65], name: [70, 45] },
    labels: { R: [200, 72], vout: [200, 37], plus: [11, 41], minus: [11, 59] },
    path: { pos: [2, 3, 4, 5, 7, 8], neg: [2, 3, 4, 5, 7, 8] },
    flow: {
      pos: [[[139, 20], [167, 50], [194, 50], [194, 88]],
        [[100, 58], [100, 50], [111, 50], [139, 80], [58, 80], [58, 20], [139, 20]]],
      neg: [[[139, 80], [167, 50], [194, 50], [194, 88]],
        [[100, 58], [100, 50], [111, 50], [139, 20], [58, 20], [58, 80], [139, 80]]],
    },
  },
});

export const MARKS = Object.freeze({
  half: { D1: { x: 54, y: 19 }, wire: { x: 85, y: 19 } },
  bridge: {
    D1: { x: 151.6, y: 33.5 }, D2: { x: 151.6, y: 66.5 }, D3: { x: 123.6, y: 36.5 }, D4: { x: 123.6, y: 63.5 },
    wire: { x: 180, y: 50 }, pos: { x: 142.4, y: 23.6 }, neg: { x: 142.4, y: 76.4 },
  },
});

export const ohms = (R) => (R < 1000 ? `${fixed(R, 0)} Ω` : `${fixed(R / 1000, 2)} kΩ`);
/** A diode's value: its current when on, its voltage when off ('V_d', subscripted, for the canvas;
 *  'Vd' with sub false, for plain-text read-outs). */
export const diodeValue = (d, { sub = true } = {}) =>
  (d.state === 'on' ? `I = ${fixed(d.I * 1e3, 2)} mA` : `${sub ? 'V_d' : 'Vd'} = ${fixed(d.Vd, 2)} V`);
export const volts = (v) => `${fixed(v, 2)} V`;

/** Units per second for a current I (A): log-scaled, 0 below 1 µA, fastest from 10 mA. */
export function flowSpeed(I) {
  const a = Math.abs(I);
  if (!(a >= 1e-6)) return 0;
  const t = Math.min(1, Math.max(0.1, (Math.log10(a) + 6) / 4));
  return Math.sign(I) * t * 40;
}

function frameFor(layout, W, H) {
  const [w, h] = layout.size;
  const s = Math.min(W / w, H / h);
  const ox = (W - w * s) / 2; const oy = (H - h * s) / 2;
  return { X: (x) => ox + x * s, Y: (y) => oy + y * s, s };
}

function stroke(ctx, f, pts, color, width) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(f.X(x), f.Y(y)) : ctx.moveTo(f.X(x), f.Y(y))));
  ctx.stroke();
  ctx.restore();
}

/** The schematic's text size in px: 16 to 22, growing with the drawing. */
const fontPx = (f) => Math.round(Math.min(22, Math.max(16, f.s * 5.5)));

function text(ctx, f, [x, y], str, colors, align = 'center', color = colors.text) {
  subText(ctx, str, f.X(x), f.Y(y), { size: fontPx(f), family: colors.font.family, color, align });
}

function drawSource(ctx, f, { x, y, r }, colors) {
  ctx.save();
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 2.5;
  ctx.fillStyle = colors.background;
  ctx.beginPath(); ctx.arc(f.X(x), f.Y(y), r * f.s, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.beginPath(); // one cycle of a sine inside the circle
  for (let i = 0; i <= 40; i++) {
    const u = (i / 40) * 2 - 1;
    const px = f.X(x + u * r * 0.6); const py = f.Y(y - Math.sin(Math.PI * (u + 1)) * r * 0.35);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawCoil(ctx, f, { x, y0, y1, dir }, colors, n = 4) {
  const r = (y1 - y0) / (2 * n);
  ctx.save();
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    ctx.arc(f.X(x), f.Y(y0 + r * (2 * i + 1)), r * f.s, -Math.PI / 2, Math.PI / 2, dir < 0);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGround(ctx, f, [x, y], colors) {
  for (const [k, half] of [[0, 6], [1, 4], [2, 2]]) stroke(ctx, f, [[x - half, y + k * 2.5], [x + half, y + k * 2.5]], colors.ink, 2);
}

function drawTag(ctx, f, { x, y, w, h }, label, color, colors) {
  ctx.save();
  const X0 = f.X(x); const Y0 = f.Y(y); const Wd = w * f.s; const Ht = h * f.s;
  ctx.fillStyle = colors.background; ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(X0, Y0, Wd, Ht, Math.min(6, Ht / 3)); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, f, [x + w / 2, y + h / 2], label, colors);
}

function drawResistor(ctx, f, { a, b }, color) {
  const pts = [a];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    pts.push([a[0] + (i % 2 ? -3 : 3), a[1] + (b[1] - a[1]) * t]);
  }
  pts.push(b);
  stroke(ctx, f, pts, color, 2.5);
}

function drawDiode(ctx, f, d, look, colors) {
  const [ax, ay] = d.a; const [kx, ky] = d.k;
  const len = Math.hypot(kx - ax, ky - ay);
  const ux = (kx - ax) / len; const uy = (ky - ay) / len; // anode → cathode
  const nx = -uy; const ny = ux;
  const base = [ax + ux * ((len - DIODE.len) / 2), ay + uy * ((len - DIODE.len) / 2)];
  const tip = [base[0] + ux * DIODE.len * 0.8, base[1] + uy * DIODE.len * 0.8];
  const corners = [
    [base[0] + nx * DIODE.half, base[1] + ny * DIODE.half],
    [base[0] - nx * DIODE.half, base[1] - ny * DIODE.half],
    tip,
  ];
  stroke(ctx, f, [d.a, base], look.lead, look.lead === colors.ink ? 3 : 6);
  stroke(ctx, f, [tip, d.k], look.lead, look.lead === colors.ink ? 3 : 6);
  ctx.save();
  ctx.beginPath();
  corners.forEach(([x, y], i) => (i ? ctx.lineTo(f.X(x), f.Y(y)) : ctx.moveTo(f.X(x), f.Y(y))));
  ctx.closePath();
  ctx.fillStyle = look.fill; ctx.fill();
  ctx.strokeStyle = look.line; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  if (look.dashed) ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.restore();
  stroke(ctx, f, [[tip[0] + nx * DIODE.half, tip[1] + ny * DIODE.half], [tip[0] - nx * DIODE.half, tip[1] - ny * DIODE.half]],
    look.line, 3);
}

const LOOKS = {
  plain: (c) => ({ fill: c.diode, line: c.diode }),
  on: (c) => ({ fill: c.diode, line: c.diode }),
  off: (c) => ({ fill: c.background, line: c.diode }),
  unset: (c) => ({ fill: c.background, line: c.muted, dashed: true }),
  flagged: (c) => ({ fill: c.flag, line: c.flag }),
};

export function drawSchematic(ctx, { W, H }, circuitId, view, colors) {
  const L = LAYOUTS[circuitId];
  const f = frameFor(L, W, H);
  const onPath = new Set(view.path ? L.path[view.path] : []);
  L.wires.forEach((w, i) => stroke(ctx, f, w, onPath.has(i) ? colors.current : colors.ink, onPath.has(i) ? 6 : 3));
  for (const [x, y0, y1] of L.core ?? []) stroke(ctx, f, [[x, y0], [x, y1]], colors.ink, 2);
  for (const c of L.coils ?? []) drawCoil(ctx, f, c, colors);
  if (L.source) {
    drawSource(ctx, f, L.source, colors);
    text(ctx, f, L.labels.plus, '+', colors);
    text(ctx, f, L.labels.minus, '−', colors);
  }
  drawResistor(ctx, f, L.load, colors.resistor);
  for (const g of L.grounds) drawGround(ctx, f, g, colors);
  for (const [x, y] of L.dots) {
    ctx.save();
    ctx.fillStyle = colors.ink;
    ctx.beginPath(); ctx.arc(f.X(x), f.Y(y), Math.max(3, f.s * 0.9), 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }
  if (L.tags.vin) drawTag(ctx, f, L.tags.vin, 'V_in', colors.vin, colors);
  drawTag(ctx, f, L.tags.vout, 'V_out', colors.vout, colors);
  const lb = view.labels ?? {};
  if (L.probe) { // V_in across the floating secondary: no ground in it
    const P = L.probe; const [lx, y0, y1] = P.line;
    text(ctx, f, P.plus, '+', colors, 'center', colors.vin);
    text(ctx, f, P.minus, '−', colors, 'center', colors.vin);
    stroke(ctx, f, [[lx, y0], [lx, y1]], colors.vin, 1.5);
    // 'V_in = 3.00 V' on two lines: 'V_in =' and then the value.
    const [name, value] = (lb.vin ?? 'V_in').split(/(?<= = )/);
    const lineH = (fontPx(f) * 1.25) / f.s;
    text(ctx, f, value ? P.name : [P.name[0], P.name[1] + lineH / 2], name.trim(), colors, 'left', colors.vin);
    if (value) text(ctx, f, [P.name[0], P.name[1] + lineH], value, colors, 'left', colors.vin);
  }

  for (const [id, d] of Object.entries(L.diodes)) {
    const v = view.diodes?.[id] ?? { look: 'plain' };
    const look = LOOKS[v.look](colors);
    look.lead = view.path && (v.look === 'on' || v.look === 'plain') ? colors.current : colors.ink;
    drawDiode(ctx, f, d, look, colors);
    if (v.tag) text(ctx, f, d.tag, v.tag, colors, d.align ?? 'center', v.look === 'flagged' ? colors.flag : colors.text);
    if (v.value && d.value) text(ctx, f, d.value, v.value, colors);
  }

  if (lb.vin && L.labels.vin) text(ctx, f, L.labels.vin, lb.vin, colors, 'left', colors.vin);
  if (lb.R) text(ctx, f, L.labels.R, lb.R, colors, 'left');
  if (lb.vout) text(ctx, f, L.labels.vout, lb.vout, colors, 'left', colors.vout);
  return f;
}

/** The point and unit direction `d` units along a list of polylines (wrapping at the end). */
function along(polys, total, d) {
  let rest = ((d % total) + total) % total;
  for (const pts of polys) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (rest <= len) return { x: x0 + ((x1 - x0) * rest) / len, y: y0 + ((y1 - y0) * rest) / len, ux: (x1 - x0) / len, uy: (y1 - y0) / len };
      rest -= len;
    }
  }
  return null;
}

const lengthOf = (polys) => polys.reduce((sum, pts) => sum + pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0), 0);

export function drawFlow(ctx, f, circuitId, key, offset, colors, { still = false, dir = 1 } = {}) {
  const polys = LAYOUTS[circuitId].flow[key];
  if (!polys) return;
  const total = lengthOf(polys);
  const gap = still ? STILL_SPACING : SPACING;
  const n = Math.floor(total / gap);
  const step = total / n; // an even spacing that closes up around the loop
  const r = Math.max(3, f.s * 1.2);
  ctx.save();
  ctx.lineWidth = 2; ctx.strokeStyle = colors.current; ctx.fillStyle = colors.background;
  for (let k = 0; k < n; k++) {
    const p = along(polys, total, (still ? step / 2 : offset) + k * step);
    if (!p) continue;
    const x = f.X(p.x); const y = f.Y(p.y);
    ctx.beginPath();
    if (still) { // an arrowhead pointing along the current
      const ux = p.ux * dir; const uy = p.uy * dir;
      const a = r * 1.6;
      ctx.moveTo(x + ux * a, y + uy * a);
      ctx.lineTo(x - ux * a - uy * a, y - uy * a + ux * a);
      ctx.lineTo(x - ux * a + uy * a, y - uy * a - ux * a);
      ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, 2 * Math.PI);
    }
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function diodeRect(f, circuitId, id) {
  const d = LAYOUTS[circuitId].diodes[id];
  const pad = DIODE.half + 1.5;
  let x0; let x1; let y0; let y1;
  if (d.a[0] === d.k[0] || d.a[1] === d.k[1]) { // along an axis: the whole diode and its leads
    x0 = Math.min(d.a[0], d.k[0]) - (d.a[1] === d.k[1] ? 0 : pad);
    x1 = Math.max(d.a[0], d.k[0]) + (d.a[1] === d.k[1] ? 0 : pad);
    y0 = Math.min(d.a[1], d.k[1]) - (d.a[0] === d.k[0] ? 0 : pad);
    y1 = Math.max(d.a[1], d.k[1]) + (d.a[0] === d.k[0] ? 0 : pad);
  } else { // at an angle: a square on the triangle, so neighbours' targets do not overlap
    const mx = (d.a[0] + d.k[0]) / 2; const my = (d.a[1] + d.k[1]) / 2;
    x0 = mx - 9; x1 = mx + 9; y0 = my - 9; y1 = my + 9;
  }
  return { left: f.X(x0), top: f.Y(y0), width: (x1 - x0) * f.s, height: (y1 - y0) * f.s };
}
