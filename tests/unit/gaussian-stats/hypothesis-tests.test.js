import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUTS, PENDULUM, gFromPeriods, nextSeed, oneSampleTest, rejects, timePeriods, twoTailedP, zTest } from '../../../tools/gaussian-stats/hypothesis-tests.js';
import { SEED_MAX } from '../../../tools/gaussian-stats/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the two-tailed p of the standard Gaussian is 0.05 at z = 1.96, either sign', () => {
  close(twoTailedP(1.96), 0.05, 5e-5);
  close(twoTailedP(-1.96), 0.05, 5e-5);
  close(twoTailedP(0), 1, 1e-7);
});

test('the Cuts are 2σ, 3σ and 5σ, with two-tailed α of 0.0455, 0.0027 and 5.7 × 10⁻⁷', () => {
  assert.deepEqual(CUTS.map((c) => c.value), [2, 3, 5]);
  const [a2, a3, a5] = CUTS.map((c) => c.alpha);
  close(a2, 0.0455, 5e-5, '2σ');
  close(a3, 0.0027, 5e-6, '3σ');
  close(a5, 5.7e-7, 0.05e-7, '5σ');
});

test('a test rejects H₀ only when |z| lies beyond the Cut, on either side', () => {
  assert.equal(rejects(2.1, 2), true);
  assert.equal(rejects(-2.1, 2), true);
  assert.equal(rejects(1.9, 2), false);
  assert.equal(rejects(-2.9, 3), false);
  assert.equal(rejects(5.01, 5), true);
});

test('g = 4π²L/T̄² and σ_g = 2g·σ_T̄/T̄, with σ_T̄ = σ_T/√n from the known timing σ', () => {
  // Three periods of exactly 2 s on a 1 m pendulum, each timed with σ_T = 5 ms (worked by hand).
  const r = gFromPeriods([2, 2, 2], { length: 1, sigmaPeriod: 0.005 });
  close(r.meanPeriod, 2, 1e-12, 'T̄');
  close(r.sigmaMean, 0.0028868, 1e-7, 'σ_T̄');
  close(r.g, 9.8696044, 1e-6, 'g');
  close(r.sigmaG, 0.0284911, 1e-6, 'σ_g');
  // A 2 % longer mean period on a 0.5 m pendulum: g = 4π² · 0.5 / 2.04².
  close(gFromPeriods([2.03, 2.05], { length: 0.5, sigmaPeriod: 0.005 }).g, 4.7431778, 1e-6, 'g at 0.5 m');
});

test('the pendulum: 10 swings of 1.000 m, timed with the timing error plus stopwatch resolution, divided by 10', () => {
  assert.equal(PENDULUM.length, 1);
  assert.equal(PENDULUM.swings, 10);
  assert.equal(PENDULUM.gAccepted, 9.8);
  // σ of one period: √(51² + 10²/12) ms / 10.
  close(PENDULUM.sigmaPeriod, 0.0051082, 1e-7, 'known σ_T');
  const periods = timePeriods({ seed: 7, n: 20000 });
  const mean = periods.reduce((a, b) => a + b, 0) / periods.length;
  const sd = Math.sqrt(periods.reduce((a, b) => a + (b - mean) ** 2, 0) / (periods.length - 1));
  close(mean, 2.0070899, 0.0001, 'mean period = 2π√(L/g), g = 9.80'); // 0.1 ms, ~2.7 standard errors
  close(sd, 0.0051082, 0.0051082 * 0.02, 'sampled σ_T');
});

test('the same seed times the same experiment; another seed, another; more timings keep the first ones', () => {
  assert.deepEqual(timePeriods({ seed: 42, n: 5 }), timePeriods({ seed: 42, n: 5 }));
  assert.notDeepEqual(timePeriods({ seed: 42, n: 5 }), timePeriods({ seed: 43, n: 5 }));
  assert.deepEqual(timePeriods({ seed: 42, n: 8 }).slice(0, 5), timePeriods({ seed: 42, n: 5 }));
});

test('a z test: how many σ a value lies from the reference, and its two-tailed p', () => {
  const t = zTest(9.85, 0.02, 9.8);
  close(t.z, 2.5, 1e-9, 'z');
  close(t.p, 0.012419, 2e-6, 'p'); // tabled: 2 × (1 − Φ(2.5))
  close(zTest(9.75, 0.02, 9.8).z, -2.5, 1e-9, 'below');
});

test('the one-sample test of a seeded experiment: g ± σ_g against 9.80, the same every time for one seed', () => {
  const a = oneSampleTest({ seed: 1234, n: 5 });
  assert.equal(a.periods.length, 5);
  assert.deepEqual(a, oneSampleTest({ seed: 1234, n: 5 }));
  close(a.sigmaG, 0.02231, 1e-4, 'σ_g at n = 5'); // 2 · 9.80 · (5.108 ms / √5) / 2.007 s
  assert.ok(Math.abs(a.g - 9.8) < 6 * a.sigmaG, `g ${a.g}`);
  assert.equal(a.reference, 9.8);
  close(a.z, (a.g - 9.8) / a.sigmaG, 1e-12, 'z');
  assert.notEqual(oneSampleTest({ seed: 1235, n: 5 }).g, a.g);
});

test('honest experiments: across 2000 seeds the z values have mean ≈ 0 and σ ≈ 1', () => {
  const zs = Array.from({ length: 2000 }, (_, i) => oneSampleTest({ seed: i + 1, n: 5 }).z);
  const mean = zs.reduce((s, z) => s + z, 0) / zs.length;
  const sd = Math.sqrt(zs.reduce((s, z) => s + (z - mean) ** 2, 0) / (zs.length - 1));
  close(mean, 0, 0.08, 'mean z');
  close(sd, 1, 0.05, 'σ of z');
});

test('New experiment advances the seed by one, wrapping after the largest seed', () => {
  assert.equal(nextSeed(41), 42);
  assert.equal(nextSeed(SEED_MAX), 1);
});
