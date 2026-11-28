// Semiconductors Tool: drawing the Junction stack from an engine junction profile
// (junctionProfile): the band diagram, the depletion-edge guides through every Display, the
// climber and roller flow arrows, and the ρ(x) and E(x) plots. One render path for both views:
// the geometry is computed here once and the view only switches the styling (water-style.js).
//
// The band diagram is one slab-draw slab across the device, bent by the profile's shift(x), whose
// bands carry the profile's smooth n(x) and p(x) per x (slab-draw's fillAt / emptyAt). So the
// electron film is one connected liquid: it thins up the hill on Bulk's display scale and carries
// on over the p side as the thin minority film, and the missing layer mirrors it. The depletion
// edges (the guides) are the engine's (majority at half the doping), not where the liquid ends.
//
//   JUNCTION_E_RANGE                the band diagram's fixed energy range (eV), so the join (07)
//       and bias (08) move only the bands
//   junctionScene(f, profile, look, { reference }) -> scene   f is the band diagram's frame (x
//       in [0, 1] across the device, E in eV). reference is the flow drawn at the standard width
//       (default: the larger of the profile's two flows, so at equilibrium both are standard).
//       { f, slab (a slab-draw scene across the device), edges: [px, px] (the depletion edges),
//       junction (px), EF (y; flat), flows: { climber, roller } } with each flow { dir (+1 rightward), x0, x1, y, width (px; 0 for no flow) }
//       Join timeline (07; engine joinProfile): water { n, p } is each side's water-table y (the
//       same y, EF, once they match), and gap is [px, px], the space between the slabs while
//       they are apart (profile.joined false; look.junction.gap px wide), else null.
//   junctionGeometry(scene) -> JSON-safe, the same in both views: { plot, edges, junction, EF,
//       water, gap, slab (slab-draw geometryOf: each band's profile is its film depth per column), flows }
//   drawJunction(ctx, scene, look, { t, motion }) -> { labels }   the slab (tanks, liquid or
//       hatching and marks; apart, cut at the gap and walled on each side of it), the water
//       table (flat, or stepping at the junction while the sides' levels differ) and the flow arrows, each labelled beside
//       its tail ("climbers", "rollers"), else beside its tip, else under its middle; labels lists the drawn
//       labels' boxes { text, x, y, w, h } (y the top)
//   flowWidth(flow, reference, look) -> px   an arrow's thickness: look.junction.flow.width at the
//       reference, growing by that much per `decades` decades of flow, within [min, max]
//   drawGuides(ctx, edges, T, B, look)   the dashed depletion-edge guides at canvas x edges
//   plotScene(f, fn) -> { f, pts: [{ x, y }], zero }   a profile function (ρ or E) sampled every
//       2 px across frame f
//   drawPlot(ctx, scene, style, colors, name)   the curve, filled to its zero line, the zero
//       line and the axis, with the quantity's name in the left margin

import { bandEdges, fermi } from './engine.js';
import { line, text, textWidth } from './draw.js';
import { drawSlab, drawWaterTable, geometryOf, slabScene } from './slab-draw.js';

export const JUNCTION_E_RANGE = Object.freeze([-2.9, 4.1]);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The slab-draw model for the whole device: the bands bent by the profile's shift, each carrying
// the profile's smooth densities per x (n is the conduction fill, p the valence empty).
function deviceModel(profile) {
  const { conduction: c, valence: v, Ec, Ev } = bandEdges(profile.Eg);
  // bandEdges centres the gap on 0; the profile's energies are from its first region's mid-gap,
  // which is also 0, so they agree.
  const n0 = profile.n(0); const p0 = profile.p(0);
  return {
    bands: [{ id: 'valence', bottom: v.bottom, top: v.top, fill: 1 - p0, empty: p0,
      fillAt: (x) => 1 - profile.p(x), emptyAt: profile.p },
    { id: 'conduction', bottom: c.bottom, top: c.top, fill: n0, empty: 1 - n0,
      fillAt: profile.n, emptyAt: (x) => 1 - profile.n(x) }],
    Ec, Ev, EF: profile.EF, kT: profile.kT, f: (E) => fermi(E, profile.EF, profile.kT), shift: profile.shift,
  };
}

export function flowWidth(flow, reference, look) {
  const fl = look.junction.flow;
  if (!(flow > 0) || !(reference > 0)) return 0;
  return clamp(fl.width * (1 + Math.log10(flow / reference) / fl.decades), fl.min, fl.max);
}

export function junctionScene(f, profile, look, { reference } = {}) {
  const { L, R } = f.rect;
  const slab = slabScene(f, deviceModel(profile), look);
  const [a, b] = profile.depletion.edges;
  const edges = [f.X(a), f.X(b)];
  const at = profile.junctions[0]?.at ?? 0.5;

  // The flow arrows: above the hill top, across the depletion region and a little past it.
  const fl = look.junction.flow;
  const top = Math.max(profile.Ec(a), profile.Ec(b));
  const nLeft = (profile.junctions[0]?.left ?? 'n') === 'n';
  const ref = reference ?? Math.max(profile.flows.climber, profile.flows.roller);
  const x0 = clamp(edges[0] - fl.pad, L, R); const x1 = clamp(edges[1] + fl.pad, L, R);
  const arrow = (flow, dir, k) => ({ dir, x0, x1, y: f.Y(top + fl.at[k]), width: flowWidth(flow, ref, look) });
  const flows = {
    climber: arrow(profile.flows.climber, nLeft ? 1 : -1, 0),
    roller: arrow(profile.flows.roller, nLeft ? -1 : 1, 1),
  };
  const water = { n: f.Y(profile.water?.n ?? profile.EF), p: f.Y(profile.water?.p ?? profile.EF) };
  const half = look.junction.gap / 2;
  const gap = profile.joined === false ? [f.X(at) - half, f.X(at) + half] : null;
  return { f, slab, edges, junction: f.X(at), EF: f.Y(profile.EF), water, gap, flows };
}

