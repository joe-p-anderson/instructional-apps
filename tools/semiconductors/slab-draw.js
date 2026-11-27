// Semiconductors Tool: drawing one slab's band diagram, in the Water or the Textbook view, from
// one render path. The geometry (band edges, liquid surfaces, mark positions) is computed once by
// slabScene() and shared by both views; the view only switches the styling (water-style.js):
// liquid fill and surface motion in Water, hatching and plain carrier marks in Textbook. Bulk
// draws one slab; Junction can draw each side with it (pass its own frame and a shift(x) that
// bends the bands).
//
// In Water the carriers are the liquid itself: conduction electrons are a film whose depth above
// E_c grows with n, and holes are missing liquid, the valence surface sitting below E_v by a depth
// that grows with p. Both are exaggerated for drawing (STYLE.film over engine displayLevel); the
// model's numbers stay honest.
//
// A model is { bands: [{ id: 'valence' | 'conduction', bottom, top, fill, empty, drift? }], Ec,
//   Ev, EF, kT?, f(E), shift(x)? } in energies (eV) from the engine (bulkStatistics), with x
//   across the frame's x range; shift(x) (default 0) is added to every band energy at x, so a
//   tilt or a bend slopes the bands (and their liquid) without touching this module. drift (signed,
//   about [−1, 1], default 0) is the hook for moving carriers (ticket 03): it turns on travelling
//   ripples in that direction, only where the band has carriers and headroom. At 0 a surface
//   only shimmers in place.
//
//   slabScene(f, model, look) -> scene   the geometry, in canvas px: { Ec, Ev, EF (y at the left
//       edge), bands: [{ id, mode, ripple, depth, electrons, holes, drift, ... }], ripples } plus
//       functions for drawing. mode is 'empty', 'film' (a few electrons, an exaggerated film),
//       'level' (filled to its honest level), 'holes' (a few holes, an exaggerated missing layer)
//       or 'full'. depth is the drawn film or missing layer (px; the liquid depth for 'level').
//       ripple is engine rippleLevel: 0 for a full or empty band. electrons/holes are the
//       Textbook mark counts (engine carrierMarks).
//   geometryOf(scene) -> the JSON-safe part of a scene, the same in both views
//   liquidSurface(band, look, { t, motion, drift }) -> y(x)   a scene band's liquid surface at
//       clock t (s): flat for a full or empty band and when motion is false (reduced motion);
//       otherwise a faint standing shimmer plus, for drift ≠ 0 (default band.drift), a travelling
//       ripple
//   drawSlab(ctx, scene, look, { t, motion })   draws the tanks, the liquid or hatching, the
//       Textbook carrier marks and the E_c / E_v edges. t is the ambient clock (s)
//   drawWaterTable(ctx, x0, x1, y, look)          the dashed E_F line between two x (canvas px)
//   drawDopantLevels(ctx, scene, model, look) -> y | null   the dopant level (model.dopantLevel,
//       eV; none when null) as short dashes across the slab in the gap, following shift(x), with
//       no charge marks (charge appears only in the real-space row); returns its y at the left
//   drawOccupancy(ctx, fs, model, look)           the f(E) strip: frame fs has x = f in [0, 1] and
//       the slab's energy range; band regions shaded faintly, the f(E) curve, filled under in
//       Water, with 0, ½ and 1 marked

import { carrierMarks, displayLevel, kT, rippleLevel, T_ROOM } from './engine.js';
import { line, text } from './draw.js';

const COL = 3; // px between sampled columns
const TAU = 2 * Math.PI;
const hash = (i, salt) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
const lerp = (a, b, u) => a + (b - a) * u;
const KT_ROOM = kT(T_ROOM);

// The drawn depth (px) of a small carrier fraction x in a band bandPx tall: exaggerated, never
// less than honest, 0 when there is nothing worth drawing.
function filmPx(look, x, bandPx) {
  const level = displayLevel(x);
  if (!(level > 0)) return 0;
  return Math.min(bandPx, Math.max(x * bandPx, lerp(look.film.minPx, look.film.maxPx, level)));
}

