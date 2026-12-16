// Gaussian Statistics Tool: the pure statistics engine. No DOM.

/** Every way two dice with `faces` faces can fall: the sums 2 … 2·faces and how many cells give each. */
export function diceCounts(faces = 6) {
  const sums = [];
  const counts = [];
  for (let s = 2; s <= 2 * faces; s += 1) {
    sums.push(s);
    counts.push(cellsForSum(s, faces).length);
  }
  return { sums, counts, total: faces * faces };
}

/** The cells [x, y] of the faces × faces grid whose faces add to s: its anti-diagonal. */
export function cellsForSum(s, faces = 6) {
  const cells = [];
  for (let x = 1; x <= faces; x += 1) {
    const y = s - x;
    if (y >= 1 && y <= faces) cells.push([x, y]);
  }
  return cells;
}

/**
 * The moments of a grid density { x0, dx, p }: p[i] is the probability at x0 + i·dx.
 * Returns { total, mean, variance, sigma, skewness } (skewness: third central moment / σ³).
 */
export function moments({ x0, dx, p }) {
  let total = 0; let m1 = 0;
  p.forEach((pi, i) => { total += pi; m1 += pi * (x0 + i * dx); });
  const mean = m1 / total;
  let variance = 0; let m3 = 0;
  p.forEach((pi, i) => { const d = x0 + i * dx - mean; variance += pi * d * d; m3 += pi * d * d * d; });
  variance /= total;
  const sigma = Math.sqrt(variance);
  return { total, mean, variance, sigma, skewness: m3 / total / sigma ** 3 };
}

/** A fair die with `faces` faces: its grid density, exact mean and σ, and a sampler. */
export function die(faces = 6) {
  const mean = (faces + 1) / 2;
  const sigma = Math.sqrt((faces * faces - 1) / 12);
  return {
    id: 'die',
    discrete: true,
    grid: { x0: 1, dx: 1, p: Array(faces).fill(1 / faces) },
    mean,
    sigma,
    sample: (rng) => 1 + Math.floor(rng() * faces),
  };
}

/**
 * The density of X + Y from the grid densities of independent X and Y (the discrete
 * convolution). Both grids must share one step dx; the result starts at a.x0 + b.x0.
 */
export function convolve(a, b) {
  if (Math.abs(a.dx - b.dx) > 1e-12 * Math.max(Math.abs(a.dx), Math.abs(b.dx))) {
    throw new RangeError(`convolve: grids need the same step (${a.dx} and ${b.dx})`);
  }
  const p = new Array(a.p.length + b.p.length - 1).fill(0);
  a.p.forEach((pa, i) => { if (pa) b.p.forEach((pb, j) => { p[i + j] += pa * pb; }); });
  return { x0: a.x0 + b.x0, dx: a.dx, p };
}

/**
 * A seeded generator of uniform numbers in [0, 1) (mulberry32): the same seed always gives the
 * same sequence, so a Run's draws come back from its seed. Returns rng() -> number.
 */
