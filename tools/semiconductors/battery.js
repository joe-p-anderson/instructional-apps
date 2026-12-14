// Semiconductors Tool: a battery wired across a slab, a reusable drawing piece. Bulk draws it for
// its applied voltage; the Junction (ticket 08) draws it for its bias.
//
// Sign convention: V is the left contact's potential minus the right contact's. An electron's
// energy is lowest where the potential is highest, so for V > 0 the + terminal is on the left and
// the bands sit lower there (they rise to the right); for V < 0 the battery flips. At V = 0 the
// circuit is still drawn, dimmed, with no signs and a "0 V (off)" label.
//
//   batteryPolarity(V) -> 'left' | 'right' | null   the side of the + terminal (null at 0)
//   batteryScene(at, V, look) -> scene   at = { L, R, T, B, wireY } in canvas px: the slab's ends
//       (L, R), the contacts' extent (T, B) and the height of the circuit line, below B (or above
//       T). Returns, JSON-safe: { V, on, plus, wireY,
//         contacts: [{ side: 'left' | 'right', x0, x1, T, B, sign: '+' | '−' | null }],
//         cell: { x, y, plates: [{ kind: 'long' | 'short', x, half }] },
//         label: { text, x, y, w, place } }
//       The contacts are plates just outside L and R; the wires run from each plate's centre to
//       the circuit line and along it to the cell in the middle, whose long (+) plate faces the
//       + contact. fit (optional) = { measure(text) -> px, maxX, key: { x, y } } lets a narrow
//       slab move the "V = …" label (left, middle; w px wide): place 'cell' beside the cell when
//       it fits between the cell and the right contact, else 'outside', past the right contact's
//       wire, when that ends by maxX, else 'key' at fit.key. Without fit it sits by the cell.
//       fit.label (optional) replaces the label's text (the Junction names the bias instead).
//   drawBattery(ctx, scene, look)   draws the contacts, wires, cell, signs and the "V = …" label
//       (text ≥ 13 px). Styling knobs: STYLE.battery in water-style.js.

import { text } from './draw.js';
import { fixed } from '../../framework/v1/format.js';

export const batteryPolarity = (V) => (V > 0 ? 'left' : V < 0 ? 'right' : null);

const volts = (V) => `${fixed(V, 2, { sign: true })} V`;

// The label beside the cell when it fits there, else just past the right contact's wire, else at
// fit.key (a spare line the caller keeps, such as in its key).
function labelPlace(text, { x, g, R, cw, wireY }, { measure, maxX = Infinity, key } = {}) {
  const w = measure ? measure(text) : 0;
  const y = wireY - 11;
  if (!measure || x + g + 30 + w <= R - 6) return { text, x: x + g + 30, y, w, place: 'cell' };
  if (R + cw + 8 + w <= maxX || !key) return { text, x: R + cw + 8, y, w, place: 'outside' };
  return { text, x: key.x, y: key.y, w, place: 'key' };
}

export function batteryScene({ L, R, T, B, wireY }, V, look, fit) {
  const st = look.battery;
  const v = Number.isFinite(Number(V)) ? Number(V) + 0 : 0;
  const plus = batteryPolarity(v);
  const signOf = (side) => (plus == null ? null : side === plus ? '+' : '−');
  const cw = st.contact.width;
  const contacts = [
    { side: 'left', x0: L - cw, x1: L, T, B, sign: signOf('left') },
    { side: 'right', x0: R, x1: R + cw, T, B, sign: signOf('right') },
  ];
  const x = (L + R) / 2; const g = st.cell.gap / 2;
  // The long plate faces the + contact (the left one when the battery is off, as drawn at V > 0).
  const longLeft = plus !== 'right';
  const plates = [
    { kind: longLeft ? 'long' : 'short', x: x - g, half: longLeft ? st.cell.long : st.cell.short },
    { kind: longLeft ? 'short' : 'long', x: x + g, half: longLeft ? st.cell.short : st.cell.long },
  ];
  const label = labelPlace(fit?.label ?? (plus == null ? 'V = 0 V (off)' : `V = ${volts(v)}`), { x, g, R, cw, wireY }, fit);
  return { V: v, on: plus != null, plus, wireY, contacts, cell: { x, y: wireY, plates }, label };
}

export function drawBattery(ctx, scene, look) {
  const st = look.battery; const colors = look.theme;
  const { wireY, contacts, cell } = scene;
  ctx.save();
  if (!scene.on) ctx.globalAlpha = st.off.alpha;
  // The contacts: metal plates at the slab's ends.
  ctx.save();
  ctx.globalAlpha *= st.contact.alpha;
  ctx.fillStyle = st.contact.color;
  for (const c of contacts) ctx.fillRect(c.x0, c.T, c.x1 - c.x0, c.B - c.T);
  ctx.restore();
  // The wires: from each contact to the circuit line, then along it to the cell.
  ctx.strokeStyle = st.wire.color; ctx.lineWidth = st.wire.width;
  const [left, right] = contacts;
  const [pl, pr] = cell.plates;
  const edge = wireY > left.B ? 'B' : 'T';
  ctx.beginPath();
  ctx.moveTo((left.x0 + left.x1) / 2, left[edge]); ctx.lineTo((left.x0 + left.x1) / 2, wireY); ctx.lineTo(pl.x, wireY);
  ctx.moveTo((right.x0 + right.x1) / 2, right[edge]); ctx.lineTo((right.x0 + right.x1) / 2, wireY); ctx.lineTo(pr.x, wireY);
  ctx.stroke();
  // The cell: a long thin + plate and a short thick − plate.
  ctx.strokeStyle = st.cell.color;
  for (const p of cell.plates) {
    ctx.lineWidth = p.kind === 'long' ? st.cell.width : st.cell.shortWidth;
    ctx.beginPath(); ctx.moveTo(p.x, wireY - p.half); ctx.lineTo(p.x, wireY + p.half); ctx.stroke();
  }
  // The signs: beside each cell plate (outside it) and beside each contact (outside the slab).
  if (scene.on) {
    const sign = (s, x, y, align) => text(ctx, s, { x, y }, colors, { color: st.sign.color, size: st.sign.size, align });
    const plusPlate = cell.plates.find((p) => p.kind === 'long');
    const minusPlate = cell.plates.find((p) => p.kind === 'short');
    const out = (p) => (p.x < cell.x ? -1 : 1);
    sign('+', plusPlate.x + out(plusPlate) * 9, wireY - st.cell.long, out(plusPlate) < 0 ? 'right' : 'left');
    sign('−', minusPlate.x + out(minusPlate) * 9, wireY - st.cell.long, out(minusPlate) < 0 ? 'right' : 'left');
    for (const c of contacts) {
      const isLeft = c.side === 'left';
      sign(c.sign, isLeft ? c.x0 - 5 : c.x1 + 5, (c.T + c.B) / 2, isLeft ? 'right' : 'left');
    }
  }
  text(ctx, scene.label.text, scene.label, colors, { color: st.label.color, size: st.label.size, align: 'left' });
  ctx.restore();
}
