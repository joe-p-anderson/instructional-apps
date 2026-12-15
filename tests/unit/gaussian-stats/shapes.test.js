import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, convolve, createRng, densityAt, flipAndSlide, gridStep, moments, normal, shape } from '../../../tools/gaussian-stats/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('a Gaussian of σ = 20 ms: its grid density integrates to 1 with mean 0 and σ 20', () => {
  const g = shape('gaussian', { sigma: 20, dx: 0.5 });
  assert.equal(g.mean, 0);
  assert.equal(g.sigma, 20);
  const m = moments(g.grid);
  close(m.total, 1, 1e-12, 'total');
  close(m.mean, 0, 1e-9, 'mean');
  close(m.sigma, 20, 1e-3, 'σ');
});

/** The first and last x where the grid holds more than `eps` of mass per step. */
const ends = ({ x0, dx, p }, eps = 1e-9) => {
  const first = p.findIndex((v) => v > eps);
  const last = p.findLastIndex((v) => v > eps);
  return [x0 + first * dx, x0 + last * dx];
};

test('the abstract shapes at σ = 20 ms integrate to 1 with their closed-form mean, σ and extent', () => {
  const dx = 0.25;
  const cases = [
    // id, mean, [lo, hi] of the support (closed forms: uniform ±σ√3, triangular ±σ√6, exponential from 0)
    ['uniform', 0, [-20 * Math.sqrt(3), 20 * Math.sqrt(3)]],
    ['triangular', 0, [-20 * Math.sqrt(6), 20 * Math.sqrt(6)]],
    ['exponential', 20, [0, null]],
  ];
  for (const [id, mean, [lo, hi]] of cases) {
    const sh = shape(id, { sigma: 20, dx });
    close(sh.mean, mean, 1e-12, `${id} mean`);
    close(sh.sigma, 20, 1e-12, `${id} σ`);
    const m = moments(sh.grid);
    close(m.total, 1, 1e-12, `${id} total`);
    close(m.mean, mean, 0.02, `${id} grid mean`);
    close(m.sigma, 20, 0.02, `${id} grid σ`);
    const [a, b] = ends(sh.grid);
    close(a, lo, dx, `${id} starts`);
    if (hi != null) close(b, hi, dx, `${id} ends`);
  }
});

test('the bimodal shape has two peaks either side of its mean, and σ as chosen', () => {
  const sh = shape('bimodal', { sigma: 20, dx: 0.25 });
  const m = moments(sh.grid);
  close(sh.mean, 0, 1e-12, 'mean');
  close(m.total, 1, 1e-12, 'total');
  close(m.mean, 0, 1e-6, 'grid mean');
  close(m.sigma, 20, 1e-3, 'grid σ');
  const { x0, dx, p } = sh.grid;
  const at = (x) => p[Math.round((x - x0) / dx)];
  const peak = Math.max(...p);
  assert.ok(at(0) < peak / 4, 'a dip in the middle');
  const iPeak = p.indexOf(peak);
  assert.ok(Math.abs(x0 + iPeak * dx) > 10, 'the peaks sit away from the mean');
});

/** The skewness E[(X − μ)³]/σ³ of a grid density. */
const skewness = (grid) => {
  const { mean, sigma } = moments(grid);
  let m3 = 0;
  grid.p.forEach((pi, i) => { m3 += pi * (grid.x0 + i * grid.dx - mean) ** 3; });
  return m3 / sigma ** 3;
};
const defaultSigma = (id) => SHAPES.find((s) => s.value === id).sigma;

test('each reaction delay is right-skewed: mean 200 ms, σ 36 ms, skewness 2(τ/σ)³ ≈ 1.15 of an exponentially modified Gaussian', () => {
  for (const id of ['startDelay', 'stopDelay']) {
    assert.equal(defaultSigma(id), 36, `${id} default σ`);
    const sh = shape(id, { sigma: 36, dx: 0.5 });
    close(sh.mean, 200, 1e-9, `${id} mean`);
    const m = moments(sh.grid);
    close(m.total, 1, 1e-12, `${id} total`);
    close(m.mean, 200, 0.01, `${id} grid mean`);
    close(m.sigma, 36, 0.01, `${id} grid σ`);
    close(skewness(sh.grid), 2 * 0.83205 ** 3, 0.01, `${id} skewness`);
  }
});

test('the start delay, subtracted, is the start delay mirrored: mean −200 ms, skewed left; it is offered for Y only', () => {
  const sh = shape('startDelaySubtracted', { sigma: 36, dx: 0.5 });
  close(sh.mean, -200, 1e-9, 'mean');
  const m = moments(sh.grid);
  close(m.mean, -200, 0.01, 'grid mean');
  close(m.sigma, 36, 0.01, 'grid σ');
  close(skewness(sh.grid), -2 * 0.83205 ** 3, 0.01, 'skewness');
  const subtracted = SHAPES.filter((s) => s.yOnly).map((s) => s.value);
  assert.deepEqual(subtracted, ['startDelaySubtracted']);
});

