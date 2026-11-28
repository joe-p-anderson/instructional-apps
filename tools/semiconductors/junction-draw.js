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
//       (default: the roller flow, the same at every bias, so at equilibrium both are standard).
//       { f, slab (a slab-draw scene across the device), edges: [px, px] (the depletion edges),
//       junction (px), EF (y; flat), flows: { climber, roller } } with each flow { dir (+1 rightward), x0, x1, y, width (px; 0 for no flow) }
//       Join timeline (07; engine joinProfile): water { n, p } is each side's water-table y (the
//       same y, EF, once they match), and gap is [px, px], the space between the slabs while
//       they are apart (profile.joined false; look.junction.gap px wide), else null.
//       Bias (08; engine junctionProfile with bias): contacts [{ id, x0, x1, y }] are the end
//       contacts' water-level ticks (qV apart); waterTable is false under bias (the water table
//       is drawn across only when no bias parts the contacts: no quasi-Fermi level is ever drawn
//       inside); each band of slab carries driftAt(px) under bias (engine carrierMotion times
//       look.junction.motion's gain), so ripples travel (electrons n → p and holes p → n forward;
//       only the minority past each edge, downhill, in reverse); recombination { drops: [{ x,
//       top, bottom, strength, phase }], photons: [{ x, y, dir, strength, phase }], label: { text,
//       anchors } | null } is empty except in forward bias.
//   forwardGain(profile, decades), reverseGain(profile) -> [0, 1]   how strongly the picture
//       shows the bias (drawing only): decades of climbers over rollers; net over saturation flow
//   junctionGeometry(scene) -> JSON-safe, the same in both views: { plot, edges, junction, EF,
//       water, gap, slab (slab-draw geometryOf: each band's profile is its film depth, and under
//       bias its drift, per column), flows, contacts, waterTable, recombination }
//   drawJunction(ctx, scene, look, { t, motion }) -> { labels }   the slab (tanks, liquid or
//       hatching and marks; apart, cut at the gap and walled on each side of it), the water
//       table (flat, or stepping at the junction while the sides' levels differ) and the flow arrows, each labelled beside
//       its tail ("climbers", "rollers"), else beside its tip, else under its middle; labels lists the drawn
//       labels' boxes { text, x, y, w, h } (y the top); under bias the contacts' ticks instead of
//       the water table, and in forward bias the recombination drops and photons with the
//       "hν ≈ E_g" label (in labels too; dropped where it does not fit). Under reduced motion
//       (motion false) the drops and photons are drawn still.
//   flowWidth(flow, reference, look) -> px   an arrow's thickness: look.junction.flow.width at the
//       reference plus perDecade px per decade above it, at most max; 0 (not drawn) under min
//   drawGuides(ctx, edges, T, B, look)   the dashed depletion-edge guides at canvas x edges
//   plotScene(f, fn) -> { f, pts: [{ x, y }], zero }   a profile function (ρ or E) sampled every
//       2 px across frame f
//   drawPlot(ctx, scene, style, colors, name)   the curve, filled to its zero line, the zero
//       line and the axis, with the quantity's name in the left margin

import { bandEdges, fermi } from './engine.js';
import { line, subText, text, textWidth } from './draw.js';
import { drawSlab, drawWaterTable, geometryOf, slabScene } from './slab-draw.js';

// Tall enough for the whole range of bias (08): the p side's tanks at full reverse bias (−2 V_bi)
// and the n side's valence tank.
export const JUNCTION_E_RANGE = Object.freeze([-2.75, 4.9]);

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const frac = (v) => v - Math.floor(v);
const TAU = 2 * Math.PI;

// ── Bias (08): how strongly the picture shows it (drawing only; the physics stays honest) ──
// forwardGain: 0 … 1 with the decades the climbers outnumber the rollers (0 at zero bias and in
// reverse); reverseGain: 0 … 1 with how close the net flow is to the saturation flow (−roller).
export function forwardGain(profile, decades) {
  const { climber, roller } = profile.flows;
  if (!(profile.qV > 0) || !(climber > roller) || !(roller > 0)) return 0;
  return clamp(Math.log10(climber / roller) / decades, 0, 1);
}
export function reverseGain(profile) {
  const { net, roller } = profile.flows;
  if (!(profile.qV < 0) || !(roller > 0)) return 0;
  return clamp(-net / roller, 0, 1);
}

