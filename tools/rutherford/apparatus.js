// Rutherford Scattering Tool: the Counting Mode's apparatus, what the student can set (pure, no
// DOM; safe to import from Node). The values each Setup key may take, the readers that check
// them (read*(v) -> value | null, for mount, restore and share links), and the names the page
// shows. The physics of a Setup is the nature engine's (nature.js).
//
//   MACHINES[id]       { name, csv, kStep, kDecimals }     'tandem' (RBS tandem) only, for now
//   K_RANGE[machine][beam] -> [lo, hi] MeV                  the spec's table (α on the tandem: 1–6)
//   LADDER             [{ foil, thickness }]                the target ladder's slots, in order;
//                                                           thickness in µm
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
// Ticket 03 is the tracer bullet: one machine, one beam, one foil slot. Ticket 04 adds the rest
// of the spec's machines, beams and ladder; ticket 05 the collimator and beam current Controls.
// Tested through the Counting Mode's e2e spec and nature.test.js.

import { BEAMS } from './particles.js';

export const MACHINES = Object.freeze({
  tandem: Object.freeze({ name: 'RBS tandem', csv: 'tandem', kStep: 0.05, kDecimals: 2 }),
});

export const K_RANGE = Object.freeze({
  tandem: Object.freeze({ alpha: Object.freeze([1, 6]) }),
});

// Au: tens of nm, so the mean energy loss stays near 2 % of K at the bottom of the tandem's α
// range (provisional: ticket 04 pins every slot from the ASTAR stopping powers).
export const LADDER = Object.freeze([
  Object.freeze({ foil: 'Au', thickness: 0.05 }),
]);

export const slotKey = ({ foil, thickness }) => `${foil} ${thickness.toFixed(2)}`;
export const foilName = (slot) => `${slotKey(slot)} µm`;

export const ANGLE = Object.freeze({ min: 10, max: 170, step: 0.5 });

export const CHARGES = Object.freeze([0.001, 0.01, 0.1, 1, 10]);

export const COLLIMATORS = Object.freeze({
  wide: Object.freeze({ name: 'Wide', halfWidth: 2.5 }),
});

export const FIXED = Object.freeze({ collimator: 'wide', current: 1 }); // current in nA

export const DEFAULTS = Object.freeze({ machine: 'tandem', beam: 'alpha', K: 5, foil: 'Au', thickness: 0.05, angle: 45, charge: 0.1 });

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
