// Spectrometer Tool, Focus and align Mode: its three pictures (DOM). Original drawings, with the
// manual's letters; schematic, with movements too large. Each takes a pen (../draw.js) and the
// scene the Mode works out from the engine:
//
//   scene { out, eyepiece: crossHairs(out), focus: eyepieceFocus(out), rays }
//
//   drawCutaway(pen, colors, scene)   the whole instrument from the side, cut open
//   drawCloseUp(pen, colors, scene) -> { x, y, w, h }   the eyepiece end, enlarged; returns the box
//       of the part this step moves, for the drag grip
//   drawView(pen, colors, scene)      the round field seen in the eyepiece
//
// `rays` off leaves the instrument: no light, and an eye that shows nothing of its effort.

import { blurredLine, DIM, DRAWN_EYEPIECE, FOCUS, rayToEye } from '../engine.js';

// ── The whole instrument ──

const CUTAWAY_EXAGGERATION = 5; // movements, times too large
// Where the drawing puts things, as mm from the objective, + toward the eye. The gaps round the
// prism are drawn to fit, not to DIM's distances.
const AT = { eye: 300, focusRing: 164, telescopeEnd: 158, card: -26, face: -50, prism: -72, collimator: -150, left: 325, right: -365 };

export function drawCutaway(pen, colors, { out, rays }) {
  const { ctx, W, H, line, tube, collar, lens, letter, text } = pen;
  const small = W < 560;
  const px = (W - 16) / (AT.left - AT.right);
  const X = (z) => 8 + (AT.left - z) * px;
  const y = H * 0.42, r = Math.min(20, 27 * px + 5), wall = small ? 2 : 3, base = H - 6;
  const hairs = DIM.objectiveF, lensL = hairs + DIM.eyepieceF + CUTAWAY_EXAGGERATION * out;
  const slit = AT.collimator - DIM.collimatorF, objective = X(0);

  // Stand, table and arms
  const mid = X(AT.prism);
  ctx.fillStyle = colors.metal;
  ctx.fillRect(mid - 5 * px, y + r + 9, 10 * px, base - y - r - 9);
  ctx.fillRect(mid - 75 * px, base - 5, 150 * px, 5);
  ctx.fillRect(mid - 82 * px, y + r + 16, 164 * px, 6);
  ctx.fillRect(mid - 38 * px, y + r + 5, 76 * px, 4);
  for (const [z, side] of [[70, -1], [-225, 1]]) {
    ctx.fillRect(X(z) - 4, y + r, 8, 18);
    line([[X(z), y + r + 18], [mid + side * 70 * px, y + r + 20]], { color: colors.metal, width: 5 });
  }

  // Telescope: its tube, the one that carries the Cross hairs and the eyepiece, ring M and part L
  tube(X(AT.telescopeEnd), objective + 6, y, r, wall, colors.metal);
  tube(X(lensL + 6), X(150), y, r - wall - 1, wall, colors.brass);
  collar(X(170), 12 * px, y, r + wall, 4, colors.ink);
  collar(X(lensL + 13), 7 * px, y, r - 4, 7, colors.hot);
  // Collimator: its tube, the slit's draw tube and the slit's jaws
  tube(X(AT.collimator) - 6, X(-290), y, r, wall, colors.metal);
  tube(X(-282), X(slit), y, r - wall - 1, wall, colors.brass);
  for (const side of [-1, 1]) line([[X(slit), y + side * (r + 3)], [X(slit), y + side * 2]], { width: 3 });

  // Prism, and the card in front of it
  ctx.fillStyle = colors.glass; ctx.strokeStyle = colors.blue; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.rect(X(AT.face), y - r - 3, 44 * px, 2 * r + 8); ctx.fill(); ctx.stroke();
  const card = X(AT.card);
  ctx.fillStyle = colors.card; ctx.strokeStyle = colors.ink; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.rect(card - 2, y - r - 8, 5, 2 * r + 13); ctx.fill(); ctx.stroke();

  if (rays) {
    for (const side of [-1, 1]) {
      const h = y + side * r * 0.62;
      line([[X(hairs), y], [objective, h], [card - 3, h]], { color: colors.hairRay, width: 1.6 });
    }
  }
  lens(objective, y, r - 1, 4); lens(X(AT.collimator), y, r - 1, 4); lens(X(lensL), y, r - 7, 3);
  line([[X(hairs), y - r + 5], [X(hairs), y + r - 5]], { width: 2 });
  const eye = X(AT.eye);
  line([[eye - 9, y - 8], [eye + 5, y], [eye - 9, y + 8]], { width: 2 });
  ctx.beginPath(); ctx.arc(eye - 1, y, 3, 0, 7); ctx.fillStyle = colors.blue; ctx.fill();

  // The manual's letters
  const top = 11;
  const tag = (ch, part, at = part, on = false) => {
    line([[at, top + 10], [part, y - r - 5]], { color: colors.dim, width: 1 });
    letter(ch, at, top, on);
  };
  const atL = X(lensL + 9), atE = X(hairs), atM = X(AT.focusRing);
  tag('L', atL, Math.min(atL, atE - 23), true);
  tag('E', atE);
  tag('M', atM, Math.max(atM, atE + 24));
  tag('D', objective); tag('C', mid); tag('B', X(AT.collimator)); tag('A', X(slit));

  // Where the close-up looks
  ctx.strokeStyle = colors.dim; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
  ctx.strokeRect(eye - 13, y - r - 13, X(140) - eye + 13, 2 * r + 26); ctx.setLineDash([]);
  if (!small) {
    text('telescope', X(100), base - 10, { align: 'center' });
    text('collimator', X(-250), base - 10, { align: 'center' });
  }
  if (objective + 30 < card) text('card', card, top, { align: 'center' }); // clear of the letter D
}

