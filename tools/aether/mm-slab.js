// Aether Tool: the Michelson–Morley slab, canvas drawing only (Michelson–Morley Mode's 'slab'
// Display). Seen from above: the interferometer on its stone slab, turned to the current mark,
// inside the fixed ring of 16 marks, with the aether wind's arrow fixed in the lab.
//
//   drawMMSlab(ctx, W, H, { theta, phi, mark, marks, colors, font, lineH })
//     theta   the slab's angle (rad, counterclockwise): arm 1 points along theta, arm 2 a quarter
//             turn on. Both beam paths turn with the slab.
//     phi     the wind's azimuth (rad): the arrow points that way (arm 1 is along the wind at θ = φ)
//     mark    the current mark (1 to marks; mark 1 is θ = 0), highlighted on the ring
//     colors  plotTheme(root); font the canvas font (≥ 13 px); lineH its line height in px
//
// Returns { cx, cy, r }: the slab's centre on the canvas (CSS px) and the ring's radius, so the
// Mode can turn the slab with a pointer dragged about that centre.
//
//   nearestMark(theta, marks)  the mark (1 to marks) nearest the angle theta (rad, any number of
//     turns either way): where a dragged slab snaps on release.
//
// The beams are drawn as single straight arms (the real light path was folded by repeated
// reflections to 11 m). Arm 1's beam is green and arm 2's orange (STYLE.beams, as in Fizeau's figure).
// The figure scales to fit; its text stays at the font's size.

import { label } from '../../framework/v1/canvas.js';
import { wrap } from './draw.js';
import { STYLE } from './styles.js';

const { beams: BEAMS, glass: GLASS, metal: METAL, lamp: LAMP } = STYLE;
const { stone: STONE, stoneEdge: STONE_EDGE, glassEdge: GLASS_EDGE, metalEdge: METAL_EDGE } = STYLE.slab;
const RING = 150; // the marks' ring, figure units (the figure spans ±(RING + 10))
const HALF = 92; // half the slab's side
const ARM = 76; // splitter to end mirror

export function nearestMark(theta, marks = 16) {
  const step = (2 * Math.PI) / marks;
  return wrap(Math.round(theta / step), marks) + 1;
}

export function drawMMSlab(ctx, W, H, { theta = 0, phi = 0, mark = 0, marks = 16, colors, font, lineH = 17 }) {
  const windH = 2 * lineH + 8; // the wind arrow and its label, across the top
  const captionH = lineH + 6;
  const s = Math.max(0.05, Math.min(W / (2 * RING + 20), (H - windH - captionH) / (2 * RING + 20)));
  const cx = W / 2;
  const cy = windH + (H - windH - captionH) / 2;
  const P = (x, y) => [cx + x * s, cy - y * s]; // figure (y up) to canvas
  const turn = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const S = (x, y) => P(...turn(x, y, theta)); // a point fixed on the slab
  const path = (pts, close = false) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };
  const text = { color: colors.text, font, W };

  ctx.save();
  ctx.lineJoin = 'round';

  // The aether wind: a lab-fixed arrow along phi, across the top.
  const [wx, wy] = [Math.cos(phi), -Math.sin(phi)];
  const half = Math.min(W * 0.3, 110);
  const ay = lineH + 10;
  ctx.strokeStyle = colors.ink; ctx.fillStyle = colors.ink; ctx.lineWidth = 2.5;
  const tip = [cx + wx * half, ay + wy * half];
  path([[cx - wx * half, ay - wy * half], tip]); ctx.stroke();
  const back = (k, side) => [tip[0] - wx * k + side * wy * k * 0.5, tip[1] - wy * k - side * wx * k * 0.5];
  path([tip, back(12, 1), back(12, -1)], true); ctx.fill();
  label(ctx, 'Æther wind v', cx, 4, { ...text, baseline: 'top' });

  // The fixed ring of marks, the current one highlighted.
  ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, RING * s, 0, 2 * Math.PI); ctx.stroke();
  for (let k = 0; k < marks; k += 1) {
    const a = (2 * Math.PI * k) / marks;
    const on = k === mark - 1;
    ctx.strokeStyle = on ? colors.ink : colors.axis;
    ctx.lineWidth = on ? 3 : 1.25;
    path([P(...turn(RING - (on ? 14 : 8), 0, a)), P(...turn(RING + (on ? 6 : 0), 0, a))]); ctx.stroke();
  }

  // The stone slab.
  ctx.fillStyle = STONE; ctx.strokeStyle = STONE_EDGE; ctx.lineWidth = 1.5;
  path([S(-HALF, -HALF), S(HALF, -HALF), S(HALF, HALF), S(-HALF, HALF)], true);
  ctx.fill(); ctx.stroke();
  // A pointer on the slab's edge along arm 1, reading off the ring.
  ctx.fillStyle = colors.ink;
  path([S(HALF + 10, 0), S(HALF - 2, 6), S(HALF - 2, -6)], true); ctx.fill();

  // Beams: source (−x) to the splitter, splitter to each end mirror and back, out to the telescope (−y).
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.strokeStyle = colors.text;
  path([S(-ARM, 0), S(0, 0), S(0, -ARM)]); ctx.stroke();
  ctx.strokeStyle = BEAMS.green;
  path([S(0, 2), S(ARM, 2)]); ctx.stroke();
  ctx.strokeStyle = BEAMS.orange;
  path([S(2, 0), S(2, ARM)]); ctx.stroke();

  // Optics: the two end mirrors, the splitter (at 45°), the source and the telescope.
  const box = (x0, y0, x1, y1, fill, edge) => {
    ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.lineWidth = 1.25;
    path([S(x0, y0), S(x1, y0), S(x1, y1), S(x0, y1)], true); ctx.fill(); ctx.stroke();
  };
  box(ARM, -18, ARM + 7, 18, METAL, METAL_EDGE);
  box(-18, ARM, 18, ARM + 7, METAL, METAL_EDGE);
  box(-ARM - 14, -8, -ARM, 8, LAMP, GLASS_EDGE);
  box(-7, -ARM - 16, 7, -ARM, METAL, METAL_EDGE);
  ctx.fillStyle = GLASS; ctx.strokeStyle = GLASS_EDGE;
  path([S(-12, 14), S(14, -12), S(12, -14), S(-14, 12)], true); ctx.fill(); ctx.stroke();

  const deg = wrap((theta * 180) / Math.PI, 360); // a dragged slab can be past a full turn
  label(ctx, `θ = ${Number(deg.toFixed(1))}°, mark ${mark} of ${marks}`, cx, H - 4, { ...text, baseline: 'bottom' });
  ctx.restore();
  return { cx, cy, r: RING * s };
}
