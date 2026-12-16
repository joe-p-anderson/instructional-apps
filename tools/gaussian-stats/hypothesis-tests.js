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

// ── Student's t ──

/** ln Γ(x) for x > 0 (Lanczos, g = 7, 9 terms; relative error ~1e-15). */
function lnGamma(x) {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  const y = x - 1;
  let a = c[0];
  const t = y + 7.5;
  for (let i = 1; i < 9; i += 1) a += c[i] / (y + i);
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(a);
}

/** The continued fraction of the incomplete beta function (modified Lentz, as Numerical Recipes' betacf). */
function betaFraction(a, b, x) {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let f = d;
  for (let m = 1; m <= 300; m += 1) {
    const m2 = 2 * m;
    let k = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + k * d; if (Math.abs(d) < tiny) d = tiny; d = 1 / d;
    c = 1 + k / c; if (Math.abs(c) < tiny) c = tiny;
    f *= d * c;
    k = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + k * d; if (Math.abs(d) < tiny) d = tiny; d = 1 / d;
    c = 1 + k / c; if (Math.abs(c) < tiny) c = tiny;
    const step = d * c;
    f *= step;
    if (Math.abs(step - 1) < 1e-15) break;
  }
  return f;
}

/** The regularized incomplete beta function I_x(a, b). */
function incompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betaFraction(a, b, x)) / a : 1 - (front * betaFraction(b, a, 1 - x)) / b;
}

/** The two-tailed p of Student's t with df degrees of freedom: the area beyond ±|t|. */
export const twoTailedPt = (t, df) => incompleteBeta(df / (df + t * t), df / 2, 0.5);

/** Student's t distribution function with df degrees of freedom. */
export function studentCdf(t, df) {
  const tail = twoTailedPt(t, df) / 2;
  return t >= 0 ? 1 - tail : tail;
}

/** Student's t density with df degrees of freedom. */
export const studentPdf = (t, df) => Math.exp(lnGamma((df + 1) / 2) - lnGamma(df / 2) - 0.5 * Math.log(df * Math.PI)
  - ((df + 1) / 2) * Math.log1p((t * t) / df));

/** The t beyond which a two-tailed test with df degrees of freedom rejects a fraction alpha: twoTailedPt(t*, df) = alpha. */
export function tThreshold(alpha, df) {
  // Bisection on ln t: p falls monotonically as t grows, and t* can be huge (≈ 1.1 × 10⁶ at 5σ's α, 1 d.o.f.).
  let lo = Math.log(1e-6);
  let hi = Math.log(1e12);
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    if (twoTailedPt(Math.exp(mid), df) > alpha) lo = mid; else hi = mid;
  }
  return Math.exp((lo + hi) / 2);
}

/** Whether a test with this z rejects H₀ at a Cut of `cut` σ: |z| beyond the Cut (or, for t, beyond its threshold). */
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

// ── Where the test gets its σ ──
//
// 'known': the engine's true timing σ (PENDULUM.sigmaPeriod), a z test. 's': the sample standard
// deviation of the timings in its place, still read against the standard Gaussian (too eager at
// small n). 't': the same statistic read against Student's t with the sample's degrees of
// freedom, and the Cut's threshold moved out so α stays the same. Two samples share one timing
// σ, so s and t both use the pooled s, with n_A + n_B − 2 degrees of freedom, for both groups.

/** The σ sources, in the selector's order. */
export const SIGMA_SOURCES = Object.freeze(['known', 's', 't']);

/** Sum of squared deviations from the mean. */
const squares = (xs) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return xs.reduce((a, x) => a + (x - m) ** 2, 0);
};

/** The degrees of freedom of the sample s: n_A − 1 for one sample, n_A + n_B − 2 (pooled) for two. */
export const degreesOfFreedom = ({ testType, nA, nB }) => (testType === 'two-sample' ? nA + nB - 2 : nA - 1);

/**
 * The threshold of a Cut for the test's statistic: cutThreshold({ cut, sigmaSource, df }). The Cut
 * itself (in σ) for σ known and s; for t, the t with the Cut's two-tailed α.
 */
export function cutThreshold({ cut, sigmaSource, df }) {
  if (sigmaSource !== 't') return cut;
  return tThreshold(twoTailedP(cut), df);
}

/** The two-tailed p of a statistic: from the Gaussian for σ known and s, from Student's t for t. */
const pOf = (stat, sigmaSource, df) => (sigmaSource === 't' ? twoTailedPt(stat, df) : twoTailedP(stat));

/**
 * The one-sample test of one seeded experiment: oneSampleTest({ seed, n, sigmaSource = 'known' })
 * -> { periods, n, meanPeriod, sigmaMean, g, sigmaG, sigmaPeriod (the σ_T used: known, or the
 * sample s), df (n − 1), reference (9.80), z (the statistic: z, or t), p }.
 */
