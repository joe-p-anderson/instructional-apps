// Gaussian Statistics Tool: small helpers the Modes (and their Displays) share. No DOM.
//
//   grouped(n)                      a whole number with thin-space (U+2009) thousands: 10000 -> '10 000'
//   isSeed(v), isCount(v)           restore() checks: a sampling seed (0 … SEED_MAX), a count (≥ 0)
//   redrawing(ctl, update, methods) a Control whose lock/unlock/hide/show (or just `methods`) also
//                                   call update(), for a Control the Displays act on as well

import { SEED_MAX } from './engine.js';

export const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
export const isCount = (v) => Number.isInteger(v) && v >= 0;

export function redrawing(ctl, update, methods = ['lock', 'unlock', 'hide', 'show']) {
  return { ...ctl, ...Object.fromEntries(methods.map((m) => [m, () => { ctl[m](); update(); }])) };
}
