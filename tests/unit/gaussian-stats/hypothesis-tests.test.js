import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUTS, PENDULUM, REPEATS, gFromPeriods, nextSeed, oneSampleTest, rejected, rejects, repeatUnderH0, timePeriods, twoSampleTest, twoTailedP, zTest } from '../../../tools/gaussian-stats/hypothesis-tests.js';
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

// ── The two-sample test (ticket 09) ──

test('the two-sample z divides g_A − g_B by the quadrature √(σ_A² + σ_B²), not by either σ alone', () => {
  const r = twoSampleTest({ seed: 42, nA: 5, nB: 5 });
  // σ_g at n = 5 with σ_T = 5.108 ms: 2 × 9.80 × 2.284 ms / 2.007 s ≈ 0.0223 m/s² for each group,
  // so the combined σ is √2 × 0.0223 ≈ 0.0316.
  close(r.a.sigmaG, 0.0223, 3e-4, 'σ_A');
  close(r.b.sigmaG, 0.0223, 3e-4, 'σ_B');
  close(r.sigma, 0.0316, 4e-4, 'combined σ');
  close(r.z * r.sigma, r.a.g - r.b.g, 1e-12, 'z × σ = g_A − g_B');
  close(r.p, twoTailedP(r.z), 1e-12, 'p');
});

test('group A in the two-sample test is the same experiment as the one-sample test, and B has its own n', () => {
  const one = oneSampleTest({ seed: 7, n: 6 });
  const two = twoSampleTest({ seed: 7, nA: 6, nB: 11 });
  assert.equal(two.a.g, one.g);
  assert.equal(two.b.n, 11);
  assert.equal(two.b.periods.length, 11);
  assert.notEqual(two.b.periods[0], two.a.periods[0], 'B times its own pendulum, with its own errors');
});

test('a 1.5 cm offset on B shifts g_B by 9.80 × (1/1.015 − 1) ≈ −0.1448 m/s², keeping B\'s random errors and A unchanged', () => {
  for (const seed of [1, 99, 123456]) {
    const zero = twoSampleTest({ seed, nA: 5, nB: 5, offset: 0 });
    const off = twoSampleTest({ seed, nA: 5, nB: 5, offset: 0.015 });
    close(off.b.g - zero.b.g, -0.144828, 1e-3, `shift, seed ${seed}`);
    assert.deepEqual(off.a, zero.a, 'A does not see the offset');
    // Same errors: each period moves by the same amount, the change in the true period.
    const dT = 2 * Math.PI * (Math.sqrt(1.015 / 9.8) - Math.sqrt(1 / 9.8));
    off.b.periods.forEach((T, i) => close(T - zero.b.periods[i], dT, 1e-12, `period ${i}`));
  }
});

test('with a 1.5 cm offset, 5 timings each and σ known, about 99% of seeds reject at 2σ, typically by about 4.6σ', () => {
  const zs = [];
  for (let seed = 1; seed <= 4000; seed += 1) zs.push(Math.abs(twoSampleTest({ seed, nA: 5, nB: 5, offset: 0.015 }).z));
  const rejected = zs.filter((z) => rejects(z, 2)).length / zs.length;
  assert.ok(rejected > 0.98 && rejected < 1, `rejected ${rejected}`);
  const median = zs.sort((x, y) => x - y)[2000];
  close(median, 4.6, 0.3, 'median |z|');
});

test('with no offset the two-sample z values are standard: mean ≈ 0, σ ≈ 1 across 2000 seeds', () => {
  const zs = [];
  for (let seed = 1; seed <= 2000; seed += 1) zs.push(twoSampleTest({ seed, nA: 4, nB: 9 }).z);
  const mean = zs.reduce((a, b) => a + b, 0) / zs.length;
  const sd = Math.sqrt(zs.reduce((a, b) => a + (b - mean) ** 2, 0) / (zs.length - 1));
  close(mean, 0, 0.07, 'mean');
  close(sd, 1, 0.05, 'σ');
});

// ── Repeat ×1000 under H₀ (ticket 10) ──

// 1000 repeats at α = 4.55 %: the binomial σ of the fraction is √(0.0455 × 0.9545 / 1000) ≈ 0.0066,
// so 4σ bounds are 0.0191 … 0.0719.
const ALPHA2 = 0.0455;
const within = (fraction, count, msg) => {
  const sd = Math.sqrt((ALPHA2 * (1 - ALPHA2)) / count);
  assert.ok(Math.abs(fraction - ALPHA2) < 4 * sd, `${msg}: ${fraction} not within 4σ (${sd}) of ${ALPHA2}`);
};

