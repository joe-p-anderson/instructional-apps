// Spectrometer Tool, engine: focusing the telescope by auto-collimation (pure). Import it from
// ./engine.js.
//
// `delta` is how far, in mm, the Cross hairs stand outside the objective's focal plane; + is toward
// the eye. `gap` is how much farther from the eye than the Cross hairs an image lies; − is nearer.
// `out` is the eyepiece's, as in ./eyepiece.js. `eye` is how far the eye has moved sideways, mm.
//
//   reflectionGap(delta) -> gap of the Reflection: 0 in focus, otherwise about 2 × delta
//   seenImage(out, gap) -> { misfocus, blur, sharp }   what an eye focusing on the Cross hairs as
//       well as it can makes of an image beside them; the same units as crossHairs(out). While the
//       Cross hairs look sharp, it is sharp exactly when imageFocus(gap) says so
//   parallaxSlide(eye, gap) -> how far the image slides against the Cross hairs, mm at the Cross
//       hairs, + the way the eye moves
//   drawnSlide(eye, gap) -> the same as the eyepiece view draws it, PARALLAX_TIMES too large
//   imageFocus(gap) -> one of FOCUS, in words, judged by sharpness and then parallax
//   telescopeFocus(delta) -> the same for the Reflection (State's telescopeFocus)
//   telescopeVerdict({ out, delta, card }) -> { ok, text }   Check's answer: never a position or a
//       direction. card: whether the card blocks the light to the prism face
//   HAIRS_BLURRED   the answer of every Check that judges an image, while the Cross hairs are blurred
//
// The direction of the slide is worked out from the optics. The manual's page 11 says otherwise, so
// the page states no rule until it is checked on the real telescope (spec, "Engine: focus").

import { DIM } from './dimensions.js';
import { blurAt, crossHairs, FOCUS, SHARP_WITHIN } from './eyepiece.js';

/** Shows no parallax: this near to the Cross hairs, mm (settled in the mockup, ticket 01). */
export const STILL_WITHIN = 0.12;

/** The light goes out through the objective, back from the prism face, and in again (thin lens). */
export function reflectionGap(delta, face = DIM.objectiveToFace, f = DIM.objectiveF) {
  return delta + delta / (1 + 2 * delta * (f - face) / (f * f));
}

// What the eye leaves of the eyepiece's error adds to the gap, so an image on the Cross hairs looks
// just as they do. But the part of it within SHARP_WITHIN, which leaves them looking sharp, fades out as
// the gap nears that limit: alone it never takes an image across. Otherwise an eyepiece that counts as
// set could make the Reflection look sharp where State and Check call it blurred, or the reverse.
export function seenImage(out, gap) {
  const left = out + crossHairs(out).effort;
  const within = Math.max(-SHARP_WITHIN, Math.min(SHARP_WITHIN, left));
  return blurAt(Math.abs(gap + (left - within) + within * Math.max(0, 1 - Math.abs(gap) / SHARP_WITHIN)));
}

// The eyepiece is a magnifier, so it turns nothing over. The half: the eye's pupil and the light
// leaving the telescope are about equally wide, so what still enters is centred halfway.
export const parallaxSlide = (eye, gap) => (eye / 2) * gap / DIM.eyepieceF;

export const PARALLAX_TIMES = 40;
const MOST_DRAWN = 4.5; // mm at the Cross hairs, so that the image stays in the field
export const drawnSlide = (eye, gap) => MOST_DRAWN * Math.tanh(PARALLAX_TIMES * parallaxSlide(eye, gap) / MOST_DRAWN);

export function imageFocus(gap) {
  const size = Math.abs(gap);
  return size > SHARP_WITHIN ? FOCUS.blurred : size > STILL_WITHIN ? FOCUS.parallax : FOCUS.inFocus;
}
export const telescopeFocus = (delta) => imageFocus(reflectionGap(delta));

const VERDICTS = {
  [FOCUS.blurred]: { ok: false, text: 'The reflection is blurred.' },
  [FOCUS.parallax]: { ok: false, text: 'The reflection is sharp, but it still slides when you move your eye.' },
  [FOCUS.inFocus]: { ok: true, text: 'The reflection is sharp and doesn’t slide. The telescope is set for parallel light.' },
};
export const HAIRS_BLURRED = Object.freeze({ ok: false,
  text: 'The cross hairs are blurred, so there is nothing sharp to judge against. Set the eyepiece first.' });
export function telescopeVerdict({ out, delta, card }) {
  if (!crossHairs(out).sharp) return HAIRS_BLURRED;
  if (card) return { ok: false, text: 'The card is blocking the reflection.' };
  return VERDICTS[telescopeFocus(delta)];
}
