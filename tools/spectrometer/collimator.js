// Spectrometer Tool, engine: focusing the collimator with the telescope (pure). Import it from
// ./engine.js.
//
// `epsilon` is how far, in mm, the slit stands outside the collimator lens's focal plane; + is away
// from the lens. `delta`, `out` and `gap` are as in ./telescope.js. The student judges the slit
// against the Cross hairs, through the telescope as it is set. So a telescope that is off can hide
// a beam that isn't parallel.
//
//   slitGap(epsilon, delta) -> gap of the slit's image
//   beamFocus(epsilon) -> where the collimator's beam meets, mm beyond its lens. Negative: it
//       spreads, as if from behind the lens. Infinity: it is parallel
//   beamIsParallel(epsilon) -> whether it counts as parallel, whatever the telescope
//   collimatorFocus(epsilon, delta) -> one of FOCUS, in words, as the student sees it (State's
//       collimatorFocus)
//   collimatorVerdict({ out, delta, epsilon }) -> { ok, text }   Check's answer: never a position
//       or a direction, nor that the telescope is at fault

import { DIM } from './dimensions.js';
import { crossHairs, FOCUS } from './eyepiece.js';
import { HAIRS_BLURRED, imageFocus, STILL_WITHIN } from './telescope.js';

/** Through both lenses (thin): the telescope's own error, and the slit's as the objective images it. */
export function slitGap(epsilon, delta, apart = DIM.objectiveToCollimator, f = DIM.objectiveF, fc = DIM.collimatorF) {
  return delta + f * f * epsilon / (fc * fc + (f + fc - apart) * epsilon);
}

export const beamFocus = (epsilon, fc = DIM.collimatorF) => (epsilon === 0 ? Infinity : fc + fc * fc / epsilon);

// A telescope that just passes is off by half the parallax limit, since auto-collimation doubles its
// error, and the slit may be off by the whole limit on top of that.
export const beamIsParallel = (epsilon) => Math.abs(slitGap(epsilon, 0)) <= 1.5 * STILL_WITHIN;

export const collimatorFocus = (epsilon, delta) => imageFocus(slitGap(epsilon, delta));

export function collimatorVerdict({ out, delta, epsilon }) {
  if (!crossHairs(out).sharp) return HAIRS_BLURRED;
  const seen = collimatorFocus(epsilon, delta);
  if (seen === FOCUS.blurred) return { ok: false, text: 'The slit is blurred.' };
  if (seen === FOCUS.parallax) return { ok: false, text: 'The slit is sharp, but it still slides when you move your eye.' };
  return beamIsParallel(epsilon)
    ? { ok: true, text: 'The slit is sharp and doesn’t slide, and the beam is parallel.' }
    : { ok: false, text: 'The slit doesn’t slide, but the beam isn’t parallel.' };
}