// ── The eyepiece end ──

const SIZE = { w: 560, h: 235 }; // drawing units
const PER_MM = 15; // drawing units a part moves per mm
const HAIRS = 372, EYE = 100, FOCUS_RING = 462; // where they stand, drawing units from the left
const RAY = 0.17; // slope of the rays drawn from the Cross hairs

export function drawCloseUp(pen, colors, scene) {
  const { ctx, W, H, line, tube, collar, lens, letter, text, arrow } = pen;
  const { out, rays } = scene;
  const u = Math.min(W / SIZE.w, H / SIZE.h), left = (W - SIZE.w * u) / 2, X = (d) => left + d * u;
  const y = H * 0.47, r = 48 * u;
  const lensF = HAIRS - DRAWN_EYEPIECE.front - PER_MM * out, lensH = lensF - DRAWN_EYEPIECE.apart;
  const mirror = (lensF + lensH) / 2, end = lensH - 24; // the slanted mirror; the outer end of L

  // The telescope's tube, the one that carries the Cross hairs, and the eyepiece's
  tube(X(452), W + 2, y, r + 7, 6, colors.metal);
  tube(X(300), X(476), y, r, 5, colors.brass);
  tube(X(lensH - 14), X(Math.min(lensF + 42, HAIRS - 5)), y, r - 8, 6, colors.darkBrass);
  collar(X(end), 13 * u, y, r - 12, 20 * u + 6, colors.hot);

  // The lamp, and the slanted mirror that sends its light to the Cross hairs
  const lampY = H - 13;
  ctx.fillStyle = colors.paper; ctx.fillRect(X(mirror) - 7, y + r - 10, 14, 16); // the opening
  if (rays) line([[X(mirror), lampY - 8], [X(mirror), y], [X(HAIRS), y]], { color: colors.lampRay, width: 3 });
  ctx.beginPath(); ctx.arc(X(mirror), lampY, 8, 0, 7); ctx.fillStyle = colors.lamp; ctx.fill();
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.2; ctx.stroke();
  text('lamp', X(mirror) - 14, lampY, { align: 'right' });
  line([[X(mirror - 15), y + 15 * u], [X(mirror + 15), y - 15 * u]], { color: colors.blue, width: 2 });

  // Light from the Cross hairs, through the eyepiece to the eye
  const atEye = [];
  if (rays) {
    for (const side of [-1, 1]) {
      const height = rayToEye(HAIRS, side * RAY, lensF, lensH);
      line([HAIRS, lensF, lensH, EYE].map((d) => [X(d), y - height(d) * u]), { color: colors.hairRay, width: 2 });
      atEye.push(height(EYE));
    }
  }
  lens(X(lensF), y, r - 11, 6 * u); lens(X(lensH), y, r - 15, 6 * u);
  line([[X(HAIRS), y - r + 3], [X(HAIRS), y + r - 3]], { width: 3.5 });
  drawEye(pen, colors, scene, { X, y, u, atEye });

  // The focusing ring M: whole, not cut, and see-through, with its ridges
  const ringW = 30 * u, ringR = r + 20 * u + 8;
  ctx.fillStyle = colors.ring; ctx.fillRect(X(FOCUS_RING), y - ringR, ringW, 2 * ringR);
  for (let i = 0; i < 20; i += 1) {
    const ridge = y - ringR * Math.sin((i * 9 - 85.5) * Math.PI / 180);
    line([[X(FOCUS_RING), ridge], [X(FOCUS_RING) + ringW, ridge]], { color: colors.ridge, width: 1 });
  }
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.2; ctx.strokeRect(X(FOCUS_RING), y - ringR, ringW, 2 * ringR);

  // Letters, spread out where their parts stand close together
  const top = 13;
  const tag = (ch, part, at, to, on = false) => {
    line([[at, top + 10], [part, to]], { color: colors.dim, width: 1 });
    letter(ch, at, top, on);
  };
  const atH = X(lensH) + 5;
  tag('L', X(lensH - 18), Math.min(X(lensH - 17) - 6, atH - 23), y - r - 8, true);
  tag('H', X(lensH), atH, y - r + 14);
  const atG = Math.max(X(mirror), atH + 23), atF = Math.max(X(lensF), atG + 23);
  tag('G', X(mirror), atG, y - 13 * u);
  tag('F', X(lensF), atF, y - r + 10);
  tag('E', X(HAIRS), Math.max(X(HAIRS), atF + 23), y - r + 4);
  tag('M', X(477), X(477), y - ringR);
  text('to the objective →', W - 8, lampY, { align: 'right' });

  // Which way L moves
  const ax = X(lensH - 17), ay = y + r + 20 * u + 14;
  line([[ax - 14, ay], [ax + 14, ay]], { color: colors.hot, width: 2.5 });
  arrow([ax - 22, ay], Math.PI, colors.hot); arrow([ax + 22, ay], 0, colors.hot);

  return { x: X(end) - 14, y: y - r - 24, w: X(lensF + 9) - X(end) + 20, h: 2 * r + 60 };
}

