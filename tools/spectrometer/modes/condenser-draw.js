// Spectrometer Tool, Condenser Mode: its three pictures (DOM canvas, through ../draw.js's pen). They
// draw what the engine returns for one scene:
//
//   scene = { bench, moves, railShown, heightShown, rays, collimatorWedge, sentWedge, flicker, patch }
//     bench      the engine's bench (../condenser.js). With a lens in it, the rail is seen from the
//                side, where the slit has height; without one, from above
//     railShown  mm of rail drawn on the source's side; less than the whole rail is enlarged
//     heightShown  mm drawn either side of the axis, at the collimator lens
//     moves      the ids of the parts this step moves ('source', 'lens')
//     flicker    -1 to 1, the flame's flutter now; 0 is still
//     patch      a spare canvas of the Mode's own, on which the shaded pictures are made
//
//   drawRail(pen, colors, scene) -> { pxPerMm, parts: { source, lens } }   source, lens, slit and
//       collimator lens, with rulers on both sides; where each moving part's grip goes, { x, y, w, h }
//   drawJaws(pen, colors, scene)   the slit's jaws from the flame's side, with its image on them
//   drawThroughSlit(pen, colors, scene)   the collimator lens seen through the open slit

import { fixed } from '../../../framework/v1/format.js';
import {
  backTrace, collimatorFill, DIM, focusRays, imageFocusAt, imageOnSlit, jawsPicture, litPicture, litSpan, SOURCES, sentWidth, throughLens, wedgeWidth,
} from '../engine.js';

const LIGHT = { // the sources' own colours: a pink discharge, a blue cone
  tube: { ray: '#C2255C', lit: [255, 128, 164] },
  flame: { ray: '#0B76B5', lit: [96, 196, 255] },
};
const DARK = [28, 28, 32], JAW = '#55555C', RIM = '#8F8F96';
// The wedges' colours are also the swatches' in spectrometer.css.
const ACCEPTS = { edge: '#A16207', fill: 'rgba(234,179,8,.17)' };
const SENT = { edge: '#6D28D9', fill: 'rgba(124,58,237,.15)' };
const MISSED = '#B91C1C';
const TIP = '#B45309'; // rays from the flame's tip, told apart from its middle's by colour
const css = (c) => `rgb(${c.map(Math.round).join(',')})`;

const TOP = 38, FOOT = 44, SIDE = 30; // px around the rail
const BEYOND = 12; // mm of rail drawn past the collimator lens
const WIDE = 560; // px: room for every label

/** The rail's scale. The source's side is enlarged alike both ways, so a ray through the slit's middle stays straight. */
function railScale({ W, H }, { railShown, heightShown }) {
  const perMm = (W - 2 * SIDE) / (DIM.railLength + DIM.collimatorF + BEYOND), slit = SIDE + perMm * DIM.railLength;
  const zoom = DIM.railLength / railShown, foot = H - FOOT, axis = (TOP + foot) / 2, up = (foot - TOP) / 2 / heightShown;
  return {
    slit, foot, axis, pxPerMm: perMm * zoom,
    before: (distance) => slit - distance * perMm * zoom, beforeY: (y) => axis - y * up * zoom, // the source's side
    after: (distance) => slit + distance * perMm, afterY: (y) => axis - y * up, // the collimator's
  };
}