export function createRng(seed) {
  let a = (Math.trunc(Number(seed)) || 0) >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The largest seed newSeed() gives; seeds are integers 1 … SEED_MAX. */
export const SEED_MAX = 2 ** 31 - 1;

/** A fresh seed for a new Run, from `random` (Math.random by default). */
export const newSeed = (random = Math.random) => 1 + Math.floor(random() * SEED_MAX);

/** n draws of X + Y, each X and Y drawn with its shape's sampler from rng, in that order. */
export function drawSums(x, y, rng, n) {
  const out = new Array(n);
  for (let i = 0; i < n; i += 1) out[i] = x.sample(rng) + y.sample(rng);
  return out;
}

/**
 * Running sums for sample statistics: emptyStats() -> { n, sum, sumSq }, addStats(acc, values)
 * adds values in place and returns acc. Shift-free, which is ample for the few-digit values here.
 */
export const emptyStats = () => ({ n: 0, sum: 0, sumSq: 0 });
export function addStats(acc, values) {
  for (const v of values) { acc.n += 1; acc.sum += v; acc.sumSq += v * v; }
  return acc;
}

/**
 * { n, mean, sigma } of a sample (an array, or running sums from addStats): sigma is the
 * n − 1 sample standard deviation, NaN below two values; mean is NaN for none.
 */
export function sampleStats(values) {
  const { n, sum, sumSq } = Array.isArray(values) ? addStats(emptyStats(), values) : values;
  const mean = n ? sum / n : NaN;
  const sigma = n >= 2 ? Math.sqrt(Math.max(0, (sumSq - n * mean * mean) / (n - 1))) : NaN;
  return { n, mean, sigma };
}

/**
 * A sample set: draws from one seeded sequence, tallied by bin, with running statistics.
 * createSampleSet({ seed, draw, bin = identity, drawn = 0, n = 0, onKeep })
 *   draw(rng) -> value   one sample (e.g. X + Y)
 *   bin(value) -> key    the histogram bin a value counts in
 *   onKeep(value)        optional: called for each sample that goes into the set, right after
 *                        its draw (createPairSet uses it to keep the (x, y) points)
 *   drawn, n             a saved position: `drawn` samples have come off the sequence and the
 *                        last `n` of them are in the set (Clear sets n to 0 but not drawn, so
 *                        later draws carry on instead of repeating). The set replays them.
 * Returns { seed, drawn, n, tally: Map(key -> count), stats() -> { n, mean, sigma },
 *   add(k), clear(), toJSON() -> { seed, drawn, n } }.
 * The samples themselves are not kept: the set is a summary, regenerated from its seed.
 */
export function createSampleSet({ seed, draw, bin = (v) => v, drawn = 0, n = 0, onKeep }) {
  const rng = createRng(seed);
  const set = { seed, drawn: 0, n: 0, tally: new Map() };
  let acc = emptyStats();
  const take = (k, keep) => {
    for (let i = 0; i < k; i += 1) {
      const v = draw(rng);
      if (keep) {
        const key = bin(v);
        set.tally.set(key, (set.tally.get(key) ?? 0) + 1);
        addStats(acc, [v]);
        onKeep?.(v);
      }
    }
    set.drawn += k;
    if (keep) set.n += k;
  };
  set.add = (k) => take(Math.max(0, Math.trunc(k)), true);
  set.clear = () => { set.n = 0; set.tally = new Map(); acc = emptyStats(); };
  set.stats = () => sampleStats(acc);
  set.toJSON = () => ({ seed: set.seed, drawn: set.drawn, n: set.n });
  const kept = Math.min(Math.max(0, Math.trunc(n)), Math.max(0, Math.trunc(drawn)));
  take(Math.max(0, Math.trunc(drawn)) - kept, false);
  take(kept, true);
  return set;
}

/**
 * The sample set of X + Y that also keeps each kept draw's (x, y) point, for the Joint plane
 * (ticket 04). The tally bins x + y by w ([k·w, (k + 1)·w)), as the binned histogram does.
 * createPairSet({ seed, X, Y, w, drawn = 0, n = 0 }): X, Y shapes (anything with sample(rng));
 * drawn, n as createSampleSet. Returns that set plus
 *   points() -> { x, y }        Float64Arrays of the n points in the set (views; don't keep them)
 *   band(z) -> { k, w, lo, hi, count }  the band lo ≤ x + y < hi of the bin holding z, and the
 *                               points counted in it (counted from the points, not the tally)
 * The draws are the same as createSampleSet's with draw = X.sample(rng) + Y.sample(rng).
 */
export function createPairSet({ seed, X, Y, w, drawn = 0, n = 0 }) {
  let xs = new Float64Array(1024);
  let ys = new Float64Array(1024);
  let len = 0;
  let lastX = 0;
  let lastY = 0;
  const draw = (rng) => { lastX = X.sample(rng); lastY = Y.sample(rng); return lastX + lastY; };
  const onKeep = () => {
    if (len === xs.length) {
      const grow = (a) => { const b = new Float64Array(a.length * 2); b.set(a); return b; };
      xs = grow(xs);
      ys = grow(ys);
    }
    xs[len] = lastX;
    ys[len] = lastY;
    len += 1;
  };
  const set = createSampleSet({ seed, draw, bin: (v) => Math.floor(v / w), drawn, n, onKeep });
  const clear = set.clear;
  set.clear = () => { clear(); len = 0; };
  set.points = () => ({ x: xs.subarray(0, len), y: ys.subarray(0, len) });
  set.band = (z) => {
    const k = Math.floor(z / w);
    let count = 0;
    for (let i = 0; i < len; i += 1) if (Math.floor((xs[i] + ys[i]) / w) === k) count += 1;
    return { k, w, lo: k * w, hi: (k + 1) * w, count };
  };
  return set;
}

// ── Continuous shapes (ticket 03): the Error sources and the abstract shapes ──
//
// Units are ms throughout. Every continuous shape is built on a lattice of step dx anchored at
// 0 (its grid's x0 is a whole number of steps), so any two shapes built with one dx convolve,
// and the Flip and slide product lines up with the convolution.

/** A standard normal draw from rng (Box–Muller, two uniforms per draw). */
export function normal(rng) {
  const u = 1 - rng(); // (0, 1]
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** A grid of step dx from a density pdf(x) over [lo, hi]: masses pdf(x)·dx, normalised to 1. */
function gridFromPdf(pdf, lo, hi, dx) {
  const k0 = Math.floor(lo / dx);
  const k1 = Math.ceil(hi / dx);
  const p = [];
  for (let k = k0; k <= k1; k += 1) p.push(Math.max(0, pdf(k * dx)));
  return normalised({ x0: k0 * dx, dx, p });
}

/** A grid of step dx from a distribution function cdf(x) over [lo, hi]: the mass of each cell. */
function gridFromCdf(cdf, lo, hi, dx) {
  const k0 = Math.floor(lo / dx);
  const k1 = Math.ceil(hi / dx);
  const p = [];
  for (let k = k0; k <= k1; k += 1) p.push(Math.max(0, cdf((k + 0.5) * dx) - cdf((k - 0.5) * dx)));
  return normalised({ x0: k0 * dx, dx, p });
}

function normalised(grid) {
  const total = grid.p.reduce((a, b) => a + b, 0);
  return { ...grid, p: grid.p.map((v) => v / total) };
}

/** The Gaussian density of mean mu and σ s, as a function of x (the one copy in the Tool). */
export const gaussPdf = (mu, s) => (x) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));

