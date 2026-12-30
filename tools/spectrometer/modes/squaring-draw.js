// Spectrometer Tool, Focus and align Mode: the squaring step's picture (DOM). The telescope and the
// prism on its table from the side, and the table from above. An original, schematic drawing; it
// takes a pen (../draw.js).
//
//   drawSquaring(pen, colors, { tilts, face, angle, turning, tiltsShown, free }, hinge)
//       -> { telescope, table, face }, the boxes for the grips   takes squaringControls' now(). With
//       tiltsShown the tilts are drawn TILT_TIMES too large, with the light; without, as they are, too
//       small to see. hinge is the engine's TELESCOPE_HINGE: the telescope's hinge and its screw P
//       change places with it
//   TILT_TIMES

import { DIM, FACES, gapAtHairs, reflectionOffset, TELESCOPE_HINGE } from '../engine.js';

export const TILT_TIMES = 12;

// Drawing units, + y down.
const SIZE = { w: 645, h: 300 };
const AXIS = 455, LEVEL = 128; // the table's axis; the height of the telescope's axis
const HINGES = { front: { hinge: 286, screw: 176 }, eyepiece: { hinge: 176, screw: 286 } };
const OBJECTIVE = 300, HAIRS = 98, EYE_LENS = 70, EYE = 36;
const INRADIUS = 30, TABLE = 178, ARMS = 199, KNOBS = 209, BASE = 284; // the prism, from its axis to a face; the table's top; the bracket's arms; the knobs below them
const FROM_ABOVE = { x: 586, y: 74, r: 52 };
const ARCMIN = Math.PI / 180 / 60;