export function drawRail(pen, colors, scene) {
  const { bench, railShown } = scene, { ctx, W } = pen, wide = W > WIDE;
  const m = railScale(pen, scene), { slit, axis, foot } = m, { lens } = bench, across = lens ? 'height' : 'width';
  const half = SOURCES[bench.source][across] / 2, radius = DIM.collimatorWidth / 2;
  const xSource = m.before(bench.distance), xLens = m.after(DIM.collimatorF);

  drawRulers(pen, colors, m, scene, wide);
  pen.line([[8, axis], [W - 8, axis]], { color: colors.dim, width: 0.75, dash: [6, 4] });
  ctx.save();
  ctx.beginPath(); ctx.rect(0, TOP - 14, W, foot - TOP + 16); ctx.clip();

  // The wedges run through the slit's middle. `first` is the first thing in the collimator's wedge.
  const first = lens ? { distance: lens.distance, half: lens.width / 2 } : { distance: bench.distance, half }, x = m.before(first.distance);
  const needed = wedgeWidth(first.distance) / 2, sent = sentWidth(2 * first.half, first.distance) / 2;
  const cone = (atFirst, atLens, fill) => {
    ctx.beginPath();
    for (const [px, py] of [[x, m.beforeY(atFirst)], [slit, axis], [xLens, m.afterY(atLens)], [xLens, m.afterY(-atLens)], [slit, axis], [x, m.beforeY(-atFirst)]]) ctx.lineTo(px, py);
    ctx.fillStyle = fill; ctx.fill();
  };
  if (scene.collimatorWedge) {
    cone(needed, radius, ACCEPTS.fill);
    const far = wedgeWidth(railShown) / 2;
    for (const g of [-1, 1]) pen.line([[m.before(railShown), m.beforeY(g * far)], [slit, axis], [xLens, m.afterY(-g * radius)]], { color: ACCEPTS.edge, dash: [7, 4] });
  }
  if (scene.sentWedge) {
    cone(first.half, sent, SENT.fill);
    for (const g of [-1, 1]) pen.line([[x, m.beforeY(g * first.half)], [slit, axis], [xLens, m.afterY(-g * sent)]], { color: SENT.edge });
  }
  drawSource(pen, m, scene, xSource, half);
  if (scene.rays) (lens ? drawLensRays : drawRays)(pen, m, scene, xSource, half);
  if (lens) drawCondenser(pen, m, lens);
  if (lens && scene.rays) drawImage(pen, colors, m, bench, half);
  if (scene.collimatorWedge && needed > first.half) {
    for (const g of [-1, 1]) { // what the source, or the condenser, leaves empty of the collimator's wedge
      const end = m.beforeY(g * needed);
      pen.line([[x, m.beforeY(g * first.half)], [x, end]], { color: MISSED, width: 6 });
      pen.line([[x - 6, end], [x + 6, end]], { color: MISSED, width: 2.5 });
    }
  }
  ctx.restore();
  if (lens && scene.rays) drawFoci(pen, colors, m, lens);

  // The slit's jaws, and the collimator lens with its lit part
  const gap = lens ? axis - m.afterY(DIM.slitHeight / 2) : 2.5; // from above, its real width would not show
  ctx.fillStyle = JAW;
  ctx.fillRect(slit - 2.5, TOP - 8, 5, axis - gap - TOP + 8);
  ctx.fillRect(slit - 2.5, axis + gap, 5, foot + 4 - axis - gap);
  pen.lens(xLens, axis, m.axis - m.afterY(radius), 7);
  pen.line([[xLens, m.afterY(radius)], [xLens, m.afterY(-radius)]], { color: css(DARK), width: 5 });
  const span = litSpan(0, bench, across);
  if (span) {
    const low = Math.max(-radius, span[0]), high = Math.min(radius, span[1]);
    if (high > low) pen.line([[xLens, m.afterY(low)], [xLens, m.afterY(high)]], { color: css(LIGHT[bench.source].lit), width: 5 });
  }
  if (scene.sentWedge && !scene.collimatorWedge && sent < radius) { // with that wedge alone, the gaps show here
    for (const g of [-1, 1]) pen.line([[xLens, m.afterY(g * sent)], [xLens, m.afterY(g * radius)]], { color: MISSED, width: 6 });
  }

  const name = { color: colors.ink };
  pen.text(bench.source, xSource, 11, { ...name, align: 'center' });
  pen.text('slit', slit, 11, { ...name, align: 'center' });
  if (lens) { // on the second line where a name beside it would touch
    const near = Math.min(x - xSource, slit - x) < 80;
    pen.text(`${fixed(lens.width, 0)}\u202Fmm lens`, x, near ? 26 : 11, { ...name, align: 'center' });
  }
  const width = `${fixed(DIM.collimatorWidth, 0)}\u202Fmm`;
  if (wide) pen.text(`${width} collimator lens`, xLens + 22, 11, { ...name, align: 'right' });
  else [`${width}`, 'collimator lens'].forEach((s, i) => pen.text(s, xLens + 22, 11 + 15 * i, { ...name, align: 'right' }));

  const grip = (px) => ({ x: px - 22, y: TOP - 12, w: 44, h: foot - TOP + 32 });
  const parts = {};
  for (const [part, at] of [['source', xSource], ['lens', x]]) {
    if (scene.moves.includes(part)) { bothWays(pen, colors, at, foot + 8); parts[part] = grip(at); }
  }
  return { pxPerMm: m.pxPerMm, parts };
}