/**
 * The student's eye. With the rays shown, its lens thickens as it works, and the light is followed
 * to where it meets: at the back of the eye, or too soon.
 */
function drawEye(pen, colors, { eyepiece, focus, rays }, { X, y, u, atEye }) {
  const { ctx, line, text } = pen;
  const R = 40 * u, cx = X(EYE - 34), lensX = X(EYE - 4), back = cx - R + 3;
  ctx.beginPath(); ctx.arc(cx, y, R, 0, 7); ctx.fillStyle = colors.surface; ctx.fill();
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.stroke();
  const blurred = focus === FOCUS.blurred;
  for (const height of atEye) {
    const h = Math.max(-19, Math.min(19, height)) * u;
    const meet = blurred ? back + Math.min(R * 0.9, eyepiece.misfocus * 13 * u) : back;
    line([[lensX, y - h], [back, y - h * (back - meet) / (lensX - meet)]], { color: colors.hairRay, width: 2 });
  }
  const thicker = rays ? 7 * Math.min(1, eyepiece.effort / 1.8) : 0;
  ctx.beginPath(); ctx.ellipse(lensX, y, (4 + thicker) * u, 20 * u, 0, 0, 7);
  ctx.fillStyle = colors.eyeLens; ctx.fill(); ctx.strokeStyle = colors.blue; ctx.lineWidth = 2; ctx.stroke();
  const below = y + R + 15;
  if (!rays) text('your eye', cx, below, { align: 'center' });
  else if (blurred) text('light meets too soon', cx, below, { color: colors.ink, align: 'center' });
  else if (focus === FOCUS.straining) text('eye straining', cx, below, { color: colors.red, align: 'center', bold: true });
  else text('eye relaxed', cx, below, { color: colors.ink, align: 'center' });
}

// ── The eyepiece view ──

const FIELD = 6; // mm, the radius of the field at the Cross hairs, as drawn
const HAIR = 4; // px, the width of a Cross hair

export function drawView(pen, colors, { eyepiece }) {
  const { ctx, W, H, line, text } = pen;
  const R = Math.max(20, Math.min(W, H) / 2 - 8), cx = W / 2, cy = H / 2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = colors.lampField; ctx.fill(); ctx.clip();
  hairLine(ctx, colors, cx, cy, R, eyepiece.blur * R / FIELD, true);
  hairLine(ctx, colors, cx, cy, R, eyepiece.blur * R / FIELD, false);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = colors.rim; ctx.lineWidth = 5; ctx.stroke();
  const to = [cx - R * 0.62, cy];
  line([[Math.max(44, cx - R * 1.05), 21], to], { width: 1 });
  ctx.beginPath(); ctx.arc(...to, 2.5, 0, 7); ctx.fillStyle = colors.ink; ctx.fill();
  text('cross hairs', Math.max(44, cx - R * 1.05), 12, { color: colors.ink, align: 'center' });
}

/** One Cross hair across the field, blurred by a disc `blur` px across. */
function hairLine(ctx, colors, cx, cy, R, blur, vertical) {
  const soft = Math.max(blur, 1), half = (HAIR + soft) / 2 + 0.75, c = vertical ? cx : cy;
  const g = vertical ? ctx.createLinearGradient(c - half, 0, c + half, 0) : ctx.createLinearGradient(0, c - half, 0, c + half);
  for (let i = 0; i <= 32; i += 1) {
    const dark = Math.max(0, blurredLine((i / 16 - 1) * half, HAIR, soft));
    g.addColorStop(i / 32, `rgba(${colors.hair.join(',')},${dark})`);
  }
  ctx.fillStyle = g;
  if (vertical) ctx.fillRect(c - half, cy - R, 2 * half, 2 * R);
  else ctx.fillRect(cx - R, c - half, 2 * R, 2 * half);
}
