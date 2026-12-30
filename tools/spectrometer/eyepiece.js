// Spectrometer Tool, engine: the eyepiece and the student's eye (pure). Import it from ./engine.js.
//
// `out` is how far, in mm, the eyepiece stands out from its relaxed setting, where the Cross hairs
// lie in its focal plane; + is toward the eye. Too far out, the light converges and no eye can
// focus it. Farther in, it spreads, as from something near, and the eye can work to focus it.
//
//   eyepieceLight(out) -> { light, vergence }   'converging', 'parallel' or 'spreading', and its
//       vergence in dioptres (+ converging)
//   crossHairs(out) -> { effort, misfocus, blur, sharp }   what the eye makes of them: its focusing
//       effort and what is left over, both as mm of eyepiece travel; the blur disc's diameter at
//       the Cross hairs, mm; and whether they look sharp
//   eyepieceFocus(out) -> one of FOCUS (words; State's eyepieceFocus)
//   eyepieceVerdict(out) -> { ok, text }   Check's answer: never a position or a direction
//   blurAt(misfocus) -> { misfocus, blur, sharp }   how something that far out of focus looks

import { DIM } from './dimensions.js';

const PUPIL = 3; // mm, the eye's, about as wide as the light leaving the telescope
const MM_PER_DIOPTRE = DIM.eyepieceF ** 2 / 1000; // eyepiece travel that asks 1 dioptre of the eye
const MAX_EFFORT = 8 * MM_PER_DIOPTRE; // as much as a student's eye can focus nearer
const STRAIN = 1 * MM_PER_DIOPTRE; // past this the page says that the eye is straining
const PARALLEL = 0.25; // dioptres: as good as parallel, the smallest step in spectacle lenses

/** Looks sharp: this near to focus, in mm at the Cross hairs (settled in the mockup, ticket 01). */
export const SHARP_WITHIN = 0.5;

export const FOCUS = Object.freeze({
  blurred: 'blurred',
  straining: 'sharp, but the eye is straining',
  parallax: 'sharp, but with parallax', // an image beside the Cross hairs (telescope.js)
  inFocus: 'in focus',
});

export function eyepieceLight(out) {
  const f = DIM.eyepieceF;
  const vergence = out === 0 ? 0 : 1000 * (1 / f - 1 / (f + out));
  return { vergence, light: Math.abs(vergence) <= PARALLEL ? 'parallel' : vergence > 0 ? 'converging' : 'spreading' };
}

export const blurAt = (misfocus) =>
  ({ misfocus, blur: PUPIL * misfocus / DIM.eyepieceF, sharp: misfocus <= SHARP_WITHIN });

export function crossHairs(out) {
  const effort = Math.min(MAX_EFFORT, Math.max(0, -out));
  return { effort, ...blurAt(Math.abs(out + effort)) };
}

export function eyepieceFocus(out) {
  const { sharp, effort } = crossHairs(out);
  return !sharp ? FOCUS.blurred : effort > STRAIN ? FOCUS.straining : FOCUS.inFocus;
}

const VERDICTS = {
  [FOCUS.blurred]: { ok: false, text: 'The cross hairs are blurred.' },
  [FOCUS.straining]: { ok: false, text: 'The cross hairs are sharp, but your eye is straining.' },
  [FOCUS.inFocus]: { ok: true, text: 'The cross hairs are sharp, and your eye is relaxed.' },
};
export const eyepieceVerdict = (out) => VERDICTS[eyepieceFocus(out)];

// ── The close-up's rays ──

/**
 * The eyepiece as the close-up draws it, a Ramsden: lenses F (nearer the Cross hairs) and H (nearer
 * the eye), each of focal length f, `apart` from each other; `front` is how far beyond F its focal
 * plane lies. In drawing units, not mm.
 */
export const DRAWN_EYEPIECE = (() => {
  const f = 130, apart = 52;
  return Object.freeze({ f, apart, front: f * (f - apart) / (2 * f - apart) });
})();

/**
 * A ray going toward the eye (toward smaller X) from the axis at X = `from` with slope `slope`, bent
 * by the lenses F at XF and H at XH -> its height at any X. In drawing units.
 */
export function rayToEye(from, slope, XF, XH, f = DRAWN_EYEPIECE.f) {
  const yF = slope * (from - XF);
  const between = slope - yF / f;
  const yH = yF + between * (XF - XH);
  const after = between - yH / f;
  return (X) => (X >= XF ? slope * (from - X) : X >= XH ? yF + between * (XF - X) : yH + after * (XH - X));
}

/** The line of sight from the axis at X = `from` to an eye at X = `eyeX`, `height` off the axis -> its height at any X. */
export function lineOfSight(from, height, eyeX, XF, XH) {
  const perSlope = rayToEye(from, 1, XF, XH)(eyeX);
  return rayToEye(from, height / perSlope, XF, XH);
}