function drawRulers(pen, colors, m, { railShown, bench }, wide) {
  const y = m.foot + 8;
  const ruler = (at, end, marks, labelled) => {
    pen.line([[at(0), y], [at(end), y]], { color: colors.dim });
    for (const d of marks) {
      pen.line([[at(d), y - 4], [at(d), y + 4]], { color: colors.dim });
      if (wide || labelled(d)) pen.text(fixed(d, 0), at(d), y + 13, { align: 'center' });
    }
  };
  const every = railShown > 100 ? 50 : 10;
  const marks = Array.from({ length: Math.floor(railShown / every) + 1 }, (_, i) => i * every);
  ruler(m.before, railShown, marks, (d) => d % (railShown > 100 ? 100 : 20) === 0);
  // The collimator's side: every 50 mm, and its lens.
  const f = DIM.collimatorF, past = [50, 100, 150].filter((d) => d < f - 20);
  ruler(m.after, f, [...past, f], (d) => d === 100 || d === f);
  pen.text(wide ? 'distance from the slit (mm)' : 'mm from the slit', m.before(railShown / 2), m.foot + 36, { align: 'center' });
  pen.text(bench.lens ? 'seen from the side' : 'seen from above', pen.W - 6, m.foot + 36, { align: 'right' });
}

/** The source from above: the tube's bright bore in its glow, or the flame's cone in its paler outer flame. */
function drawSource({ ctx }, m, { bench, flicker }, x, half) {
  if (bench.lens) { drawFlameFromSide(ctx, m, flicker, x, half); return; }
  const { lit, ray } = LIGHT[bench.source], r = m.axis - m.beforeY(half);
  const disc = (rx, ry, alpha) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = css(lit);
    ctx.beginPath(); ctx.ellipse(x, m.axis, rx, ry, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  };
  if (bench.source === 'tube') {
    const glow = Math.max(4, 0.7 * r);
    disc(4 + glow, r + glow, 0.3);
    ctx.fillStyle = ray; ctx.fillRect(x - 2, m.axis - r, 4, 2 * r);
  } else { // only the outer flame flutters: the cone's width is what the student is judging
    const outer = 1.75 + 0.16 * flicker;
    disc(7 * outer, r * outer, 0.24 + 0.05 * flicker);
    disc(7, r, 0.8);
  }
}

