// Diodes Tool: the Rectifier Mode's schematic, drawn per circuit from a layout in schematic units
// (scaled uniformly to fit the canvas and centred). No physics: the Mode passes in what to show.
//
// LAYOUTS[circuitId] = {
//   size: [w, h]                          the drawing's extent, in schematic units
//   source: { x, y, r }                   v_in's circle, + at the top (its + and − marks on the left)
//   load: { a: [x, y], b: [x, y] }        the resistor, from its + end (v_out's +) to its − end
//   diodes: { [id]: { a: [x, y], k: [x, y], tag: [x, y], value: [x, y] } }   anode and cathode
//       ends (at any angle), where its name/assumption tag and its value label go
//   wires: [[[x, y], ...], ...]           every wire, as polylines
//   path(result) -> [wire index]          the wires carrying current in a consistent result
//   dots: [[x, y], ...]                   junction dots (optional)
//   labels: { vin: [x, y], R: [x, y], vout: [x, y], plus: [x, y], minus: [x, y] }
// }   'half' and 'bridge'. The bridge is drawn as two rows of diodes (D3 → D1 above, D4 → D2
//   below, all pointing right) with the source upright between their middles, the + rail on the
//   right to the load's top and the − rail on the left, back under everything to its bottom: no
//   wire crosses another.
// MARKS[circuitId] = { [diodeId]: a point inside the diode's triangle, wire: a point on a wire
//   that is on the current path (through the load) } — for tests that check colours. The
//   bridge adds pos and neg: a point on a wire only the positive (D1, D4) or only the negative
//   (D2, D3) half-cycle's path takes.
//
//   drawSchematic(ctx, { W, H }, circuitId, view, colors) -> frame
//       view = { vin, R, assumed: { [id]: 'unset'|'on'|'off' }, flagged: [id], result (the
//       engine's consistent result, or null), showValues }
//       colors = the plot theme plus { current, flag }.
//       frame = { X(x), Y(y), s (px per unit) }: schematic units to canvas CSS px.
//   diodeRect(frame, circuitId, id) -> { left, top, width, height }   the diode's click target
//       in canvas CSS px

const DIODE = { len: 12, half: 5.5 }; // triangle length and half-width, in units

export const LAYOUTS = Object.freeze({
  half: {
    size: [118, 64],
    source: { x: 14, y: 32, r: 7 },
    load: { a: [78, 22], b: [78, 42] },
    diodes: { D1: { a: [38, 10], k: [54, 10], tag: [46, 2.5], value: [46, 18] } },
    wires: [
      [[14, 25], [14, 10], [38, 10]],
      [[54, 10], [78, 10], [78, 22]],
      [[78, 42], [78, 54], [14, 54], [14, 39]],
    ],
    path: (r) => (r.diodes.D1.state === 'on' ? [0, 1, 2] : []),
    labels: { vin: [24, 32], R: [84, 27], vout: [84, 37], plus: [73, 18], minus: [73, 46] },
  },
  // Nodes: a (34, 14), 0 (34, 58), p the right rail (x 66), n the left rail (x 4).
  bridge: {
    size: [116, 76],
    source: { x: 34, y: 36, r: 7 },
    load: { a: [84, 26], b: [84, 46] },
    diodes: {
      D3: { a: [10, 14], k: [26, 14], tag: [18, 6.5], value: [18, 22] },
      D1: { a: [42, 14], k: [58, 14], tag: [50, 6.5], value: [50, 22] },
      D4: { a: [10, 58], k: [26, 58], tag: [18, 50.5], value: [18, 66] },
      D2: { a: [42, 58], k: [58, 58], tag: [50, 50.5], value: [50, 66] },
    },
    wires: [
      [[34, 14], [34, 29]], // 0: a to the source's +
      [[34, 43], [34, 58]], // 1: the source's − to 0
      [[26, 14], [34, 14]], // 2: D3 to a
      [[34, 14], [42, 14]], // 3: a to D1
      [[58, 14], [66, 14]], // 4: D1 to p
      [[66, 14], [84, 14], [84, 26]], // 5: p to the load
      [[66, 58], [66, 14]], // 6: the p rail, from D2
      [[58, 58], [66, 58]], // 7: D2 to the p rail
      [[34, 58], [42, 58]], // 8: 0 to D2
      [[26, 58], [34, 58]], // 9: D4 to 0
      [[4, 14], [10, 14]], // 10: the n rail to D3
      [[4, 58], [10, 58]], // 11: the n rail to D4
      [[4, 14], [4, 58]], // 12: the n rail, up to D3
      [[84, 46], [84, 72], [4, 72], [4, 58]], // 13: the load back to the n rail
    ],
    path: (r) => (r.diodes.D1.state === 'on' && r.diodes.D4.state === 'on' ? [0, 3, 4, 5, 13, 11, 9, 1]
      : r.diodes.D2.state === 'on' && r.diodes.D3.state === 'on' ? [1, 8, 7, 6, 5, 13, 12, 10, 2, 0]
        : []),
    dots: [[34, 14], [34, 58], [66, 14], [4, 58]],
    labels: { vin: [43, 36], R: [90, 31], vout: [90, 41], plus: [79, 22], minus: [79, 50] },
  },
});

