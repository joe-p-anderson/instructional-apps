// Gaussian Statistics Tool, CLT Mode: the sum or the mean of n draws of one parent, sampled,
// with the exact n-fold convolution and the Gaussian of the same μ and σ laid over it.
//
// Setup: { parent, n, quantity, seed } (any subset). parent is a CLT_PARENTS id (engine.js:
//   'die', the default, every Error source and every abstract shape, each at its default σ);
//   n is 1 … 50 (default 1); quantity is 'sum' (default) or 'mean'; seed is the sampling seed,
//   a whole number (default: a fresh one per mount; serialize() keeps it).
// State (state.snapshot()): mode ('clt'), parent, n, quantity, sigmaParent (the parent's exact
//   σ), sigmaExact (σ of the sum or mean of n, from the exact n-fold convolution), sigmaSampled
//   (sample σ of the drawn sums or means; null below two samples), sigmaSqrtN (σ·√n) and
//   sigmaOverSqrtN (σ/√n) from the parent σ (published for answer keys, never shown as
//   readouts: students find them; ticket 07 adds them as a Revealable layer), samples (how
//   many sums are in the histogram), seed. Units: '' for the die (pips), ms for the shapes.
// Controls: select 'parent' ("Parent"); slider 'n' (1 … 50); radio group 'quantity' ("Sum or
//   mean": Sum, Mean); buttons 'draw1', 'draw100', 'draw10000' (append seeded samples, each the
//   n draws of the parent added up) and 'clear'. Changing the parent or n empties the
//   histogram (the next draws come from a sequence of their own, seeded from the Mode's seed,
//   the parent and n). Sum and Mean show the same draws, so switching keeps the histogram.
// Displays: 'parent' (the parent's density; after Draw 1, the n values drawn marked on its
//   axis) and 'histogram' (the sampled sums or means as densities, the exact distribution and
//   the Gaussian with its μ and σ). The axis follows the width for the sum and stays at the
//   parent's range for the mean. Below them, the σ readouts (DOM text, not a Display).
// serialize() is { parent, n, quantity, seed, drawn, kept }; restore() validates each and
//   replays the draws from the seed.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { sig } from '../../../framework/v1/format.js';
import { CLT_PARENTS, SEED_MAX, cltDistribution, createSampleSet, extent, nFold, newSeed, parent as parentOf } from '../engine.js';
import { densityPlot } from '../density-plot.js';
import { niceStep } from '../axes.js';
import { toolStyles } from '../styles.js';

export const id = 'clt';
export const title = 'CLT';
export const setupKeys = ['parent', 'n', 'quantity', 'seed'];

export const N_MAX = 50;
/** The quantities the histogram can show (ticket 07 adds z). */
export const QUANTITIES = [{ value: 'sum', label: 'Sum' }, { value: 'mean', label: 'Mean' }];
const DEFAULTS = { parent: 'die', n: 1, quantity: 'sum' };
const DRAWS = [1, 100, 10000];
const GROUPS = [['die', 'Die'], ['source', 'Error sources'], ['abstract', 'Abstract shapes']];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  parent: { label: 'Parent', unit: '' },
  n: { label: 'n, draws in each sample', unit: '' },
  quantity: { label: 'Quantity shown (sum or mean)', unit: '' },
  sigmaParent: { label: 'σ of the parent', unit: '' },
  sigmaExact: { label: 'σ of the sum or mean of n (exact)', unit: '' },
  sigmaSampled: { label: 'σ of the sum or mean of n (sampled)', unit: '' },
  sigmaSqrtN: { label: 'σ·√n', unit: '' },
  sigmaOverSqrtN: { label: 'σ/√n', unit: '' },
  samples: { label: 'Samples drawn', unit: '' },
  seed: { label: 'Sampling seed', unit: '' },
};
const SIGMA_KEYS = ['sigmaParent', 'sigmaExact', 'sigmaSampled', 'sigmaSqrtN', 'sigmaOverSqrtN'];

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isParent = (v) => CLT_PARENTS.some((p) => p.value === v);
const isN = (v) => Number.isInteger(v) && v >= 1 && v <= N_MAX;
const isQuantity = (v) => QUANTITIES.some((q) => q.value === v);
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pad = ([lo, hi], f = 0.05) => [lo - f * (hi - lo), hi + f * (hi - lo)];

/** The seed of one (parent, n) sequence, from the Mode's seed: each has draws of its own. */
const streamSeed = (seed, parentId, n) =>
  (seed + Math.imul(n, 0x9E3779B1) + Math.imul(CLT_PARENTS.findIndex((p) => p.value === parentId) + 1, 0x85EBCA77)) >>> 0;

let groups = 0; // radio-group names, unique per instance on a page

