// Rutherford Scattering Tool: the Counting Mode's apparatus, what the student can set (pure, no
// DOM; safe to import from Node). The values each Setup key may take, the readers that check
// them (read*(v) -> value | null, for mount, restore and share links), and the names the page
// shows. The physics of a Setup is the nature engine's (nature.js).
//
//   MACHINES[id]       { name, csv, kStep, kDecimals }     'tandem' (RBS tandem), 'cyclotron'
//   K_RANGE[machine][beam] -> [lo, hi] MeV                  the spec's table, every machine × beam
//   K_START[machine][beam] -> MeV                           K's starting (and reset) value
//   LADDER             [{ foil, thickness }]                the target ladder's slots, in order;
//                                                           thickness in µm (see below)
//   slotKey({ foil, thickness }) -> 'Au 0.05'               one slot's id; readSlot(v) -> slot | null
//   foilName({ foil, thickness }) -> 'Au 0.05 µm'           the slot's label (element and µm only)
//   ANGLE              { min: 10, max: 170, step: 0.5 }     the arm, degrees (lab)
//   CHARGES            preset charges, µC: 1 nC … 10 µC
//   FIXED              { collimator, current }              not Controls yet (ticket 05): every
//                                                           Measurement is taken with these
//   COLLIMATORS[id]    { name, halfWidth }                  in-plane half-width, degrees
//   DEFAULTS           the Counting Mode's starting Setup
//   readMachine, readBeam, readK(v, machine, beam), readAngle, readCharge, readSlot
//
// Ticket 05 adds the collimator and beam current Controls.
// Tested through the Counting Mode's e2e spec, nature.test.js and stopping.test.js.

import { BEAMS } from './particles.js';

export const MACHINES = Object.freeze({
  tandem: Object.freeze({ name: 'RBS tandem', csv: 'tandem', kStep: 0.05, kDecimals: 2 }),
  cyclotron: Object.freeze({ name: 'Cyclotron', csv: 'cyclotron', kStep: 1, kDecimals: 0 }),
});

export const K_RANGE = Object.freeze({
  tandem: Object.freeze({ p: Object.freeze([0.5, 3]), alpha: Object.freeze([1, 6]), C12: Object.freeze([2, 12]), O16: Object.freeze([2, 15]) }),
  cyclotron: Object.freeze({ p: Object.freeze([10, 60]), alpha: Object.freeze([10, 100]), C12: Object.freeze([50, 300]), O16: Object.freeze([60, 400]) }),
});

export const K_START = Object.freeze({
  tandem: Object.freeze({ p: 2, alpha: 5, C12: 8, O16: 10 }),
  cyclotron: Object.freeze({ p: 30, alpha: 30, C12: 150, O16: 200 }),
});

// The slots' thicknesses keep the mean energy shift (ΔE/2, stopping.js) under 2 % of K for p and
// α across their ranges on both machines. The worst case is α at 1 MeV, the bottom of the
// tandem's range, near the peak of the α stopping power; there ASTAR allows at most
// 0.04 MeV / (S·ρ): Au 0.053, Ag 0.061, Cu 0.063, Al 0.12, C 0.11 µm. Recorded in the spec.
// ¹²C and ¹⁶O at the bottom of the tandem's range may shift more (up to ~5 %): real, and allowed.
const slot = (foil, thickness) => Object.freeze({ foil, thickness });
export const LADDER = Object.freeze([
  slot('Au', 0.01), slot('Au', 0.02), slot('Au', 0.05),
  slot('Ag', 0.02), slot('Ag', 0.05),
  slot('Cu', 0.02), slot('Cu', 0.05),
  slot('Al', 0.05), slot('Al', 0.1),
  slot('C', 0.05), slot('C', 0.1),
]);

export const slotKey = ({ foil, thickness }) => `${foil} ${thickness.toFixed(2)}`;
export const foilName = (slot) => `${slotKey(slot)} µm`;

export const ANGLE = Object.freeze({ min: 10, max: 170, step: 0.5 });

export const CHARGES = Object.freeze([0.001, 0.01, 0.1, 1, 10]);

export const COLLIMATORS = Object.freeze({
  wide: Object.freeze({ name: 'Wide', halfWidth: 2.5 }),
});

export const FIXED = Object.freeze({ collimator: 'wide', current: 1 }); // current in nA

export const DEFAULTS = Object.freeze({ machine: 'tandem', beam: 'alpha', K: K_START.tandem.alpha, foil: 'Au', thickness: 0.05, angle: 45, charge: 0.1 });

const own = (table, v) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : null);

export const readMachine = (v) => own(MACHINES, v);
export const readBeam = (v) => own(BEAMS, v);

/** K (MeV) if it is in the machine's range for the beam, on its step; otherwise null. */
export function readK(v, machine, beam) {
  const n = Number(v);
  const range = K_RANGE[machine]?.[beam];
  if (v === null || v === '' || !Number.isFinite(n) || !range) return null;
  if (n < range[0] - 1e-9 || n > range[1] + 1e-9) return null;
  const step = MACHINES[machine].kStep;
  return Number((Math.round(n / step) * step).toFixed(MACHINES[machine].kDecimals));
}

/** The arm angle (degrees) if it is in 10–170°, rounded to the 0.5° step; otherwise null. */
export function readAngle(v) {
  const n = Number(v);
  if (v === null || v === '' || !Number.isFinite(n) || n < ANGLE.min || n > ANGLE.max) return null;
  return Math.round(n / ANGLE.step) * ANGLE.step;
}

export const readCharge = (v) => (CHARGES.includes(Number(v)) ? Number(v) : null);

/** The ladder slot for { foil, thickness } or a slot key ('Au 0.05'); otherwise null. */
export function readSlot(v) {
  const key = typeof v === 'string' ? v : v && Number.isFinite(Number(v.thickness)) ? slotKey({ foil: v.foil, thickness: Number(v.thickness) }) : null;
  return LADDER.find((s) => slotKey(s) === key) ?? null;
}