/** On its burner. Only the outer flame flutters: the cone's height is the image's. */
function drawFlameFromSide(ctx, m, flicker, x, half) {
  const base = m.beforeY(-half), tall = base - m.beforeY(half);
  ctx.fillStyle = RIM; ctx.fillRect(x - 5, base + 1, 10, m.foot + 3 - base);
  ctx.fillStyle = css(LIGHT.flame.lit);
  for (const [wide, high, alpha, sway] of [[10, 1.7 + 0.12 * flicker, 0.2, 2 * flicker], [7, 1, 0.8, 0]]) {
    const tip = Math.max(TOP - 14, base - tall * high), mid = (tip + base) / 2;
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(x - wide, base);
    ctx.quadraticCurveTo(x - 0.9 * wide, mid, x + sway, tip); ctx.quadraticCurveTo(x + 0.9 * wide, mid, x + wide, base); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The condenser on its post, in the holder that stops light passing outside it. */
function drawCondenser(pen, m, lens) {
  const { ctx } = pen, x = m.before(lens.distance), r = m.axis - m.beforeY(lens.width / 2), rim = 8;
  ctx.fillStyle = RIM;
  for (const y of [m.axis - r - rim, m.axis + r]) ctx.fillRect(x - 3, y, 6, rim);
  pen.line([[x, Math.min(m.foot, m.axis + r + rim)], [x, m.foot + 8]], { color: RIM, width: 2 });
  pen.lens(x, m.axis, r, 8);
}

/** Orange: the rays from the flame's tip that the foci fix. Blue: from its middle, through the whole lens. */
function drawLensRays(pen, m, { bench }, xSource, tip) {
  const { ctx } = pen, { lens } = bench, xLens = m.before(lens.distance), f = DIM.collimatorF, radius = DIM.collimatorWidth / 2;
  const ray = (from, at, style) => {
    const { atSlit, atCollimator } = throughLens(from, at, bench);
    const points = [[xSource, m.beforeY(from)], [xLens, m.beforeY(at)], [m.slit, m.beforeY(atSlit)]];
    if (Math.abs(atSlit) <= DIM.slitHeight / 2) { // the jaws stop the rest
      points.push([m.after(f), m.afterY(atCollimator)]);
      // Light from one point of the slit leaves the collimator lens parallel to the line through its centre.
      if (Math.abs(atCollimator) <= radius) points.push([m.after(f + BEYOND - 1), m.afterY(atCollimator - atSlit / f * (BEYOND - 1))]);
    }
    pen.line(points, style);
  };
  ctx.globalAlpha = 0.9;
  for (const part of [-0.97, -0.5, 0.5, 0.97]) ray(0, part * lens.width / 2, { color: LIGHT[bench.source].ray, width: 1.4 });
  for (const at of focusRays(tip, bench)) ray(tip, at, { color: TIP, width: 1.8 });
  ctx.globalAlpha = 1;
}

/** An upside-down arrow where the image is sharp, unless the jaws are in the way. */
function drawImage(pen, { ink }, m, bench, half) {
  const focus = imageFocusAt(bench);
  if (!focus || focus.beforeSlit < -1) return;
  const x = m.before(Math.max(0, focus.beforeSlit)), size = focus.scale * half;
  pen.line([[x, m.beforeY(size)], [x, m.beforeY(-size) - 4]], { color: ink, width: 2.5 });
  pen.arrow([x, m.beforeY(-size)], Math.PI / 2, ink);
}

function drawFoci(pen, { ink, paper, size }, m, lens) {
  const { ctx, W } = pen;
  for (const side of [-1, 1]) {
    const x = m.before(lens.distance) + side * lens.f * m.pxPerMm;
    if (x < 6 || x > W - 6) continue;
    ctx.beginPath(); ctx.arc(x, m.axis, 4.5, 0, 7);
    ctx.fillStyle = ink; ctx.fill(); ctx.strokeStyle = paper; ctx.lineWidth = 1.5; ctx.stroke();
    pen.text('F', x, m.axis + 17, { size: size + 2, color: ink, align: 'center' });
  }
}

/** Faint: what the source sends toward the jaws. Strong: what passes the slit and reaches the collimator lens, which makes it parallel. */
function drawRays(pen, m, { bench, railShown }, xSource, half) {
  const { ctx } = pen, color = LIGHT[bench.source].ray, radius = DIM.collimatorWidth / 2;
  const reach = 13 * railShown / DIM.railLength; // mm either side of the slit
  ctx.globalAlpha = 0.2;
  for (const from of [-half, 0, half]) {
    for (let i = 0; i < 9; i++) pen.line([[xSource, m.beforeY(from)], [m.slit, m.beforeY(reach * (i / 4 - 1))]], { color, width: 1 });
  }
  ctx.globalAlpha = 0.85;
  const xLens = m.after(DIM.collimatorF);
  for (let i = 0; i <= 10; i++) {
    const c = 0.98 * radius * (i / 5 - 1), { atSource } = backTrace(0, c, bench);
    if (Math.abs(atSource) > half) continue;
    pen.line([[xSource, m.beforeY(atSource)], [m.slit, m.axis], [xLens, m.afterY(c)], [m.after(DIM.collimatorF + BEYOND - 1), m.afterY(c)]], { color });
  }
  ctx.globalAlpha = 1;
}

/** Arrows on the ruler, either side of a part that slides. */
function bothWays(pen, { hot }, x, y) {
  for (const g of [-1, 1]) {
    pen.line([[x + 7 * g, y], [x + 17 * g, y]], { color: hot, width: 2.5 });
    pen.arrow([x + 25 * g, y], g > 0 ? 0 : Math.PI, hot);
  }
}

/** By way of the canvas patch, fills a size × size square from shade(i, j), 0 to 1 from `dark` to `light`, on an n × n grid (row 0 at the top). */
function shadeSquare({ ctx }, patch, x, y, size, n, shade, dark, light) {
  patch.width = n; patch.height = n;
  const g = patch.getContext('2d'), image = g.createImageData(n, n);
  for (let j = 0, o = 0; j < n; j++) {
    for (let i = 0; i < n; i++, o += 4) {
      const share = shade(i, j);
      for (let k = 0; k < 3; k++) image.data[o + k] = dark[k] + (light[k] - dark[k]) * share;
      image.data[o + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  ctx.drawImage(patch, x, y, size, size);
}

const FIELD = 13; // mm of jaws shown either side of the slit's middle
const JAWS = [92, 90, 88];

export function drawJaws(pen, { ink, dim }, { bench, patch }) {
  const { ctx, W, H } = pen, size = Math.max(60, Math.min(H - 8, W * 0.62)), perMm = size / 2 / FIELD;
  const left = Math.max(4, (W - size - 92) / 2), top = (H - size) / 2, cx = left + size / 2, cy = H / 2;
  if (bench.lens) {
    const n = imageOnSlit(bench).blur < 0.6 ? 320 : 120; // a sharp edge needs the finer grid
    const at = (i) => ((2 * i + 1) / n - 1) * FIELD, picture = jawsPicture(bench);
    shadeSquare(pen, patch, left, top, size, n, (i, j) => picture(at(i), -at(j)), JAWS, LIGHT[bench.source].lit);
  } else {
    ctx.fillStyle = css(JAWS); ctx.fillRect(left, top, size, size);
  }
  const high = cy - DIM.slitHeight / 2 * perMm, low = cy + DIM.slitHeight / 2 * perMm;
  ctx.fillStyle = css(DARK); ctx.fillRect(cx - 1.5, high, 3, low - high);
  ctx.strokeStyle = dim; ctx.lineWidth = 1; ctx.strokeRect(left, top, size, size);
  // The slit's height, carried to the side where it can be read against the image.
  const x = left + size + 10;
  for (const y of [high, low]) {
    pen.line([[cx + 5, y], [left + size, y]], { color: '#fff', width: 1, dash: [3, 3] });
    pen.line([[left + size, y], [x, y]], { color: dim, width: 1 });
  }
  pen.line([[x, high], [x, low]], { color: ink });
  pen.text('slit', x + 7, cy - 8, { color: ink });
  pen.text(`${fixed(DIM.slitHeight, 0)}\u202Fmm high`, x + 7, cy + 9);
}

const GRID = 170; // the picture's points across the lens

export function drawThroughSlit(pen, colors, { bench, patch }) {
  const { ctx, W, H } = pen, wide = W > 420;
  const key = wide ? 0 : 20; // px kept under the circle for the key, which goes beside it where there is room
  const r = Math.max(24, Math.min((H - 10 - key) / 2, W * 0.36)), cx = W / 2 - (wide ? 60 : 0), cy = (H - key) / 2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  shadeSquare(pen, patch, cx - r, cy - r, 2 * r, GRID, litPicture(bench, GRID), DARK, LIGHT[bench.source].lit);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = RIM; ctx.lineWidth = 4; ctx.stroke();
  const fill = collimatorFill(bench);
  if (Math.min(fill.width, fill.height) >= 0.98) return;
  // Without this, the lens lighting up as the image covers the slit could be read as the flame getting brighter.
  if (wide) ['dark: no light', 'dim: light from only', 'part of the slit'].forEach((s, i) => pen.text(s, cx + r + 14, cy - 20 + 19 * i));
  else pen.text('dim: light from only part of the slit', cx, H - 9, { align: 'center' });
}
