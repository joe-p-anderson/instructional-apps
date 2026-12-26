// Spectrometer Tool, Condenser Mode: its two pictures (DOM canvas, through ../draw.js's pen). They
// draw what the engine returns for one scene:
//
//   scene = { setup, moves, railShown, rays, collimatorWedge, sentWedge, flicker }
//     setup      the engine's setup (../condenser.js)
//     railShown  mm of rail drawn on the source's side; less than the whole rail is enlarged
//     moves      the ids of the parts this step moves ('source')
//     flicker    -1 to 1, the flame's flutter now; 0 is still
//
//   drawRail(pen, colors, scene) -> { pxPerMm, parts: { source: { x, y, w, h } } }   source, slit and
//       collimator lens from above, with rulers on both sides; where each part's grip goes
//   drawThroughSlit(pen, colors, scene)   the collimator lens seen through the open slit

import { fixed } from '../../../framework/v1/format.js';
import { backTrace, collimatorFill, DIM, litPicture, litSpan, SOURCES, sentWidth, wedgeWidth } from '../engine.js';

const LIGHT = { // the sources' own colours: a pink discharge, a blue cone
  tube: { ray: '#C2255C', lit: [255, 128, 164] },
  flame: { ray: '#0B76B5', lit: [96, 196, 255] },
};
const DARK = [28, 28, 32], JAW = '#55555C', RIM = '#8F8F96';
// The wedges' colours are also the swatches' in spectrometer.css.
const ACCEPTS = { edge: '#A16207', fill: 'rgba(234,179,8,.17)' };
const SENT = { edge: '#6D28D9', fill: 'rgba(124,58,237,.15)' };
const MISSED = '#B91C1C';
const css = (c) => `rgb(${c.map(Math.round).join(',')})`;

const TOP = 38, FOOT = 44, SIDE = 30; // px around the rail
const HALF_HEIGHT = 32; // mm either side of the axis, at the collimator lens
const BEYOND = 12; // mm of rail drawn past the collimator lens
const WIDE = 560; // px: room for every label

/** The rail's scale. The source's side is enlarged alike both ways, so a ray through the slit's middle stays straight. */
function railScale({ W, H }, railShown) {
  const perMm = (W - 2 * SIDE) / (DIM.railLength + DIM.collimatorF + BEYOND), slit = SIDE + perMm * DIM.railLength;
  const zoom = DIM.railLength / railShown, foot = H - FOOT, axis = (TOP + foot) / 2, up = (foot - TOP) / 2 / HALF_HEIGHT;
  return {
    slit, foot, axis, pxPerMm: perMm * zoom,
    before: (distance) => slit - distance * perMm * zoom, beforeY: (y) => axis - y * up * zoom, // the source's side
    after: (distance) => slit + distance * perMm, afterY: (y) => axis - y * up, // the collimator's
  };
}

export function drawRail(pen, colors, scene) {
  const { setup, railShown } = scene, { ctx, W } = pen, wide = W > WIDE;
  const m = railScale(pen, railShown), { slit, axis, foot } = m;
  const half = SOURCES[setup.source].width / 2, radius = DIM.collimatorWidth / 2;
  const xSource = m.before(setup.distance), xLens = m.after(DIM.collimatorF);

  drawRulers(pen, colors, m, railShown, wide);
  pen.line([[8, axis], [W - 8, axis]], { color: colors.dim, width: 0.75, dash: [6, 4] });
  ctx.save();
  ctx.beginPath(); ctx.rect(0, TOP - 14, W, foot - TOP + 16); ctx.clip();

  // The wedges run through the slit's middle. `first` is the first thing in the collimator's wedge.
  const first = { distance: setup.distance, half }, x = m.before(first.distance);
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
  if (scene.rays) drawRays(pen, m, scene, xSource, half);
  if (scene.collimatorWedge && needed > first.half) {
    for (const g of [-1, 1]) { // what the source leaves empty of the collimator's wedge
      const end = m.beforeY(g * needed);
      pen.line([[x, m.beforeY(g * first.half)], [x, end]], { color: MISSED, width: 6 });
      pen.line([[x - 6, end], [x + 6, end]], { color: MISSED, width: 2.5 });
    }
  }
  ctx.restore();

  // The slit's jaws, and the collimator lens with its lit part
  const gap = 2.5;
  ctx.fillStyle = JAW;
  ctx.fillRect(slit - 2.5, TOP - 8, 5, axis - gap - TOP + 8);
  ctx.fillRect(slit - 2.5, axis + gap, 5, foot + 4 - axis - gap);
  pen.lens(xLens, axis, m.axis - m.afterY(radius), 7);
  pen.line([[xLens, m.afterY(radius)], [xLens, m.afterY(-radius)]], { color: css(DARK), width: 5 });
  const span = litSpan(0, setup, 'width');
  if (span) {
    const low = Math.max(-radius, span[0]), high = Math.min(radius, span[1]);
    if (high > low) pen.line([[xLens, m.afterY(low)], [xLens, m.afterY(high)]], { color: css(LIGHT[setup.source].lit), width: 5 });
  }
  if (scene.sentWedge && !scene.collimatorWedge && sent < radius) { // with that wedge alone, the gaps show here
    for (const g of [-1, 1]) pen.line([[xLens, m.afterY(g * sent)], [xLens, m.afterY(g * radius)]], { color: MISSED, width: 6 });
  }

  const name = { color: colors.ink };
  pen.text(setup.source, xSource, 11, { ...name, align: 'center' });
  pen.text('slit', slit, 11, { ...name, align: 'center' });
  const width = `${fixed(DIM.collimatorWidth, 0)}\u202Fmm`;
  if (wide) pen.text(`${width} collimator lens`, xLens + 22, 11, { ...name, align: 'right' });
  else [`${width}`, 'collimator lens'].forEach((s, i) => pen.text(s, xLens + 22, 11 + 15 * i, { ...name, align: 'right' }));

  const grip = (px) => ({ x: px - 22, y: TOP - 12, w: 44, h: foot - TOP + 32 });
  const parts = {};
  if (scene.moves.includes('source')) { bothWays(pen, colors, xSource, foot + 8); parts.source = grip(xSource); }
  return { pxPerMm: m.pxPerMm, parts };
}

