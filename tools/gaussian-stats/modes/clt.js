// Gaussian Statistics Tool, CLT Mode: the sum, the mean or the standardized z of n draws of one
// parent, sampled, with the exact n-fold convolution and the Gaussian of the same μ and σ laid
// over it; a row of small plots for n = 1, 2, 3, 5, 10, 30; and the width against n.
//
// Setup: { parent, n, quantity, seed } (any subset). parent is a CLT_PARENTS id (engine.js:
//   'die', the default, every Error source and every abstract shape, each at its default σ);
//   n is 1 … 50 (default 1); quantity is 'sum' (default), 'mean' or 'z'; seed is the sampling
//   seed, a whole number (default: a fresh one per mount; serialize() keeps it).
// State (state.snapshot()): mode ('clt'), parent, n, quantity, sigmaParent (the parent's exact
//   σ), sigmaExact (σ of the sum, mean or z of n, from the exact n-fold convolution; 1 for z),
//   sigmaSampled (sample σ of the drawn sums, means or z; null below two samples), sigmaSqrtN
//   (σ·√n) and sigmaOverSqrtN (σ/√n) from the parent σ (published for answer keys, never
//   shown as readouts: students find them; the √n rule layer draws them; sigmaExact is read
//   out only alongside that layer), samples (how many
//   sums are in the histogram), seed. Units: '' for the die (pips), ms for the shapes; z has
//   none, so sigmaExact and sigmaSampled are unitless while z is shown.
// Controls: select 'parent' ("Parent"); slider 'n' (1 … 50; locking or hiding it also stops
//   the row's frames from setting it); radio group 'quantity' ("Sum, mean or z"); 'zChoice',
//   the z radio and its formula z = (S − nμ)/(σ√n) inside that group, a Control of its own
//   so a Task can hide z (hidden: neither shows, and z falls back to the sum; shown by
//   default, so Standalone mode always offers it); toggle 'sqrtN' ("Show √n rule", a
//   Revealable layer, ../layers.js, off by default); buttons 'draw1', 'draw100', 'draw10000'
//   (append seeded samples, each the n draws of the parent added up) and 'clear'. Changing
//   the parent or n empties the histogram (the next draws come from a sequence of their own,
//   seeded from the Mode's seed, the parent and n). Sum, Mean and z show the same draws, so
//   switching keeps the histogram.
// Displays: 'parent' (the parent's density; after Draw 1, the n values drawn marked on its
//   axis), 'histogram' (the sampled quantity as densities, the exact distribution and the
//   Gaussian with its μ and σ; the axis follows the width for the sum, stays at the parent's
//   range for the mean and at −4 … 4 for z) and 'width' (width-plot.js: the sampled σ of the
//   quantity at each n with 100 or more samples, kept across n, cleared by a new parent; the
//   √n rule over it while 'sqrtN' is ticked and not hidden). Above them the row of n
//   (row-of-n.js, not a Display for Reports): an empty numbered frame per n until that n has
//   been set for this parent, then its exact distribution with its Gaussian; clicking a frame
//   sets that n; a new parent clears every frame but the current n's. Below them, the σ
//   readouts (DOM text, not a Display): the parent's σ, the sampled σ and, only while the √n
//   rule is ticked and not hidden (it is σ·√n or σ/√n), the exact σ.
// serialize() is { parent, n, quantity, seed, drawn, kept, visited (the n set), widths
//   ({ n: sampled σ of the sum }), sqrtN }; restore() validates each and replays the draws
//   from the seed.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { sig } from '../../../framework/v1/format.js';
import { CLT_PARENTS, SEED_MAX, cltDistribution, cltMap, createSampleSet, extent, nFold, newSeed, parent as parentOf } from '../engine.js';
import { densityPlot } from '../density-plot.js';
import { rowOfN } from '../row-of-n.js';
import { widthPlot } from '../width-plot.js';
import { niceStep } from '../axes.js';
import { toolStyles } from '../styles.js';

export const id = 'clt';
export const title = 'CLT';
export const setupKeys = ['parent', 'n', 'quantity', 'seed'];