export function slabScene(f, model, look) {
  const { L, R } = f.rect;
  const shift = model.shift ?? (() => 0);
  const xs = [];
  for (let x = L; x < R; x += COL) xs.push(x);
  xs.push(R);
  const sAt = (px) => shift(f.ix(px));
  const pad = 10;
  const thermal = model.kT == null ? 1 : Math.min(1, model.kT / KT_ROOM);

  const bands = model.bands.map((b, k) => {
    const yTop = (px) => f.Y(b.top + sAt(px));
    const yBot = (px) => f.Y(b.bottom + sAt(px));
    const bandPx = yBot(L) - yTop(L);
    // A mostly empty band: electrons as liquid from the bottom. A mostly full band: holes as
    // liquid missing from the top.
    const fromBottom = b.fill <= b.empty;
    const depth = fromBottom ? filmPx(look, b.fill, bandPx) : filmPx(look, b.empty, bandPx);
    const honest = fromBottom ? b.fill * bandPx : b.empty * bandPx;
    const mode = fromBottom ? (depth === 0 ? 'empty' : depth > honest ? 'film' : 'level')
      : (depth === 0 ? 'full' : depth > honest ? 'holes' : 'level');
    const base = fromBottom ? (px) => yBot(px) - depth : (px) => yTop(px) + depth;
    // The room the surface's waves may use: a share of a film or missing layer, else unbounded.
    const room = mode === 'film' || mode === 'holes' ? look.ripple.filmShare * depth : Infinity;

    // Textbook marks: a nearly empty band's electrons as dots, a nearly full band's holes as circles.
    const electrons = mode === 'film' ? carrierMarks(b.fill, look.textbook.electron.max) : 0;
    const holes = mode === 'holes' ? carrierMarks(b.empty, look.textbook.hole.max) : 0;
    const span = Math.max(1, R - L - 2 * pad);
    const electronX = Array.from({ length: electrons }, (_, i) => L + pad + span * hash(i, 1 + k));
    const holeX = Array.from({ length: holes }, (_, i) => L + pad + span * hash(i, 3 + k));
    const holeDepth = Array.from({ length: holes }, (_, i) => hash(i, 5 + k));
    return { id: b.id, mode, ripple: rippleLevel(b), thermal, drift: Number(b.drift) || 0, depth, room,
      electrons, holes, yTop, yBot, base, electronX, holeX, holeDepth };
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
    bands: scene.bands.map((b) => ({ id: b.id, mode: b.mode, ripple: b.ripple, depth: b.depth,
      electrons: b.electrons, holes: b.holes, top: b.yTop(L), bottom: b.yBot(L), surface: b.base(L),
      electronX: b.electronX, holeX: b.holeX })),
  };
}

// ── Surfaces ──

export function liquidSurface(band, look, { t = 0, motion = true, drift = band.drift } = {}) {
  const r = band.ripple;
  if (!motion || !(r > 0)) return band.base;
  const sh = look.shimmer; const rp = look.ripple;
  const level = rp.floor + (1 - rp.floor) * r;
  const d = Math.max(-1, Math.min(1, Number(drift) || 0));
  const standA = level * band.thermal;
  const travelA = level * Math.abs(d);
  const peak = standA * (sh.amplitude + sh.amplitude2) + travelA * (rp.amplitude + rp.amplitude2);
  const scale = peak > band.room ? band.room / peak : 1;
  if (!(scale * peak > 0)) return band.base;
  const dir = Math.sign(d);
  // Standing: symmetric in t, so no net direction. Travelling: moves toward sign(drift).
  return (x) => band.base(x) + scale * (
    standA * (sh.amplitude * Math.sin(TAU * x / sh.wavelength) * Math.cos(TAU * sh.rate * t)
      + sh.amplitude2 * Math.sin(TAU * x / sh.wavelength2 + 1.3) * Math.cos(TAU * sh.rate2 * t))
    + travelA * (rp.amplitude * Math.sin(TAU * (x / rp.wavelength - dir * rp.speed * t))
      + rp.amplitude2 * Math.sin(TAU * (x / rp.wavelength2 - dir * rp.speed2 * t))));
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

// ── The slab ──

export function drawSlab(ctx, scene, look, { t = 0, motion = true } = {}) {
  const { xs } = scene;

  for (const band of scene.bands) {
    // The tank, in both views.
    tankPath(ctx, scene, band);
    ctx.globalAlpha = look.tank.fillAlpha; ctx.fillStyle = look.tank.fill; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = look.tank.stroke; ctx.lineWidth = look.tank.width; ctx.stroke();

    ctx.save();
    tankPath(ctx, scene, band);
    ctx.clip();
    if (look.water) {
      if (band.mode !== 'empty') {
        const surf = liquidSurface(band, look, { t, motion });
        ctx.beginPath();
        xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, surf(x)));
        for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], band.yBot(xs[i]));
        ctx.closePath();
        ctx.globalAlpha = look.liquid.alpha; ctx.fillStyle = look.liquid.color; ctx.fill();
        ctx.globalAlpha = look.liquid.surfaceAlpha;
        strokeAlong(ctx, xs, surf, look.liquid.color, look.liquid.surfaceWidth);
        ctx.globalAlpha = 1;
      }
    } else {
      // Textbook: occupied states hatched (a nearly full band from its top, its few holes marked
      // as circles), a nearly empty band's few electrons as dots.
      if (band.mode === 'full' || band.mode === 'holes') hatch(ctx, scene, band, look, band.yTop);
      else if (band.mode === 'level') hatch(ctx, scene, band, look, band.base);
      const hole = look.textbook.hole;
      band.holeX.forEach((x, i) => {
        circle(ctx, x, band.yTop(x) + hole.radius + 2 + hole.depth * band.holeDepth[i], hole.radius);
        ctx.fillStyle = look.theme.background; ctx.fill();
        ctx.strokeStyle = hole.color; ctx.lineWidth = hole.width; ctx.stroke();
      });
    }
    ctx.restore();

    if (!look.water) {
      const e = look.textbook.electron;
      for (const x of band.electronX) {
        circle(ctx, x, band.yBot(x) - e.radius - 2, e.radius); ctx.fillStyle = e.color; ctx.fill();
      }
    }
  }

  // The band edges facing the gap, E_v and E_c, in both views.
  for (const band of scene.bands) {
    const y = band.id === 'valence' ? band.yTop : band.yBot;
    strokeAlong(ctx, xs, y, look.edge.color, look.edge.width);
  }
}

function hatch(ctx, scene, band, look, top) {
  const { L, R, T, B } = scene.f.rect;
  const hb = look.textbook;
  ctx.save();
  ctx.beginPath();
  scene.xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, top(x)));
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

export function drawDopantLevels(ctx, scene, model, look) {
  const E = model.dopantLevel;
  if (E == null) return null;
  const { f } = scene;
  const shift = model.shift ?? (() => 0);
  const y = (px) => f.Y(E + shift(f.ix(px)));
  const { L, R } = f.rect;
  const [on, off] = look.dopant.dash;
  ctx.save();
  ctx.globalAlpha = look.dopant.alpha; ctx.strokeStyle = look.dopant.color; ctx.lineWidth = look.dopant.width;
  ctx.beginPath();
  for (let x = L + off / 2; x + on <= R; x += on + off) { ctx.moveTo(x, y(x)); ctx.lineTo(x + on, y(x + on)); }
  ctx.stroke();
  ctx.restore();
  return y(L);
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
