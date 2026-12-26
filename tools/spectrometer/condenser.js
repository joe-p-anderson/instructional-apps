// Spectrometer Tool, engine: how much of the collimator lens a light source fills (pure). Import it
// from ./engine.js.
//
// Each ray is traced backward, from a point of the collimator lens through a point of the slit to
// the source: where it meets the source, that point of the lens is lit. Across the width and up the
// height are traced separately, with the source a plain rectangle. Distances along the rail are
// measured from the slit, toward the source.
//
// A setup is { source: a key of SOURCES, distance, lens }: lens is optional, a condenser between
// the source and the slit, { f, width, distance }.
//
//   SOURCES[source] = { width, height, closest }   closest: the nearest it may come to the slit
//   backTrace(y, c, setup) -> { atLens, atSource }   the heights at which the ray from c on the
//       collimator lens through y on the slit crosses the condenser (null without one) and the source
//   litSpan(y, setup, across) -> [low, high] | null   the lit stretch of the collimator lens's
//       plane, seen from y on the slit; across is 'width' | 'height'. It may run past the lens
//   collimatorFill(setup) -> { width, height }   the lit fractions, 0 to 1
//   litPicture(setup, n) -> (i, j) => 0 to 1   the collimator lens seen through the slit, on an n × n
//       grid over its diameter (row 0 at the top): the share of the slit's height that sends light
//       to each point
//   collimatorLens(setup) -> one of COLLIMATOR_LENS (words; State's collimatorLens)
//   wedgeWidth(distance) -> how wide a thing at that distance from the slit must be to fill the
//       collimator lens, seen from the slit's middle: the collimator's wedge
//   sentWidth(width, distance) -> how wide a patch of the collimator lens's plane it lights
//   tubeVerdict(setup), flameVerdict(setup) -> { ok, text }   Check's answers: what is wrong, never
//       a position
//   CONDENSER_START { tube, flame }   each source's distance when its step opens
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

export function litSpan(y, setup, across) {
  // A ray's height at the lens and at the source is linear in c, so two traces give the edges exactly.
  const a = backTrace(y, 0, setup), b = backTrace(y, 1, setup);
  let low = -Infinity, high = Infinity;
  function within(at0, at1, half) {
    const perC = at1 - at0;
    if (Math.abs(perC) < 1e-12) { if (Math.abs(at0) > half) high = -Infinity; return; }
    const edges = [(-half - at0) / perC, (half - at0) / perC].sort((p, q) => p - q);
    low = Math.max(low, edges[0]);
    high = Math.min(high, edges[1]);
  }
  within(a.atSource, b.atSource, SOURCES[setup.source][across] / 2);
  if (setup.lens) within(a.atLens, b.atLens, setup.lens.width / 2);
  return high > low ? [low, high] : null;
}

function litShare(y, setup, across) {
  const span = litSpan(y, setup, across);
  return span ? Math.max(0, Math.min(RADIUS, span[1]) - Math.max(-RADIUS, span[0])) / DIM.collimatorWidth : 0;
}

const N = 120; // points up the slit
const UP_THE_SLIT = Array.from({ length: N }, (_, i) => ((i + 0.5) / N - 0.5) * DIM.slitHeight);

export function collimatorFill(setup) {
  return {
    width: litShare(0, setup, 'width'), // the slit is narrow: its middle stands for all of it
    height: UP_THE_SLIT.reduce((sum, y) => sum + litShare(y, setup, 'height'), 0) / N,
  };
}

const SLIT_POINTS = 31; // enough for an even shade
export function litPicture(setup, n) {
  const at = (i) => (2 * i + 1) / n - 1; // -1 to 1
  // Height at the condenser, squared, of a ray that meets the source; Infinity for one that misses.
  const met = ({ atLens, atSource }, across) => (Math.abs(atSource) <= SOURCES[setup.source][across] / 2 ? (atLens ?? 0) ** 2 : Infinity);
  const columns = Array.from({ length: n }, (_, i) => met(backTrace(0, at(i) * RADIUS, setup), 'width'));
  const rows = Array.from({ length: n }, (_, j) => Array.from({ length: SLIT_POINTS }, (_, k) =>
    met(backTrace(((k + 0.5) / SLIT_POINTS - 0.5) * DIM.slitHeight, -at(j) * RADIUS, setup), 'height')));
  const reach = setup.lens ? (setup.lens.width / 2) ** 2 : Number.MAX_VALUE;
  return (i, j) => rows[j].filter((up) => columns[i] + up <= reach).length / SLIT_POINTS;
}

/** Lit over at least this much of its width and its height, the lens counts as filled. */
const FILLED_FROM = 0.9;

export const COLLIMATOR_LENS = Object.freeze({ notFilled: 'not filled', filled: 'filled' });

export function collimatorLens(setup) {
  const { width, height } = collimatorFill(setup);
  return Math.min(width, height) >= FILLED_FROM ? COLLIMATOR_LENS.filled : COLLIMATOR_LENS.notFilled;
}

export const wedgeWidth = (distance) => distance * DIM.collimatorWidth / DIM.collimatorF;
export const sentWidth = (width, distance) => width / distance * DIM.collimatorF;

// ── The Tube and Flame steps ──

export const CONDENSER_START = Object.freeze({ tube: 50, flame: 300 });
export const TUBE_RAIL = 75;
const AS_CLOSE = 1; // mm: this near its limit, the flame is as close as it goes

export function tubeVerdict(setup) {
  return collimatorLens(setup) === COLLIMATOR_LENS.filled
    ? { ok: true, text: 'Filled. This close, the tube is wide enough and needs no lens.' }
    : { ok: false, text: 'Not filled yet. The tube is too narrow for its distance.' };
}

export function flameVerdict(setup) {
  return setup.distance <= SOURCES.flame.closest + AS_CLOSE
    ? { ok: true, text: 'This is as close as the flame can safely go, and it is still too narrow for its distance. It needs a condenser.' }
    : { ok: false, text: 'The collimator lens isn’t filled, and the flame can still come closer.' };
}
