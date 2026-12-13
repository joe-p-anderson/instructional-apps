// Rutherford Scattering Tool: the nature engine behind the Counting Mode (pure, no DOM; safe to
// import from Node). Tested in tests/unit/rutherford/nature.test.js and partial-waves.test.js.
//
//   rutherford(z, Z, K, angle) -> fm²/sr     the analytic fixed-target formula, for reference
//   cmCrossSection({ beam, foil, kin }, θcm) -> fm²/sr
//       The CM cross-section for the beam to scatter to θcm (the target recoils to 180° − θcm):
//       |f(θcm)|², f the point-Coulomb amplitude plus a partial-wave sum with a smooth
//       strong-absorption cutoff at the touching radius (see "The elastic amplitude" below); for
//       identical nuclei (¹²C on C) symmetrised, counting both. Relativistic k and η: kin is
//       kinematics.js's for the beam at its energy. Well below the barrier it is
//       (η/2k)²/sin⁴(θcm/2), η = zZe²/ħv.
//   coulombPhaseShift(ℓ, η) -> rad     σ_ℓ = arg Γ(ℓ + 1 + iη), not reduced mod 2π
//   ABSORPTION_DIFFUSENESS_FM          δ, the absorption edge's width in closest approach, fm
//   detectedParticles({ beam, foil, K, angle }) -> [{ particle, thetaCM, energy, sigma }]
//       Every elastic particle that reaches a detector at lab angle `angle` (degrees) for a beam
//       of lab energy K (MeV): particle 'beam' (one CM angle for a lighter beam, two branches for
//       a heavier one below its maximum lab angle, none past it) or 'recoil' (the target nucleus,
//       forward of 90° only). energy: its lab kinetic energy, MeV; sigma: its lab cross-section,
//       fm²/sr (the CM cross-section × dΩcm/dΩlab). A particle slower than the detector's
//       threshold, DETECTOR_MIN_MEV_PER_U, is not counted.
//       Identical nuclei (¹²C on C): only 'beam', whose symmetrised cross-section counts both.
//   crossSection({ beam, foil, K, angle }) -> fm²/sr     the detected particles' sum (the point value)
//   solidAngle(collimator) -> sr                         the aperture's, internal, never shown
//   windowCrossSection({ beam, foil, K, angle, collimator }) -> fm²/sr
//       crossSection averaged over the collimator's circular aperture about the arm angle.
//   atomsPerCm2(foil, thickness) -> /cm²                 thickness in µm
//   expectedCounts(setup) -> mean true counts for a Setup: the window-averaged cross-section at
//       the beam's mean energy in the foil (stopping.js meanEnergy) × the aperture's solid angle.
//   DEAD_TIME_S, RATE_HIGH_HZ, recordedCounts(counts, beamTime): the counter (below).
//   poisson(mean, random), playbackLength(T), generateMeasurement(setup, random): below.
//
// The detector's threshold: an ion slower than 10 keV per nucleon (Au recoils from tandem alphas
// carry ~1 keV/u) stops in the silicon detector's entrance window or gives too small a pulse,
// so it isn't counted. Without it every foil's own slow recoils would swamp the forward angles;
// every beam particle the Tool can send, and the recoils of the light foils, clear it.

import { AVOGADRO, BEAMS, E2_MEV_FM, E_CHARGE_C, ELEMENTS, HBAR_C_MEV_FM, touchingRadius } from './particles.js';
import { COLLIMATORS } from './apparatus.js';
import { kinematics } from './kinematics.js';
import { meanEnergy } from './stopping.js';

const rad = (deg) => (deg * Math.PI) / 180;

export const DETECTOR_MIN_MEV_PER_U = 0.01;

/** The analytic point-Coulomb Rutherford cross-section, fm²/sr: (zZe²/4K)² / sin⁴(θ/2). */
export function rutherford(z, Z, K, angle) {
  return (z * Z * E2_MEV_FM / (4 * K)) ** 2 / Math.sin(rad(angle) / 2) ** 4;
}

// ── The Coulomb phase shifts ──
// σ_ℓ = arg Γ(ℓ + 1 + iη). σ₀ comes from the complex log-gamma: shift z = 1 + iη up by N so that
// |z + N| > 20, take Stirling's series there (its error below 1e-15 at that size), and come back
// down with ln Γ(z) = ln Γ(z + N) − Σ ln(z + n). Higher ℓ by the recurrence σ_ℓ = σ_ℓ₋₁ + atan(η/ℓ).

