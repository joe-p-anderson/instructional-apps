// Spectrometer Tool, Focus and align Mode: its three pictures (DOM). Original drawings, with the
// manual's letters; schematic, with movements too large. Each takes a pen (../draw.js) and the
// scene the Mode works out from the engine:
//
//   scene
//     step, rays           the Mode's step, and whether the rays layer shows
//     out, delta           mm: the eyepiece from its relaxed setting, the Cross hairs from the
//                          objective's focal plane (+ toward the eye)
//     epsilon              mm: the slit from the collimator lens's focal plane (+ away from it)
//     turned               the ring M's setting, mm, for its ridges
//     eyepiece, focus      crossHairs(out) and eyepieceFocus(out)
//     image                { of, gap, blur, slide, drop, ... } of what the student judges: of is 'reflection',
//                          or 'slit' in the collimator step; drop, in mm, is how far below the Cross
//                          hairs the Reflection lies. null while no light returns
//     card                 whether a card stands in front of the prism
//     eye                  the eye's sideways position, mm
//     sightLines           whether to draw the moved eye's lines of sight; only where sightLinesFit
//
//   drawCutaway(pen, colors, scene)   the whole instrument from the side, cut open
//   drawCloseUp(pen, colors, scene) -> { x, y, w, h }   the eyepiece end, enlarged, and in the
//       collimator step the slit's end beside or below it; returns the box of the part this step
//       moves, for the drag grip
//   drawView(pen, colors, scene)      the round field seen in the eyepiece, with scene.corner and
//       scene.under, if given, written beside it
//   sightLinesFit(out, delta, gap) -> whether both lines of sight pass through the eyepiece's lenses
//       as drawn, wherever the eye is. Far out of focus the image's would miss them
//
// `rays` off leaves the instrument: no light, no marks, and an eye that shows nothing of its effort.

import { beamFocus, blurredLine, DIM, DRAWN_EYEPIECE, FIELD_RADIUS, FOCUS, lineOfSight, rayToEye } from '../engine.js';

// ── The whole instrument ──

const CUTAWAY_EXAGGERATION = 5; // movements, times too large
// Where the drawing puts things, as mm from the objective, + toward the eye. The gaps round the
// prism are drawn to fit, not to DIM's distances.
const AT = { eye: 300, focusRing: 164, telescopeEnd: 158, card: -26, face: -50, prism: -72, collimator: -150, left: 325, right: -365 };

