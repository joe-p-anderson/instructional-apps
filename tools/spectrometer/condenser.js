// Spectrometer Tool, engine: how much of the collimator lens a light source fills (pure). Import it
// from ./engine.js.
//
// Each ray is traced backward, from a point of the collimator lens through a point of the slit to
// the source: where it meets the source, that point of the lens is lit. Across the width and up the
// height are traced separately, with the source a plain rectangle. Distances along the rail are
// measured from the slit, toward the source.
//
// A bench is what stands on the rail: { source: a key of SOURCES, distance, lens }. lens is optional,
// a condenser between the source and the slit, { f, width, distance }.
//
//   SOURCES[source] = { width, height, closest }   closest: the nearest it may come to the slit
//   backTrace(y, c, bench) -> { atLens, atSource }   the heights at which the ray from c on the
//       collimator lens through y on the slit crosses the condenser (null without one) and the source
//   litSpan(y, bench, across) -> [low, high] | null   the lit stretch of the collimator lens's
//       plane, seen from y on the slit; across is 'width' | 'height'. It may run past the lens
//   collimatorFill(bench) -> { width, height }   the lit fractions, 0 to 1
//   litPicture(bench, n) -> (i, j) => 0 to 1   the collimator lens seen through the slit, on an n × n
//       grid over its diameter (row 0 at the top): the share of the slit's height that sends light
//       to each point
//   slitCover(bench) -> 0 to 1   how evenly the slit is lit up its 6 mm: the average fill in height,
//       divided by its value at the best-lit point
//   collimatorLens(bench) -> one of COLLIMATOR_LENS (words; State's collimatorLens)
//   wedgeWidth(distance) -> how wide a thing at that distance from the slit must be to fill the
//       collimator lens, seen from the slit's middle: the collimator's wedge
//   sentWidth(width, distance) -> how wide a patch of the collimator lens's plane it lights
//   imageOnSlit(bench) -> { scale, width, height, blur } | null without a lens   the source's image as
//       it falls on the jaws, upside down; blur: how far each point of the source spreads there, mm
//   slitImage(bench) -> one of SLIT_IMAGE (words; State's image)
//   imageFocusAt(bench) -> { beforeSlit, scale } | null   where the image is sharp, whether or not that
//       is on the slit (negative: past it)
//   throughLens(from, atLens, bench) -> { atSlit, slope, atCollimator }   one ray forward, from a height
//       on the source through a height on the lens; slope is what it leaves the lens with
//   focusRays(from, bench) -> heights at the lens   where the three rays the foci fix cross it: parallel
//       to the axis, through the centre, through the near focus; those that miss the lens are left out
//   jawsPicture(bench) -> (x, y) => 0 to 1   the flame's image on the jaws, mm from the slit's middle, y
//       up. 1 is fully lit, the same in every bench: only size and sharpness are simulated
//   tubeVerdict(bench), flameVerdict(bench), condenserVerdict(bench) -> { ok, text }   Check's answers:
//       what is wrong, never a position
//   CONDENSER_START { tube, flame, lens, lensDiameter, lensPosition }   where each part is when its step opens
//   condenserBench(distance)   the Condenser step's bench: the given lens there, the flame fixed at
//       CONDENSER_FLAME; CONDENSER_RANGE { min, max } is where the lens may go
//   lensWidthBench(diameter, position)   the Lens width step's bench: a lens that wide there, and the
//       flame where its image is sharp on the slit; LENS_RANGE { diameter, position }, each { min, max }
//   narrowestLens(position) -> { byWedge, byFill }   the narrowest whole-millimetre lens there: to reach
//       the edges of the collimator's wedge, and to fill the collimator lens. They differ by up to 2 mm,
//       as the wedge runs through the slit's middle only
//   lensWidth(diameter, position) -> one of LENS_WIDTH (words; State's lensWidth). Either narrowest
//       lens, or one between them, is just wide enough: neither picture misleads
//   TUBE_RAIL   as much of the rail as the Tube step uses, enlarged

import { DIM } from './dimensions.js';

export const SOURCES = Object.freeze({
  tube: Object.freeze({ width: DIM.tubeWidth, height: DIM.tubeHeight, closest: DIM.tubeClosest }),
  flame: Object.freeze({ width: DIM.flameWidth, height: DIM.flameHeight, closest: DIM.flameClosest }),
});

const RADIUS = DIM.collimatorWidth / 2;

export function backTrace(y, c, { distance, lens = null }) {
  const slope = (y - c) / DIM.collimatorF; // the slit stands at the collimator lens's focus
  if (!lens) return { atLens: null, atSource: y + slope * distance };
  const atLens = y + slope * lens.distance;
  return { atLens, atSource: atLens + (slope - atLens / lens.f) * (distance - lens.distance) };
}