/** Im ln Γ(x + iy) for x > 0: arg Γ, continuous in y (not reduced mod 2π). */
function argGamma(x, y) {
  let shift = 0;
  while (Math.hypot(x + shift, y) < 20) shift += 1;
  let im = 0;
  for (let n = 0; n < shift; n += 1) im -= Math.atan2(y, x + n);
  const zx = x + shift;
  const r2 = zx * zx + y * y;
  const lnAbs = 0.5 * Math.log(r2);
  const arg = Math.atan2(y, zx);
  // Im[(z − ½) ln z − z] with ln z = lnAbs + i arg
  im += (zx - 0.5) * arg + y * lnAbs - y;
  // Stirling's series Σ B₂ₖ / (2k(2k − 1) z^(2k−1)): Im of 1/z^m = −sin(m·arg)/|z|^m
  const B = [1 / 12, -1 / 360, 1 / 1260, -1 / 1680, 1 / 1188, -691 / 360360];
  const absZ = Math.sqrt(r2);
  B.forEach((c, k) => { const m = 2 * k + 1; im -= (c * Math.sin(m * arg)) / absZ ** m; });
  return im;
}

/** The Coulomb phase shift σ_ℓ = arg Γ(ℓ + 1 + iη), radians (not reduced mod 2π). */
export function coulombPhaseShift(l, eta) {
  let sigma = argGamma(1, eta);
  for (let n = 1; n <= l; n += 1) sigma += Math.atan(eta / n);
  return sigma;
}

// ── The elastic amplitude ──
// f(θ) = f_C(θ) + f_N(θ). The point-Coulomb amplitude is analytic (its partial-wave sum doesn't
// converge):
//   f_C(θ) = −η / (2k sin²(θ/2)) · exp(−iη ln sin²(θ/2) + 2iσ₀),
// and the nuclear part is a partial-wave sum over the waves the nucleus absorbs:
//   f_N(θ) = Σ (2ℓ + 1) e^{2iσ_ℓ} (S_ℓ − 1) P_ℓ(cos θ) / (2ik).
// S_ℓ is real (pure absorption, no nuclear refraction), a smooth cutoff in the classical distance
// of closest approach of the ℓ-th wave, r_ℓ = a + √(a² + (ℓ + ½)²/k²), a = η/k:
//   S_ℓ = 1 / (1 + exp((R − r_ℓ)/δ)),
// R the touching radius (particles.js touchingRadius, the one the classical model draws) and
// δ = ABSORPTION_DIFFUSENESS_FM. Waves whose orbits reach inside R are absorbed; the grazing wave,
// r_ℓ = R, has S = ½. Below the barrier every r_ℓ is far outside R and f_N vanishes. The edge's
// 10–90 % width is 4.4 δ dℓ/dr: about 6 units of ℓ for α at 30 MeV on gold, more for heavy ions.
// The waves (they don't depend on angle) are computed once per beam, foil and energy and cached.
// For identical spin-0 nuclei (¹²C on C) the amplitude is symmetrised, f(θ) + f(π − θ), which
// keeps only even ℓ, and counts both nuclei: the scattered one and the recoil.

export const ABSORPTION_DIFFUSENESS_FM = 0.5;
const NEGLIGIBLE = 36; // (r_ℓ − R)/δ past this, 1 − S_ℓ < 3e-16: the sum stops
const CACHE_SIZE = 64;
const waveCache = new Map();

const identical = (beam, foil) => BEAMS[beam].z === ELEMENTS[foil].Z && BEAMS[beam].A === ELEMENTS[foil].A;