function drawRulers(pen, colors, m, railShown, wide) {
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
  pen.text('seen from above', pen.W - 6, m.foot + 36, { align: 'right' });
}

/** The source from above: the tube's bright bore in its glow, or the flame's cone in its paler outer flame. */
function drawSource({ ctx }, m, { setup, flicker }, x, half) {
  const { lit, ray } = LIGHT[setup.source], r = m.axis - m.beforeY(half);
  const disc = (rx, ry, alpha) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = css(lit);
    ctx.beginPath(); ctx.ellipse(x, m.axis, rx, ry, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  };
  if (setup.source === 'tube') {
    const glow = Math.max(4, 0.7 * r);
    disc(4 + glow, r + glow, 0.3);
    ctx.fillStyle = ray; ctx.fillRect(x - 2, m.axis - r, 4, 2 * r);
  } else { // only the outer flame flutters: the cone's width is what the student is judging
    const outer = 1.75 + 0.16 * flicker;
    disc(7 * outer, r * outer, 0.24 + 0.05 * flicker);
    disc(7, r, 0.8);
  }
}

/** Faint: what the source sends toward the jaws. Strong: what passes the slit and reaches the collimator lens, which makes it parallel. */
function drawRays(pen, m, { setup, railShown }, xSource, half) {
  const { ctx } = pen, color = LIGHT[setup.source].ray, radius = DIM.collimatorWidth / 2;
  const reach = 13 * railShown / DIM.railLength; // mm either side of the slit
  ctx.globalAlpha = 0.2;
  for (const from of [-half, 0, half]) {
    for (let i = 0; i < 9; i++) pen.line([[xSource, m.beforeY(from)], [m.slit, m.beforeY(reach * (i / 4 - 1))]], { color, width: 1 });
  }
  ctx.globalAlpha = 0.85;
  const xLens = m.after(DIM.collimatorF);
  for (let i = 0; i <= 10; i++) {
    const c = 0.98 * radius * (i / 5 - 1), { atSource } = backTrace(0, c, setup);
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

const GRID = 170; // the picture's points across the lens
let patch = null;

export function drawThroughSlit(pen, colors, { setup }) {
  const { ctx, W, H } = pen, wide = W > 420;
  const r = Math.max(24, Math.min((H - 10) / 2, W * 0.36)), cx = W / 2 - (wide ? 60 : 0), cy = H / 2;
  patch ??= Object.assign(document.createElement('canvas'), { width: GRID, height: GRID });
  const g = patch.getContext('2d'), image = g.createImageData(GRID, GRID), lit = litPicture(setup, GRID), color = LIGHT[setup.source].lit;
  for (let j = 0, o = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++, o += 4) {
      const share = lit(i, j);
      for (let k = 0; k < 3; k++) image.data[o + k] = DARK[k] + (color[k] - DARK[k]) * share;
      image.data[o + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.drawImage(patch, cx - r, cy - r, 2 * r, 2 * r);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = RIM; ctx.lineWidth = 4; ctx.stroke();
  const fill = collimatorFill(setup);
  if (wide && Math.min(fill.width, fill.height) < 0.98) {
    ['dark: no light', 'dim: light from only', 'part of the slit'].forEach((s, i) => pen.text(s, cx + r + 14, cy - 20 + 19 * i));
  }
}