export function oneSampleTest({ seed, n, sigmaSource = 'known' }) {
  const periods = timePeriods({ seed, n });
  const df = n - 1;
  const sigmaPeriod = sigmaSource === 'known' ? PENDULUM.sigmaPeriod : Math.sqrt(squares(periods) / df);
  const result = gFromPeriods(periods, { sigmaPeriod });
  const reference = PENDULUM.gAccepted;
  const { z } = zTest(result.g, result.sigmaG, reference);
  return { periods, ...result, sigmaPeriod, df, reference, z, p: pOf(z, sigmaSource, df) };
}

/** The seed of the next experiment: one on, wrapping from SEED_MAX back to 1. */
export const nextSeed = (seed) => (seed >= SEED_MAX ? 1 : seed + 1);

/** Group B's seed, derived from the experiment's so A's timings don't change when B is added. */
export const groupBSeed = (seed) => 1 + ((seed + 1540483476) % SEED_MAX);

/**
 * The two-sample test of one seeded experiment: twoSampleTest({ seed, nA, nB, offset = 0,
 * sigmaSource = 'known' }) -> { a, b, sigma, sigmaPeriod, df, z, p }. a and b are each { periods,
 * n, meanPeriod, sigmaMean, g, sigmaG }; A is oneSampleTest's experiment. offset (m) is how much
 * longer B's pendulum truly is; B still computes g with 1.000 m. B's random errors come from its
 * own seed and don't depend on offset. z = (g_A − g_B)/σ with σ = √(σ_A² + σ_B²). With s or t
 * both groups' σ_g use the pooled s (sigmaPeriod), df = n_A + n_B − 2.
 */
export function twoSampleTest({ seed, nA, nB, offset = 0, sigmaSource = 'known' }) {
  const pa = timePeriods({ seed, n: nA, length: PENDULUM.length });
  const pb = timePeriods({ seed: groupBSeed(seed), n: nB, length: PENDULUM.length + offset });
  const df = nA + nB - 2;
  const sigmaPeriod = sigmaSource === 'known' ? PENDULUM.sigmaPeriod : Math.sqrt((squares(pa) + squares(pb)) / df);
  const a = { periods: pa, ...gFromPeriods(pa, { sigmaPeriod }) };
  const b = { periods: pb, ...gFromPeriods(pb, { sigmaPeriod }) };
  const sigma = Math.hypot(a.sigmaG, b.sigmaG);
  const { z } = zTest(a.g, sigma, b.g);
  return { a, b, sigma, sigmaPeriod, df, z, p: pOf(z, sigmaSource, df) };
}

// ── Repeat under H₀ ──

/** How many experiments Repeat runs. */
export const REPEATS = 1000;

/** Experiment i of a repeat run seeded `seed`: seeds run on from it, wrapping like nextSeed. */
const repeatExperimentSeed = (seed, i) => 1 + ((Math.max(1, seed) - 1 + i) % SEED_MAX);

/**
 * The whole experiment repeated with H₀ true: repeatUnderH0({ testType, seed, nA, nB,
 * sigmaSource = 'known', offset, from = 0, count = REPEATS }) -> [z] (each test's statistic: t
 * for t) for experiments from … from + count − 1 of the run seeded `seed` (so a run can be
 * computed in chunks). testType is 'one-sample' or 'two-sample'; any offset is set aside (each
 * repeat is honest), so it never changes the result. Count them with rejected(zs, cutThreshold(…)).
 */
export function repeatUnderH0({ testType, seed, nA, nB, sigmaSource = 'known', offset: _setAside = 0, from = 0, count = REPEATS }) {
  const zs = [];
  for (let i = from; i < from + count; i += 1) {
    const s = repeatExperimentSeed(seed, i);
    zs.push(testType === 'two-sample' ? twoSampleTest({ seed: s, nA, nB, sigmaSource }).z : oneSampleTest({ seed: s, n: nA, sigmaSource }).z);
  }
  return zs;
}

/** How many of the values a Cut rejects, given its threshold (cutThreshold; the Cut in σ for σ known or s): { count, fraction }. */
export function rejected(zs, threshold) {
  const count = zs.reduce((k, z) => k + (rejects(z, threshold) ? 1 : 0), 0);
  return { count, fraction: zs.length ? count / zs.length : NaN };
}

/** The seed of the first repeat run for an experiment seed: derived, so Repeat never replays the student's own experiments. */
export const repeatSeed = (seed) => 1 + ((seed + 1013904223) % SEED_MAX);

/** The seed of the repeat run after the one seeded `seed`: past its experiments, so each run is fresh. */
export const nextRepeatSeed = (seed) => repeatExperimentSeed(seed, REPEATS);