test('Repeat runs 1000 experiments by default and the rejection fraction at 2σ is within binomial bounds of 4.55% for both test types', () => {
  assert.equal(REPEATS, 1000);
  for (const testType of ['one-sample', 'two-sample']) {
    for (const seed of [1, 777, 99999]) {
      const zs = repeatUnderH0({ testType, seed, nA: 5, nB: 5 });
      assert.equal(zs.length, 1000);
      const r = rejected(zs, 2);
      assert.equal(r.count, zs.filter((z) => Math.abs(z) > 2).length);
      within(r.fraction, 1000, `${testType}, seed ${seed}`);
    }
  }
});

test('many repeats pin the rejection fraction at 2σ close to 4.55%, with unequal groups too', () => {
  const one = repeatUnderH0({ testType: 'one-sample', seed: 5, nA: 3, count: 20000 });
  within(rejected(one, 2).fraction, 20000, 'one-sample, n = 3');
  const two = repeatUnderH0({ testType: 'two-sample', seed: 5, nA: 3, nB: 10, count: 20000 });
  within(rejected(two, 2).fraction, 20000, 'two-sample, n = 3 and 10');
});

test('the same seed gives the same repeats and the same fraction; another seed, another set', () => {
  const a = repeatUnderH0({ testType: 'two-sample', seed: 42, nA: 5, nB: 7 });
  assert.deepEqual(repeatUnderH0({ testType: 'two-sample', seed: 42, nA: 5, nB: 7 }), a);
  assert.equal(rejected(a, 2).fraction, rejected(repeatUnderH0({ testType: 'two-sample', seed: 42, nA: 5, nB: 7 }), 2).fraction);
  assert.notDeepEqual(repeatUnderH0({ testType: 'two-sample', seed: 43, nA: 5, nB: 7 }), a);
});

test('Repeat can run in chunks: from/count pieces join up to the whole run', () => {
  const whole = repeatUnderH0({ testType: 'one-sample', seed: 9, nA: 4 });
  const pieces = [0, 250, 500, 750].flatMap((from) => repeatUnderH0({ testType: 'one-sample', seed: 9, nA: 4, from, count: 250 }));
  assert.deepEqual(pieces, whole);
});

test('an offset on B does not change the repeats: it is set aside, so H₀ holds', () => {
  const zero = repeatUnderH0({ testType: 'two-sample', seed: 11, nA: 5, nB: 5 });
  const off = repeatUnderH0({ testType: 'two-sample', seed: 11, nA: 5, nB: 5, offset: 0.015 });
  assert.deepEqual(off, zero);
  within(rejected(off, 2).fraction, 1000, 'with an offset');
});

test('the rejected count follows the Cut: fewer at 3σ than at 2σ, from the same values', () => {
  const zs = repeatUnderH0({ testType: 'one-sample', seed: 3, nA: 5 });
  const [r2, r3, r5] = [2, 3, 5].map((c) => rejected(zs, c));
  assert.ok(r3.count < r2.count, `${r3.count} < ${r2.count}`);
  assert.ok(r3.count <= 12, `3σ: ${r3.count}`); // α = 0.0027: about 3 of 1000
  assert.equal(r5.count, 0);
  assert.equal(r2.fraction, r2.count / 1000);
});

// ── σ source: σ known, s from the sample, or Student's t (ticket 11) ──

test('Student\'s t CDF matches tabled values: t₀.₉₇₅ is 12.706 at 1 d.o.f., 4.303 at 2, 2.776 at 4, 2.228 at 10', async () => {
  const { studentCdf } = await import('../../../tools/gaussian-stats/hypothesis-tests.js');
  // The table gives t to 3 decimals, so the CDF there is good to about 3 × 10⁻⁵.
  close(studentCdf(12.706, 1), 0.975, 3e-5, 'df 1');
  close(studentCdf(4.303, 2), 0.975, 3e-5, 'df 2');
  close(studentCdf(2.776, 4), 0.975, 3e-5, 'df 4');
  close(studentCdf(2.228, 10), 0.975, 3e-5, 'df 10');
  close(studentCdf(3.169, 10), 0.995, 3e-5, 'df 10, 0.995');
  close(studentCdf(1, 1), 0.75, 1e-9, 'Cauchy: atan');
  close(studentCdf(-2, 2), 0.5 - 1 / Math.sqrt(6), 1e-9, 'df 2 closed form, negative t');
  close(studentCdf(0, 7), 0.5, 1e-12, 'symmetric');
  close(studentCdf(2, 1e6), 0.97725, 1e-5, 'many d.o.f.: the Gaussian');
});

