import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLT_PARENTS, cltDistribution, moments, nFold, parent } from '../../../tools/gaussian-stats/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the CLT parents are the die, every Error source and every abstract shape (not the subtracted start delay)', () => {
  const ids = CLT_PARENTS.map((p) => p.value);
  assert.deepEqual(ids, ['die', 'startDelay', 'stopDelay', 'timingError', 'resolution',
    'uniform', 'triangular', 'exponential', 'bimodal', 'gaussian']);
});

test('the n-fold sum of dice: two dice are 1, 2, …, 6, …, 1 out of 36; σ of the sum of n is √n·35/12', () => {
  const powers = nFold(parent('die').grid);
  const two = powers(2);
  assert.equal(two.x0, 2);
  assert.deepEqual(two.p.map((v) => Math.round(v * 36)), [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
  for (const n of [1, 3, 10, 50]) {
    const m = moments(powers(n));
    close(m.total, 1, 1e-9, `n = ${n} total`);
    close(m.mean, 3.5 * n, 1e-9, `n = ${n} mean`);
    close(m.sigma, Math.sqrt((n * 35) / 12), 1e-9, `n = ${n} σ`);
  }
});

test('for every parent, the sum of n has σ = √n·σ and the mean of n has σ = σ/√n, with means nμ and μ', () => {
  for (const { value } of CLT_PARENTS) {
    const p = parent(value);
    const powers = nFold(p.grid);
    const s1 = moments(p.grid).sigma; // the grid's own σ (within ~0.1% of the shape's)
    close(s1, p.sigma, 0.002 * p.sigma, `${value} parent σ`);
    for (const n of [2, 5, 50]) {
      const sum = cltDistribution(p, powers, n, 'sum');
      const mean = cltDistribution(p, powers, n, 'mean');
      close(sum.sigma, Math.sqrt(n) * s1, 1e-6 * s1 * n, `${value} n = ${n} σ of the sum`);
      close(mean.sigma, s1 / Math.sqrt(n), 1e-6 * s1, `${value} n = ${n} σ of the mean`);
      close(sum.mean, n * p.mean, 0.002 * p.sigma * n, `${value} n = ${n} mean of the sum`);
      close(mean.mean, p.mean, 0.002 * p.sigma, `${value} n = ${n} mean of the mean`);
      close(moments(mean.grid).total, 1, 1e-9, `${value} n = ${n} total`);
    }
  }
});

test('the skewness of the n-fold sum falls as 1/√n (reaction delay, exponential)', () => {
  for (const value of ['startDelay', 'exponential']) {
    const p = parent(value);
    const powers = nFold(p.grid);
    const g1 = moments(p.grid).skewness;
    assert.ok(g1 > 1, `${value} is skewed (${g1})`);
    for (const n of [4, 16, 50]) {
      close(moments(powers(n)).skewness, g1 / Math.sqrt(n), 1e-4 * g1, `${value} n = ${n}`);
      close(cltDistribution(p, powers, n, 'mean').skewness, g1 / Math.sqrt(n), 1e-4 * g1, `${value} mean, n = ${n}`);
    }
  }
  // The exponential's skewness is 2 (closed form), up to the grid.
  close(moments(parent('exponential').grid).skewness, 2, 0.02, 'exponential skewness');
});

test("every parent's 50-fold convolution is quick enough to follow the n slider", () => {
  for (const { value } of CLT_PARENTS) {
    const powers = nFold(parent(value).grid);
    const t0 = performance.now();
    for (let n = 1; n <= 50; n += 1) powers(n);
    const ms = performance.now() - t0;
    assert.ok(ms < 250, `${value}: n = 1 … 50 took ${ms.toFixed(0)} ms`);
  }
});

test('the standardized sum z = (S − nμ)/(σ√n) has mean 0 and σ = 1 for every parent and n, and equals (mean − μ)/(σ/√n)', () => {
  for (const { value } of CLT_PARENTS) {
    const p = parent(value);
    const powers = nFold(p.grid);
    for (const n of [1, 2, 3, 10, 30, 50]) {
      const z = cltDistribution(p, powers, n, 'z');
      close(z.mean, 0, 1e-9, `${value} n = ${n} mean of z`);
      close(z.sigma, 1, 1e-9, `${value} n = ${n} σ of z`);
      close(moments(z.grid).total, 1, 1e-9, `${value} n = ${n} total`);
      // The same number as the mean, standardized with the standard error σ/√n.
      const mean = cltDistribution(p, powers, n, 'mean');
      const { mean: mu, sigma } = moments(p.grid);
      const se = sigma / Math.sqrt(n);
      close(z.grid.x0, (mean.grid.x0 - mu) / se, 1e-9, `${value} n = ${n} x0`);
      close(z.grid.dx, mean.grid.dx / se, 1e-12, `${value} n = ${n} dx`);
      assert.deepEqual(z.grid.p, mean.grid.p);
    }
  }
});

test('z of the sum of dice: one die gives z = (k − 3.5)/√(35/12) for k = 1 … 6', () => {
  const p = parent('die');
  const z = cltDistribution(p, nFold(p.grid), 1, 'z');
  close(z.grid.x0, -2.5 / Math.sqrt(35 / 12), 1e-12, 'lowest face');
  close(z.grid.dx, 1 / Math.sqrt(35 / 12), 1e-12, 'step');
});
