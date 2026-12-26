// Spectrometer Tool, engine: squaring the telescope and the prism to the table's axis (pure). Import
// it from ./engine.js.
//
// Tilts are in arcminutes, and small. `tilts` is { telescope, faces: [p1, p2, p3] }: the telescope's
// is + when it looks up at the prism, a face's is + when its perpendicular points up toward the
// telescope, and the three faces' always add to zero. `face` is 1, 2 or 3. An offset is where the
// Reflection lies against the Cross hairs, + above.
//
//   TELESCOPE_HINGE   'front' (its screw P toward the eyepiece) or 'eyepiece' (P toward the front).
//       Assumed, to be checked at the bench. Change it here only: which way P moves the Reflection,
//       the drawing and the page's words all follow
//   SCREWS   { perTurn, step, most }   arcminutes a turn (assumed), and the sliders' finest and
//       farthest setting, in turns
//   turnScrew(tilts, screw, face, turns, hinge) -> { tilts, turns }   raises 'telescope' screw P, or
//       the 'table' screw O under that face, by so many turns; it stops at its end, and turns says
//       how far it went
//   turnsBetween(from, to, screw, face, hinge) -> turns   the turns that led from one to the other
//   reflectionOffset(tilts, face) -> arcminutes; gapAtHairs(offset) -> mm at the Cross hairs
//   reflectionPlace(tilts, face) -> one of PLACE, in words (State's `reflection`)
//   isSquare(tilts) -> whether the telescope's own tilt and all three offsets are within SQUARE_WITHIN
//   squaringVerdict({ out, delta, tilts, face, arrivals, turned }) -> { ok, text }   Check's answer:
//       never a size or a direction. out and delta as in ./telescope.js; arrivals counts the faces
//       come to since the start, and turned says which screws have moved: { telescope, table }
//   correctAt(tilts, face, share) -> tilts with the Reflection brought onto the Cross hairs at that
//       face, `share` of it at the telescope and the rest at the table
//   angleError(apart, a, b) -> arcminutes added to the angle between two faces whose perpendiculars
//       are `apart` degrees from each other, by tilts a and b
//   tiltsFrom(saved, fallback) -> tilts   from State's names (telescopeTilt, tableTilt1 to 3); what is
//       missing or unreadable comes from the fallback, and the faces are made to add to zero
//   tiltsState(tilts) -> those names
//   squaringAssumed(hinge) -> the page's note on what is assumed here

import { readsAsNumber } from '../../framework/v1/tool.js';
import { DIM } from './dimensions.js';
import { crossHairs, FOCUS } from './eyepiece.js';
import { HAIRS_BLURRED, telescopeFocus } from './telescope.js';

export const TELESCOPE_HINGE = 'front';
export const SCREWS = Object.freeze({ perTurn: 20, step: 0.01, most: 3 }); // a 0.5 mm thread about 90 mm from the hinge
export const SQUARE_WITHIN = 2; // arcminutes (ticket 04)
export const FIELD_RADIUS = 6; // mm at the Cross hairs, the field as the eyepiece view draws it
export const FACES = Object.freeze([1, 2, 3]);
const MOST = { telescope: 50, table: 60 }; // arcminutes either way, where the screws stop

const ARCMIN = Math.PI / 180 / 60;
const tidy = (v, places = 2) => Number(v.toFixed(places)) + 0; // + 0: no −0
const pRaises = (hinge) => (hinge === 'front' ? -1 : 1); // lifting the eyepiece end makes the telescope look down

/** One face's tilt changed by x. The table turns about its middle, so the other two change by −x/2. */
const leanTable = (faces, face, x) => faces.map((p, i) => p + (i === face - 1 ? x : -x / 2));

export function turnScrew(tilts, screw, face, turns, hinge = TELESCOPE_HINGE) {
  const atTelescope = screw === 'telescope', way = atTelescope ? pRaises(hinge) : 1;
  const from = atTelescope ? tilts.telescope : tilts.faces[face - 1];
  const end = Math.max(MOST[screw], Math.abs(from)); // other screws can carry a face past its own screw's end
  const x = Math.max(-end, Math.min(end, from + way * turns * SCREWS.perTurn)) - from;
  return {
    tilts: atTelescope ? { telescope: tidy(from + x), faces: [...tilts.faces] }
      : { telescope: tilts.telescope, faces: evened(leanTable(tilts.faces, face, x)) },
    turns: tidy(way * x / SCREWS.perTurn),
  };
}
export function turnsBetween(from, to, screw, face, hinge = TELESCOPE_HINGE) {
  return tidy(screw === 'telescope' ? pRaises(hinge) * (to.telescope - from.telescope) / SCREWS.perTurn
    : (to.faces[face - 1] - from.faces[face - 1]) / SCREWS.perTurn);
}

