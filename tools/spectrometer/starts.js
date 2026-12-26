// Spectrometer Tool, engine: where the parts stand at each start of the Focus and align Mode
// (pure). Import it from ./engine.js.
//
//   drawStart(seed, n) -> { focus, at, tilts }; focus and at are each { eyepiece, telescope, collimator }
//       The nth start (from 1) of a seed, always the same one: `focus` is the hidden setting where
//       each part would be in focus, and `at` where it stands, in mm on the part's scale (0 to its
//       travel in DIM). The scales' settings differ from start to start, so a number can't be reused.
//       `tilts` are the telescope's and the prism faces' (./squaring.js), never already square.
//   SCALE_STEP   mm: the finest setting on every scale
//
// To add a part, draw its numbers after the others, so that saved seeds keep their starts.

import { slitGap } from './collimator.js';
import { DIM } from './dimensions.js';
import { FOCUS } from './eyepiece.js';
import { correctAt, evened, FACES, FIELD_RADIUS, gapAtHairs, reflectionOffset } from './squaring.js';
import { imageFocus, seenImage } from './telescope.js';

export const SCALE_STEP = 0.01;
const onStep = (v) => Number((Math.round(v / SCALE_STEP) * SCALE_STEP).toFixed(2));

const EYEPIECE_OUT = [2.8, 3.2]; // nearly pulled out, as the manual starts
// An eyepiece too far out sharpens a Reflection that is too near by about as much (seenImage). The
// smallest error is past that, so the Reflection is blurred both before and after the eyepiece is set.
const TELESCOPE_OFF = [1.9, 3.5];
const COLLIMATOR_OFF = [0.9, 2.3];
const FOCUS_NEAR_MIDDLE = 0.5; // mm either way: the hidden settings of the ring and the slit
const TILT_OFF = [10, 20]; // arcminutes: the telescope's tilt, and how far the table leans, some way round
const CLEARLY_OFF = { first: 15, second: 12 }; // arcminutes: the Reflection at face 1, and at face 2 once face 1 is matched

/** Numbers from 0 to 1 that follow from (seed, n) (mulberry32). */
function randomFrom(seed, n) {
  let a = (Math.imul(seed, 0x9E3779B1) ^ Math.imul(n, 0x85EBCA6B)) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function drawStart(seed, n) {
  const random = randomFrom(seed, n);
  const between = ([lo, hi]) => lo + (hi - lo) * random();
  const nearMiddle = (travel) => onStep(between([travel / 2 - FOCUS_NEAR_MIDDLE, travel / 2 + FOCUS_NEAR_MIDDLE]));
  const focus = { eyepiece: onStep(between([1.8, 2.3])), telescope: nearMiddle(DIM.telescopeTravel) };
  const side = random() < 0.5 ? -1 : 1;
  const at = { eyepiece: onStep(focus.eyepiece + between(EYEPIECE_OUT)), telescope: onStep(focus.telescope + side * between(TELESCOPE_OFF)) };

  // The errors of the telescope or the eyepiece could cancel the slit's. Its side is drawn once, and
  // then its size until it looks blurred whichever of the two has been set.
  focus.collimator = nearMiddle(DIM.collimatorTravel);
  const slitSide = random() < 0.5 ? -1 : 1;
  do at.collimator = onStep(focus.collimator + slitSide * between(COLLIMATOR_OFF)); while (!slitBlurred(focus, at));
  return { focus, at, tilts: drawTilts(random, between) };
}

function slitBlurred(focus, at) {
  const off = (key) => at[key] - focus[key];
  return [off('telescope'), 0].every((delta) => {
    const gap = slitGap(off('collimator'), delta);
    return imageFocus(gap) === FOCUS.blurred && [off('eyepiece'), 0].every((out) => !seenImage(out, gap).sharp);
  });
}

/**
 * Drawn again until face 1 starts clearly off, face 2 is clearly off however face 1 is matched (with
 * one screw, or with any split between the two), and the Reflection stays in the field for three trips round the prism even when every correction is
 * made at the table, or every one at the telescope.
 */
function drawTilts(random, between) {
  for (;;) {
    const telescope = (random() < 0.5 ? -1 : 1) * between(TILT_OFF), lean = between(TILT_OFF), way = between([0, 2 * Math.PI]);
    const faces = FACES.map((face) => lean * Math.cos(way + (face - 1) * 2 * Math.PI / 3));
    // To 0.1′: one step of a screw is twice that, so the Reflection can always be put on the Cross hairs
    const tilts = { telescope: Number(telescope.toFixed(1)), faces: evened(faces, 1) };
    if (Math.abs(reflectionOffset(tilts, 1)) > CLEARLY_OFF.first && secondFaceOff(tilts)
      && [0, 0.5, 1].every((share) => staysInView(tilts, share))) return tilts;
  }
}
/** Between the two ends of the split, face 2's offset runs in a straight line: it must not cross the Cross hairs. */
function secondFaceOff(tilts) {
  const [atTable, atTelescope] = [0, 1].map((share) => reflectionOffset(correctAt(tilts, 1, share), 2));
  return Math.sign(atTable) === Math.sign(atTelescope) && Math.min(Math.abs(atTable), Math.abs(atTelescope)) > CLEARLY_OFF.second;
}
function staysInView(tilts, share) {
  for (let k = 0; k < 9; k += 1) {
    const face = FACES[k % FACES.length];
    if (gapAtHairs(Math.abs(reflectionOffset(tilts, face))) >= 0.9 * FIELD_RADIUS) return false;
    tilts = correctAt(tilts, face, share);
  }
  return true;
}