// The slab-draw model for the whole device: the bands bent by the profile's shift, each carrying
// the profile's smooth densities per x (n is the conduction fill, p the valence empty). Under bias
// each band also carries a per-x drift (the engine's carrierMotion, scaled by look.junction.motion),
// which turns on travelling ripples (Water) and drifting marks (Textbook) where it has carriers
// and headroom.
function deviceModel(profile, look) {
  const { conduction: c, valence: v, Ec, Ev } = bandEdges(profile.Eg);
  // bandEdges centres the gap on 0; the profile's energies are from its first region's mid-gap,
  // which is also 0, so they agree.
  const n0 = profile.n(0); const p0 = profile.p(0);
  const m = look.junction.motion;
  const gain = profile.carrierMotion
    ? m.forward * forwardGain(profile, m.decades) + m.reverse * reverseGain(profile) : 0;
  const driftOf = (carrier) => (gain > 0 ? (x) => gain * profile.carrierMotion(x)[carrier] : null);
  const withDrift = (band, carrier) => { const d = driftOf(carrier); return d ? { ...band, driftAt: d } : band; };
  return {
    bands: [withDrift({ id: 'valence', bottom: v.bottom, top: v.top, fill: 1 - p0, empty: p0,
      fillAt: (x) => 1 - profile.p(x), emptyAt: profile.p }, 'hole'),
    withDrift({ id: 'conduction', bottom: c.bottom, top: c.top, fill: n0, empty: 1 - n0,
      fillAt: profile.n, emptyAt: (x) => 1 - profile.n(x) }, 'electron')],
    Ec, Ev, EF: profile.EF, kT: profile.kT, f: (E) => fermi(E, profile.EF, profile.kT), shift: profile.shift,
  };
}

// An arrow's thickness: width px at the reference flow, perDecade px more for each decade above
// it, at most max; an arrow that would be thinner than min is not drawn (0).
export function flowWidth(flow, reference, look) {
  const fl = look.junction.flow;
  if (!(flow > 0) || !(reference > 0)) return 0;
  const w = fl.width + fl.perDecade * Math.log10(flow / reference);
  return w < fl.min ? 0 : Math.min(fl.max, w);
}

// The recombination zones (forward bias): drops falling from the conduction band edge into the
// valence band's missing layer, every rc.spacing px out from each depletion edge to rc.reach
// diffusion lengths, each as strong as the local rate over the side's peak (times the forward
// gain); every rc.photon.every-th drop emits a photon. The label anchors: past the p-side zone,
// else before the n-side zone, in the gap.
function recombinationScene(f, profile, slab, look) {
  const rc = look.junction.recombination;
  const none = { drops: [], photons: [], label: null };
  if (!profile.recombination || !(profile.qV > 0)) return none;
  const gain = forwardGain(profile, rc.decades);
  if (!(gain > 0)) return none;
  const { L, R } = f.rect;
  const c = slab.bands.find((b) => b.id === 'conduction'); const v = slab.bands.find((b) => b.id === 'valence');
  const reach = rc.reach * (f.X(profile.diffusionLength) - f.X(0));
  const drops = []; const photons = [];
  const ends = [];
  profile.depletion.edges.forEach((edge, s) => {
    const dir = s === 0 ? -1 : 1;
    const e = f.X(edge);
    const xs = [];
    for (let k = 0; ; k++) {
      const x = e + dir * rc.spacing * (k + 0.5);
      if (x < L + 2 || x > R - 2 || Math.abs(x - e) > reach) break;
      xs.push(x);
    }
    const rates = xs.map((x) => Math.max(0, profile.recombination(f.ix(x))));
    const peak = Math.max(0, ...rates);
    if (!(peak > 0)) return;
    xs.forEach((x, k) => {
      const strength = (gain * rates[k]) / peak;
      if (strength < rc.minStrength) return;
      const drop = { x, top: c.yBot(x), bottom: v.base(x), strength, phase: frac(Math.sin((k + 1) * 12.9898 + s * 78.233) * 43758.5453) };
      drops.push(drop);
      if (k % rc.photon.every === 0) photons.push({ x, y: (drop.top + drop.bottom) / 2, dir, strength, phase: drop.phase });
    });
    ends.push({ x: e + dir * (reach + rc.label.gap), align: dir > 0 ? 'left' : 'right' });
  });
  if (!drops.length) return none;
  const gapY = (x) => (c.yBot(clamp(x, L, R)) + v.yTop(clamp(x, L, R))) / 2;
  const anchors = ends.reverse().map((a) => ({ ...a, y: gapY(a.x) })); // the p side's first
  return { drops, photons, label: { text: rc.label.text, anchors } };
}