// A tilted mirror turns light by twice its tilt. The telescope turns its picture over and the
// eyepiece doesn't, so light sent back upward does land above.
export const reflectionOffset = (tilts, face) => 2 * (tilts.telescope + tilts.faces[face - 1]);
export const gapAtHairs = (offset) => offset * ARCMIN * DIM.objectiveF;

export const PLACE = Object.freeze({ on: 'on the cross hairs', above: 'above the cross hairs', below: 'below the cross hairs', out: 'out of view' });
export function reflectionPlace(tilts, face) {
  const offset = reflectionOffset(tilts, face);
  if (Math.abs(gapAtHairs(offset)) >= FIELD_RADIUS) return PLACE.out;
  return Math.abs(offset) <= SQUARE_WITHIN ? PLACE.on : offset > 0 ? PLACE.above : PLACE.below;
}

export const isSquare = (tilts) => Math.abs(tilts.telescope) <= SQUARE_WITHIN
  && FACES.every((face) => Math.abs(reflectionOffset(tilts, face)) <= SQUARE_WITHIN);

export function correctAt(tilts, face, share) {
  const off = reflectionOffset(tilts, face) / 2;
  return { telescope: tilts.telescope - share * off, faces: leanTable(tilts.faces, face, -(1 - share) * off) };
}

const ARRIVALS_BEFORE_HELP = 4;
export function squaringVerdict({ out, delta, tilts, face, arrivals, turned }) {
  if (!crossHairs(out).sharp) return HAIRS_BLURRED;
  if (telescopeFocus(delta) === FOCUS.blurred) {
    return { ok: false, text: 'The reflection is blurred, so where it lies is hard to judge. Focus the telescope first.' };
  }
  if (isSquare(tilts)) return { ok: true, text: 'Square. The reflection stays on the cross hairs at all three faces.' };
  const text = [reflectionPlace(tilts, face) === PLACE.on
    ? `Face ${face} matches. That doesn’t prove the instrument is square: see what the other faces do.`
    : `At face ${face} the reflection isn’t on the cross hairs.`];
  if (arrivals >= ARRIVALS_BEFORE_HELP && turned.table !== turned.telescope) {
    text.push(`So far you have turned only the ${turned.table ? 'table screws' : 'telescope screw'}.`);
  }
  return { ok: false, text: text.join(' ') };
}

export function angleError(apart, a, b) {
  const A = apart * Math.PI / 180, x = a * ARCMIN, y = b * ARCMIN;
  return (Math.acos(Math.cos(x) * Math.cos(y) * Math.cos(A) + Math.sin(x) * Math.sin(y)) - A) / ARCMIN;
}

export const tiltsState = ({ telescope, faces }) => ({ telescopeTilt: telescope, tableTilt1: faces[0], tableTilt2: faces[1], tableTilt3: faces[2] });
export function tiltsFrom(saved, fallback) {
  const read = (v, most) => (readsAsNumber(v) ? tidy(Math.max(-most, Math.min(most, Number(v)))) : null);
  const telescope = read(saved.telescopeTilt, MOST.telescope) ?? fallback.telescope;
  const given = FACES.map((face) => read(saved[`tableTilt${face}`], 2 * MOST.table));
  const missing = given.filter((p) => p === null).length;
  if (missing === FACES.length) return { telescope, faces: [...fallback.faces] };
  // What is left over from zero goes to the faces not given, or to all three.
  const left = -given.reduce((a, p) => a + (p ?? 0), 0);
  const faces = given.map((p) => (p === null ? left / missing : missing ? p : p + left / FACES.length));
  return { telescope, faces: evened(faces) };
}
/** The faces rounded, the third taking up what rounding leaves. */
export function evened([p1, p2], places = 2) {
  const a = tidy(p1, places), b = tidy(p2, places);
  return [a, b, tidy(-a - b)];
}

export function squaringAssumed(hinge = TELESCOPE_HINGE) {
  const where = hinge === 'front' ? 'at the front, with P toward the eyepiece' : 'near the eyepiece, with P toward the front';
  return `Also assumed: ${SCREWS.perTurn}′ of tilt for each turn of a screw, and that the telescope is hinged ${where}, so raising P ${pRaises(hinge) < 0 ? 'lowers' : 'raises'} the reflection.`;
}
