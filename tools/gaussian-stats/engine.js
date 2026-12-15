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
 * Returns { total, mean, variance, sigma }.
 */
export function moments({ x0, dx, p }) {
  let total = 0; let m1 = 0;
  p.forEach((pi, i) => { total += pi; m1 += pi * (x0 + i * dx); });
  const mean = m1 / total;
  let variance = 0;
  p.forEach((pi, i) => { const d = x0 + i * dx - mean; variance += pi * d * d; });
  variance /= total;
  return { total, mean, variance, sigma: Math.sqrt(variance) };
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
 * createSampleSet({ seed, draw, bin = identity, drawn = 0, n = 0 })
 *   draw(rng) -> value   one sample (e.g. X + Y)
 *   bin(value) -> key    the histogram bin a value counts in
 *   drawn, n             a saved position: `drawn` samples have come off the sequence and the
 *                        last `n` of them are in the set (Clear sets n to 0 but not drawn, so
 *                        later draws carry on instead of repeating). The set replays them.
 * Returns { seed, drawn, n, tally: Map(key -> count), stats() -> { n, mean, sigma },
 *   add(k), clear(), toJSON() -> { seed, drawn, n } }.
 * The samples themselves are not kept: the set is a summary, regenerated from its seed.
 */
export function createSampleSet({ seed, draw, bin = (v) => v, drawn = 0, n = 0 }) {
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
