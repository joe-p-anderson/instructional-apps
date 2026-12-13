// Rutherford Scattering Tool: the beam's energy loss in the foil, for the nature engine (pure, no
// DOM; safe to import from Node). The cross-section is evaluated at the beam's mean energy in the
// foil, K − ΔE/2. Tested in tests/unit/rutherford/stopping.test.js.
//
//   stoppingPower(beam, foil, K) -> MeV cm²/g     total (electronic + nuclear) mass stopping power
//                                                  of a beam id at lab kinetic energy K (MeV)
//   energyLoss({ beam, foil, thickness, K }) -> ΔE (MeV) through the whole foil, thickness in µm
//   meanEnergy({ beam, foil, thickness, K }) -> K − ΔE/2 (MeV)
//
// Data:
// - p and α: NIST PSTAR and ASTAR total stopping powers (M. J. Berger, J. S. Coursey, M. A.
//   Zucker and J. Chang, ESTAR, PSTAR, and ASTAR: Computer Programs for Calculating Stopping-Power
//   and Range Tables for Electrons, Protons, and Helium Ions, version 2.0.1, NIST,
//   https://physics.nist.gov/Star, retrieved 2026-12-13), for Au, Ag, Cu, Al and "Carbon,
//   Amorphous (density 2.0 g/cm³)", at the energies in P_MEV and A_MEV. Interpolated log-log;
//   outside the table, the end segment is extended.
// - ¹²C and ¹⁶O: effective-charge scaling from ASTAR at the same speed (the same MeV per nucleon):
//   S_ion(K) = S_α(K · 4/A) · (q_ion/q_α)², with the mean charge of an ion of speed v
//   q/z = 1 − exp(−v / (v₀ z^⅔)), v₀ = c/137 (N. Bohr, Phys. Rev. 59, 270 (1941); L. C.
//   Northcliffe, Annu. Rev. Nucl. Sci. 13, 67 (1963)). Good to roughly 10–20 %, plenty for a
//   shift of a few per cent in K.
//
// ΔE: a midpoint step, ΔE = S(K − S(K)·ρt/2) · ρt, accurate for the thin foils of the ladder.

import { BEAMS, ELEMENTS } from './particles.js';

const P_MEV = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40, 60, 80, 100];
const PSTAR = {
  Au: [105.6, 84.15, 71.18, 62.97, 52.43, 45.62, 36.94, 31.48, 27.66, 24.8, 20.75, 17.99, 13.75, 11.29, 8.499, 6.926, 5.187, 4.234, 3.628],
  Ag: [169.6, 133.9, 111.8, 96.06, 75.98, 64.09, 50.41, 42.24, 36.68, 32.58, 26.87, 23.05, 17.32, 14.07, 10.45, 8.447, 6.264, 5.083, 4.337],
  Cu: [199.4, 166, 137.9, 118.4, 94.5, 79.92, 61.99, 51.36, 44.18, 38.97, 31.81, 27.09, 20.1, 16.2, 11.91, 9.577, 7.055, 5.702, 4.852],
  Al: [344.4, 255, 204.3, 172, 132.8, 109.5, 82.5, 67.07, 56.95, 49.73, 40.04, 33.76, 24.66, 19.69, 14.31, 11.42, 8.334, 6.698, 5.678],
  C: [526.5, 354.9, 273.9, 226.3, 171.2, 139.5, 103.6, 83.3, 70.14, 60.84, 48.47, 40.57, 29.26, 23.18, 16.69, 13.24, 9.595, 7.678, 6.488],
};
const A_MEV = [0.25, 0.4, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40, 60, 80, 100];
const ASTAR = {
  Au: [269.9, 330.1, 355.7, 386.5, 389.5, 376.3, 347.3, 293.4, 258.7, 233.6, 214.2, 185.6, 165.1, 131.9, 111.4, 86.77, 72.11, 55.01, 45.13, 38.6],
  Ag: [451.6, 538.5, 575.4, 619.9, 623, 579.5, 524, 435.4, 376.3, 333.9, 302.3, 256.7, 225.3, 176.1, 146.8, 112.3, 92.14, 69.13, 56.09, 47.6],
  Cu: [509.2, 609.8, 651.5, 700.5, 706.3, 673.6, 628.3, 548.5, 483.8, 431.3, 388.3, 326, 282.5, 216, 177.4, 133.2, 108.2, 80.13, 64.54, 54.5],
  Al: [1200, 1284, 1300, 1281, 1226, 1100, 985.9, 821.7, 699.1, 605.3, 536.1, 440.1, 376.2, 280.9, 227.2, 167.6, 134.5, 98.17, 78.35, 65.73],
  C: [1704, 1867, 1904, 1883, 1797, 1573, 1373, 1086, 898.9, 772.6, 680.9, 554.8, 471.5, 348, 278.9, 202.9, 161.3, 116.4, 92.18, 76.93],
};

const FINE_STRUCTURE_INV = 137.035999;

/** Log-log interpolation in a table (xs ascending), extending the end segments. */
function logLog(xs, ys, x) {
  let i = 1;
  while (i < xs.length - 1 && x > xs[i]) i += 1;
  const t = Math.log(x / xs[i - 1]) / Math.log(xs[i] / xs[i - 1]);
  return Math.exp(Math.log(ys[i - 1]) + t * Math.log(ys[i] / ys[i - 1]));
}

/** An ion's mean charge state over z at speed β (Bohr–Northcliffe). */
function chargeFraction(z, beta) {
  return 1 - Math.exp(-(beta * FINE_STRUCTURE_INV) / Math.cbrt(z * z));
}

export function stoppingPower(beam, foil, K) {
  if (beam === 'p') return logLog(P_MEV, PSTAR[foil], K);
  if (beam === 'alpha') return logLog(A_MEV, ASTAR[foil], K);
  const ion = BEAMS[beam]; const alpha = BEAMS.alpha;
  const gamma = 1 + K / ion.mass;
  const beta = Math.sqrt(1 - 1 / (gamma * gamma));
  const Kalpha = (gamma - 1) * alpha.mass; // the α energy at the same speed
  const ratio = (ion.z * chargeFraction(ion.z, beta)) / (alpha.z * chargeFraction(alpha.z, beta));
  return logLog(A_MEV, ASTAR[foil], Kalpha) * ratio * ratio;
}

export function energyLoss({ beam, foil, thickness, K }) {
  const rhoT = ELEMENTS[foil].density * thickness * 1e-4; // g/cm²
  const first = stoppingPower(beam, foil, K) * rhoT;
  return stoppingPower(beam, foil, Math.max(K - first / 2, 1e-3)) * rhoT;
}

export const meanEnergy = (setup) => setup.K - energyLoss(setup) / 2;