export const MARKS = Object.freeze({
  half: { D1: { x: 43, y: 10 }, wire: { x: 47, y: 54 } },
  bridge: {
    D1: { x: 47, y: 14 }, D2: { x: 47, y: 58 }, D3: { x: 15, y: 14 }, D4: { x: 15, y: 58 },
    wire: { x: 44, y: 72 }, pos: { x: 38, y: 14 }, neg: { x: 4, y: 36 },
  },
});

const fixed = (v, d) => {
  const s = v.toFixed(d);
  return (Number(s) === 0 ? (0).toFixed(d) : s).replace('-', '−');
};
export const ohms = (R) => (R < 1000 ? `${fixed(R, 0)} Ω` : `${fixed(R / 1000, 2)} kΩ`);
export const diodeValue = (d) => (d.state === 'on' ? `I = ${fixed(d.I * 1e3, 2)} mA` : `Vd = ${fixed(d.Vd, 2)} V`);
export const volts = (v) => `${fixed(v, 2)} V`;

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

function text(ctx, f, [x, y], str, colors, align = 'center', color = colors.text) {
  ctx.save();
  ctx.font = `${Math.round(Math.min(20, Math.max(colors.font.size + 1, f.s * 1.8)))}px ${colors.font.family}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, f.X(x), f.Y(y));
  ctx.restore();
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
  text(ctx, f, [x - r - 2.5, y - r + 1], '+', colors);
  text(ctx, f, [x - r - 2.5, y + r - 1], '−', colors);
}

function drawResistor(ctx, f, { a, b }, colors) {
  const pts = [a];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    pts.push([a[0] + (i % 2 ? -3 : 3), a[1] + (b[1] - a[1]) * t]);
  }
  pts.push(b);
  stroke(ctx, f, pts, colors.ink, 2.5);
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

export function drawSchematic(ctx, { W, H }, circuitId, view, colors) {
  const L = LAYOUTS[circuitId];
  const f = frameFor(L, W, H);
  for (const w of L.wires) stroke(ctx, f, w, colors.ink, 3);
  if (view.result) for (const i of L.path(view.result)) stroke(ctx, f, L.wires[i], colors.current, 6);
  drawSource(ctx, f, L.source, colors);
  drawResistor(ctx, f, L.load, colors);
  for (const [x, y] of L.dots ?? []) {
    ctx.save();
    ctx.fillStyle = colors.ink;
    ctx.beginPath(); ctx.arc(f.X(x), f.Y(y), Math.max(3, f.s * 0.9), 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }

  for (const [id, d] of Object.entries(L.diodes)) {
    const st = view.assumed[id];
    const flagged = view.flagged.includes(id);
    const look = flagged ? { fill: colors.flag, line: colors.flag }
      : st === 'on' ? { fill: colors.ink, line: colors.ink }
        : st === 'off' ? { fill: colors.background, line: colors.ink }
          : { fill: colors.background, line: colors.muted, dashed: true };
    // A consistent ON diode carries current (the engine's ON needs I > 0): its leads are on the path.
    look.lead = view.result && st === 'on' ? colors.current : colors.ink;
    drawDiode(ctx, f, d, look, colors);
    const tag = st === 'on' ? 'ON' : st === 'off' ? 'OFF' : '?';
    text(ctx, f, d.tag, `${id} ${tag}`, colors, 'center', flagged ? colors.flag : colors.text);
    if (view.showValues && view.result) text(ctx, f, d.value, diodeValue(view.result.diodes[id]), colors);
  }

  text(ctx, f, L.labels.vin, `vin = ${volts(view.vin)}`, colors, 'left');
  text(ctx, f, L.labels.R, `R = ${ohms(view.R)}`, colors, 'left');
  text(ctx, f, L.labels.plus, '+', colors);
  text(ctx, f, L.labels.minus, '−', colors);
  if (view.showValues && view.result) text(ctx, f, L.labels.vout, `vout = ${volts(view.result.v_out)}`, colors, 'left');
  return f;
}

export function diodeRect(f, circuitId, id) {
  const d = LAYOUTS[circuitId].diodes[id];
  const pad = DIODE.half + 1.5;
  const x0 = Math.min(d.a[0], d.k[0]) - (d.a[1] === d.k[1] ? 0 : pad);
  const x1 = Math.max(d.a[0], d.k[0]) + (d.a[1] === d.k[1] ? 0 : pad);
  const y0 = Math.min(d.a[1], d.k[1]) - (d.a[0] === d.k[0] ? 0 : pad);
  const y1 = Math.max(d.a[1], d.k[1]) + (d.a[0] === d.k[0] ? 0 : pad);
  return { left: f.X(x0), top: f.Y(y0), width: (x1 - x0) * f.s, height: (y1 - y0) * f.s };
}
