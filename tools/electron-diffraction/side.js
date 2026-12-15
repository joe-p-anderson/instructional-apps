// Electron Diffraction Tool, Transmission Mode: the side view (canvas drawing), a strip below the
// Flake view and detector. The beam comes from the left through the film; the picked planes stand
// nearly edge-on to it, at θ; the diffracted beam leaves at 2θ and lands on the detector R from the
// undiffracted spot, L beyond the film. Labelled θ, 2θ, L and R with no values. The angles are
// exaggerated (the pane's title says so): the detector's edge, 15.5° of 2θ, is drawn at about 26°,
// and every ring is scaled with it, so a farther-out ring still has a larger angle.
//
//   drawSide(cv, view, colors)
//     view { reflection, d, R, halfAngle }   reflection the picked one's id and d its plane spacing
//     (nm; closer planes drawn closer); R its ring's radius (in units of L) from the engine;
//     halfAngle the detector's half-angle (degrees of 2θ)

import { prepCanvas } from '../../framework/v1/canvas.js';
import { text } from './canvas-text.js';
import { arrowHead } from './flake.js';

const rad = (d) => (d * Math.PI) / 180;
const DRAWN_EDGE = 26; // degrees: the detector's edge as drawn

function line(ctx, pts, { color, width = 1.5, dash = [] }) {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

export function drawSide(cv, view, colors) {
  const { ctx, W, H, laidOut } = prepCanvas(cv, colors.paper);
  if (!laidOut) return;
  const { reflection, halfAngle } = view;
  const font = colors.font;
  const big = H > 300; const below = big ? 76 : 42; const above = 34; const size = colors.size + (big ? 4 : 2);
  const y0 = H - below; const Rmax = Math.max(20, Math.min(H - below - above, W * 0.36));
  const Lpx = Math.min(W * 0.5, Rmax / Math.tan(rad(DRAWN_EDGE)));
  const lead = Math.min(Lpx * 0.8, W * 0.3);
  const x0 = (W - lead - Lpx - 30) / 2 + lead; const x1 = x0 + Lpx;
  const R = (Rmax * view.R) / Math.tan(rad(halfAngle)); const two = Math.atan2(R, Lpx); const th = two / 2;
  const ray = (angle, r) => [x0 + r * Math.cos(angle), y0 - r * Math.sin(angle)];

  // Film, detector, beam.
  const film = Math.min(Rmax * 0.5, big ? 90 : 52);
  ctx.fillStyle = '#E2DAC6';
  ctx.fillRect(x0 - 5, y0 - film, 10, film + 18);
  ctx.fillStyle = colors.ink;
  ctx.fillRect(x1, y0 - Rmax, 6, Rmax + 14);
  line(ctx, [[x0 - lead, y0], [x0, y0]], { color: colors.blue, width: 3 });
  arrowHead(ctx, x0 - lead * 0.45, y0, 0, 13, colors.blue);
  line(ctx, [[x0, y0], [x1, y0]], { color: colors.blue, width: 1.5, dash: [5, 4] });
  text(ctx, 'beam', x0 - lead, y0 - 14, { size: colors.size + 1, color: colors.blue, font });
  // The picked planes, at θ to the beam: halfway between the two beams.
  const half = Math.min(Lpx * 0.16, big ? 60 : 36); const gap = view.d * (big ? 85 : 55);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(-th);
  for (let n = -2; n <= 2; n++) line(ctx, [[-half, n * gap], [half, n * gap]], { color: colors.orange, width: 2.2 });
  ctx.restore();
  line(ctx, [ray(th, half), ray(th, Lpx * 0.62)], { color: colors.rust, width: 1.2, dash: [3, 3] });
  // The diffracted beam, to the spot on the detector.
  line(ctx, [[x0, y0], [x1, y0 - R]], { color: colors.orange, width: 3 });
  arrowHead(ctx, ...ray(two, (Lpx * 0.88) / Math.cos(two)), -two, 13, colors.orange);
  ctx.beginPath();
  ctx.arc(x1, y0 - R, 5, 0, 7);
  ctx.fillStyle = colors.orange;
  ctx.fill();
  // The angles: the letter in the wedge, or below the axis when the wedge is too thin.
  for (const [label, angle, r] of [['*θ*', th, Lpx * 0.5], ['2*θ*', two, Lpx * 0.72]]) {
    ctx.beginPath();
    ctx.arc(x0, y0, r, 0, -angle, true);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    const [x, y] = ray(angle / 2, r);
    if (r * Math.tan(angle) > size * 1.5) text(ctx, label, x + 5, y, { size, color: colors.ink, font });
    else text(ctx, label, x, y0 + 4 + size * 0.6, { size, color: colors.ink, font, align: 'center' });
  }
  // R and L.
  const bar = (p, q, label, lx, ly) => {
    const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
    line(ctx, [p, q], { color: colors.dim, width: 1.2 });
    arrowHead(ctx, ...q, t, 8, colors.dim);
    arrowHead(ctx, ...p, t + Math.PI, 8, colors.dim);
    text(ctx, label, lx, ly, { size, color: colors.ink, font, align: 'center', box: colors.paper });
  };
  bar([x1 + 18, y0], [x1 + 18, y0 - R], '*R*', x1 + 18 + (R < 45 ? 14 : 0), y0 - R / 2);
  bar([x0, H - 10], [x1, H - 10], '*L*', x0 + Lpx / 2, H - 10);
  text(ctx, 'film', x0, y0 - film - 11, { size: colors.size + 1, color: colors.dim, font, align: 'center' });
  text(ctx, 'detector', x1 + 3, y0 - Rmax - 11, { size: colors.size + 1, color: colors.dim, font, align: 'center' });
  if (W > 620) text(ctx, `(${reflection}) planes`, x0 - half - 8, y0 - film * 0.75, { size: colors.size + 1, color: colors.rust, font, bold: true, align: 'right' });
}
