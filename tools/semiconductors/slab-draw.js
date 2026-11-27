// Semiconductors Tool: drawing one slab's band diagram, in the Water or the Textbook view, from
// one render path. The geometry (band edges, surfaces, mark positions) is computed once by
// slabScene() and shared by both views; the view only switches the styling (water-style.js):
// liquid fill, ripples, droplets, bubbles and spray in Water, hatching and plain carrier marks in
// Textbook. Bulk draws one slab; Junction can draw each side with it (pass its own frame and a
// shift(x) that bends the bands).
//
// A model is { bands: [{ id: 'valence' | 'conduction', bottom, top, fill, empty }], Ec, Ev, EF,
//   f(E), shift(x)? } in energies (eV) from the engine (bulkStatistics), with x across the
//   frame's x range; shift(x) (default 0) is added to every band energy at x, so a tilt or a
//   bend slopes the bands (and their liquid) without touching this module.
//
//   slabScene(f, model, look) -> scene   the geometry, in canvas px: { Ec, Ev, EF (y at the left
//       edge), bands: [{ id, mode, ripple, droplets, bubbles }], ripples: [level per band] } plus
//       functions for drawing. mode is 'film' (a thin layer of carriers, drawn exaggerated),
//       'full' (a nearly full band, its few holes drawn as bubbles), 'level' (a partly filled
//       band filled to its honest level) or 'empty'. ripple is engine rippleLevel: 0 for a full or
//       empty band. droplets/bubbles are the mark counts (engine carrierMarks).
//   geometryOf(scene) -> the JSON-safe part of a scene, the same in both views
//   drawSlab(ctx, scene, look, { t, motion })   draws the tanks, the liquid or hatching, the
//       carriers and the E_c / E_v edges. t is the ambient clock (s); motion false (reduced
//       motion) draws the surfaces as still wavy lines and no spray.
//   drawWaterTable(ctx, x0, x1, y, look)          the dashed E_F line between two x (canvas px)
//   drawOccupancy(ctx, fs, model, look)           the f(E) strip: frame fs has x = f in [0, 1] and
//       the slab's energy range; band regions shaded faintly, the f(E) curve, filled under in
//       Water, with 0, ½ and 1 marked

import { carrierMarks, displayLevel, rippleLevel } from './engine.js';
import { line, text } from './draw.js';

const COL = 3; // px between sampled columns
const TAU = 2 * Math.PI;
const hash = (i, salt) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
const lerp = (a, b, u) => a + (b - a) * u;

export function slabScene(f, model, look) {
  const { L, R } = f.rect;
  const shift = model.shift ?? (() => 0);
  const xs = [];
  for (let x = L; x < R; x += COL) xs.push(x);
  xs.push(R);
  const sAt = (px) => shift(f.ix(px));
  const pad = 10;

  const bands = model.bands.map((b, k) => {
    const yTop = (px) => f.Y(b.top + sAt(px));
    const yBot = (px) => f.Y(b.bottom + sAt(px));
    const thin = look.film.thin;
    const mode = b.empty < thin ? 'full' : b.fill < thin ? (displayLevel(b.fill) > 0 ? 'film' : 'empty') : 'level';
    const thick = mode === 'film' ? lerp(look.film.minPx, look.film.maxPx, displayLevel(b.fill)) : 0;
    const base = (px) => {
      if (mode === 'full') return yTop(px);
      if (mode === 'level') return f.Y(b.bottom + b.fill * (b.top - b.bottom) + sAt(px));
      return yBot(px) - thick;
    };
    const droplets = mode === 'film' ? carrierMarks(b.fill, look.droplet.max) : 0;
    const bubbles = mode === 'full' ? carrierMarks(b.empty, look.bubble.max) : 0;
    const span = Math.max(1, R - L - 2 * pad);
    const dropX = Array.from({ length: droplets }, (_, i) => L + pad + span * hash(i, 1 + k));
    const bubbleX = Array.from({ length: bubbles }, (_, i) => L + pad + span * hash(i, 3 + k));
    const bubbleDepth = Array.from({ length: bubbles }, (_, i) => hash(i, 5 + k));
    return { id: b.id, mode, ripple: rippleLevel(b), droplets, bubbles, thick, yTop, yBot, base, dropX, bubbleX, bubbleDepth };
  });

  const edgeOf = (id) => model.bands.find((b) => b.id === id);
  return {
    f, xs, bands,
    Ec: f.Y(edgeOf('conduction').bottom + sAt(L)),
    Ev: f.Y(edgeOf('valence').top + sAt(L)),
    EF: f.Y(model.EF + sAt(L)),
    ripples: bands.map((b) => b.ripple),
  };
}