/** The Setup's partial waves: { k, eta, sigma0, re, im }, re/im the nuclear sum's coefficients. */
function partialWaves(beam, foil, kin) {
  const key = `${beam}|${foil}|${kin.pCM}`;
  let waves = waveCache.get(key);
  if (waves) return waves;
  const { k } = kin;
  const eta = (BEAMS[beam].z * ELEMENTS[foil].Z * E2_MEV_FM) / (HBAR_C_MEV_FM * kin.betaRel);
  const a = eta / k;
  const R = touchingRadius(BEAMS[beam].A, ELEMENTS[foil].A);
  const sigma0 = coulombPhaseShift(0, eta);
  const re = []; const im = [];
  let sigma = sigma0;
  for (let l = 0; ; l += 1) {
    if (l > 0) sigma += Math.atan(eta / l);
    const lambda = (l + 0.5) / k;
    const x = (a + Math.sqrt(a * a + lambda * lambda) - R) / ABSORPTION_DIFFUSENESS_FM;
    if (x > NEGLIGIBLE) break;
    // (2ℓ + 1)(S − 1) e^{2iσ} / (2ik), S − 1 = −1/(1 + e^x)
    const m = -(2 * l + 1) / (2 * k * (1 + Math.exp(x)));
    re.push(m * Math.sin(2 * sigma));
    im.push(-m * Math.cos(2 * sigma));
  }
  waves = { k, eta, sigma0, re, im };
  if (waveCache.size >= CACHE_SIZE) waveCache.delete(waveCache.keys().next().value);
  waveCache.set(key, waves);
  return waves;
}

/** f_C(θ) + f_N(θ), fm, as [re, im]; with `evenOnly`, f_N over even ℓ only, doubled. */
function amplitude(waves, thetaCM, evenOnly = false) {
  const { k, eta, sigma0, re, im } = waves;
  const s2 = Math.sin(rad(thetaCM) / 2) ** 2;
  const m = -eta / (2 * k * s2);
  const phase = -eta * Math.log(s2) + 2 * sigma0;
  let fr = m * Math.cos(phase);
  let fi = m * Math.sin(phase);
  const x = Math.cos(rad(thetaCM));
  let p0 = 1; let p1 = x; // P_ℓ₋₁, P_ℓ (upward recurrence)
  for (let l = 0; l < re.length; l += 1) {
    let p;
    if (l === 0) p = 1;
    else if (l === 1) p = x;
    else { p = ((2 * l - 1) * x * p1 - (l - 1) * p0) / l; p0 = p1; p1 = p; }
    if (evenOnly) { if (l % 2 === 0) { fr += 2 * re[l] * p; fi += 2 * im[l] * p; } }
    else { fr += re[l] * p; fi += im[l] * p; }
  }
  return [fr, fi];
}

/**
 * The CM cross-section (fm²/sr) |f(θcm)|², symmetrised for identical nuclei:
 * |f_C(θ) + f_C(π − θ) + f_N,even(θ)|², which counts both nuclei.
 */
export function cmCrossSection({ beam, foil, kin }, thetaCM) {
  const waves = partialWaves(beam, foil, kin);
  if (!identical(beam, foil)) {
    const [fr, fi] = amplitude(waves, thetaCM);
    return fr * fr + fi * fi;
  }
  const [ar, ai] = amplitude(waves, thetaCM, true);
  const [br, bi] = amplitude({ ...waves, re: [], im: [] }, 180 - thetaCM);
  return (ar + br) ** 2 + (ai + bi) ** 2;
}

export function detectedParticles({ beam, foil, K, angle }) {
  const kin = kinematics(BEAMS[beam].mass, ELEMENTS[foil].mass, K);
  const system = { beam, foil, kin };
  const found = kin.toCm(angle).map((cm) => ({ particle: 'beam', thetaCM: cm, energy: kin.beamEnergy(cm),
    sigma: cmCrossSection(system, cm) * kin.jacobian(cm) }));
  const recoil = identical(beam, foil) ? null : kin.recoilCm(angle);
  if (recoil !== null) found.push({ particle: 'recoil', thetaCM: recoil, energy: kin.recoilEnergy(recoil),
    sigma: cmCrossSection(system, recoil) * kin.recoilJacobian(recoil) });
  const nucleons = { beam: BEAMS[beam].A, recoil: ELEMENTS[foil].A };
  return found.filter((d) => d.energy / nucleons[d.particle] >= DETECTOR_MIN_MEV_PER_U);
}

export function crossSection(s) {
  return detectedParticles(s).reduce((sum, d) => sum + d.sigma, 0);
}

// ── The collimator's window ──
// Each collimator is a circular aperture of angular radius its half-width ρ₀ about the arm's
// direction, solid angle 2π(1 − cos ρ₀) (internal, never shown). A direction at angular
// distance ρ from the arm's, at azimuth φ about it, scatters by θ' with
// cos θ' = cos θ cos ρ + sin θ sin ρ cos φ. The average over the aperture's solid angle
// (dΩ = d(cos ρ) dφ) is Gauss–Legendre in cos ρ and the trapezium rule in φ (exact for a periodic
// integrand's low harmonics).

