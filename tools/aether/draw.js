// Aether Tool: small helpers the Displays and Modes share. The canvas plumbing (prepCanvas,
// label, fontOf, lineHeightOf, redrawOnResize, canvasSnapshot) is framework v1's canvas.js.
//
//   textOf(colors) -> { colors, font, lineH }               the plot font and its line height
//       together, as plotFrame, legend, drawFizeauSchematic and drawMMSlab take them
//   readsAsNumber(v) -> boolean                             v is a number or numeric text (not null or
//       ''), as a Setup or saved value must be to be taken
//   clamp(v, lo, hi); tidy(v) rounds off float dust (12 significant digits); wrap(x, period)
//       -> x brought into [0, period) (an angle in degrees, a mark index)

import { fontOf, lineHeightOf } from '../../framework/v1/canvas.js';

export const textOf = (colors) => ({ colors, font: fontOf(colors), lineH: lineHeightOf(colors) });

export const readsAsNumber = (v) => v !== null && v !== '' && Number.isFinite(Number(v));

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const tidy = (v) => Number(v.toPrecision(12));
export const wrap = (x, period) => ((x % period) + period) % period;
