import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convolve, createRng, createSampleSet, diceCounts, die, drawSums, moments, sampleStats } from '../../../tools/gaussian-stats/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('two dice give 1, 2, …, 6, …, 2, 1 ways out of 36 for the sums 2 … 12', () => {
  const { sums, counts, total } = diceCounts();
  assert.deepEqual(sums, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
  assert.equal(total, 36);
});

test('a die has mean 3.5 and σ = √(35/12) ≈ 1.708, and its grid density holds that mean and σ', () => {
  const d = die();
  close(d.mean, 3.5, 1e-12, 'mean');
  close(d.sigma, Math.sqrt(35 / 12), 1e-12, 'σ');
  const m = moments(d.grid);
  close(m.total, 1, 1e-12, 'total probability');
  close(m.mean, 3.5, 1e-12, 'grid mean');
  close(m.sigma, Math.sqrt(35 / 12), 1e-12, 'grid σ');
});

test('the convolution of two dice is the dice grid, 1, 2, …, 6, …, 1 out of 36 on the sums 2 … 12', () => {
  const sum = convolve(die().grid, die().grid);
  assert.equal(sum.x0, 2);
  assert.equal(sum.dx, 1);
  assert.equal(sum.p.length, 11);
  [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].forEach((c, i) => close(sum.p[i], c / 36, 1e-15, `s=${i + 2}`));
  const m = moments(sum);
  close(m.mean, 7, 1e-12, 'mean');
  close(m.variance, 35 / 6, 1e-12, 'variance');
});

test('the mean and variance of a convolution are the sums of those of its parts', () => {
  const a = { x0: -1, dx: 0.5, p: [0.5, 0.2, 0, 0.3] };
  const b = { x0: 2, dx: 0.5, p: [0.1, 0.6, 0.05, 0.25] };
  const ma = moments(a); const mb = moments(b);
  const m = moments(convolve(a, b));
  close(m.total, 1, 1e-12, 'total');
  close(m.mean, ma.mean + mb.mean, 1e-12, 'mean');
  close(m.variance, ma.variance + mb.variance, 1e-12, 'variance');
  assert.ok(m.sigma < ma.sigma + mb.sigma, 'σ is less than the linear sum');
});

test('convolving grids with different steps is refused', () => {
  assert.throws(() => convolve({ x0: 0, dx: 1, p: [1] }, { x0: 0, dx: 0.5, p: [1] }), /step/);
});

test('the same seed gives the same draws, and another seed different ones', () => {
  const a = createRng(12345); const b = createRng(12345); const c = createRng(12346);
  const seqA = Array.from({ length: 50 }, a);
  assert.deepEqual(Array.from({ length: 50 }, b), seqA);
  assert.notDeepEqual(Array.from({ length: 50 }, c), seqA);
  for (const u of seqA) assert.ok(u >= 0 && u < 1, `${u} in [0, 1)`);
  assert.deepEqual(drawSums(die(), die(), createRng(7), 200), drawSums(die(), die(), createRng(7), 200));
});

test('seeded draws of two dice land on 2 … 12 in the proportions 1 … 6 … 1 out of 36, with σ near √(35/6)', () => {
  const n = 72000;
  const sums = drawSums(die(), die(), createRng(2026), n);
  assert.equal(sums.length, n);
  const tally = new Array(13).fill(0);
  for (const s of sums) { assert.ok(Number.isInteger(s) && s >= 2 && s <= 12, `${s}`); tally[s] += 1; }
  [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].forEach((c, i) => {
    const expected = (c / 36) * n;
    close(tally[i + 2], expected, 5 * Math.sqrt(expected), `s=${i + 2}`);
  });
  const st = sampleStats(sums);
  assert.equal(st.n, n);
  close(st.mean, 7, 0.03, 'mean');
  close(st.sigma, Math.sqrt(35 / 6), 0.03, 'σ');
});

test('sample statistics use the n − 1 standard deviation, and have no σ below two samples', () => {
  const st = sampleStats([2, 4, 4, 4, 5, 5, 7, 9]);
  close(st.mean, 5, 1e-12, 'mean');
  close(st.sigma, Math.sqrt(32 / 7), 1e-12, 'σ');
  assert.ok(Number.isNaN(sampleStats([3]).sigma));
  assert.equal(sampleStats([]).n, 0);
});

const diceSum = () => { const d = die(); return (rng) => d.sample(rng) + d.sample(rng); };

test('a sample set tallies seeded draws, and one rebuilt from its saved form holds the same draws', () => {
  const set = createSampleSet({ seed: 99, draw: diceSum() });
  set.add(100); set.add(1);
  assert.equal(set.n, 101);
  let total = 0;
  for (const [v, c] of set.tally) { assert.ok(v >= 2 && v <= 12); total += c; }
  assert.equal(total, 101);

  const again = createSampleSet({ ...set.toJSON(), draw: diceSum() });
  assert.deepEqual([...again.tally].sort(), [...set.tally].sort());
  assert.deepEqual(again.stats(), set.stats());
  set.add(10); again.add(10);
  assert.deepEqual([...again.tally].sort(), [...set.tally].sort());
});

test('clearing a sample set empties it, and later draws carry on from the seed instead of repeating', () => {
  const set = createSampleSet({ seed: 5, draw: diceSum() });
  set.add(50);
  const first = [...set.tally].sort();
  set.clear();
  assert.equal(set.n, 0);
  assert.equal(set.tally.size, 0);
  assert.ok(Number.isNaN(set.stats().sigma));
  set.add(50);
  assert.notDeepEqual([...set.tally].sort(), first);
  const again = createSampleSet({ ...set.toJSON(), draw: diceSum() });
  assert.deepEqual([...again.tally].sort(), [...set.tally].sort());
});