export function junctionScene(f, profile, look, { reference } = {}) {
  const { L, R } = f.rect;
  const slab = slabScene(f, deviceModel(profile, look), look);
  const [a, b] = profile.depletion.edges;
  const edges = [f.X(a), f.X(b)];
  const at = profile.junctions[0]?.at ?? 0.5;

  // The flow arrows: above the hill top, across the depletion region and a little past it.
  const fl = look.junction.flow;
  const top = Math.max(profile.Ec(a), profile.Ec(b));
  const nLeft = (profile.junctions[0]?.left ?? 'n') === 'n';
  // The roller flow is the same at every bias, so it is the standard width.
  const ref = reference ?? (profile.flows.roller || profile.flows.climber);
  const x0 = clamp(edges[0] - fl.pad, L, R); const x1 = clamp(edges[1] + fl.pad, L, R);
  const arrow = (flow, dir, k) => ({ dir, x0, x1, y: f.Y(top + fl.at[k]), width: flowWidth(flow, ref, look) });
  const flows = {
    climber: arrow(profile.flows.climber, nLeft ? 1 : -1, 0),
    roller: arrow(profile.flows.roller, nLeft ? -1 : 1, 1),
  };
  const water = { n: f.Y(profile.water?.n ?? profile.EF), p: f.Y(profile.water?.p ?? profile.EF) };
  const half = look.junction.gap / 2;
  const gap = profile.joined === false ? [f.X(at) - half, f.X(at) + half] : null;
  // Bias (08): a water-level tick at each end contact (qV apart under bias); the water table runs
  // across the device only when the contacts' levels are not parted by a bias (no quasi-Fermi
  // level is drawn inside).
  const tick = look.junction.tick.length;
  const contacts = (profile.contacts ?? []).filter((ct) => ct.at <= 0 || ct.at >= 1)
    .map((ct) => (ct.at <= 0 ? { id: ct.id, x0: L, x1: L + tick, y: f.Y(ct.EF) } : { id: ct.id, x0: R - tick, x1: R, y: f.Y(ct.EF) }));
  const waterTable = !profile.qV;
  const recombination = recombinationScene(f, profile, slab, look);
  return { f, slab, edges, junction: f.X(at), EF: f.Y(profile.EF), water, gap, flows, contacts, waterTable, recombination };
}

export function junctionGeometry(scene) {
  const { L, R, T, B } = scene.f.rect;
  return {
    plot: { L, R, T, B }, edges: [...scene.edges], junction: scene.junction, EF: scene.EF,
    water: { ...scene.water }, gap: scene.gap ? [...scene.gap] : null,
    slab: geometryOf(scene.slab),
    flows: structuredClone(scene.flows),
    contacts: structuredClone(scene.contacts), waterTable: scene.waterTable,
    recombination: structuredClone(scene.recombination),
  };
}

