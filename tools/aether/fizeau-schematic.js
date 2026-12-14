// Aether Tool: the Fizeau apparatus schematic, canvas drawing only (Fizeau Mode's
// 'apparatus' Display). Drawn after the instructor's figure, in the app's flat style.
//
//   drawFizeauSchematic(ctx, W, H, { flow, phase, colors, font, lineH })
//     flow    +1 or −1. Flow + : the water comes in at the top, runs left along the upper arm,
//             down the bend and right along the lower arm, and leaves at the bottom; flow −
//             runs the other way. The v arrows, the moving dashes and the legend follow it.
//     phase   how far the water's dashes have moved, in px of the figure (the Mode advances it
//             at a pace set by v; a constant phase is still water)
//     colors  plotTheme(root); font the canvas font (≥ 13 px); lineH its line height in px
//
// Left to right: end mirror, lens, the C-shaped water tube, slit plate, lens, beam splitter; the
// source is below the splitter and the eyepiece to its right. Two beams go round in opposite
// senses with direction arrows: the green one through the upper arm first (leftward) and back
// along the lower arm (rightward), the orange one the other way, so under flow + the green beam
// runs with the flow in both arms. The figure scales to fit; its text stays at the font's size.

import { label } from '../../framework/v1/canvas.js';
import { STYLE } from './styles.js';

const { beams: BEAMS, glass: GLASS, metal: METAL, lamp: LAMP } = STYLE;
const { water: WATER, waterEdge: WATER_EDGE, dash: DASH, glassEdge: GLASS_EDGE, metalEdge: METAL_EDGE,
  slits: SLITS, rays: RAYS, eye: EYE } = STYLE.fizeau;

// The figure's own coordinates (the box below is what has to fit).
const BOX = { x: 10, y: 70, w: 780, h: 360 };
const TUBE = 'M175 190 H292 V80 H328 V190 H365 V225 H230 V270 H365 V305 H328 V400 H292 V305 H175 Z';
// The water's centreline, one unbroken path that flow + runs from first point to last: down the
// inlet, left along the upper arm, down the bend, right along the lower arm, down the outlet. (The
// arms' stubs beyond the inlet, the outlet and the bend carry light, not flow.)
const FLOW_PATH = [[310, 86], [310, 207.5], [202.5, 207.5], [202.5, 287.5], [310, 287.5], [310, 396]];
const GREEN = [[580, 395], [580, 244], [430, 203], [110, 203], [32, 244], [110, 288], [430, 288], [584, 248], [690, 248]];
const ORANGE = [[574, 395], [574, 236], [430, 296], [110, 296], [32, 236], [110, 211], [430, 211], [576, 232], [690, 232]];