export function litSpan(y, bench, across) {
  // A ray's height at the lens and at the source is linear in c, so two traces give the edges exactly.
  const a = backTrace(y, 0, bench), b = backTrace(y, 1, bench);
  let low = -Infinity, high = Infinity;
  function within(at0, at1, half) {
    const perC = at1 - at0;
    if (Math.abs(perC) < 1e-12) { if (Math.abs(at0) > half) high = -Infinity; return; }
    const edges = [(-half - at0) / perC, (half - at0) / perC].sort((p, q) => p - q);
    low = Math.max(low, edges[0]);
    high = Math.min(high, edges[1]);
  }
  within(a.atSource, b.atSource, SOURCES[bench.source][across] / 2);
  if (bench.lens) within(a.atLens, b.atLens, bench.lens.width / 2);
  return high > low ? [low, high] : null;
}

function litShare(y, bench, across) {
  const span = litSpan(y, bench, across);
  return span ? Math.max(0, Math.min(RADIUS, span[1]) - Math.max(-RADIUS, span[0])) / DIM.collimatorWidth : 0;
}

const N = 120; // points up the slit
const UP_THE_SLIT = Array.from({ length: N }, (_, i) => ((i + 0.5) / N - 0.5) * DIM.slitHeight);

const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const heightShares = (bench) => UP_THE_SLIT.map((y) => litShare(y, bench, 'height'));

export function collimatorFill(bench) {
  return {
    width: litShare(0, bench, 'width'), // the slit is narrow: its middle stands for all of it
    height: mean(heightShares(bench)),
  };
}

export function slitCover(bench) {
  const shares = heightShares(bench), best = Math.max(...shares);
  return best > 0 ? mean(shares) / best : 0;
}

const SLIT_POINTS = 31; // enough for an even shade
export function litPicture(bench, n) {
  const at = (i) => (2 * i + 1) / n - 1; // -1 to 1
  // Height at the condenser, squared, of a ray that meets the source; Infinity for one that misses.
  const met = ({ atLens, atSource }, across) => (Math.abs(atSource) <= SOURCES[bench.source][across] / 2 ? (atLens ?? 0) ** 2 : Infinity);
  const columns = Array.from({ length: n }, (_, i) => met(backTrace(0, at(i) * RADIUS, bench), 'width'));
  const rows = Array.from({ length: n }, (_, j) => Array.from({ length: SLIT_POINTS }, (_, k) =>
    met(backTrace(((k + 0.5) / SLIT_POINTS - 0.5) * DIM.slitHeight, -at(j) * RADIUS, bench), 'height')));
  const reach = bench.lens ? (bench.lens.width / 2) ** 2 : Number.MAX_VALUE;
  return (i, j) => rows[j].filter((up) => columns[i] + up <= reach).length / SLIT_POINTS;
}

/** Its width, its height and the Slit cover all at least this much, the lens counts as filled. */
const FILLED_FROM = 0.9;

export const COLLIMATOR_LENS = Object.freeze({ notFilled: 'not filled', filled: 'filled' });

export function collimatorLens(bench) {
  const { width, height } = collimatorFill(bench);
  return Math.min(width, height, slitCover(bench)) >= FILLED_FROM ? COLLIMATOR_LENS.filled : COLLIMATOR_LENS.notFilled;
}

export const wedgeWidth = (distance) => distance * DIM.collimatorWidth / DIM.collimatorF;
export const sentWidth = (width, distance) => width / distance * DIM.collimatorF;

// ── The Tube and Flame steps ──

export const CONDENSER_START = Object.freeze({ tube: 50, flame: 300, lens: 110, lensDiameter: 15, lensPosition: 220 });
export const TUBE_RAIL = 75;
const AS_CLOSE = 1; // mm: this near its limit, the flame is as close as it goes

export function tubeVerdict(bench) {
  return collimatorLens(bench) === COLLIMATOR_LENS.filled
    ? { ok: true, text: 'Filled. This close, the tube is wide enough and needs no lens.' }
    : { ok: false, text: 'Not filled yet. The tube is too narrow for its distance.' };
}

export function flameVerdict(bench) {
  return bench.distance <= SOURCES.flame.closest + AS_CLOSE
    ? { ok: true, text: 'This is as close as the flame can safely go, and it is still too narrow for its distance. It needs a condenser.' }
    : { ok: false, text: 'The collimator lens isn’t filled, and the flame can still come closer.' };
}

// ── The Condenser step: the flame's image on the slit ──

export const CONDENSER_FLAME = 225; // mm: over four focal lengths, so the image is sharp with the lens in either of two places
export const CONDENSER_RANGE = Object.freeze({ min: DIM.condenserClosest, max: CONDENSER_FLAME - DIM.condenserClosest });
export const condenserBench = (distance) => ({ source: 'flame', distance: CONDENSER_FLAME,
  lens: { f: DIM.condenserF, width: DIM.condenserWidth, distance } });

export function imageOnSlit({ source, distance, lens }) {
  if (!lens) return null;
  const before = distance - lens.distance, scale = lens.distance / before;
  return {
    scale,
    width: SOURCES[source].width * scale,
    height: SOURCES[source].height * scale,
    blur: lens.width * Math.abs(1 - lens.distance * (1 / lens.f - 1 / before)),
  };
}