/** The solid angle (sr) of a collimator's circular aperture. */
export const solidAngle = (collimator) => 2 * Math.PI * (1 - Math.cos(rad(COLLIMATORS[collimator].halfWidth)));

const GAUSS = [[-0.9324695142031521, 0.1713244923791704], [-0.6612093864662645, 0.3607615730481386],
  [-0.2386191860831969, 0.4679139345726910], [0.2386191860831969, 0.4679139345726910],
  [0.6612093864662645, 0.3607615730481386], [0.9324695142031521, 0.1713244923791704]];
const AZIMUTHS = 12;

/**
 * The lab cross-section (fm²/sr) averaged over the collimator's aperture about the arm angle:
 * windowCrossSection({ beam, foil, K, angle, collimator }). crossSection is the point value it
 * averages.
 */
export function windowCrossSection(s) {
  const c0 = Math.cos(rad(COLLIMATORS[s.collimator].halfWidth));
  const theta = rad(s.angle);
  let sum = 0;
  for (const [x, w] of GAUSS) {
    const cosRho = (1 + c0) / 2 + ((1 - c0) / 2) * x;
    const sinRho = Math.sqrt(1 - cosRho * cosRho);
    for (let j = 0; j < AZIMUTHS; j += 1) {
      const cosT = Math.cos(theta) * cosRho + Math.sin(theta) * sinRho * Math.cos((2 * Math.PI * (j + 0.5)) / AZIMUTHS);
      sum += (w / 2) * crossSection({ ...s, angle: (Math.acos(Math.min(1, Math.max(-1, cosT))) * 180) / Math.PI }) / AZIMUTHS;
    }
  }
  return sum;
}

const FM2_TO_CM2 = 1e-26;

/** Target atoms per cm² of a foil `thickness` µm thick. */
export function atomsPerCm2(foil, thickness) {
  const { density, molarMass } = ELEMENTS[foil];
  return (density * thickness * 1e-4 * AVOGADRO) / molarMass;
}

/**
 * Mean counts for a Setup: (charge ÷ q·e) × atoms/cm² × dσ/dΩ × ΔΩ, with dσ/dΩ at the beam's mean
 * energy in the foil. charge in µC.
 */
export function expectedCounts(setup) {
  const particles = (setup.charge * 1e-6) / (BEAMS[setup.beam].q * E_CHARGE_C);
  const sigma = windowCrossSection({ ...setup, K: meanEnergy(setup) });
  return particles * atomsPerCm2(setup.foil, setup.thickness) * sigma * FM2_TO_CM2 * solidAngle(setup.collimator);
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

// ── The counter ──
// A non-paralysable dead time τ: after each recorded pulse the counter ignores pulses for τ, so a
// true rate n records m = n / (1 + nτ). The page never says how many were lost; only the rate-high
// light, at a recorded RATE_HIGH_HZ (losses already about 5 %), warns the student.

export const DEAD_TIME_S = 10e-6;
export const RATE_HIGH_HZ = 5000;

/** The counts a counter with DEAD_TIME_S records from `counts` true ones in `beamTime` s. */
export function recordedCounts(counts, beamTime) {
  return Math.round(counts / (1 + (counts * DEAD_TIME_S) / beamTime));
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
 * beamTime (s) = charge ÷ current; counts are what the counter records (recordedCounts) of a
 * Poisson number about expectedCounts(setup); rateHigh: the recorded rate passed RATE_HIGH_HZ.
 * hits are hit times (s into the beam time) in order, one per count, or, when the playback can't
 * show them all, FLASHES_PER_S per second of playback spread the same way.
 */
export function generateMeasurement(setup, random) {
  const beamTime = (setup.charge / setup.current) * 1000;
  const counts = recordedCounts(poisson(expectedCounts(setup), random), beamTime);
  const shown = Math.min(counts, Math.round(FLASHES_PER_S * playbackLength(beamTime)));
  const hits = Array.from({ length: shown }, () => random() * beamTime).sort((x, y) => x - y);
  return { counts, beamTime, rateHigh: counts / beamTime > RATE_HIGH_HZ, hits };
}
