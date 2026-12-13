// Rutherford Scattering Tool: the Trajectories Mode's beams and target nuclei, an interim stand-in
// (pure, no DOM; safe to import from Node) until ticket 04 adds p, ¹²C, ¹⁶O and Ag, Cu, Al, C to
// particles.js. Each entry here is particles.js's own when it has one, so once ticket 04 lands
// with these ids this file passes its entries straight through; then delete it and import BEAMS
// and ELEMENTS from particles.js instead (the Counting Mode can't take these entries yet: it
// lists every BEAMS entry and has K ranges for α only).
//
//   TRAJECTORY_BEAMS[id]    { name, z, A }   p, alpha, C12, O16, in the spec's picker order
//   TRAJECTORY_TARGETS[id]  { name, Z, A }   Au, Ag, Cu, Al, C (A of the dominant isotope; C is ¹²C)
//
// Only what the classical model needs: charges and mass numbers (exact), and the names.

import { BEAMS, ELEMENTS } from './particles.js';

export const TRAJECTORY_BEAMS = Object.freeze({
  p: BEAMS.p ?? Object.freeze({ name: 'p⁺', z: 1, A: 1 }),
  alpha: BEAMS.alpha,
  C12: BEAMS.C12 ?? Object.freeze({ name: '¹²C⁶⁺', z: 6, A: 12 }),
  O16: BEAMS.O16 ?? Object.freeze({ name: '¹⁶O⁸⁺', z: 8, A: 16 }),
});

export const TRAJECTORY_TARGETS = Object.freeze({
  Au: ELEMENTS.Au,
  Ag: ELEMENTS.Ag ?? Object.freeze({ name: 'Silver', Z: 47, A: 107 }),
  Cu: ELEMENTS.Cu ?? Object.freeze({ name: 'Copper', Z: 29, A: 63 }),
  Al: ELEMENTS.Al ?? Object.freeze({ name: 'Aluminum', Z: 13, A: 27 }),
  C: ELEMENTS.C ?? Object.freeze({ name: 'Carbon', Z: 6, A: 12 }),
});