const IMAGE_SHARP_WITHIN = 1.5; // mm: how far each point of the source may spread on the jaws

export const SLIT_IMAGE = Object.freeze({ none: 'no image', blurred: 'blurred', short: 'sharp, but too short', covers: 'sharp and covers the slit' });

export function slitImage(bench) {
  const image = imageOnSlit(bench);
  if (!image) return SLIT_IMAGE.none;
  if (image.blur > IMAGE_SHARP_WITHIN) return SLIT_IMAGE.blurred;
  return image.height < DIM.slitHeight ? SLIT_IMAGE.short : SLIT_IMAGE.covers;
}

/** The sharp image is the method and the filled collimator lens the test, so the image is judged first. */
export function condenserVerdict(bench) {
  const image = slitImage(bench), filled = collimatorLens(bench) === COLLIMATOR_LENS.filled;
  if (image === SLIT_IMAGE.short) return { ok: false, text: 'The image is sharp, but too short to cover the slit.' };
  if (image !== SLIT_IMAGE.covers) return { ok: false, text: `The image on the slit is blurred.${filled ? ' The collimator lens is filled, but each point of the slit gets light from a mix of places in the flame.' : ''}` };
  return filled
    ? { ok: true, text: 'The image is sharp and covers the slit, and the collimator lens is filled: the condenser is wide enough for its distance.' }
    : { ok: false, text: 'The image is sharp and covers the slit, but the collimator lens isn’t filled.' };
}

// ── The Lens width step: a lens of any width, with the flame following it ──

// From 120 mm out, the image is tall enough to cover the slit; to 350 mm, the flame stays on the rail.
export const LENS_RANGE = Object.freeze({ diameter: Object.freeze({ min: 10, max: 50 }), position: Object.freeze({ min: 120, max: 350 }) });

export function lensWidthBench(diameter, position) {
  const f = DIM.anyWidthF;
  return { source: 'flame', distance: position + position * f / (position - f), lens: { f, width: diameter, distance: position } };
}

export function narrowestLens(position) {
  let byFill = 1;
  while (byFill <= LENS_RANGE.diameter.max && collimatorLens(lensWidthBench(byFill, position)) !== COLLIMATOR_LENS.filled) byFill += 1;
  return {
    byWedge: Math.ceil(wedgeWidth(position) - 1e-9),
    byFill: byFill <= LENS_RANGE.diameter.max ? byFill : Infinity,
  };
}

export const LENS_WIDTH = Object.freeze({ narrow: 'too narrow', enough: 'just wide enough', wide: 'wider than needed' });

export function lensWidth(diameter, position) {
  const { byWedge, byFill } = narrowestLens(position);
  if (diameter < Math.min(byWedge, byFill)) return LENS_WIDTH.narrow;
  return diameter <= Math.max(byWedge, byFill) ? LENS_WIDTH.enough : LENS_WIDTH.wide;
}

// ── Rays traced forward, and the picture on the jaws ──

export function imageFocusAt({ distance, lens }) {
  if (!lens) return null;
  const before = distance - lens.distance;
  if (before <= lens.f) return null;
  const after = 1 / (1 / lens.f - 1 / before);
  return { beforeSlit: lens.distance - after, scale: after / before };
}

export function throughLens(from, atLens, { distance, lens }) {
  const slope = (atLens - from) / (distance - lens.distance) - atLens / lens.f;
  const atSlit = atLens + slope * lens.distance;
  return { atSlit, slope, atCollimator: atSlit + slope * DIM.collimatorF };
}

export function focusRays(from, { distance, lens }) {
  const before = distance - lens.distance;
  const byNearFocus = before > lens.f ? -from * lens.f / (before - lens.f) : Infinity;
  return [from, 0, byNearFocus].filter((at) => Math.abs(at) <= lens.width / 2);
}

/** The flame's blue cone: is this point in it? Measured from its middle, y up. */
function inCone(x, y) {
  const { width, height } = SOURCES.flame, up = y / height + 0.5;
  return up >= 0 && up <= 1 && Math.abs(x) <= width / 2 * Math.sqrt(1 - up);
}
// Points spread evenly over a disc 1 mm across: the light from one point of the flame, out of focus.
const DISC = Array.from({ length: 120 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 120) / 2, turn = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(turn), r * Math.sin(turn)];
});

export function jawsPicture(bench) {
  const { scale, width, height, blur } = imageOnSlit(bench);
  const spread = blur < 0.05 ? [[0, 0]] : DISC;
  const right = (width + blur) / 2, top = (height + blur) / 2; // nothing falls past here
  return (x, y) => {
    if (Math.abs(x) > right || Math.abs(y) > top) return 0;
    let lit = 0;
    for (const [dx, dy] of spread) if (inCone(-(x + dx * blur) / scale, -(y + dy * blur) / scale)) lit += 1;
    return lit / spread.length;
  };
}