test('the timing error (stop − start) is symmetric with mean 0, and σ = √2 × 36 ms by default', () => {
  assert.ok(Math.abs(defaultSigma('timingError') - 36 * Math.SQRT2) < 0.5, 'default σ');
  const sh = shape('timingError', { sigma: 36 * Math.SQRT2, dx: 0.5 });
  close(sh.mean, 0, 1e-12, 'mean');
  const m = moments(sh.grid);
  close(m.total, 1, 1e-12, 'total');
  close(m.mean, 0, 1e-6, 'grid mean');
  close(m.sigma, 36 * Math.SQRT2, 0.01, 'grid σ');
  close(skewness(sh.grid), 0, 1e-6, 'skewness');
  const { x0, dx, p } = sh.grid;
  close(x0 + (p.length - 1) * dx, -x0, 1e-9, 'the grid is centred on 0');
  p.forEach((v, i) => close(v, p[p.length - 1 - i], 1e-12, `mirror at ${i}`));
});

test('the stopwatch resolution is uniform over ±5 ms by default', () => {
  close(defaultSigma('resolution'), 10 / Math.sqrt(12), 1e-12, 'default σ');
  const sh = shape('resolution', { sigma: defaultSigma('resolution'), dx: 0.25 });
  close(sh.mean, 0, 1e-12, 'mean');
  const [a, b] = ends(sh.grid);
  close(a, -5, 0.25, 'starts');
  close(b, 5, 0.25, 'ends');
});

test('the Error sources are grouped apart from the abstract shapes', () => {
  const group = (g) => SHAPES.filter((s) => s.group === g).map((s) => s.value);
  assert.deepEqual(group('source'), ['startDelay', 'stopDelay', 'timingError', 'resolution', 'startDelaySubtracted']);
  assert.deepEqual(group('abstract'), ['uniform', 'triangular', 'exponential', 'bimodal', 'gaussian']);
});

test('rescaling any shape to a chosen σ from 2 to 60 ms gives that σ, exactly and on its grid', () => {
  for (const { value } of SHAPES) {
    for (const sigma of [2, 7.5, 60]) {
      const sh = shape(value, { sigma, dx: sigma / 10 });
      assert.equal(sh.sigma, sigma, `${value} at ${sigma}`);
      const m = moments(sh.grid);
      close(m.total, 1, 1e-12, `${value} at ${sigma}: total`);
      close(m.sigma / sigma, 1, 2e-3, `${value} at ${sigma}: grid σ`);
      close(m.mean, sh.mean, 2e-3 * sigma, `${value} at ${sigma}: grid mean`);
    }
  }
});

const forX = SHAPES.filter((s) => !s.yOnly);
const PAIR_SIGMAS = [[20, 2], [36, 60], [5, 20]];

test('for every pair of shapes, the convolution has mean μ_X + μ_Y and variance σ_X² + σ_Y², on the grid the Mode uses', () => {
  for (const x of forX) {
    for (const y of SHAPES) {
      for (const [sx, sy] of PAIR_SIGMAS) {
        const dx = gridStep(sx, sy);
        const X = shape(x.value, { sigma: sx, dx });
        const Y = shape(y.value, { sigma: sy, dx });
        const m = moments(convolve(X.grid, Y.grid));
        const what = `${x.value} (${sx}) + ${y.value} (${sy})`;
        close(m.total, 1, 1e-9, `${what}: total`);
        close(m.mean, X.mean + Y.mean, 0.01 * Math.hypot(sx, sy), `${what}: mean`);
        close(m.variance / (sx * sx + sy * sy), 1, 3e-3, `${what}: variance`);
      }
    }
  }
});

test('the grid step keeps every shape at least 8 steps per σ, and grids of a few thousand steps at most', () => {
  for (const [a, b] of [[2, 60], [60, 60], [2, 2], [20, 2.9]]) {
    const dx = gridStep(a, b);
    assert.ok(dx <= Math.min(a, b) / 8 + 1e-12, `${a}, ${b}: ${dx}`);
    assert.ok(dx >= Math.max(a, b) / 300, `${a}, ${b}: not needlessly fine (${dx})`);
  }
});