export function drawSquaring(pen, colors, { tilts, face, angle, turning, tiltsShown, free }, hinge = TELESCOPE_HINGE) {
  const { ctx, W, H, text } = pen;
  const u = Math.min(W / SIZE.w, H / SIZE.h), small = u < 0.8;
  const left = (W - SIZE.w * u) / 2, top = (H - SIZE.h * u) / 2;
  const at = ([x, y]) => [left + x * u, top + y * u];
  const across = (v) => Math.max(1, v * u);
  const line = (points, style) => pen.line(points.map(at), style);
  const box = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(...at([x, y]), w * u, h * u); };
  const slab = (place, x, y, w, h, fill, stroke) => {
    ctx.beginPath();
    for (const corner of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) ctx.lineTo(...at(place(...corner)));
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  };
  const dot = (point, r, color) => { ctx.beginPath(); ctx.arc(...at(point), r, 0, 7); ctx.fillStyle = color; ctx.fill(); };
  const head = ([x, y], turn, color) => { // smaller than the pen's arrow, to fit between the parts
    ctx.beginPath(); ctx.moveTo(x + 5 * Math.cos(turn), y + 5 * Math.sin(turn));
    for (const side of [2.5, -2.5]) ctx.lineTo(x + 7 * Math.cos(turn + side), y + 7 * Math.sin(turn + side));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  const heading = (from, to, along, color) => { // an arrowhead part of the way along a ray
    const [a, b] = [at(from), at(to)];
    head([a[0] + (b[0] - a[0]) * along, a[1] + (b[1] - a[1]) * along], Math.atan2(b[1] - a[1], b[0] - a[0]), color);
  };

  const times = (tiltsShown ? TILT_TIMES : 1) * ARCMIN;
  const inFront = turning ? FACES[((Math.round(angle) % 3) + 3) % 3] : face;
  const T = tilts.telescope * times, P = tilts.faces[inFront - 1] * times;
  const { hinge: HINGE, screw: SCREW } = HINGES[hinge];
  const about = (px, py, turn) => (x, y) => {
    const dx = x - px, dy = y - py;
    return [px + dx * Math.cos(turn) - dy * Math.sin(turn), py + dx * Math.sin(turn) + dy * Math.cos(turn)];
  };
  const ofTelescope = about(HINGE, LEVEL, -T), ofTable = about(AXIS, TABLE, P);
  const partColor = (key) => (free[key] ? colors.hot : colors.metal);

  // The stand, and the arm that carries the telescope
  box(330, BASE, 250, 8, colors.metal); box(AXIS - 9, ARMS + 6, 18, BASE - ARMS - 6, colors.metal);
  box(100, 250, AXIS - 100, 9, colors.metal); box(HINGE - 5, LEVEL + 20, 10, 230 - LEVEL, colors.metal); box(SCREW - 13, 236, 26, 14, colors.metal);
  line([[AXIS, 12], [AXIS, BASE + 12]], { color: colors.dim, width: 1, dash: [10, 4, 2, 4] });
  if (tiltsShown) line([[20, LEVEL], [AXIS - INRADIUS, LEVEL]], { color: colors.dim, width: 1, dash: [3, 4] });

  // Screw P, up to the telescope, and the telescope on its hinge
  const [px, py] = ofTelescope(SCREW, LEVEL + 21);
  line([[px, py], [px, 244]], { color: partColor('telescope'), width: across(6) });
  for (let y = py + 6; y < 232; y += 6) line([[px - 3, y + 2], [px + 3, y]], { color: colors.paper, width: 1 });
  box(SCREW - 17, 222, 34, 13, partColor('telescope'));
  for (const [x, w, half, wall, color] of [[138, OBJECTIVE - 134, 20, 5, colors.metal], [58, 98, 14, 4, colors.brass]]) {
    slab(ofTelescope, x, LEVEL - half, w, 2 * half, colors.inside);
    slab(ofTelescope, x, LEVEL - half - 1, w, wall, color);
    slab(ofTelescope, x, LEVEL + half + 1 - wall, w, wall, color);
  }
  dot([HINGE, LEVEL + 21], across(5), colors.ink);

  // The table: a fixed bracket with three arms, a screw up through the end of each with its knob
  // below (one in line with another), and the top they carry
  box(AXIS - 56, ARMS, 92, 6, colors.metal); box(AXIS - 16, ARMS, 32, 12, colors.metal);
  const inUse = ofTable(AXIS - 46, TABLE + 6), others = ofTable(AXIS + 24, TABLE + 6);
  line([others, [others[0], KNOBS]], { color: colors.metal, width: across(6) });
  line([inUse, [inUse[0], KNOBS]], { color: partColor('table'), width: across(6) });
  box(AXIS - 62, KNOBS, 32, 11, partColor('table')); box(AXIS + 18, KNOBS, 24, 11, colors.metal);
  slab(ofTable, AXIS - 58, TABLE, 116, 6, colors.metal);

  // The prism, its corners as the table turns
  const corners = FACES.map((n) => AXIS - 2 * INRADIUS * Math.cos(((n - 1) * 120 + 60 - (angle - Math.round(angle)) * 120) * Math.PI / 180));
  const near = Math.min(...corners), far = Math.max(...corners), prismTop = LEVEL - 62;
  slab(ofTable, near, prismTop, far - near, TABLE - prismTop, colors.glass, colors.blue);
  for (const x of corners) if (x > near + 1 && x < far - 1) line([ofTable(x, prismTop), ofTable(x, TABLE)], { color: colors.blue, width: 1 });

  // The light: out along the telescope's axis, off the face, and back to the Reflection
  if (tiltsShown && !turning) {
    const out = [Math.cos(T), -Math.sin(T)], normal = [-Math.cos(P), -Math.sin(P)];
    const middle = ofTable(AXIS - INRADIUS, LEVEL), into = out[0] * normal[0] + out[1] * normal[1];
    const reach = ((middle[0] - HINGE) * normal[0] + (middle[1] - LEVEL) * normal[1]) / into;
    const hit = [HINGE + reach * out[0], LEVEL + reach * out[1]], hairs = ofTelescope(HAIRS, LEVEL);
    const back = [out[0] - 2 * into * normal[0], out[1] - 2 * into * normal[1]];
    const far2 = (ofTelescope(OBJECTIVE, LEVEL)[0] - hit[0]) / back[0];
    const objective = [hit[0] + far2 * back[0], hit[1] + far2 * back[1]];
    const drop = Math.max(-1.6, Math.min(1.6, gapAtHairs(reflectionOffset(tilts, face)) / DIM.fieldRadius)) * 12;
    const lands = ofTelescope(HAIRS, LEVEL - drop);
    line([hit, [hit[0] + 105 * normal[0], hit[1] + 105 * normal[1]]], { color: colors.blue, width: 1.2, dash: [2, 3] });
    line([hairs, hit], { color: colors.hairRay, width: 2 }); heading(hairs, hit, 0.8, colors.hairRay);
    line([hit, objective, lands], { color: colors.returnRay, width: 2, dash: [7, 4] }); heading(hit, objective, 0.75, colors.returnRay);
    dot(lands, 4.5, colors.returnRay);
    text('square to the face', at([hit[0] - 8, 0])[0], at([0, 44])[1], { color: colors.blue, align: 'right' });
    line([[hit[0] - 60, 51], [hit[0] + 60 * normal[0], hit[1] + 60 * normal[1] - 3]], { color: colors.blue, width: 0.8 });
  }

  // Lenses, Cross hairs and eye
  for (const [x, half] of [[OBJECTIVE, 17], [EYE_LENS, 9]]) {
    ctx.beginPath(); ctx.ellipse(...at(ofTelescope(x, LEVEL)), 4 * u, half * u, -T, 0, 7);
    ctx.fillStyle = colors.glass; ctx.fill(); ctx.strokeStyle = colors.blue; ctx.lineWidth = 1.5; ctx.stroke();
  }
  line([ofTelescope(HAIRS, LEVEL - 11), ofTelescope(HAIRS, LEVEL + 11)], { width: 2.5 });
  const [ex, ey] = ofTelescope(EYE, LEVEL);
  line([[ex - 9, ey - 9], [ex + 7, ey], [ex - 9, ey + 9]], { width: 2 });
  dot([ex, ey], across(3), colors.blue);

  // Which way the screws move, and the names
  const upAndDown = (x, y) => {
    for (const way of [-1, 1]) {
      line([[x, y], [x, y + way * 17]], { color: colors.hot, width: 2.5 });
      head(at([x, y + way * 17]), way * Math.PI / 2, colors.hot);
    }
  };
  if (free.telescope) upAndDown(SCREW + 30, 222);
  if (free.table) upAndDown(AXIS - 78, 200);
  const name = (s, x, y, style) => text(s, ...at([x, y]), style);
  const locked = (key) => (free[key] ? '' : ' (locked)');
  name(`telescope screw P${locked('telescope')}`, SCREW, small ? 280 : 273, { color: colors.ink, align: 'center' });
  name(`${small ? 'screw O' : 'table screw O'}${locked('table')}`, AXIS - 16, 235, { color: colors.ink, align: 'right' });
  if (!(small && tiltsShown)) name('telescope', 222, LEVEL - 48, { align: 'center' });
  name('hinge', HINGE - 12, LEVEL + 42, { align: 'right' });
  text('table’s axis', at([AXIS, 0])[0] - 7, at([0, 17])[1], { align: 'right' });
  if (tiltsShown) name(small ? 'square to the axis' : 'square to the table’s axis', 12, LEVEL - 38);

  // From above: the face in front, and the three screws, one under the middle of each face
  const [cx, cy] = at([FROM_ABOVE.x, FROM_ABOVE.y]), R = FROM_ABOVE.r * u;
  const around = (degrees, r) => [cx - r * Math.cos(degrees * Math.PI / 180), cy - r * Math.sin(degrees * Math.PI / 180)];
  const stands = (n) => (n - 1 - angle) * 120;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = colors.surface; ctx.fill();
  ctx.strokeStyle = colors.metal; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  for (const n of FACES) ctx.lineTo(...around(stands(n) + 60, R * 0.94));
  ctx.closePath(); ctx.fillStyle = colors.glass; ctx.fill(); ctx.strokeStyle = colors.blue; ctx.lineWidth = 1.5; ctx.stroke();
  for (const n of FACES) {
    const now = !turning && n === face;
    const [sx, sy] = around(stands(n), R * 0.72), [nx, ny] = around(stands(n), R * 0.24);
    ctx.beginPath(); ctx.arc(sx, sy, small ? 5.5 : 9, 0, 7); ctx.fillStyle = now ? colors.hot : colors.metal; ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!small) { ctx.font = `bold ${colors.size}px ${colors.font}`; ctx.fillStyle = colors.paper; ctx.fillText('O', sx, sy + 0.5); }
    ctx.font = `${now ? 'bold ' : ''}${colors.size}px ${colors.font}`; ctx.fillStyle = now ? colors.hot : colors.ink; ctx.fillText(String(n), nx, ny);
  }
  pen.line([[cx - R - 13 * u, cy], [cx - R - 5, cy]], { color: colors.hairRay, width: 2 });
  head([cx - R - 5, cy], 0, colors.hairRay);
  text('from above', cx, cy - R - 9, { align: 'center' });
  text('turn', cx, cy + R + 11, { color: colors.hot, align: 'center' });

  const grip = (x, y, w, h) => { const [gx, gy] = at([x, y]); return { x: gx, y: gy, w: w * u, h: h * u }; };
  return {
    telescope: grip(SCREW - 26, 196, 70, 52),
    table: grip(AXIS - 90, 176, 64, 46),
    face: { x: cx - R - 5, y: cy - R - 3, w: 2 * R + 10, h: 2 * R + 22 },
  };
}