export function geometryOf(scene) {
  const { L, R, T, B } = scene.f.rect;
  return {
    slab: { L, R, T, B }, Ec: scene.Ec, Ev: scene.Ev, EF: scene.EF, ripples: scene.ripples,
    bands: scene.bands.map((b) => ({ id: b.id, mode: b.mode, ripple: b.ripple, droplets: b.droplets, bubbles: b.bubbles,
      top: b.yTop(L), bottom: b.yBot(L), surface: b.base(L), dropX: b.dropX, bubbleX: b.bubbleX })),
  };
}

// ── Surfaces ──

// The ripple at canvas x and clock t (px, downward positive), for a band at ripple level r.
function wave(look, x, t, r) {
  if (!(r > 0)) return 0;
  const { amplitude, wavelength, speed, amplitude2, wavelength2, speed2, floor } = look.ripple;
  const a = floor + (1 - floor) * r;
  return a * (amplitude * Math.sin(TAU * (x / wavelength - speed * t)) + amplitude2 * Math.sin(TAU * (x / wavelength2 - speed2 * t)));
}
const waveMax = (look, r) => (r > 0 ? (look.ripple.floor + (1 - look.ripple.floor) * r) * (look.ripple.amplitude + look.ripple.amplitude2) : 0);

function surfaceOf(look, band, t) {
  const r = band.ripple;
  let scale = 1; let drop = 0;
  if (band.mode === 'full') drop = waveMax(look, r); // keep the crests inside the tank
  if (band.mode === 'film' && waveMax(look, r) > 0) scale = Math.min(1, (0.7 * band.thick) / waveMax(look, r));
  return (x) => band.base(x) + drop + scale * wave(look, x, t, r);
}

function tankPath(ctx, scene, band) {
  const { xs } = scene;
  ctx.beginPath();
  xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, band.yTop(x)));
  for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], band.yBot(xs[i]));
  ctx.closePath();
}

function strokeAlong(ctx, xs, y, color, width) {
  ctx.beginPath();
  xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, y(x)));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

function drawDroplet(ctx, look, x, y, alpha = 1) {
  const d = look.droplet;
  ctx.globalAlpha = alpha;
  circle(ctx, x, y, d.radius); ctx.fillStyle = d.color; ctx.fill();
  circle(ctx, x - d.radius * 0.35, y - d.radius * 0.35, d.radius * 0.35); ctx.fillStyle = d.highlight; ctx.fill();
  ctx.globalAlpha = 1;
}

// ── The slab ──

export function drawSlab(ctx, scene, look, { t = 0, motion = true } = {}) {
  const { xs } = scene;
  const time = motion ? t : 0;
  const dropPos = [];
  const bubblePos = [];

  for (const band of scene.bands) {
    // The tank, in both views.
    tankPath(ctx, scene, band);
    ctx.globalAlpha = look.tank.fillAlpha; ctx.fillStyle = look.tank.fill; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = look.tank.stroke; ctx.lineWidth = look.tank.width; ctx.stroke();

    ctx.save();
    tankPath(ctx, scene, band);
    ctx.clip();
    const surf = look.water ? surfaceOf(look, band, time) : band.base;
    if (band.mode !== 'empty') {
      if (look.water) {
        ctx.beginPath();
        xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, surf(x)));
        for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], band.yBot(xs[i]));
        ctx.closePath();
        ctx.globalAlpha = look.liquid.alpha; ctx.fillStyle = look.liquid.color; ctx.fill();
        ctx.globalAlpha = look.liquid.surfaceAlpha;
        strokeAlong(ctx, xs, surf, look.liquid.color, look.liquid.surfaceWidth);
        ctx.globalAlpha = 1;
      } else if (band.mode !== 'film') {
        hatch(ctx, scene, band, look);
      }
    }

    // Holes: bubbles just under the surface (Water) or open circles (Textbook).
    const bb = look.bubble;
    band.bubbleX.forEach((x0, i) => {
      const x = x0 + (look.water ? bb.wobble * Math.sin(bb.wobbleSpeed * time + TAU * band.bubbleDepth[i]) : 0);
      const y = band.yTop(x0) + waveMax(look, band.ripple) * 2 + bb.radius + 2 + bb.depth * band.bubbleDepth[i];
      bubblePos.push({ x, y });
      if (look.water) {
        circle(ctx, x, y, bb.radius);
        ctx.globalAlpha = bb.fillAlpha; ctx.fillStyle = bb.fill; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = bb.stroke; ctx.lineWidth = bb.width; ctx.stroke();
      } else {
        const hole = look.textbook.hole;
        circle(ctx, x0, y, hole.radius);
        ctx.fillStyle = look.theme.background; ctx.fill();
        ctx.strokeStyle = hole.color; ctx.lineWidth = hole.width; ctx.stroke();
      }
    });
    ctx.restore();

    // Electrons: droplets riding on the film (Water) or dots (Textbook). Drawn unclipped so a
    // droplet on the floor shows whole.
    const dr = look.droplet;
    band.dropX.forEach((x0, i) => {
      if (look.water) {
        const x = x0 + dr.jiggle * Math.sin(dr.jiggleSpeed * time + TAU * hash(i, 9));
        const y = Math.min(surf(x), band.yBot(x) - dr.radius) - dr.radius * 0.4;
        dropPos.push({ x, y });
        drawDroplet(ctx, look, x, y);
      } else {
        const e = look.textbook.electron;
        const y = band.yBot(x0) - e.radius - 2;
        dropPos.push({ x: x0, y });
        circle(ctx, x0, y, e.radius); ctx.fillStyle = e.color; ctx.fill();
      }
    });
  }

  // Droplets thermally sprayed from the valence band's surface across the gap.
  if (look.water && motion && dropPos.length && bubblePos.length) {
    const s = look.spray;
    const k = Math.min(Math.ceil(dropPos.length * s.share), bubblePos.length);
    for (let j = 0; j < k; j++) {
      const u = (time / s.period + hash(j, 11)) % 1;
      if (u >= s.flight) continue;
      const q = u / s.flight;
      const a = bubblePos[j]; const b = dropPos[j];
      const x = lerp(a.x, b.x, q);
      const y = lerp(a.y, b.y, q) - s.arc * Math.sin(Math.PI * q);
      drawDroplet(ctx, look, x, y, s.alpha);
    }
  }

  // The band edges facing the gap, E_v and E_c, in both views.
  for (const band of scene.bands) {
    const y = band.id === 'valence' ? band.yTop : band.yBot;
    strokeAlong(ctx, xs, y, look.edge.color, look.edge.width);
  }
}