export const N_MAX = 50;
/** The quantities the histogram can show; z's radio belongs to its own Control, 'zChoice'. */
export const QUANTITIES = [{ value: 'sum', label: 'Sum' }, { value: 'mean', label: 'Mean' }, { value: 'z', label: 'z' }];
export const Z_FORMULA = 'z = (S − nμ)/(σ√n)';
/** The fixed x range of z. */
const Z_RANGE = [-4, 4];
const DEFAULTS = { parent: 'die', n: 1, quantity: 'sum' };
const DRAWS = [1, 100, 10000];
/** The n of the row of small plots above the histogram. */
export const ROW_NS = [1, 2, 3, 5, 10, 30];
/** The samples an n needs before the width plot takes its σ. */
export const WIDTH_MIN_SAMPLES = 100;
const GROUPS = [['die', 'Die'], ['source', 'Error sources'], ['abstract', 'Abstract shapes']];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  parent: { label: 'Parent', unit: '' },
  n: { label: 'n, draws in each sample', unit: '' },
  quantity: { label: 'Quantity shown (sum, mean or z)', unit: '' },
  sigmaParent: { label: 'σ of the parent', unit: '' },
  sigmaExact: { label: 'σ of the sum, mean or z of n (exact)', unit: '' },
  sigmaSampled: { label: 'σ of the sum, mean or z of n (sampled)', unit: '' },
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

/**
 * The Sum / Mean / z switch: a radio group, one registered Control ('quantity'). The z radio,
 * with its formula, is a second Control ('zChoice') inside the group, so a Task can hide z on
 * its own (its formula gives σ/√n away): while it is hidden neither shows, and the switch
 * neither offers nor keeps z (z falls back to the sum).
 */