test('for every pair of shapes, a large seeded sample of X + Y agrees with the convolution, bin by bin', () => {
  const n = 40000;
  const [sx, sy] = [20, 30];
  const dx = gridStep(sx, sy);
  const w = 10; // bin width, ms (a whole number of steps)
  for (const x of forX) {
    for (const y of SHAPES) {
      const X = shape(x.value, { sigma: sx, dx });
      const Y = shape(y.value, { sigma: sy, dx });
      const sum = convolve(X.grid, Y.grid);
      const expected = new Map();
      // Bins whose edges sit half a step off the lattice are whole cells of the grid.
      const binOf = (v) => Math.floor((v - dx / 2) / w);
      sum.p.forEach((pi, i) => {
        const k = binOf(sum.x0 + i * dx);
        expected.set(k, (expected.get(k) ?? 0) + pi);
      });
      const rng = createRng(4120);
      const seen = new Map();
      for (let i = 0; i < n; i += 1) {
        const k = binOf(X.sample(rng) + Y.sample(rng));
        seen.set(k, (seen.get(k) ?? 0) + 1);
      }
      for (const k of new Set([...expected.keys(), ...seen.keys()])) {
        const e = (expected.get(k) ?? 0) * n;
        const o = seen.get(k) ?? 0;
        // 5σ of counting, plus 0.15% of n for the grid's step (a jump, as at the exponential's 0, is
        // smeared over one step)
        assert.ok(Math.abs(o - e) <= 5 * Math.sqrt(e) + 0.0015 * n, `${x.value} + ${y.value}, bin ${k * w} ms: ${o} seen, ${e.toFixed(1)} expected`);
      }
    }
  }
});

test('a standard normal draw has mean 0 and σ 1', () => {
  const rng = createRng(1);
  let s = 0; let s2 = 0;
  const n = 100000;
  for (let i = 0; i < n; i += 1) { const v = normal(rng); s += v; s2 += v * v; }
  close(s / n, 0, 0.02, 'mean');
  close(Math.sqrt(s2 / n), 1, 0.01, 'σ');
});

test('the Flip and slide area at z equals the convolution at z, for z on the grid and between its points', () => {
  const dx = gridStep(36, 20);
  const pairs = [['startDelay', 'startDelaySubtracted'], ['uniform', 'exponential'], ['bimodal', 'triangular']];
  for (const [a, b] of pairs) {
    const f = shape(a, { sigma: 36, dx }).grid;
    const g = shape(b, { sigma: 20, dx }).grid;
    const h = convolve(f, g);
    for (const k of [Math.floor(h.p.length * 0.3), Math.floor(h.p.length * 0.5), Math.floor(h.p.length * 0.6)]) {
      const z = h.x0 + k * dx;
      const slide = flipAndSlide(f, g, z);
      close(slide.area, h.p[k] / dx, 1e-12, `${a} ⊛ ${b} at z = ${z}`);
      const zOff = z + 0.37 * dx;
      close(flipAndSlide(f, g, zOff).area, densityAt(h, zOff), 1e-12, `${a} ⊛ ${b} at z = ${zOff}`);
    }
  }
});

test('the Flip and slide gives f(x), g(z − x) and their product on a window of x, in ms⁻¹ and ms⁻²', () => {
  const dx = 1;
  const f = shape('uniform', { sigma: 10 / Math.sqrt(3), dx }).grid; // uniform on ±10: f = 1/20 inside
  const g = shape('uniform', { sigma: 5 / Math.sqrt(3), dx }).grid; // uniform on ±5: g = 1/10 inside
  const slide = flipAndSlide(f, g, 12, { lo: -30, hi: 30 });
  assert.equal(slide.dx, 1);
  assert.equal(slide.x0, -30);
  assert.equal(slide.f.length, 61);
  const at = (arr, x) => arr[Math.round((x - slide.x0) / slide.dx)];
  close(at(slide.f, 0), 1 / 20, 1e-12, 'f inside');
  close(at(slide.f, 20), 0, 1e-12, 'f outside');
  close(at(slide.g, 12), 1 / 10, 1e-12, 'g(z − x) at x = z');
  close(at(slide.g, 9), 1 / 10, 1e-12, 'g(z − x) at x = z − 3');
  close(at(slide.g, 0), 0, 1e-12, 'g(z − x) far from z');
  close(at(slide.product, 9), 1 / 200, 1e-12, 'product where they overlap');
  close(at(slide.product, 0), 0, 1e-12, 'product where they do not');
  // the overlap is x from 7 to 10: area 3 ms × 1/200 ms⁻², give or take the grid's edge cells
  close(slide.area, 3 / 200, 1 / 200, 'area');
});

test('the stop delay plus the start delay, subtracted, is the timing error: symmetric about 0', () => {
  const dx = gridStep(36, 36);
  const h = convolve(shape('stopDelay', { sigma: 36, dx }).grid, shape('startDelaySubtracted', { sigma: 36, dx }).grid);
  const m = moments(h);
  close(m.mean, 0, 1e-6, 'mean');
  close(m.sigma, 36 * Math.SQRT2, 0.05, 'σ');
  close(h.x0 + (h.p.length - 1) * dx, -h.x0, 1e-9, 'centred on 0');
  h.p.forEach((v, i) => close(v, h.p[h.p.length - 1 - i], 1e-12, `mirror at ${i}`));
});