function gaussian({ sigma, dx, mean = 0 }) {
  return {
    mean,
    sigma,
    grid: gridFromPdf(gaussPdf(mean, sigma), mean - 9 * sigma, mean + 9 * sigma, dx),
    sample: (rng) => mean + sigma * normal(rng),
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Uniform on mean ± σ√3. */
function uniform({ sigma, dx, mean = 0 }) {
  const a = sigma * Math.sqrt(3);
  return {
    mean,
    sigma,
    grid: gridFromCdf((x) => clamp01((x - mean + a) / (2 * a)), mean - a - dx, mean + a + dx, dx),
    sample: (rng) => mean + a * (2 * rng() - 1),
  };
}

/** Symmetric triangle on ±σ√6 (the sum of two uniforms). */
function triangular({ sigma, dx }) {
  const a = sigma * Math.sqrt(6);
  const cdf = (x) => {
    if (x <= -a) return 0;
    if (x >= a) return 1;
    return x < 0 ? (x + a) ** 2 / (2 * a * a) : 1 - (a - x) ** 2 / (2 * a * a);
  };
  return { mean: 0, sigma, grid: gridFromCdf(cdf, -a - dx, a + dx, dx), sample: (rng) => a * (rng() + rng() - 1) };
}

/** Exponential from 0 with mean (and σ) τ = sigma. */
function exponential({ sigma, dx }) {
  const cdf = (x) => (x <= 0 ? 0 : 1 - Math.exp(-x / sigma));
  return { mean: sigma, sigma, grid: gridFromCdf(cdf, 0, 30 * sigma, dx), sample: (rng) => -sigma * Math.log(1 - rng()) };
}

/**
 * Two equal Gaussian humps at ±a, each of width a/3 (well apart): σ² = a² + a²/9, so a = 3σ/√10.
 */
function bimodal({ sigma, dx }) {
  const a = (3 * sigma) / Math.sqrt(10);
  const w = a / 3;
  const left = gaussPdf(-a, w);
  const right = gaussPdf(a, w);
  return {
    mean: 0,
    sigma,
    grid: gridFromPdf((x) => (left(x) + right(x)) / 2, -a - 9 * w, a + 9 * w, dx),
    sample: (rng) => (rng() < 0.5 ? -a : a) + w * normal(rng),
  };
}

/**
 * The grid step for shapes of these σ's: the largest of 1, 2, 2.5, 5 × 10^k at most min σ / 8,
 * so every shape has at least 8 steps per σ.
 */
export function gridStep(...sigmas) {
  const target = Math.min(...sigmas) / 8;
  const decade = 10 ** Math.floor(Math.log10(target));
  return [5, 2.5, 2, 1].map((m) => m * decade).find((v) => v <= target * (1 + 1e-12));
}

/** The grid of −X from the grid of X. */
export function mirror({ x0, dx, p }) {
  return { x0: -(Math.round(x0 / dx) + p.length - 1) * dx, dx, p: [...p].reverse() };
}

/** The grid without its leading and trailing masses below eps (still on its lattice). */
function trim({ x0, dx, p }, eps = 1e-11) {
  let a = 0; let b = p.length - 1;
  while (a < b && p[a] < eps) a += 1;
  while (b > a && p[b] < eps) b -= 1;
  return normalised({ x0: (Math.round(x0 / dx) + a) * dx, dx, p: p.slice(a, b + 1) });
}

/**
 * The reaction delay (start or stop), tuned for hand timing: an exponentially modified Gaussian
 * (a Gaussian plus an independent exponential tail) with mean 200 ms. Its Gaussian part has
 * σ_g = 0.5547 σ and its tail τ = 0.83205 σ (0.5547² + 0.83205² = 1), so rescaling keeps the
 * shape; at the default σ = 36 ms, σ_g ≈ 20 ms and τ ≈ 30 ms, and the skewness is 2(τ/σ)³ ≈ 1.15.
 * One start–stop pair then has a timing error of σ = √2 · 36 ≈ 51 ms (a few hundredths of a s).
 */
export const DELAY = { mean: 200, sigma: 36, gaussPart: 0.5547, tailPart: 0.83205 };

function delay({ sigma, dx }) {
  const sg = DELAY.gaussPart * sigma;
  const tau = DELAY.tailPart * sigma;
  const mg = DELAY.mean - tau;
  const g = gridFromPdf(gaussPdf(mg, sg), mg - 9 * sg, mg + 9 * sg, dx);
  const e = gridFromCdf((x) => (x <= 0 ? 0 : 1 - Math.exp(-x / tau)), 0, 26 * tau, dx);
  return {
    mean: DELAY.mean,
    sigma,
    grid: trim(convolve(g, e)),
    sample: (rng) => mg + sg * normal(rng) - tau * Math.log(1 - rng()),
  };
}

/** The start delay, subtracted: −(start delay), so X + Y is X − start. */
function delaySubtracted(opts) {
  const d = delay(opts);
  return { mean: -d.mean, sigma: d.sigma, grid: mirror(d.grid), sample: (rng) => -d.sample(rng) };
}

/** The timing error, stop delay − start delay, each of σ/√2: symmetric, mean 0. */
function timingError({ sigma, dx }) {
  const d = delay({ sigma: sigma / Math.SQRT2, dx });
  return { mean: 0, sigma, grid: trim(convolve(d.grid, mirror(d.grid))), sample: (rng) => d.sample(rng) - d.sample(rng) };
}

/** Stopwatch resolution: uniform, ±5 ms for a display reading to 0.01 s (σ = 10/√12 ms). */
const RESOLUTION_HALF_WIDTH = 5;

const BUILDERS = {
  startDelay: delay,
  stopDelay: delay,
  timingError,
  resolution: uniform,
  startDelaySubtracted: delaySubtracted,
  uniform,
  triangular,
  exponential,
  bimodal,
  gaussian,
};

/**
 * A continuous shape rescaled to σ = sigma, on a grid of step dx:
 * shape(id, { sigma, dx }) -> { id, label, discrete: false, grid, mean, sigma, sample(rng) }.
 */
export function shape(id, { sigma, dx }) {
  const info = SHAPES.find((s) => s.value === id);
  if (!info) throw new RangeError(`shape: no shape '${id}'`);
  return { id, label: info.label, discrete: false, ...BUILDERS[id]({ sigma, dx }) };
}

/**
 * The shapes the student chooses from: value, label, group ('source' for the Error sources,
 * 'abstract'), default σ in ms, and yOnly for the one offered for Y alone.
 */
export const SHAPES = [
  { value: 'startDelay', label: 'Start delay', group: 'source', sigma: DELAY.sigma },
  { value: 'stopDelay', label: 'Stop delay', group: 'source', sigma: DELAY.sigma },
  { value: 'timingError', label: 'Timing error (stop − start)', group: 'source', sigma: Math.round(DELAY.sigma * Math.SQRT2) },
  { value: 'resolution', label: 'Stopwatch resolution', group: 'source', sigma: (2 * RESOLUTION_HALF_WIDTH) / Math.sqrt(12) },
  { value: 'startDelaySubtracted', label: 'Start delay, subtracted', group: 'source', sigma: DELAY.sigma, yOnly: true },
  { value: 'uniform', label: 'Uniform', group: 'abstract', sigma: 20 },
  { value: 'triangular', label: 'Triangular', group: 'abstract', sigma: 20 },
  { value: 'exponential', label: 'Exponential', group: 'abstract', sigma: 20 },
  { value: 'bimodal', label: 'Bimodal', group: 'abstract', sigma: 20 },
  { value: 'gaussian', label: 'Gaussian', group: 'abstract', sigma: 20 },
];

/** The density (per unit of x) of a grid at any x: its masses / dx, linear between points; 0 off it. */
export function densityAt({ x0, dx, p }, x) {
  const t = (x - x0) / dx;
  const i = Math.floor(t);
  const fr = t - i;
  const at = (k) => (k >= 0 && k < p.length ? p[k] : 0);
  return (at(i) * (1 - fr) + at(i + 1) * fr) / dx;
}

/** The x range [lo, hi] of a grid where its density is at least `frac` of its peak. */
export function extent({ x0, dx, p }, frac = 1e-3) {
  const top = Math.max(...p) * frac;
  const first = p.findIndex((v) => v >= top);
  const last = p.findLastIndex((v) => v >= top);
  return [x0 + first * dx, x0 + last * dx];
}

/**
 * Flip and slide at z, from the grids of f and g (one step dx):
 * flipAndSlide(f, g, z, { lo, hi }) -> { x0, dx, f, g, product, area }
 *   f[k], g[k], product[k]  f(x), g(z − x) (ms⁻¹) and f(x)·g(z − x) (ms⁻²) at x = x0 + k·dx, for
 *                           the lattice points of [lo, hi] (default: f's grid)
 *   area                    ∫ f(x) g(z − x) dx over all x, which is h(z), the density of X + Y
 *                           at z (ms⁻¹): exactly the convolution's density there.
 */
export function flipAndSlide(f, g, z, { lo = f.x0, hi = f.x0 + (f.p.length - 1) * f.dx } = {}) {
  const { dx } = f;
  let area = 0;
  f.p.forEach((pf, i) => { if (pf) area += pf * densityAt(g, z - (f.x0 + i * dx)); });
  const k0 = Math.floor(lo / dx + 1e-9);
  const k1 = Math.ceil(hi / dx - 1e-9);
  const out = { x0: k0 * dx, dx, f: [], g: [], product: [], area };
  for (let k = k0; k <= k1; k += 1) {
    const x = k * dx;
    const fx = densityAt(f, x);
    const gx = densityAt(g, z - x);
    out.f.push(fx);
    out.g.push(gx);
    out.product.push(fx * gx);
  }
  return out;
}

// ── The CLT (ticket 06): n-fold convolution of one parent ──

/** The CLT Mode's parents: the die, then every Error source and abstract shape (but the subtracted start delay, Y's alone). */
export const CLT_PARENTS = [
  { value: 'die', label: 'Die', group: 'die' },
  ...SHAPES.filter((s) => !s.yOnly).map(({ value, label, group }) => ({ value, label, group })),
];

/**
 * A CLT parent at its default σ: the die (discrete, pips) or a continuous shape (ms) on a grid
 * of about 8 steps per σ. parent(id) -> { id, label, discrete, grid, mean, sigma, sample(rng) }.
 */
export function parent(id) {
  if (id === 'die') return { ...die(6), label: 'Die' };
  const info = SHAPES.find((s) => s.value === id && !s.yOnly);
  if (!info) throw new RangeError(`parent: no parent '${id}'`);
  return shape(id, { sigma: info.sigma, dx: gridStep(info.sigma) });
}

/** Below this mass a lattice point at either end of an n-fold sum is dropped (it keeps the grids short). */
const NFOLD_EPS = 1e-15;

/**
 * The n-fold convolutions of one grid: nFold(grid) -> powers(n), the grid of the sum of n
 * independent draws (n ≥ 1). Each power is the one before convolved with the grid, with its
 * negligible end masses trimmed, and every power is kept, so stepping n one at a time is one
 * convolution each (n = 1 … 50 takes tens of ms for the longest parent).
 */
export function nFold(grid) {
  const base = Float64Array.from(grid.p);
  const k0 = Math.round(grid.x0 / grid.dx);
  const cache = [null, { k0, p: base }];
  const next = ({ k0: a0, p: a }) => {
    const out = new Float64Array(a.length + base.length - 1);
    for (let i = 0; i < a.length; i += 1) {
      const ai = a[i];
      if (ai === 0) continue;
      for (let j = 0; j < base.length; j += 1) out[i + j] += ai * base[j];
    }
    let lo = 0; let hi = out.length - 1;
    while (lo < hi && out[lo] < NFOLD_EPS) lo += 1;
    while (hi > lo && out[hi] < NFOLD_EPS) hi -= 1;
    return { k0: a0 + k0 + lo, p: out.slice(lo, hi + 1) };
  };
  return (n) => {
    const k = Math.max(1, Math.trunc(n));
    while (cache.length <= k) cache.push(next(cache.at(-1)));
    const { k0: at, p } = cache[k];
    const total = p.reduce((s, v) => s + v, 0);
    return { x0: at * grid.dx, dx: grid.dx, p: Array.from(p, (v) => v / total) };
  };
}

/**
 * The map from the sum S of n draws to the quantity shown: q = a + k·S. The sum is S itself,
 * the mean S/n and the standardized z = (S − nμ)/(σ√n), with μ and σ the parent grid's own
 * (so z has mean 0 and σ = 1 exactly). cltMap(parent, n, 'sum' | 'mean' | 'z') -> { a, k }.
 */
export function cltMap(par, n, quantity = 'sum') {
  if (quantity === 'mean') return { a: 0, k: 1 / n };
  if (quantity === 'z') {
    const { mean, sigma } = moments(par.grid);
    const k = 1 / (sigma * Math.sqrt(n));
    return { a: -n * mean * k, k };
  }
  return { a: 0, k: 1 };
}

/**
 * The exact distribution of the sum, the mean or the standardized z of n draws of a parent,
 * from its nFold powers: cltDistribution(parent, powers, n, 'sum' | 'mean' | 'z') ->
 * { grid, mean, sigma, skewness }. The mean's and z's grids are the sum's with x mapped by
 * cltMap (the same masses).
 */
export function cltDistribution(par, powers, n, quantity = 'sum') {
  const sum = powers(n);
  const { a, k } = cltMap(par, n, quantity);
  const grid = k === 1 && a === 0 ? sum : { x0: a + k * sum.x0, dx: k * sum.dx, p: sum.p };
  const { mean, sigma, skewness } = moments(grid);
  return { grid, mean, sigma, skewness };
}
