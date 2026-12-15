// Electron Diffraction Tool: reading and rounding numbers, shared by the Modes, the Log and the
// Conditions (pure, no DOM; safe to import from Node).
//
//   number(v) -> n | NaN         v as a number when readsAsNumber(v) (../../framework/v1/tool.js),
//                                else NaN: '', null, booleans and arrays are refused, not read as 0 or 1
//   inRange(n, lo, hi) -> bool   n is finite and in lo…hi
//   numberIn(v, lo, hi) -> n | null   v as a number if it reads as one and is in lo…hi
//   roundTo(x, places)           x rounded to that many decimals
//   toHalf(x)                    x to the nearest 0.5 (the collector angle's step)
//   fixed1(x) -> text            x to 0.1, without a trailing .0 ("54", "51.5")

import { readsAsNumber } from '../../framework/v1/tool.js';

export const number = (v) => (readsAsNumber(v) ? Number(v) : NaN);
export const inRange = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
export const numberIn = (v, lo, hi) => { const n = number(v); return inRange(n, lo, hi) ? n : null; };
export const roundTo = (x, places) => Math.round(x * 10 ** places) / 10 ** places;
export const toHalf = (x) => Math.round(x * 2) / 2;
export const fixed1 = (x) => String(roundTo(x, 1));