function hatch(ctx, scene, band, look) {
  const { L, R, T, B } = scene.f.rect;
  const hb = look.textbook;
  ctx.save();
  ctx.beginPath();
  scene.xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, band.base(x)));
  for (let i = scene.xs.length - 1; i >= 0; i--) ctx.lineTo(scene.xs[i], band.yBot(scene.xs[i]));
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = hb.hatch; ctx.globalAlpha = hb.hatchAlpha; ctx.lineWidth = hb.hatchWidth;
  ctx.beginPath();
  for (let x = L - (B - T); x < R; x += hb.hatchGap) { ctx.moveTo(x, B); ctx.lineTo(x + (B - T), T); }
  ctx.stroke();
  ctx.restore();
}

// ── The water table and the f(E) strip ──

export function drawWaterTable(ctx, x0, x1, y, look) {
  ctx.save();
  ctx.strokeStyle = look.fermi.color; ctx.lineWidth = look.fermi.width; ctx.setLineDash(look.fermi.dash);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.restore();
}

export function drawOccupancy(ctx, fs, model, look) {
  const { L, R, T, B } = fs.rect;
  const colors = look.theme;
  // Where states exist: the bands, faintly.
  for (const b of model.bands) {
    const yT = Math.max(T, fs.Y(b.top)); const yB = Math.min(B, fs.Y(b.bottom));
    ctx.globalAlpha = look.tank.fillAlpha; ctx.fillStyle = look.tank.fill; ctx.fillRect(L, yT, R - L, yB - yT); ctx.globalAlpha = 1;
  }
  // The curve, f(E) across, E up.
  const pts = [];
  for (let y = T; y <= B; y += 1) pts.push({ x: fs.X(model.f(fs.iy(y))), y });
  if (look.water) {
    ctx.beginPath(); ctx.moveTo(L, T);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(L, B); ctx.closePath();
    ctx.globalAlpha = look.strip.fillAlpha; ctx.fillStyle = look.strip.fill; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
  ctx.strokeStyle = look.strip.curve; ctx.lineWidth = look.strip.curveWidth; ctx.stroke();

  // Axes: f = 0 and f = 1, with ½ as a dotted guide.
  line(ctx, { x: L, y: T }, { x: L, y: B }, colors.axis);
  line(ctx, { x: R, y: T }, { x: R, y: B }, colors.grid);
  line(ctx, { x: L, y: B }, { x: R, y: B }, colors.axis);
  line(ctx, { x: fs.X(0.5), y: T }, { x: fs.X(0.5), y: B }, look.strip.guide, { dashed: true });
  for (const [v, s] of [[0, '0'], [0.5, '½'], [1, '1']]) text(ctx, s, { x: fs.X(v), y: B + 5 }, colors, { baseline: 'top' });
  text(ctx, 'f(E)', { x: (L + R) / 2, y: T - 14 }, colors, { color: colors.ink });
}