function drawArrow(ctx, { dir, x0, x1, y, width }, fl) {
  if (!(width > 0)) return;
  const head = Math.max(fl.headMin, width / 2 + fl.headOver);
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
  if (!scene.waterTable) { /* under bias only the contacts' ticks show the water levels */ }
  else if (water.n === water.p) drawWaterTable(ctx, L, R, water.n, look);
  else {
    drawWaterTable(ctx, L, scene.junction, water.n, look);
    drawWaterTable(ctx, scene.junction, R, water.p, look);
  }
  ctx.restore();
  drawRecombination(ctx, scene.recombination, look, { t, motion });
  // The contacts' water-level ticks.
  const tk = look.junction.tick;
  ctx.save();
  ctx.strokeStyle = look.fermi.color; ctx.lineWidth = tk.width; ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const c of scene.contacts) { ctx.moveTo(c.x0, c.y); ctx.lineTo(c.x1, c.y); }
  ctx.stroke();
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
  // The photon label, at the first anchor where it fits inside the plot.
  const lab = scene.recombination.label;
  if (lab) {
    const rl = look.junction.recombination.label;
    // 'hν ≈ E_g': what follows the underscore is a subscript.
    const [main, sub = ''] = lab.text.split('_');
    const w = textWidth(ctx, main, colors, { size: rl.size }) + (sub ? 1 + textWidth(ctx, sub, colors, { size: rl.size }) : 0);
    const spot = lab.anchors.map((a) => ({ x: a.align === 'left' ? a.x : a.x - w, y: a.y }))
      .find((a) => a.x >= L + 2 && a.x + w <= R - 2);
    if (spot) {
      const color = look.water ? look.junction.recombination.photon.color : colors.ink;
      if (sub) subText(ctx, main, sub, spot, colors, { color, size: rl.size, subSize: rl.size });
      else text(ctx, main, spot, colors, { color, size: rl.size, align: 'left' });
      labels.push({ text: lab.text, x: spot.x, y: spot.y - rl.size / 2 - 2, w, h: rl.size + 4 });
    }
  }
  return { labels };
}

// Recombination (forward bias): each drop a thin stream from the conduction band edge down into
// the missing layer with a small head where it lands, faded by its strength; in Water a brighter
// pulse runs down it (motion only). Each photon a short wavy arrow out of the gap, away from the
// junction and up, its wave running outward (motion only). Water: the liquid's colour and the
// photon colour; Textbook: ink. Under reduced motion (motion false) all of it is drawn still.
function drawRecombination(ctx, rec, look, { t = 0, motion = true } = {}) {
  if (!rec.drops.length) return;
  const rc = look.junction.recombination;
  const ink = look.theme.ink;
  const dropColor = look.water ? look.liquid.color : ink;
  const photonColor = look.water ? rc.photon.color : ink;
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of rec.drops) {
    const a = rc.alpha * d.strength;
    const len = d.bottom - d.top;
    if (!(len > rc.head * 2)) continue;
    ctx.globalAlpha = a; ctx.strokeStyle = dropColor; ctx.fillStyle = dropColor; ctx.lineWidth = rc.width;
    ctx.beginPath(); ctx.moveTo(d.x, d.top); ctx.lineTo(d.x, d.bottom - rc.head); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d.x, d.bottom); ctx.lineTo(d.x - rc.head * 0.7, d.bottom - rc.head * 1.3);
    ctx.lineTo(d.x + rc.head * 0.7, d.bottom - rc.head * 1.3); ctx.closePath(); ctx.fill();
    if (look.water && motion) {
      const u = frac(t * rc.rate + d.phase);
      const y = d.top + u * (len - rc.pulse);
      ctx.globalAlpha = Math.min(1, a * 1.6); ctx.lineWidth = rc.width * 2;
      ctx.beginPath(); ctx.moveTo(d.x, y); ctx.lineTo(d.x, y + rc.pulse); ctx.stroke();
    }
  }
  const ph = rc.photon;
  const cos = Math.cos(ph.angle); const sin = Math.sin(ph.angle);
  for (const p of rec.photons) {
    const ux = p.dir * cos; const uy = -sin; // along the photon: outward and up (y down)
    const nx = -uy; const ny = ux; // across it
    const shift = motion ? t * ph.rate + p.phase : p.phase;
    ctx.globalAlpha = Math.min(1, ph.alpha * p.strength); ctx.strokeStyle = photonColor; ctx.fillStyle = photonColor;
    ctx.lineWidth = ph.width;
    const x0 = p.x + ux * ph.start; const y0 = p.y + uy * ph.start;
    ctx.beginPath();
    for (let s = 0; s <= ph.length; s += 1) {
      const w = ph.amplitude * Math.sin(TAU * (s / ph.wavelength - shift)) * Math.min(1, (ph.length - s) / 4);
      const x = x0 + ux * s + nx * w; const y = y0 + uy * s + ny * w;
      if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const tx = x0 + ux * (ph.length + 4); const ty = y0 + uy * (ph.length + 4);
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.lineTo(tx - ux * 5 + nx * 3, ty - uy * 5 + ny * 3); ctx.lineTo(tx - ux * 5 - nx * 3, ty - uy * 5 - ny * 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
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
