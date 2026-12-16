// Gaussian Statistics Tool: hypothesis tests and the pendulum experiment they test. Pure, no DOM
// (Node-testable), beside engine.js.

import { SEED_MAX, SHAPES, createRng, shape } from './engine.js';

/**
 * erfc(x), the complementary error function: Chebyshev fit (Numerical Recipes' erfcc), with a
 * relative error below 1.2 × 10⁻⁷ everywhere, so the tail areas stay good out past 5σ.
 */
export function erfc(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418
    + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587
    + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}

/** Φ(z), the standard Gaussian's distribution function. */
export const normalCdf = (z) => 0.5 * erfc(-z / Math.SQRT2);

/** The two-tailed p of a z: the area of the standard Gaussian beyond ±|z|. */
export const twoTailedP = (z) => erfc(Math.abs(z) / Math.SQRT2);

/**
 * The Cuts: the threshold in σ beyond which a (two-tailed) test rejects H₀, each with its α,
 * the fraction of honest experiments it rejects. value is the threshold, label its name.
 */
export const CUTS = Object.freeze([2, 3, 5].map((value) => Object.freeze({ value, label: `${value}σ`, alpha: twoTailedP(value) })));

/** Whether a test with this z rejects H₀ at a Cut of `cut` σ: |z| beyond the Cut. */
export const rejects = (z, cut) => Math.abs(z) > cut;

// ── The pendulum experiment ──
//
// A student times 10 swings of a 1.000 m pendulum, n times. Each timing's error is the timing
// error (stop delay − start delay) plus the stopwatch resolution, both from engine.js's Error
// sources at their default σ's, in ms; the period's error is that divided by 10. Errors are
// additive on T. g = 4π²L/T̄²; σ_g = 2g·σ_T̄/T̄ (propagated, shown not derived), with
// σ_T̄ = σ_T/√n from the known timing σ. The true g is the accepted 9.80 m/s², so H₀ holds.

const TIMING = shape('timingError', { sigma: SHAPES.find((s) => s.value === 'timingError').sigma, dx: 1 });
const RESOLUTION = shape('resolution', { sigma: SHAPES.find((s) => s.value === 'resolution').sigma, dx: 0.5 });

/**
 * The pendulum: length (m) and swings per timing, the accepted (and true) g (m/s²), and the
 * known σ of one timed period, sigmaPeriod (s).
 */
export const PENDULUM = Object.freeze({
  length: 1,
  swings: 10,
  gAccepted: 9.8,
  sigmaPeriod: Math.hypot(TIMING.sigma, RESOLUTION.sigma) / 10 / 1000,
});

/**
 * n timed periods (s) from one seeded sequence: timePeriods({ seed, n, length = 1 }). length is
 * the pendulum's true length (m); the same seed gives the same periods, and a larger n keeps the
 * first ones. Each takes the true period plus (timing error + resolution) / swings.
 */
export function timePeriods({ seed, n, length = PENDULUM.length }) {
  const rng = createRng(seed);
  const period = 2 * Math.PI * Math.sqrt(length / PENDULUM.gAccepted);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const error = (TIMING.sample(rng) + RESOLUTION.sample(rng)) / PENDULUM.swings / 1000;
    out.push(period + error);
  }
  return out;
}

/**
 * g from timed periods: gFromPeriods(periods, { length = 1, sigmaPeriod = PENDULUM.sigmaPeriod })
 * -> { n, meanPeriod (T̄, s), sigmaMean (σ_T̄ = σ_T/√n, s), g, sigmaG (m/s²) }. length is the
 * length the group believes it has (m).
 */
export function gFromPeriods(periods, { length = PENDULUM.length, sigmaPeriod = PENDULUM.sigmaPeriod } = {}) {
  const n = periods.length;
  const meanPeriod = periods.reduce((a, b) => a + b, 0) / n;
  const sigmaMean = sigmaPeriod / Math.sqrt(n);
  const g = (4 * Math.PI ** 2 * length) / meanPeriod ** 2;
  return { n, meanPeriod, sigmaMean, g, sigmaG: (2 * g * sigmaMean) / meanPeriod };
}