export function drawFizeauSchematic(ctx, W, H, { flow = 1, phase = 0, colors, font, lineH = 17 }) {
  const plus = flow >= 0;
  const legendH = 2 * lineH + 10;
  const s = Math.max(0.05, Math.min(W / BOX.w, (H - legendH - lineH) / BOX.h));
  const ox = (W - BOX.w * s) / 2 - BOX.x * s;
  const oy = legendH - BOX.y * s;
  const P = (x, y) => [ox + x * s, oy + y * s];

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  // End mirror and the two lenses.
  ctx.fillStyle = METAL; ctx.strokeStyle = METAL_EDGE; ctx.lineWidth = 1.5;
  ctx.fillRect(18, 140, 14, 200); ctx.strokeRect(18, 140, 14, 200);
  for (const x of [110, 430]) {
    ctx.beginPath(); ctx.ellipse(x, 245, 18, 105, 0, 0, 2 * Math.PI);
    ctx.fillStyle = GLASS; ctx.fill(); ctx.strokeStyle = GLASS_EDGE; ctx.stroke();
  }
  // The water tube and its moving dashes.
  const tube = new Path2D(TUBE);
  ctx.fillStyle = WATER; ctx.fill(tube);
  ctx.strokeStyle = WATER_EDGE; ctx.lineWidth = 1.5; ctx.stroke(tube);
  ctx.save();
  ctx.strokeStyle = DASH; ctx.globalAlpha = 0.6; ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 10]);
  ctx.lineDashOffset = plus ? -phase : phase;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  FLOW_PATH.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
  ctx.restore();
  // The v arrows beside the inlet and the outlet.
  for (const y of [125, 355]) vArrow(ctx, 268, y, plus, colors.ink);
  // The slit plate.
  ctx.fillStyle = SLITS;
  ctx.fillRect(375, 132, 6, 66); ctx.fillRect(375, 216, 6, 64); ctx.fillRect(375, 300, 6, 56);
  // The beams, with arrows on their long runs.
  beam(ctx, GREEN, BEAMS.green);
  beam(ctx, ORANGE, BEAMS.orange);
  // Beam splitter, source, eyepiece.
  ctx.save();
  ctx.translate(580, 242); ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = GLASS; ctx.strokeStyle = GLASS_EDGE; ctx.lineWidth = 1.5;
  ctx.fillRect(-8, -62, 16, 125); ctx.strokeRect(-8, -62, 16, 125);
  ctx.restore();
  ctx.save();
  ctx.translate(577, 405);
  ctx.strokeStyle = RAYS; ctx.lineWidth = 3;
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22 * Math.cos(a), 22 * Math.sin(a)); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 2 * Math.PI);
  ctx.fillStyle = LAMP; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(735, 240);
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(0, -26, 34, 0); ctx.quadraticCurveTo(0, 26, -34, 0);
  ctx.fillStyle = EYE.white; ctx.fill(); ctx.strokeStyle = EYE.edge; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, 2 * Math.PI); ctx.fillStyle = EYE.iris; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, 2 * Math.PI); ctx.fillStyle = EYE.pupil; ctx.fill();
  ctx.restore();
  ctx.restore();

  // Text at the font's own size.
  const text = { color: colors.text, font, W };
  const at = (t, x, y, opts = {}) => { const [px, py] = P(x, y); label(ctx, t, px, py, { ...text, ...opts }); };
  at('Mirror', 25, 134, { baseline: 'bottom' });
  at('Lens', 110, 350, { baseline: 'top' });
  at('Lens', 430, 350, { baseline: 'top' });
  at('Slits', 378, 128, { baseline: 'bottom' });
  at('Water', 336, 385, { align: 'left' });
  at('Source', 610, 405, { align: 'left' });
  at('Eyepiece', 735, 266, { baseline: 'top' });
  for (const y of [125, 355]) {
    const [px, py] = P(268 + 12, y);
    label(ctx, 'v', px, py, { ...text, color: colors.ink, font: `italic 700 ${font}`, align: 'left' });
  }

  // The legend: which beam runs with the flow.
  const rows = [
    [BEAMS.green, `Green beam: ${plus ? 'with' : 'against'} the flow in both arms`],
    [BEAMS.orange, `Orange beam: ${plus ? 'against' : 'with'} the flow in both arms`],
  ];
  rows.forEach(([color, t], i) => {
    const y = 6 + lineH * (i + 0.5);
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(30, y); ctx.stroke();
    ctx.restore();
    label(ctx, t, 36, y, { ...text, align: 'left' });
  });
}

function vArrow(ctx, x, y, down, color) {
  const d = down ? 1 : -1;
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y - 22 * d); ctx.lineTo(x, y + 12 * d); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 6, y + 10 * d); ctx.lineTo(x, y + 22 * d); ctx.lineTo(x + 6, y + 10 * d); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function beam(ctx, pts, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [a, b] = [pts[i], pts[i + 1]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= 60) continue;
    const x = a[0] + (b[0] - a[0]) * 0.55; const y = a[1] + (b[1] - a[1]) * 0.55;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    ctx.beginPath(); ctx.moveTo(-6, -4.5); ctx.lineTo(5, 0); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
