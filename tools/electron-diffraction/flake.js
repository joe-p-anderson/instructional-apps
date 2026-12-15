// Electron Diffraction Tool, Transmission Mode: the Flake view (canvas drawing). Graphite's
// honeycomb seen along the beam, inside the selected Flake's blue hexagon, turned by its
// rotation; the picked spot's planes drawn over it in orange, an arrow toward the spot, and a
// caption naming the planes and their spacing d. Behind it, a mosaic of the other Flakes fills
// the view, each a small hexagon at its own rotation, hatched with its (10) planes.
//
//   drawFlake(cv, view, colors) -> geo { cx, cy } (the Flake's centre, for drags), or null if not laid out
//     view { a, rotation, reflection: { id, d }, angle, others }   a the lattice constant (nm); angle: the picked spot's
//     direction in the unrotated Flake (degrees, counterclockwise), from the engine; others the other Flakes' rotations
//   arrowHead(ctx, x, y, angle, size, color)   a filled arrowhead pointing along angle (radians)

import { prepCanvas } from '../../framework/v1/canvas.js';
import { fixed } from '../../framework/v1/format.js';
import { text } from './canvas-text.js';

const rad = (d) => (d * Math.PI) / 180;
const hexagon = (r) => Array.from({ length: 6 }, (_, i) => [r * Math.cos(rad(60 * i)), r * Math.sin(rad(60 * i))]);
function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
export function arrowHead(ctx, x, y, angle, size, color) {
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

/** One Flake of the mosaic; its hatching is a set of (10) planes. */
function tile(ctx, r, turn, { fill, stroke, hatch, width }) {
  ctx.save();
  ctx.rotate(-rad(turn));
  path(ctx, hexagon(r));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.rotate(-rad(30));
  ctx.strokeStyle = hatch;
  ctx.lineWidth = Math.min(1, r / 8);
  ctx.beginPath();
  const s = Math.max(3.2, r / 3.5);
  for (let x = -Math.floor(r / s) * s; x <= r; x += s) { ctx.moveTo(x, -r); ctx.lineTo(x, r); }
  ctx.stroke();
  ctx.restore();
  path(ctx, hexagon(r));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/** Places for n Flakes in a W × H box around a disc of radius r0 at its centre: as large as fit, up to cap. */
function places(W, H, n, r0, cap) {
  for (let s = cap; s > 3; s *= 0.97) {
    const at = []; const dy = (s * Math.sqrt(3)) / 2;
    const J = Math.ceil(H / dy); const I = Math.ceil(W / s) + 1;
    for (let j = -J; j <= J; j++) {
      for (let i = -I; i <= I; i++) {
        const x = (i + (j & 1) / 2) * s; const y = j * dy; const r = Math.hypot(x, y);
        // A fixed wobble in the order, so the few Flakes of a small film don't sit in a neat ring.
        const wobble = (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
        if (Math.abs(x) < W / 2 - s * 0.45 && Math.abs(y) < H / 2 - s * 0.45 && r > r0 + s * 0.3) at.push([x, y, r * (1 + (n > 50 ? 0.04 : 0.25) * Math.abs(wobble))]);
      }
    }
    if (at.length >= n) return { s, at: at.sort((p, q) => p[2] - q[2]).slice(0, n) };
  }
  return { s: 3, at: [] };
}

const mosaics = new WeakMap(); // canvas -> { key, cv }: the mosaic, drawn again only when its size or Flakes change
function mosaic(cv, W, H, others, r0, colors) {
  const dpr = globalThis.devicePixelRatio || 1;
  const key = JSON.stringify([W, H, r0, dpr, others.length, colors.border]);
  const cached = mosaics.get(cv);
  if (cached?.key === key) return cached.cv;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(W * dpr));
  out.height = Math.max(1, Math.round(H * dpr));
  const ctx = out.getContext('2d');
  ctx.scale(dpr, dpr);
  const { s, at } = places(W, H, others.length, r0, 74);
  at.forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(W / 2 + x, H / 2 + y);
    tile(ctx, s * 0.53, others[i], { fill: ['#EFE9DA', '#E7E0CD', '#F4EFE3'][i % 3], stroke: colors.border, hatch: '#A79A7B', width: s < 20 ? 0.5 : 1 });
    ctx.restore();
  });
  mosaics.set(cv, { key, cv: out });
  return out;
}

export function drawFlake(cv, view, colors) {
  const { ctx, W, H, laidOut } = prepCanvas(cv, colors.paper);
  if (!laidOut) return null;
  const { a, rotation, reflection, angle, others = [] } = view;
  const top = 26; const bottom = 30;
  const cy = top + (H - top - bottom) / 2; const cx = W / 2;
  const Rf = Math.min(W / 2 - 12, (H - top - bottom) / 2 - 2) * (others.length ? 0.8 : 0.84);
  if (others.length) {
    const h = 2 * Math.min(cy, H - cy);
    ctx.drawImage(mosaic(cv, W, h, others, Rf * 0.87, colors), 0, cy - h / 2, W, h);
  }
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
    { size: colors.size + (W > 380 ? 3 : 1), color: colors.rust, font: colors.font, bold: true, align: 'center', box: 'rgba(255,255,255,.93)' });
  return { cx, cy };
}