/** The Sum / Mean switch: a radio group, one registered Control. */
function quantitySwitch({ value, onChange }) {
  let current = value;
  const name = `gs-quantity-${++groups}`;
  const radios = QUANTITIES.map((q) => h('input', { type: 'radio', name, value: q.value, 'aria-label': q.label }));
  const el = h('div', { class: 'gs-switch', role: 'radiogroup', 'aria-label': 'Sum or mean' },
    radios.map((r, i) => h('label', { class: 'gs-switch-option' }, r, h('span', {}, QUANTITIES[i].label))));
  const render = () => { for (const r of radios) r.checked = r.value === current; };
  const set = (v) => { if (!isQuantity(v)) return; current = v; render(); onChange(v); };
  for (const r of radios) r.addEventListener('change', () => { if (r.checked) set(r.value); });
  render();
  const ctl = createControl({ id: 'quantity', label: 'Sum or mean', el, get: () => current, set });
  ctl.write = (v) => { current = v; render(); }; // restore: no onChange
  return ctl;
}

/** The parent select, its options grouped: the die, the Error sources, the abstract shapes. */
function parentSelect({ value, onChange }) {
  const ctl = select({ id: 'parent', name: 'Parent', options: CLT_PARENTS, value, onChange });
  const sel = ctl.el.querySelector('select');
  for (const [group, label] of GROUPS) {
    const og = h('optgroup', { label });
    for (const o of CLT_PARENTS.filter((p) => p.group === group)) og.append(sel.querySelector(`option[value="${o.value}"]`));
    sel.append(og);
  }
  sel.value = value;
  return ctl;
}

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS, ...setup };
  const changes = createEmitter();
  let seed = isSeed(start.seed) ? start.seed : newSeed();
  let parentId = isParent(start.parent) ? start.parent : DEFAULTS.parent;
  let n = isN(Number(start.n)) ? Number(start.n) : DEFAULTS.n;
  let quantity = isQuantity(start.quantity) ? start.quantity : DEFAULTS.quantity;

  let P = null; // the parent
  let powers = null; // its n-fold convolutions
  let samples = null;
  let w = 1; // bin width of the sum
  let lastDraw = null; // the n values of the latest single draw, while they are on show
  let marks = []; // what the parent plot marks: the values of the last Draw 1

  function newParent() {
    P = parentOf(parentId);
    powers = nFold(P.grid);
  }
  /** A new, empty sample set for the current parent and n (or a saved position in it). */
  function newSamples({ drawn = 0, kept = 0 } = {}) {
    const sum = cltDistribution(P, powers, n, 'sum');
    w = P.discrete ? 1 : niceStep(sum.sigma, 4);
    const draw = (rng) => {
      const values = new Array(n);
      let total = 0;
      for (let i = 0; i < n; i += 1) { values[i] = P.sample(rng); total += values[i]; }
      lastDraw = values;
      return total;
    };
    samples = createSampleSet({ seed: streamSeed(seed, parentId, n), draw,
      bin: P.discrete ? (v) => v : (v) => Math.floor(v / w), drawn, n: kept });
    marks = [];
  }
  newParent();
  newSamples();

  const unit = () => (P.discrete ? '' : 'ms');
  const exact = () => cltDistribution(P, powers, n, quantity);
  const scale = () => (quantity === 'mean' ? 1 / n : 1);

  const getState = () => {
    const sampled = samples.stats().sigma;
    return {
      mode: id,
      parent: parentId,
      n,
      quantity,
      sigmaParent: P.sigma,
      sigmaExact: exact().sigma,
      sigmaSampled: Number.isFinite(sampled) ? sampled * scale() : null,
      sigmaSqrtN: P.sigma * Math.sqrt(n),
      sigmaOverSqrtN: P.sigma / Math.sqrt(n),
      samples: samples.n,
      seed,
    };
  };

  // ── Controls ──
  const parentCtl = parentSelect({ value: parentId, onChange: (v) => { parentId = v; newParent(); newSamples(); update(); } });
  const nCtl = slider({ id: 'n', name: 'n', label: '<i>n</i>', min: 1, max: N_MAX, step: 1, decimals: 0, value: n,
    reset: DEFAULTS.n, onChange: (v) => { const next = Math.round(v); if (next !== n) { n = next; newSamples(); } update(); } });
  const quantityCtl = quantitySwitch({ value: quantity, onChange: (v) => { quantity = v; update(); } });
  const drawButtons = DRAWS.map((k) => button({ id: `draw${k}`, name: `Draw ${k === 10000 ? '10 000' : k}`,
    label: `Draw ${grouped(k)}`, onClick: () => { samples.add(k); marks = k === 1 ? [...lastDraw] : []; update(); } }));
  const clearBtn = button({ id: 'clear', name: 'Clear', onClick: () => { samples.clear(); marks = []; update(); } });
  const samplesNote = h('div', { class: 'fw-hint gs-samples-note', role: 'status', 'aria-label': 'Samples' });
  const controls = { parent: parentCtl, n: nCtl, quantity: quantityCtl,
    ...Object.fromEntries(drawButtons.map((b) => [b.id, b])), clear: clearBtn };

  // ── Displays ──
  const parentPlot = densityPlot({ display: 'parent', label: 'The parent', compact: true });
  const histogram = densityPlot({ display: 'histogram', label: 'Histogram of the sum or mean of n draws' });

  const readout = (name) => {
    const m = metric({ name, label: '', format: (v) => (Number.isFinite(v) && unit() ? `${sig(v, 3)} ${unit()}` : sig(v, 3)) });
    return { ...m, label: m.el.firstChild };
  };
  const readouts = { sigmaParent: readout('σ of the parent'), sigmaExact: readout('σ, exact'), sigmaSampled: readout('σ, sampled') };
  const readoutRow = h('div', { class: 'gs-readouts gs-clt-readouts', role: 'group', 'aria-label': 'σ readouts' },
    ...Object.values(readouts).map((r) => h('div', { class: 'gs-readout-col' }, r.el)));

  const stage = h('div', { class: 'gs-clt-stage' }, parentPlot.el, histogram.el);
  const legendRow = (cls, text) => h('div', { class: 'fw-legend-row' }, h('span', { class: `gs-swatch ${cls}` }), h('span', {}, text));
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Parent', parentCtl.el),
      section('Draws in each sample', nCtl.el, quantityCtl.el),
      section('Samples', h('div', { class: 'gs-draws' }, ...drawButtons.map((b) => b.el), clearBtn.el), samplesNote),
      section('Legend',
        legendRow('gs-swatch-exact', 'Exact: n-fold convolution'),
        legendRow('gs-swatch-gauss', 'Gaussian, same μ and σ'),
        legendRow('gs-swatch-binned', 'Sampled (density)'),
        legendRow('gs-swatch-mark', 'Draw 1: the n values drawn'))),
    h('div', { class: 'fw-displays' }, stage, readoutRow));
  container.append(root);

  /** The histogram's bars for the quantity shown: the sums' bins, divided by n for the mean. */
  function bars() {
    const k = scale();
    const out = [];
    for (const [bin, count] of samples.tally) {
      const [lo, hi] = P.discrete ? [bin - 0.5, bin + 0.5] : [bin * w, (bin + 1) * w];
      out.push({ lo: lo * k, hi: hi * k, density: count / (samples.n * (hi - lo) * k) });
    }
    return out;
  }
  /** The x range: the sum's own width, or the parent's for the mean. */
  function range(grid) {
    const half = P.discrete ? grid.dx / 2 : 0;
    const [lo, hi] = extent(grid);
    return pad([lo - half, hi + half]);
  }

  function update() {
    const u = unit() ? ` (${unit()})` : '';
    const d = exact();
    const what = quantity === 'mean' ? 'Mean' : 'Sum';
    const draws = P.discrete ? (n === 1 ? 'die' : 'dice') : (n === 1 ? 'draw' : 'draws');
    parentPlot.render({ range: range(P.grid), exact: { discrete: P.discrete, grid: P.grid }, marks,
      xLabel: `${P.discrete ? 'One die' : `${P.label}, one draw`}${u}` });
    histogram.render({
      range: range(quantity === 'mean' ? P.grid : d.grid),
      bars: samples.n ? bars() : [],
      exact: { discrete: P.discrete, grid: d.grid },
      gauss: { mean: d.mean, sigma: d.sigma },
      xLabel: `${what} of ${n} ${draws}${u}`,
      yLabel: P.discrete ? 'Probability density' : 'Density (ms⁻¹)',
    });
    const st = getState();
    readouts.sigmaParent.label.innerHTML = 'σ of the parent';
    readouts.sigmaExact.label.innerHTML = `σ of the ${quantity}, exact`;
    readouts.sigmaSampled.label.innerHTML = `σ of the ${quantity}, sampled`;
    for (const [k, m] of Object.entries(readouts)) m.update(st[k] ?? NaN);
    samplesNote.textContent = st.samples === 1 ? '1 sample' : `${grouped(st.samples)} samples`;
    changes.emit(st);
  }
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => {
        const info = structuredClone(STATE_INFO);
        for (const k of SIGMA_KEYS) info[k].unit = unit();
        return info;
      },
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'parent', label: 'Parent', snapshot: () => parentPlot.snapshot(), toScreen: (x, d) => parentPlot.toScreen(x, d) },
      { id: 'histogram', label: 'Histogram of the sum or mean', snapshot: () => histogram.snapshot(),
        toScreen: (x, d) => histogram.toScreen(x, d) },
    ],
    serialize: () => ({ parent: parentId, n, quantity, seed, drawn: samples.drawn, kept: samples.n }),
    restore(saved = {}) {
      if (isParent(saved.parent)) { parentId = saved.parent; parentCtl.el.querySelector('select').value = parentId; }
      if (isQuantity(saved.quantity)) { quantity = saved.quantity; quantityCtl.write(quantity); }
      if (isSeed(saved.seed)) seed = saved.seed;
      newParent();
      const nextN = isN(saved.n) ? saved.n : n;
      n = nextN;
      newSamples({ drawn: isCount(saved.drawn) ? saved.drawn : 0, kept: isCount(saved.kept) ? saved.kept : 0 });
      nCtl.set(n); // n unchanged, so this keeps the samples; it updates and reports once
    },
    resize() { parentPlot.resize(); histogram.resize(); },
    destroy() {
      parentPlot.destroy();
      histogram.destroy();
      changes.clear();
      root.remove();
    },
  };
}