/** A z test: zTest(value, sigma, reference) -> { z = (value − reference)/σ, p (two-tailed) }. */
export function zTest(value, sigma, reference) {
  const z = (value - reference) / sigma;
  return { z, p: twoTailedP(z) };
}

/**
 * The one-sample test of one seeded experiment: oneSampleTest({ seed, n }) -> { periods, n,
 * meanPeriod, sigmaMean, g, sigmaG, reference (9.80), z, p }, with σ known.
 */
export function oneSampleTest({ seed, n }) {
  const periods = timePeriods({ seed, n });
  const result = gFromPeriods(periods);
  const reference = PENDULUM.gAccepted;
  return { periods, ...result, reference, ...zTest(result.g, result.sigmaG, reference) };
}

/** The seed of the next experiment: one on, wrapping from SEED_MAX back to 1. */
export const nextSeed = (seed) => (seed >= SEED_MAX ? 1 : seed + 1);

/** Group B's seed, derived from the experiment's so A's timings don't change when B is added. */
export const groupBSeed = (seed) => 1 + ((seed + 1540483476) % SEED_MAX);

/**
 * The two-sample test of one seeded experiment: twoSampleTest({ seed, nA, nB, offset = 0 }) ->
 * { a, b, sigma, z, p }. a and b are each { periods, n, meanPeriod, sigmaMean, g, sigmaG }; A is
 * oneSampleTest's experiment. offset (m) is how much longer B's pendulum truly is; B still
 * computes g with 1.000 m. B's random errors come from its own seed and don't depend on offset.
 * z = (g_A − g_B)/σ with σ = √(σ_A² + σ_B²), σ known.
 */
export function twoSampleTest({ seed, nA, nB, offset = 0 }) {
  const group = (s, n, length) => {
    const periods = timePeriods({ seed: s, n, length });
    return { periods, ...gFromPeriods(periods) };
  };
  const a = group(seed, nA, PENDULUM.length);
  const b = group(groupBSeed(seed), nB, PENDULUM.length + offset);
  const sigma = Math.hypot(a.sigmaG, b.sigmaG);
  return { a, b, sigma, ...zTest(a.g, sigma, b.g) };
}

// ── Repeat under H₀ ──

/** How many experiments Repeat runs. */
export const REPEATS = 1000;

/** Experiment i of a repeat run seeded `seed`: seeds run on from it, wrapping like nextSeed. */
const repeatExperimentSeed = (seed, i) => 1 + ((Math.max(1, seed) - 1 + i) % SEED_MAX);

/**
 * The whole experiment repeated with H₀ true: repeatUnderH0({ testType, seed, nA, nB, offset,
 * from = 0, count = REPEATS }) -> [z] for experiments from … from + count − 1 of the run seeded
 * `seed` (so a run can be computed in chunks). testType is 'one-sample' or 'two-sample'; any
 * offset is set aside (each repeat is honest), so it never changes the result.
 */
export function repeatUnderH0({ testType, seed, nA, nB, offset: _setAside = 0, from = 0, count = REPEATS }) {
  const zs = [];
  for (let i = from; i < from + count; i += 1) {
    const s = repeatExperimentSeed(seed, i);
    zs.push(testType === 'two-sample' ? twoSampleTest({ seed: s, nA, nB }).z : oneSampleTest({ seed: s, n: nA }).z);
  }
  return zs;
}

/** How many of the z values a Cut of `cut` σ rejects: { count, fraction }. */
export function rejected(zs, cut) {
  const count = zs.reduce((k, z) => k + (rejects(z, cut) ? 1 : 0), 0);
  return { count, fraction: zs.length ? count / zs.length : NaN };
}

/** The seed of the first repeat run for an experiment seed: derived, so Repeat never replays the student's own experiments. */
export const repeatSeed = (seed) => 1 + ((seed + 1013904223) % SEED_MAX);

/** The seed of the repeat run after the one seeded `seed`: past its experiments, so each run is fresh. */
export const nextRepeatSeed = (seed) => repeatExperimentSeed(seed, REPEATS);