function quantitySwitch({ value, onChange }) {
  let current = value;
  const name = `gs-quantity-${++groups}`;
  const radios = QUANTITIES.map((q) => h('input', { type: 'radio', name, value: q.value, 'aria-label': q.label }));
  const option = (i) => h('label', { class: 'gs-switch-option' }, radios[i], h('span', {}, QUANTITIES[i].label));
  const zEl = h('span', { class: 'gs-z-choice' }, option(2), h('span', { class: 'gs-z-formula' }, Z_FORMULA));
  const el = h('div', { class: 'gs-switch', role: 'radiogroup', 'aria-label': 'Sum, mean or z' }, option(0), option(1), zEl);
  const zHidden = () => zChoice.isHidden();
  const render = () => { for (const r of radios) r.checked = r.value === current; };
  const set = (v) => {
    if (!isQuantity(v) || (v === 'z' && zHidden())) return;
    current = v; render(); onChange(v);
  };
  for (const r of radios) r.addEventListener('change', () => { if (r.checked) set(r.value); });
  const ctl = createControl({ id: 'quantity', label: 'Sum, mean or z', el, get: () => current, set });
  const zChoice = createControl({ id: 'zChoice', label: 'z choice', el: zEl, get: () => !zHidden(),
    set: (v) => { if (v) set('z'); },
    onHide: (hidden) => { if (hidden && current === 'z') set('sum'); else onChange(current); } });
  render();
  ctl.write = (v) => { current = v === 'z' && zHidden() ? 'sum' : v; render(); }; // restore: no onChange
  ctl.zChoice = zChoice;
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
  let visited = new Set([n]); // the n set for this parent (the row's frames fill for these)
  let widths = new Map(); // n -> sampled σ of the sum S, for each n with enough samples (this parent)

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
  /** The quantity shown is a + k·S, S the sum of the n draws. */
  const map = () => cltMap(P, n, quantity);
  const quantityUnit = () => (quantity === 'z' ? '' : unit());

  const getState = () => {
    const sampled = samples.stats().sigma;
    return {
      mode: id,
      parent: parentId,
      n,
      quantity,
      sigmaParent: P.sigma,
      sigmaExact: exact().sigma,
      sigmaSampled: Number.isFinite(sampled) ? sampled * map().k : null,
      sigmaSqrtN: P.sigma * Math.sqrt(n),
      sigmaOverSqrtN: P.sigma / Math.sqrt(n),
      samples: samples.n,
      seed,
    };
  };

  // ── Controls ── (the width plot owns the √n rule's Control, so it comes first)
  const width = widthPlot({ onChange: () => update() });
  const parentCtl = parentSelect({ value: parentId, onChange: (v) => {
    parentId = v; newParent(); newSamples(); visited = new Set([n]); widths = new Map(); update();
  } });
  const nSlider = slider({ id: 'n', name: 'n', label: '<i>n</i>', min: 1, max: N_MAX, step: 1, decimals: 0, value: n,
    reset: DEFAULTS.n, onChange: (v) => {
      const next = Math.round(v);
      if (next !== n) { n = next; newSamples(); visited.add(n); }
      update();
    } });
  // n is one Control: its lock and hide also stop the row's frames from setting it.
  const nCtl = { ...nSlider,
    lock() { nSlider.lock(); update(); },
    unlock() { nSlider.unlock(); update(); },
    hide() { nSlider.hide(); update(); },
    show() { nSlider.show(); update(); } };
  const canPick = () => !nSlider.isLocked() && !nSlider.isHidden();
  const quantityCtl = quantitySwitch({ value: quantity, onChange: (v) => { quantity = v; update(); } });
  const drawButtons = DRAWS.map((k) => button({ id: `draw${k}`, name: `Draw ${k === 10000 ? '10 000' : k}`,
    label: `Draw ${grouped(k)}`, onClick: () => { samples.add(k); marks = k === 1 ? [...lastDraw] : []; update(); } }));
  const clearBtn = button({ id: 'clear', name: 'Clear', onClick: () => { samples.clear(); marks = []; update(); } });
  const samplesNote = h('div', { class: 'fw-hint gs-samples-note', role: 'status', 'aria-label': 'Samples' });
  const controls = { parent: parentCtl, n: nCtl, quantity: quantityCtl, zChoice: quantityCtl.zChoice, sqrtN: width.control,
    ...Object.fromEntries(drawButtons.map((b) => [b.id, b])), clear: clearBtn };

  // ── Displays ──
  const parentPlot = densityPlot({ display: 'parent', label: 'The parent', compact: true });
  const histogram = densityPlot({ display: 'histogram', label: 'Histogram of the sum, mean or z of n draws' });
  const row = rowOfN({ ns: ROW_NS, onPick: (k) => { if (canPick()) nCtl.set(k); } });

  const readout = (name, u = unit) => {
    const m = metric({ name, label: '', format: (v) => (Number.isFinite(v) && u() ? `${sig(v, 3)} ${u()}` : sig(v, 3)) });
    return { ...m, label: m.el.firstChild };
  };
  const readouts = { sigmaParent: readout('σ of the parent'), sigmaExact: readout('σ, exact', quantityUnit),
    sigmaSampled: readout('σ, sampled', quantityUnit) };
  const readoutCols = Object.fromEntries(Object.entries(readouts).map(([k, r]) => [k, h('div', { class: 'gs-readout-col' }, r.el)]));
  const readoutRow = h('div', { class: 'gs-readouts gs-clt-readouts', role: 'group', 'aria-label': 'σ readouts' },
    ...Object.values(readoutCols));

  const stage = h('div', { class: 'gs-clt-stage' }, row.el, h('div', { class: 'gs-clt-main' }, parentPlot.el, histogram.el, width.el));
  const legendRow = (cls, text) => h('div', { class: 'fw-legend-row' }, h('span', { class: `gs-swatch ${cls}` }), h('span', {}, text));
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Parent', parentCtl.el),
      section('Draws in each sample', nCtl.el, quantityCtl.el),
      section('Samples', h('div', { class: 'gs-draws' }, ...drawButtons.map((b) => b.el), clearBtn.el), samplesNote),
      section('Width against n', width.control.el),
      section('Legend',
        legendRow('gs-swatch-exact', 'Exact: n-fold convolution'),
        legendRow('gs-swatch-gauss', 'Gaussian, same μ and σ'),
        legendRow('gs-swatch-binned', 'Sampled (density)'),
        legendRow('gs-swatch-mark', 'Draw 1: the n values drawn'))),
    h('div', { class: 'fw-displays' }, stage, readoutRow));
  container.append(root);

  /** The histogram's bars for the quantity shown: the sums' bins, mapped to the mean or z. */
  function bars() {
    const { a, k } = map();
    const out = [];
    for (const [bin, count] of samples.tally) {
      const [lo, hi] = P.discrete ? [bin - 0.5, bin + 0.5] : [bin * w, (bin + 1) * w];
      out.push({ lo: a + lo * k, hi: a + hi * k, density: count / (samples.n * (hi - lo) * k) });
    }
    return out;
  }
  /** The x range of the quantity at n: its own width for the sum, fixed for the mean and z. */
  const quantityRange = (grid) => (quantity === 'z' ? Z_RANGE : range(quantity === 'mean' ? P.grid : grid));
  /** The x range: the grid's own width, padded. */
  function range(grid) {
    const half = P.discrete ? grid.dx / 2 : 0;
    const [lo, hi] = extent(grid);
    return pad([lo - half, hi + half]);
  }

  function update() {
    const u = unit() ? ` (${unit()})` : '';
    const qu = quantityUnit() ? ` (${quantityUnit()})` : '';
    const d = exact();
    const what = { sum: 'Sum', mean: 'Mean', z: 'z' }[quantity];
    const draws = P.discrete ? (n === 1 ? 'die' : 'dice') : (n === 1 ? 'draw' : 'draws');
    parentPlot.render({ range: range(P.grid), exact: { discrete: P.discrete, grid: P.grid }, marks,
      xLabel: `${P.discrete ? 'One die' : `${P.label}, one draw`}${u}` });
    histogram.render({
      range: quantityRange(d.grid),
      bars: samples.n ? bars() : [],
      exact: { discrete: P.discrete, grid: d.grid },
      gauss: { mean: d.mean, sigma: d.sigma },
      xLabel: `${what} of ${n} ${draws}${qu}`,
      yLabel: P.discrete || quantity === 'z' ? 'Probability density' : 'Density (ms⁻¹)',
    });
    row.render(Object.fromEntries(ROW_NS.map((k) => {
      if (!visited.has(k)) return [k, null];
      const dk = cltDistribution(P, powers, k, quantity);
      return [k, { range: quantityRange(dk.grid), exact: { discrete: P.discrete, grid: dk.grid }, gauss: { mean: dk.mean, sigma: dk.sigma } }];
    })), { enabled: canPick() });
    if (samples.n >= WIDTH_MIN_SAMPLES) widths.set(n, samples.stats().sigma);
    width.render({ quantity, n, sigmaParent: P.sigma, unit: unit(),
      points: [...widths].sort(([a], [b]) => a - b).map(([k, sd]) => ({ n: k, sigma: sd * cltMap(P, k, quantity).k })) });
    const st = getState();
    readouts.sigmaParent.label.innerHTML = 'σ of the parent';
    const of = quantity === 'z' ? 'z' : `the ${quantity}`;
    readouts.sigmaExact.label.innerHTML = `σ of ${of}, exact`;
    readouts.sigmaSampled.label.innerHTML = `σ of ${of}, sampled`;
    for (const [k, m] of Object.entries(readouts)) m.update(st[k] ?? NaN);
    // The exact σ of the sum or mean is σ·√n or σ/√n: read out only while the √n rule is shown.
    readoutCols.sigmaExact.hidden = !width.shown();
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
        info.sigmaExact.unit = quantityUnit();
        info.sigmaSampled.unit = quantityUnit();
        return info;
      },
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'parent', label: 'Parent', snapshot: () => parentPlot.snapshot(), toScreen: (x, d) => parentPlot.toScreen(x, d) },
      { id: 'histogram', label: 'Histogram of the sum, mean or z', snapshot: () => histogram.snapshot(),
        toScreen: (x, d) => histogram.toScreen(x, d) },
      { id: 'width', label: 'Width against n', snapshot: () => width.snapshot(), toScreen: (k, sd) => width.toScreen(k, sd) },
    ],
    serialize: () => ({ parent: parentId, n, quantity, seed, drawn: samples.drawn, kept: samples.n,
      visited: [...visited].sort((a, b) => a - b), widths: Object.fromEntries(widths), sqrtN: width.control.get() }),
    restore(saved = {}) {
      if (isParent(saved.parent)) { parentId = saved.parent; parentCtl.el.querySelector('select').value = parentId; }
      if (isQuantity(saved.quantity)) { quantity = saved.quantity; quantityCtl.write(quantity); }
      if (isSeed(saved.seed)) seed = saved.seed;
      newParent();
      const nextN = isN(saved.n) ? saved.n : n;
      n = nextN;
      visited = new Set([n, ...(Array.isArray(saved.visited) ? saved.visited.filter(isN) : [])]);
      widths = new Map(Object.entries(saved.widths && typeof saved.widths === 'object' ? saved.widths : {})
        .map(([k, v]) => [Number(k), v]).filter(([k, v]) => isN(k) && Number.isFinite(v) && v > 0));
      if (typeof saved.sqrtN === 'boolean') width.control.el.querySelector('input').checked = saved.sqrtN;
      newSamples({ drawn: isCount(saved.drawn) ? saved.drawn : 0, kept: isCount(saved.kept) ? saved.kept : 0 });
      nSlider.set(n); // n unchanged, so this keeps the samples; it updates and reports once
    },
    resize() { parentPlot.resize(); histogram.resize(); row.resize(); width.resize(); },
    destroy() {
      parentPlot.destroy();
      histogram.destroy();
      row.destroy();
      width.destroy();
      changes.clear();
      root.remove();
    },
  };
}