test('at n = 3 in the one-sample test, a z test with the sample s rejects about 18% at 2σ; t, with 2 d.o.f. and the same α, comes back to 4.55%', async () => {
  const { cutThreshold, degreesOfFreedom } = await import('../../../tools/gaussian-stats/hypothesis-tests.js');
  const df = degreesOfFreedom({ testType: 'one-sample', nA: 3, nB: 10 });
  assert.equal(df, 2);
  assert.equal(cutThreshold({ cut: 2, sigmaSource: 's', df }), 2);
  assert.equal(cutThreshold({ cut: 2, sigmaSource: 'known', df }), 2);
  // With 2 d.o.f. the two-tailed p beyond t is exactly 1 − t/√(2 + t²), so the threshold can be checked by hand.
  const t2 = cutThreshold({ cut: 2, sigmaSource: 't', df });
  const alpha = CUTS[0].alpha;
  close(1 - t2 / Math.sqrt(2 + t2 * t2), alpha, 1e-9, 'the t threshold keeps α');
  assert.ok(t2 > 4.4 && t2 < 4.6, `t threshold ${t2}`);

  const s = repeatUnderH0({ testType: 'one-sample', sigmaSource: 's', seed: 5, nA: 3, count: 20000 });
  const fs = rejected(s, 2).fraction;
  assert.ok(fs > 0.16 && fs < 0.21, `s rejects ${fs}`); // P(|t₂| > 2) = 0.184
  const t = repeatUnderH0({ testType: 'one-sample', sigmaSource: 't', seed: 5, nA: 3, count: 20000 });
  within(rejected(t, t2).fraction, 20000, 't, n = 3');
  // s and t share the statistic; only the threshold (and so the p) differs.
  assert.deepEqual(t, s);
});

test('two-sample t pools s over both groups, n_A + n_B − 2 d.o.f., and each group\'s error bar uses the pooled s', async () => {
  const { degreesOfFreedom } = await import('../../../tools/gaussian-stats/hypothesis-tests.js');
  assert.equal(degreesOfFreedom({ testType: 'two-sample', nA: 3, nB: 10 }), 11);
  const r = twoSampleTest({ seed: 21, nA: 3, nB: 10, sigmaSource: 't' });
  const variance = (xs) => { const m = xs.reduce((a, b) => a + b) / xs.length; return xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1); };
  const pooled = Math.sqrt((2 * variance(r.a.periods) + 9 * variance(r.b.periods)) / 11);
  close(r.a.sigmaMean, pooled / Math.sqrt(3), 1e-15, 'A uses the pooled s');
  close(r.b.sigmaMean, pooled / Math.sqrt(10), 1e-15, 'B uses the pooled s');
  close(r.sigma, Math.hypot(r.a.sigmaG, r.b.sigmaG), 1e-15, 'the two combine in quadrature');
  assert.equal(r.df, 11);
  // The p comes from t: larger than the Gaussian's for the same statistic.
  assert.ok(r.p > twoTailedP(r.z), `${r.p} > ${twoTailedP(r.z)}`);
});

test('pooled t stays within bounds of α for n = 3 and 10, where z with s does not', async () => {
  const { cutThreshold } = await import('../../../tools/gaussian-stats/hypothesis-tests.js');
  const t = repeatUnderH0({ testType: 'two-sample', sigmaSource: 't', seed: 8, nA: 3, nB: 10, count: 20000 });
  within(rejected(t, cutThreshold({ cut: 2, sigmaSource: 't', df: 11 })).fraction, 20000, 'pooled t, n = 3 and 10');
  const fs = rejected(t, 2).fraction; // the same statistics read as z (s from the sample): P(|t₁₁| > 2) ≈ 0.071
  assert.ok(fs > 0.06 && fs < 0.085, `s rejects ${fs}`);
});