export function drawCutaway(pen, colors, { step, out, delta, epsilon, image, card, rays }) {
  const facesSlit = step === 'collimator'; // with the prism off the table
  const { ctx, W, H, line, tube, collar, lens, letter, text } = pen;
  const small = W < 560;
  const px = (W - 16) / (AT.left - AT.right);
  const X = (z) => 8 + (AT.left - z) * px;
  const y = H * 0.42, r = Math.min(20, 27 * px + 5), wall = small ? 2 : 3, base = H - 6;
  const hot = (moved) => (step === moved ? colors.hot : colors.ink);
  const hairs = DIM.objectiveF + CUTAWAY_EXAGGERATION * delta, lensL = hairs + DIM.eyepieceF + CUTAWAY_EXAGGERATION * out;
  const slit = AT.collimator - DIM.collimatorF - CUTAWAY_EXAGGERATION * epsilon, objective = X(0);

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
  collar(X(170), 12 * px, y, r + wall, 4, hot('telescope'));
  collar(X(lensL + 13), 7 * px, y, r - 4, 7, hot('eyepiece'));
  // Collimator: its tube, the slit's draw tube and the slit's jaws
  tube(X(AT.collimator) - 6, X(-290), y, r, wall, colors.metal);
  tube(X(-282), X(slit), y, r - wall - 1, wall, colors.brass);
  for (const side of [-1, 1]) line([[X(slit), y + side * (r + 3)], [X(slit), y + side * 2]], { color: hot('collimator'), width: 3 });

  // Prism, and the card in front of it
  if (!facesSlit) {
    ctx.fillStyle = colors.glass; ctx.strokeStyle = colors.blue; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(X(AT.face), y - r - 3, 44 * px, 2 * r + 8); ctx.fill(); ctx.stroke();
  }
  const cardX = X(AT.card);
  if (card) {
    ctx.fillStyle = colors.card; ctx.strokeStyle = colors.ink; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(cardX - 2, y - r - 8, 5, 2 * r + 13); ctx.fill(); ctx.stroke();
  }

  // Light from the slit through both lenses to its image; or from the Cross hairs out through the
  // objective to the card, or to the prism face and back to the Reflection
  if (rays && facesSlit) {
    const meets = beamFocus(CUTAWAY_EXAGGERATION * epsilon);
    for (const side of [-1, 1]) {
      const height = side * r * 0.62;
      line([[X(slit), y], [X(AT.collimator), y + height], [objective, y + height * (1 + AT.collimator / meets)],
        [X(hairs - CUTAWAY_EXAGGERATION * image.gap), y]], { color: colors.slitRay, width: 1.8 });
    }
  } else if (rays) {
    const f = DIM.objectiveF, offFocus = hairs - f;
    const meets = offFocus === 0 ? Infinity : f + f * f / offFocus; // where the light going out would meet
    for (const side of [-1, 1]) {
      const height = (along) => y + side * r * 0.62 * (1 - along / meets);
      const stop = card ? [cardX - 3, height(-AT.card)] : [X(AT.face), height(-AT.face)];
      line([[X(hairs), y], [objective, height(0)], stop], { color: colors.hairRay, width: 1.6 });
      if (image) {
        line([stop, [objective, height(-2 * AT.face)], [X(hairs - CUTAWAY_EXAGGERATION * image.gap), y]],
          { color: colors.returnRay, width: 1.6, dash: [6, 4] });
      }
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
  tag('L', atL, Math.min(atL, atE - 23), step === 'eyepiece');
  tag('E', atE);
  tag('M', atM, Math.max(atM, atE + 24), step === 'telescope');
  tag('D', objective);
  if (!facesSlit) tag('C', mid);
  tag('B', X(AT.collimator));
  tag('A', X(slit), X(slit), step === 'collimator');

  // Where the close-up looks
  ctx.strokeStyle = colors.dim; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
  ctx.strokeRect(eye - 13, y - r - 13, X(140) - eye + 13, 2 * r + 26);
  if (facesSlit) ctx.strokeRect(X(-262), y - r - 13, Math.min(W - 3, X(-362)) - X(-262), 2 * r + 26);
  ctx.setLineDash([]);
  if (!small) {
    text('telescope', X(100), base - 10, { align: 'center' });
    text('collimator', X(-250), base - 10, { align: 'center' });
    if (facesSlit) text('prism removed', mid, top, { align: 'center' });
  }
  if (card && objective + 30 < cardX) text('card', cardX, top, { align: 'center' }); // clear of the letter D
}

// ── The eyepiece end ──

const SIZE = { w: 560, h: 235 }; // drawing units
const PER_MM = 15; // drawing units a part moves per mm
const FOCAL_PLANE = 372, EYE = 100, FOCUS_RING = 462, END = 560; // where they stand, drawing units from the left
const EYE_PER_MM = 9; // drawing units the eye moves per mm; sideways is drawn as up
const EYE_REACH = 2, LENS = 37; // mm, the farthest the eye goes; the lenses' half height, drawing units
const TURN_PER_MM = 45; // degrees the ring M turns per mm
const RAY = 0.17; // slope of the rays drawn from the Cross hairs

/** Where the Cross hairs, the image beside them and the eyepiece's lenses stand in the close-up. */
function closeUpPlaces(out, delta, gap) {
  const hairs = FOCAL_PLANE - PER_MM * delta;
  const lensF = hairs - DRAWN_EYEPIECE.front - PER_MM * out;
  return { hairs, seen: hairs + PER_MM * gap, lensF, lensH: lensF - DRAWN_EYEPIECE.apart };
}

export function sightLinesFit(out, delta, gap) {
  const { hairs, seen, lensF, lensH } = closeUpPlaces(out, delta, gap);
  return [hairs, seen].every((from) => {
    const height = lineOfSight(from, EYE_REACH * EYE_PER_MM, EYE, lensF, lensH);
    return [lensF, lensH].every((X) => Math.abs(height(X)) < LENS);
  });
}

export function drawCloseUp(pen, colors, scene) {
  if (scene.step !== 'collimator') return drawEyepieceEnd(pen, colors, scene);
  const { W, H, line } = pen;
  const stacked = W < 480;
  const eyeEnd = stacked ? { x: 0, y: 0, w: W, h: H * 0.56 } : { x: 0, y: 0, w: W * 0.6, h: H };
  const slitEnd = stacked ? { x: 0, y: eyeEnd.h, w: W, h: H - eyeEnd.h } : { x: eyeEnd.w, y: 0, w: W - eyeEnd.w, h: H };
  let box;
  pen.within(eyeEnd, (half) => drawEyepieceEnd(half, colors, scene));
  pen.within(slitEnd, (half) => { box = drawSlitEnd(half, colors, scene); });
  line(stacked ? [[0, slitEnd.y], [W, slitEnd.y]] : [[slitEnd.x, 0], [slitEnd.x, H]], { color: colors.edge, width: 1 });
  return { ...box, x: slitEnd.x + box.x, y: slitEnd.y + box.y };
}

const SLIT_SIZE = { w: 330, h: 200, middle: 165, focalPlane: 175 }; // drawing units

/** The slit's end of the collimator. The lens is off to the left. */
function drawSlitEnd({ ctx, W, H, line, tube, letter, text, arrow }, colors, { epsilon, rays }) {
  const u = Math.min(W / SLIT_SIZE.w, H / SLIT_SIZE.h), X = (d) => W / 2 + (d - SLIT_SIZE.middle) * u;
  const y = H * 0.47, r = 40 * u, focal = X(SLIT_SIZE.focalPlane), slit = X(SLIT_SIZE.focalPlane + PER_MM * epsilon);
  tube(-5, X(90), y, r + 7, 6, colors.metal);
  tube(X(56), slit, y, r, 5, colors.brass);
  if (rays) {
    line([[focal, y - r - 16], [focal, y + r + 18]], { color: colors.dim, width: 1, dash: [5, 4] });
    text('focal plane', focal, y + r + 28, { align: 'center' });
    for (const side of [-1, 1]) {
      line([[0, y + side * r * 0.85 * slit / (250 * u)], [slit, y], [slit + 60 * u, y + side * 12 * u]], { color: colors.slitRay, width: 2 });
    }
  }
  for (const side of [-1, 1]) line([[slit, y + side * (r + 14)], [slit, y + side * 3]], { color: colors.hot, width: 6 });
  const top = 13;
  line([[slit, top + 10], [slit, y - r - 14]], { color: colors.dim, width: 1 });
  letter('A', slit, top, true);
  const clear = H - 13 - (y + r + 28) > 18; // of the words 'focal plane'
  text(clear ? '← to the collimator lens' : '← lens', 8, H - 13);
  movesAlong({ line, arrow }, colors, [slit + 34, y - r], [1, 0]);
  return { x: slit - 50, y: y - r - 22, w: 112, h: 2 * r + 44 };
}

/** A double arrow at a part: the ways it moves. */
function movesAlong({ line, arrow }, colors, [x, y], [dx, dy]) {
  line([[x - 14 * dx, y - 14 * dy], [x + 14 * dx, y + 14 * dy]], { color: colors.hot, width: 2.5 });
  for (const way of [-1, 1]) arrow([x + 22 * way * dx, y + 22 * way * dy], Math.atan2(way * dy, way * dx), colors.hot);
}

function drawEyepieceEnd(pen, colors, scene) {
  const { ctx, W, H, line, tube, collar, lens, letter, text } = pen;
  const { step, out, delta, turned, image, eye, rays, sightLines } = scene;
  const movesL = step === 'eyepiece', movesM = step === 'telescope', facesSlit = step === 'collimator';
  const imageRay = facesSlit ? { color: colors.slitRay } : { color: colors.returnRay, dash: [7, 4] };
  const u = Math.min(W / SIZE.w, H / SIZE.h), left = (W - SIZE.w * u) / 2, X = (d) => left + d * u;
  const y = H * 0.47, r = 48 * u;
  const { hairs, seen, lensF, lensH } = closeUpPlaces(out, delta, image?.gap ?? 0);
  const mirror = (lensF + lensH) / 2, end = lensH - 24; // the slanted mirror; the outer end of L

  // The telescope's tube, the one that carries the Cross hairs, and the eyepiece's
  tube(X(452), W + 2, y, r + 7, 6, colors.metal);
  tube(X(hairs - 72), X(476), y, r, 5, colors.brass);
  tube(X(lensH - 14), X(Math.min(lensF + 42, hairs - 5)), y, r - 8, 6, colors.darkBrass);
  collar(X(end), 13 * u, y, r - 12, 20 * u + 6, movesL ? colors.hot : colors.ink);

  // The lamp, which the collimator step doesn't use, and the slanted mirror that sends its light to
  // the Cross hairs
  const lampY = H - 13;
  if (!facesSlit) {
    ctx.fillStyle = colors.paper; ctx.fillRect(X(mirror) - 7, y + r - 10, 14, 16); // the opening
    if (rays) line([[X(mirror), lampY - 8], [X(mirror), y], [X(hairs), y]], { color: colors.lampRay, width: 3 });
    ctx.beginPath(); ctx.arc(X(mirror), lampY, 8, 0, 7); ctx.fillStyle = colors.lamp; ctx.fill();
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.2; ctx.stroke();
    text('lamp', X(mirror) - 14, lampY, { align: 'right' });
  }
  line([[X(mirror - 15), y + 15 * u], [X(mirror + 15), y - 15 * u]], { color: colors.blue, width: 2 });

  // The light. The eyepiece step follows it from the Cross hairs to the eye; the telescope step,
  // out to the objective and back to the Reflection, and on to the eye; the collimator step, from
  // the objective to the slit's image and on to the eye.
  const atEye = [];
  if (rays) {
    line([[X(FOCAL_PLANE), y - r - 14], [X(FOCAL_PLANE), y + r + 16]], { color: colors.dim, width: 1, dash: [5, 4] });
    const through = (height, from, to, style) => line([from, lensF, lensH, to].map((d) => [X(d), y - height(d) * u]), { width: 2, ...style });
    ctx.globalAlpha = sightLines ? 0.25 : 1;
    for (const side of [-1, 1]) {
      if (movesL) {
        const height = rayToEye(hairs, side * RAY, lensF, lensH);
        through(height, hairs, EYE, { color: colors.hairRay });
        atEye.push(height(EYE));
      } else {
        if (movesM) line([[X(hairs), y], [X(END), y - side * RAY * (END - hairs) * u]], { color: colors.hairRay, width: 2 });
        if (image) through(rayToEye(seen, side * RAY, lensF, lensH), END, EYE, imageRay);
      }
    }
    ctx.globalAlpha = 1;
    if (sightLines) {
      for (const [from, style] of [[hairs, { color: colors.ink }], [seen, { ...imageRay, dash: [7, 4] }]]) {
        const start = from > lensF ? from : hairs; // an image past the lens is where the line aimed
        through(lineOfSight(from, eye * EYE_PER_MM, EYE, lensF, lensH), start, EYE, { width: 2.2, ...style });
      }
    }
  }
  lens(X(lensF), y, r - 11, 6 * u); lens(X(lensH), y, r - 15, 6 * u);
  line([[X(hairs), y - r + 3], [X(hairs), y + r - 3]], { width: 3.5 });
  if (rays && image) {
    ctx.beginPath(); ctx.arc(X(seen), y, 5.5, 0, 7); ctx.fillStyle = imageRay.color; ctx.fill();
    ctx.strokeStyle = colors.paper; ctx.lineWidth = 1.5; ctx.stroke();
  }
  drawEye(pen, colors, scene, { X, y, u, atEye });

  // The focusing ring M: whole, not cut, and see-through, with its ridges
  const ringW = 30 * u, ringR = r + 20 * u + 8;
  ctx.fillStyle = movesM ? colors.hotRing : colors.ring; ctx.fillRect(X(FOCUS_RING), y - ringR, ringW, 2 * ringR);
  for (let i = 0; i < 20; i += 1) { // the near half's, going up as the setting rises
    const ridge = y - ringR * Math.sin((i * 9 + (turned * TURN_PER_MM) % 9 - 90) * Math.PI / 180);
    line([[X(FOCUS_RING), ridge], [X(FOCUS_RING) + ringW, ridge]], { color: movesM ? colors.hotRidge : colors.ridge, width: 1 });
  }
  ctx.strokeStyle = movesM ? colors.hot : colors.ink; ctx.lineWidth = movesM ? 2 : 1.2; ctx.strokeRect(X(FOCUS_RING), y - ringR, ringW, 2 * ringR);

  // Letters, spread out where their parts stand close together
  const top = 13;
  const tag = (ch, part, at, to, on = false) => {
    line([[at, top + 10], [part, to]], { color: colors.dim, width: 1 });
    letter(ch, at, top, on);
  };
  const atH = X(lensH) + 5;
  tag('L', X(lensH - 18), Math.min(X(lensH - 17) - 6, atH - 23), y - r - 8, movesL);
  let atLast = atH - 23;
  if (!(facesSlit && u < 0.75)) { // half a close-up has no room for the parts this step doesn't need
    const atG = Math.max(X(mirror), atH + 23), atF = Math.max(X(lensF), atG + 23);
    tag('H', X(lensH), atH, y - r + 14);
    tag('G', X(mirror), atG, y - 13 * u);
    tag('F', X(lensF), atF, y - r + 10);
    atLast = atF;
  }
  const atE = Math.max(X(hairs), atLast + 23);
  tag('E', X(hairs), atE, y - r + 4);
  tag('M', X(477), Math.max(X(477), atE + 23), y - ringR, movesM);
  if (rays) text(u < 0.75 ? 'focal plane' : 'objective’s focal plane', X(FOCAL_PLANE), y + r + 25, { align: 'center' });
  if (rays && image) text(facesSlit ? 'slit image' : 'reflection', X(seen), y + r + 41, { color: imageRay.color, align: 'center' });
  if (facesSlit) { // nothing to take hold of here
    text('telescope: set in step 2', 8, lampY);
    return null;
  }
  text('to the objective →', W - 8, lampY, { align: 'right' });

  // Which way the part moves, and the box to take hold of it by
  if (movesM) {
    movesAlong(pen, colors, [X(FOCUS_RING) + ringW + 16, y], [0, 1]);
    return { x: X(FOCUS_RING) - 12, y: y - ringR - 6, w: ringW + 44, h: 2 * ringR + 12 };
  }
  movesAlong(pen, colors, [X(lensH - 17), y + r + 20 * u + 14], [1, 0]);
  return { x: X(end) - 14, y: y - r - 24, w: X(lensF + 9) - X(end) + 20, h: 2 * r + 60 };
}

/**
 * The student's eye, moved off the axis with `eye`. In the eyepiece step, with the rays shown, its
 * lens thickens as it works, and the light is followed to where it meets: at the back of the eye,
 * or too soon.
 */
function drawEye(pen, colors, { step, eyepiece, focus, eye, rays }, { X, y: axis, u, atEye }) {
  const { ctx, line, text } = pen;
  const told = rays && step === 'eyepiece', y = axis - eye * EYE_PER_MM * u;
  const R = 40 * u, cx = X(EYE - 34), lensX = X(EYE - 4), back = cx - R + 3;
  ctx.beginPath(); ctx.arc(cx, y, R, 0, 7); ctx.fillStyle = colors.surface; ctx.fill();
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.stroke();
  const blurred = focus === FOCUS.blurred;
  for (const height of atEye) {
    const h = Math.max(-19, Math.min(19, height)) * u;
    const meet = blurred ? back + Math.min(R * 0.9, eyepiece.misfocus * 13 * u) : back;
    line([[lensX, y - h], [back, y - h * (back - meet) / (lensX - meet)]], { color: colors.hairRay, width: 2 });
  }
  const thicker = told ? 7 * Math.min(1, eyepiece.effort / 1.8) : 0;
  ctx.beginPath(); ctx.ellipse(lensX, y, (4 + thicker) * u, 20 * u, 0, 0, 7);
  ctx.fillStyle = colors.eyeLens; ctx.fill(); ctx.strokeStyle = colors.blue; ctx.lineWidth = 2; ctx.stroke();
  const below = axis + R + 15;
  if (!told) text('your eye', cx, below + (step === 'eyepiece' ? 0 : 18 * u), { align: 'center' });
  else if (blurred) text('light meets too soon', cx, below, { color: colors.ink, align: 'center' });
  else if (focus === FOCUS.straining) text('eye straining', cx, below, { color: colors.red, align: 'center', bold: true });
  else text('eye relaxed', cx, below, { color: colors.ink, align: 'center' });
}

// ── The eyepiece view ──

const HAIR = 4; // px, the width of a Cross hair
const SLIT_WIDTH = 0.5, SLIT_TALL = DIM.slitHeight * DIM.objectiveF / DIM.collimatorF; // mm at the Cross hairs: its image

export function drawView(pen, colors, { eyepiece, image, corner, under }) {
  const { ctx, W, H, line, text } = pen;
  const R = Math.max(20, Math.min(W, H) / 2 - 8), cx = W / 2, cy = H / 2, ofSlit = image?.of === 'slit';
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = ofSlit ? colors.slitField : colors.lampField; ctx.fill(); ctx.clip();
  const mm = R / FIELD_RADIUS, imageX = cx + (image?.slide ?? 0) * mm, imageY = cy + (image?.drop ?? 0) * mm;
  const cross = (x, y, blur) => {
    hairLine(ctx, colors, { cx, cy, R, at: x, blur: blur * mm, vertical: true });
    hairLine(ctx, colors, { cx, cy, R, at: y, blur: blur * mm, vertical: false });
  };
  if (ofSlit) {
    slitImage(ctx, colors, { x: imageX, y: cy, width: Math.max(11, SLIT_WIDTH * mm), tall: SLIT_TALL * mm, blur: image.blur * mm });
  } else if (image) {
    ctx.globalAlpha = 0.5; // paler than the Cross hairs
    cross(imageX, imageY, image.blur);
    ctx.globalAlpha = 1;
  }
  cross(cx, cy, eyepiece.blur);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = colors.rim; ctx.lineWidth = 5; ctx.stroke();
  const label = (name, x, y, to) => {
    line([[x, y + 9 * Math.sign(to[1] - y)], to], { width: 1 });
    ctx.beginPath(); ctx.arc(...to, 2.5, 0, 7); ctx.fillStyle = colors.ink; ctx.fill();
    text(name, x, y, { color: colors.ink, align: 'center' });
  };
  label('cross hairs', Math.max(44, cx - R * 1.05), 12, [cx - R * 0.62, cy]);
  const reach = Math.min(R * 0.62, 0.8 * Math.sqrt(Math.max(0, R * R - (imageY - cy) ** 2))); // on the line, inside the field
  if (image) label(image.of, Math.min(W - 38, cx + R * 1.02), H - 12, ofSlit ? [imageX + 4, cy + R * 0.35] : [cx + reach, imageY]);
  if (corner) text(corner, W - 8, 12, { color: colors.ink, align: 'right' });
  if (under) text(under, cx, H - 12, { color: colors.ink, align: 'center' });
}

/** A fill for a line `width` wide centred on x or y = `at`, blurred by a disc `blur` across, and half of what it covers. In px. */
function softLine(ctx, rgb, { at: c, width, blur, vertical }) {
  const soft = Math.max(blur, 1), half = (width + soft) / 2 + 0.75;
  const g = vertical ? ctx.createLinearGradient(c - half, 0, c + half, 0) : ctx.createLinearGradient(0, c - half, 0, c + half);
  for (let i = 0; i <= 32; i += 1) {
    g.addColorStop(i / 32, `rgba(${rgb.join(',')},${Math.max(0, blurredLine((i / 16 - 1) * half, width, soft))})`);
  }
  return { fill: g, half };
}

/** The lit slit, centred on (x, y), its ends blurred as well as its sides. In px. */
function slitImage(ctx, colors, { x, y, width, tall, blur }) {
  const { fill, half } = softLine(ctx, colors.slit, { at: x, width, blur, vertical: true });
  const reach = Math.ceil((tall + Math.max(blur, 1)) / 2);
  ctx.fillStyle = fill;
  for (let row = -reach; row < reach; row += 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, blurredLine(row + 0.5, tall, Math.max(blur, 1))));
    ctx.fillRect(x - half, Math.round(y) + row, 2 * half, 1);
  }
  ctx.globalAlpha = 1;
}

/** One line right across the field (centre cx, cy, radius R), at x or y = `at`, blurred by a disc `blur` across. In px. */
function hairLine(ctx, colors, { cx, cy, R, at: c, blur, vertical }) {
  const { fill, half } = softLine(ctx, colors.hair, { at: c, width: HAIR, blur, vertical });
  ctx.fillStyle = fill;
  if (vertical) ctx.fillRect(c - half, cy - R, 2 * half, 2 * R);
  else ctx.fillRect(cx - R, c - half, 2 * R, 2 * half);
}
