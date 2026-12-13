// Rutherford Scattering Tool: the nature engine behind the Counting Mode (pure, no DOM; safe to
// import from Node). Tested in tests/unit/rutherford/nature.test.js.

import { AVOGADRO, BEAMS, E2_MEV_FM, E_CHARGE_C, ELEMENTS } from './particles.js';
import { COLLIMATORS, FIXED } from './apparatus.js';

const rad = (deg) => (deg * Math.PI) / 180;

/** The analytic point-Coulomb Rutherford cross-section, fm²/sr: (zZe²/4K)² / sin⁴(θ/2). */
export function rutherford(z, Z, K, angle) {
  return (z * Z * E2_MEV_FM / (4 * K)) ** 2 / Math.sin(rad(angle) / 2) ** 4;
}

export function crossSection({ beam, foil, K, angle }) {
  return rutherford(BEAMS[beam].z, ELEMENTS[foil].Z, K, angle);
}

// One internal solid angle for now: the Wide collimator's circular aperture, ±2.5° (ticket 05
// gives each collimator its own and averages the cross-section over it). Never shown.
const SOLID_ANGLE_SR = Math.PI * rad(COLLIMATORS[FIXED.collimator].halfWidth) ** 2;
const FM2_TO_CM2 = 1e-26;

/** Target atoms per cm² of a foil `thickness` µm thick. */
export function atomsPerCm2(foil, thickness) {
  const { density, molarMass } = ELEMENTS[foil];
  return (density * thickness * 1e-4 * AVOGADRO) / molarMass;
}

/** Mean counts for a Setup: (charge ÷ q·e) × atoms/cm² × dσ/dΩ × ΔΩ. charge in µC. */
export function expectedCounts(setup) {
  const particles = (setup.charge * 1e-6) / (BEAMS[setup.beam].q * E_CHARGE_C);
  return particles * atomsPerCm2(setup.foil, setup.thickness) * crossSection(setup) * FM2_TO_CM2 * SOLID_ANGLE_SR;
}

// ── Measurements ──

/** ln Γ(x), x > 0 (Lanczos, g = 7, n = 9: ~15 significant digits). */
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
function logGamma(x) {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const y = x - 1;
  let a = LANCZOS[0];
  const t = y + 7.5;
  for (let i = 1; i < 9; i += 1) a += LANCZOS[i] / (y + i);
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(a);
}

/**
 * A Poisson-distributed count with mean `mean`. Knuth's product of uniforms for small means;
 * Hörmann's transformed rejection (PTRS, Insurance Math. Econom. 12, 39 (1993)) from 10 up, which
 * is exact and takes a few draws however large the mean.
 */
export function poisson(mean, random) {
  if (!(mean > 0)) return 0;
  if (mean < 10) {
    const L = Math.exp(-mean);
    let k = 0;
    for (let p = random(); p > L; p *= random()) k += 1;
    return k;
  }
  const slam = Math.sqrt(mean);
  const loglam = Math.log(mean);
  const b = 0.931 + 2.53 * slam;
  const a = -0.059 + 0.02483 * b;
  const invalpha = 1.1239 + 1.1328 / (b - 3.4);
  const vr = 0.9277 - 3.6224 / (b - 2);
  for (;;) {
    const U = random() - 0.5;
    const V = random();
    const us = 0.5 - Math.abs(U);
    const k = Math.floor((2 * a / us + b) * U + mean + 0.43);
    if (us >= 0.07 && V <= vr) return k;
    if (k < 0 || (us < 0.013 && V > us)) continue;
    if (Math.log(V) + Math.log(invalpha) - Math.log(a / (us * us) + b) <= -mean + k * loglam - logGamma(k + 1)) return k;
  }
}

export const PLAYBACK_S = Object.freeze({ min: 2, max: 15 });
export const FLASHES_PER_S = 25;

/**
 * The animation's length (s) for a Measurement of beam time T (s): an S-curve in log T, 2 s up
 * to 1 min of beam time and 15 s from 3 h. x = clamp(log₁₀(T/60 s) / log₁₀ 180, 0, 1),
 * L = 2 s + 13 s · x²(3 − 2x).
 */
export function playbackLength(T) {
  const x = Math.min(1, Math.max(0, Math.log10(T / 60) / Math.log10(180)));
  return PLAYBACK_S.min + (PLAYBACK_S.max - PLAYBACK_S.min) * x * x * (3 - 2 * x);
}

/**
 * One Measurement of a Setup (charge in µC, current in nA): { counts, beamTime, rateHigh, hits }.
 * counts is Poisson about expectedCounts(setup); beamTime (s) = charge ÷ current; hits are hit
 * times (s into the beam time) in order, one per count, or, when the playback can't show them
 * all, FLASHES_PER_S per second of playback spread the same way. rateHigh is false until the
 * counter has a dead time (ticket 05).
 */
export function generateMeasurement(setup, random) {
  const counts = poisson(expectedCounts(setup), random);
  const beamTime = (setup.charge / setup.current) * 1000;
  const shown = Math.min(counts, Math.round(FLASHES_PER_S * playbackLength(beamTime)));
  const hits = Array.from({ length: shown }, () => random() * beamTime).sort((x, y) => x - y);
  return { counts, beamTime, rateHigh: false, hits };
}