export function junctionGeometry(scene) {
  const { L, R, T, B } = scene.f.rect;
  return {
    plot: { L, R, T, B }, edges: [...scene.edges], junction: scene.junction, EF: scene.EF,
    water: { ...scene.water }, gap: scene.gap ? [...scene.gap] : null,
    slab: geometryOf(scene.slab),
    flows: structuredClone(scene.flows),
  };
}

function drawArrow(ctx, { dir, x0, x1, y, width }, fl) {
  if (!(width > 0)) return;
  const head = Math.max(5, fl.head * width);
  const tip = dir > 0 ? x1 : x0; const tail = dir > 0 ? x0 : x1;
  ctx.save();
  ctx.strokeStyle = fl.color; ctx.fillStyle = fl.color; ctx.lineWidth = width; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(tail, y); ctx.lineTo(tip - dir * head * 1.2, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tip, y); ctx.lineTo(tip - dir * head * 1.6, y - head); ctx.lineTo(tip - dir * head * 1.6, y + head);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawJunction(ctx, scene, look, { t = 0, motion = true } = {}) {
  const { L, R, T, B } = scene.f.rect;
  const { gap, water } = scene;
  ctx.save();
  if (gap) { // apart: everything but the gap between the slabs
    ctx.beginPath(); ctx.rect(0, T - 1, gap[0], B - T + 2); ctx.rect(gap[1], T - 1, ctx.canvas.width, B - T + 2); ctx.clip();
  }
  drawSlab(ctx, scene.slab, look, { t, motion });
  if (water.n === water.p) drawWaterTable(ctx, L, R, water.n, look);
  else {
    drawWaterTable(ctx, L, scene.junction, water.n, look);
    drawWaterTable(ctx, scene.junction, R, water.p, look);
  }
  ctx.restore();
  if (gap) { // each slab's end wall at the gap
    ctx.save();
    ctx.strokeStyle = look.tank.stroke; ctx.lineWidth = look.tank.width;
    ctx.beginPath();
    for (const b of scene.slab.bands) for (const x of gap) { ctx.moveTo(x, b.yTop(x)); ctx.lineTo(x, b.yBot(x)); }
    ctx.stroke();
    ctx.restore();
  }

  const fl = look.junction.flow;
  const colors = look.theme;
  const labels = [];
  let between = false; // the room between the arrows holds one label
  for (const [name, a] of [['climbers', scene.flows.climber], ['rollers', scene.flows.roller]]) {
    drawArrow(ctx, a, fl);
    if (!(a.width > 0)) continue;
    // The label beside the arrow's tail, or beside its tip where the tail side has no room.
    const w = textWidth(ctx, name, colors, { size: fl.label.size });
    const fits = (x) => x >= L + 2 && x + w <= R - 2;
    const before = a.x0 - 6 - w; const after = a.x1 + 6;
    let x = [a.dir > 0 ? before : after, a.dir > 0 ? after : before].find(fits);
    let y = a.y;
    // Last (a narrow plot), centred between the two arrows, if no other label is there yet.
    if (x === undefined) {
      if (between) continue;
      between = true;
      x = (a.x0 + a.x1) / 2 - w / 2; y = (scene.flows.climber.y + scene.flows.roller.y) / 2;
    }
    if (!fits(x)) continue;
    text(ctx, name, { x, y }, colors, { color: fl.label.color, size: fl.label.size, align: 'left' });
    labels.push({ text: name, x, y: y - fl.label.size / 2 - 2, w, h: fl.label.size + 4 });
  }
  return { labels };
}

export function drawGuides(ctx, edges, T, B, look) {
  const g = look.junction.guide;
  ctx.save();
  ctx.globalAlpha = g.alpha; ctx.strokeStyle = g.color; ctx.lineWidth = g.width; ctx.setLineDash(g.dash);
  ctx.beginPath();
  for (const x of edges) { ctx.moveTo(x, T); ctx.lineTo(x, B); }
  ctx.stroke();
  ctx.restore();
}

export function plotScene(f, fn) {
  const { L, R } = f.rect;
  const pts = [];
  for (let x = L; x < R; x += 2) pts.push({ x, y: f.Y(fn(f.ix(x))) });
  pts.push({ x: R, y: f.Y(fn(f.ix(R))) });
  return { f, pts, zero: f.Y(0) };
}

export function drawPlot(ctx, { f, pts, zero }, style, colors, name) {
  const { L, R, T, B } = f.rect;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(pts[0].x, zero);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts.at(-1).x, zero); ctx.closePath();
  ctx.globalAlpha = style.fillAlpha; ctx.fillStyle = style.color; ctx.fill(); ctx.globalAlpha = 1;
  ctx.beginPath();
  pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
  ctx.strokeStyle = style.color; ctx.lineWidth = style.width; ctx.stroke();
  ctx.restore();
  line(ctx, { x: L, y: zero }, { x: R, y: zero }, colors.axis);
  line(ctx, { x: L, y: T }, { x: L, y: B }, colors.axis);
  text(ctx, name, { x: L - 8, y: (T + B) / 2 }, colors, { color: style.color, align: 'right' });
}
