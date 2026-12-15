// Electron Diffraction Tool, Transmission Mode: the Flake view (canvas drawing). Graphite's
// honeycomb seen along the beam, inside the selected Flake's blue hexagon, turned by its
// rotation; the picked spot's planes drawn over it in orange, an arrow toward the spot, and a
// caption naming the planes and their spacing d. (Ticket 08 draws the other Flakes behind it.)
//
//   drawFlake(cv, view, colors) -> geo { cx, cy } (the Flake's centre, for drags), or null if not laid out
//     view { a, rotation, reflection: { id, d }, angle }   a the lattice constant (nm); angle: the picked spot's direction in the
//     unrotated Flake (degrees, counterclockwise), from the engine

import { prepCanvas } from '../../framework/v1/canvas.js';
import { fixed } from '../../framework/v1/format.js';
import { text } from './detector.js';

const rad = (d) => (d * Math.PI) / 180;
const hexagon = (r) => Array.from({ length: 6 }, (_, i) => [r * Math.cos(rad(60 * i)), r * Math.sin(rad(60 * i))]);
function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
function arrowHead(ctx, x, y, angle, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, size * 0.45);
  ctx.lineTo(-size, -size * 0.45);
  ctx.fill();
  ctx.restore();
}

export function drawFlake(cv, view, colors) {
  const { ctx, W, H, laidOut } = prepCanvas(cv, colors.paper);
  if (!laidOut) return null;
  const { a, rotation, reflection, angle } = view;
  const top = 26; const bottom = 30;
  const cy = top + (H - top - bottom) / 2; const cx = W / 2;
  const Rf = Math.min(W / 2 - 12, (H - top - bottom) / 2 - 2) * 0.84;
  const px = Rf / (Rf < 90 ? 2.8 : 4.3) / a; // px per nm: fewer atoms on a small Flake

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-rad(rotation));
  ctx.save();
  path(ctx, hexagon(Rf));
  ctx.fillStyle = colors.paper;
  ctx.fill();
  ctx.clip();
  // The honeycomb, an atom of the first kind at the centre.
  const cell = a * px; const bond = cell / Math.sqrt(3); const atoms = [];
  ctx.strokeStyle = '#B9B2A2';
  ctx.lineWidth = Math.max(1, cell / 22);
  ctx.beginPath();
  for (let j = -7; j <= 7; j++) {
    for (let i = -10; i <= 10; i++) {
      const x = (i + j / 2) * cell; const y = (-j * cell * Math.sqrt(3)) / 2;
      if (Math.hypot(x, y) > Rf * 1.15) continue;
      atoms.push([x, y], [x + bond * Math.cos(rad(30)), y - bond / 2]);
      for (const q of [30, 150, 270]) { ctx.moveTo(x, y); ctx.lineTo(x + bond * Math.cos(rad(q)), y - bond * Math.sin(rad(q))); }
    }
  }
  ctx.stroke();
  // The picked spot's planes: lines perpendicular to its direction, d apart.
  const toSpot = -rad(angle); const s = reflection.d * px;
  ctx.save();
  ctx.rotate(toSpot);
  ctx.strokeStyle = colors.orange;
  ctx.lineWidth = Math.max(1.6, cell / 14);
  ctx.beginPath();
  for (let n = -Math.ceil(Rf / s); n * s <= Rf; n++) { ctx.moveTo(n * s, -Rf); ctx.lineTo(n * s, Rf); }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colors.ink;
  for (const [x, y] of atoms) { ctx.beginPath(); ctx.arc(x, y, Math.max(1.8, cell / 11), 0, 7); ctx.fill(); }
  ctx.restore();
  path(ctx, hexagon(Rf));
  ctx.strokeStyle = colors.blue;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // An arrow toward the spot, out of the hexagon's edge.
  ctx.rotate(toSpot);
  const edge = Rf * (Math.abs(((angle % 60) + 60) % 60) < 1e-6 ? 1 : Math.cos(rad(30)));
  for (const [color, width] of [[colors.paper, 8], [colors.rust, 3.5]]) {
    ctx.beginPath();
    ctx.moveTo(edge - Rf * 0.22, 0);
    ctx.lineTo(edge + Rf * 0.08, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  arrowHead(ctx, edge + Rf * 0.08 + 10, 0, 0, 15, colors.rust);
  ctx.restore();

  text(ctx, `(${reflection.id}) planes, *d* = ${fixed(reflection.d, 3)} nm`, cx, H - bottom / 2,
    { size: W > 380 ? 16 : 14, color: colors.rust, font: colors.font, bold: true, align: 'center', box: 'rgba(255,255,255,.93)' });
  return { cx, cy };
}
