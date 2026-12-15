// Gaussian Statistics Tool, Convolution Mode: the distribution of X + Y, built by convolution.
//
// Setup: { picture, sum, seed } (any subset). picture is a Picture id (PICTURES below; only
//   'dice' so far, tickets 03 and 04 add 'slide' and 'joint'); sum is the dice sum s, 2 … 12
//   (default 7); seed is the sampling seed, a whole number (default: a fresh one per mount, so
//   each new Run gets its own; serialize() keeps it, so a reload brings the same draws back).
// State (state.snapshot()): mode ('convolution'), picture, sum (s), count (cells of the grid
//   with sum s), sigmaX, sigmaY (each die's exact σ), sigmaSum (exact σ of X + Y), sigmaSampled
//   (sample σ of the drawn X + Y; null below two samples), sigmaLinear (σ_X + σ_Y), sigmaQuad
//   (√(σ_X² + σ_Y²)), n (samples in the histogram), seed. Units: '' for the dice (pips).
//   Single values only: samples are a summary regenerated from the seed, not a Log.
// Controls: select 'picture'; slider 'sum' (also picked on the grid and on the histogram, by
//   mouse and keyboard; locking or hiding it stops that too); buttons 'draw1', 'draw100',
//   'draw10000' (append seeded samples of X + Y) and 'clear' (empty the histogram); toggle
//   'triangle' ("Show σ triangle"), a Revealable layer (../layers.js), off by default
//   (sigma-triangle.js); hiding it or unticking it removes the triangle, never the readouts.
// Displays: 'picture' (the current Picture: the Dice grid) and 'sum' (the sum histogram: the
//   counted bar of each sum picked so far and the sampled bars, on one "ways out of 36" scale).
//   Beside them (below them on a narrow Display), while ticked and not hidden, the σ triangle,
//   which is not in displays: a hidden layer must leave no trace, not even a blank snapshot.
//   Below them, the σ readouts (DOM text, not a Display), which the triangle never changes.
// serialize() is { picture, sum, picked (sums picked so far), seed, drawn, n, triangle };
//   restore() validates each and replays the draws from the seed.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { sig } from '../../../framework/v1/format.js';
import { SEED_MAX, convolve, createSampleSet, diceCounts, die, moments, newSeed } from '../engine.js';
import { diceGrid } from '../dice-grid.js';
import { sumHistogram } from '../sum-histogram.js';
import { sigmaTriangle } from '../sigma-triangle.js';
import { toolStyles } from '../styles.js';

export const id = 'convolution';
export const title = 'Convolution';
export const setupKeys = ['picture', 'sum', 'seed'];

/** The Pictures: id, label, and how it sits beside the sum histogram ('side' or 'stack'). */
export const PICTURES = [
  { value: 'dice', label: 'Dice grid', arrange: 'side' },
];

const FACES = 6;
const DEFAULTS = { picture: 'dice', sum: 7 };
export const DRAWS = [1, 100, 10000];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  picture: { label: 'Picture', unit: '' },
  sum: { label: 'Dice sum s', unit: '' },
  count: { label: 'Cells of the grid with sum s (of 36)', unit: '' },
  sigmaX: { label: 'σ_X (exact)', unit: '' },
  sigmaY: { label: 'σ_Y (exact)', unit: '' },
  sigmaSum: { label: 'σ of X + Y (exact)', unit: '' },
  sigmaSampled: { label: 'σ of X + Y (sampled)', unit: '' },
  sigmaLinear: { label: 'σ_X + σ_Y', unit: '' },
  sigmaQuad: { label: '√(σ_X² + σ_Y²)', unit: '' },
  n: { label: 'Samples drawn', unit: '' },
  seed: { label: 'Sampling seed', unit: '' },
};

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isSum = (v) => Number.isInteger(v) && v >= 2 && v <= 2 * FACES;
const isPicture = (v) => PICTURES.some((p) => p.value === v);
/** A whole number with thin-space thousands: 10000 -> '10 000'. */
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS, ...setup };
  const changes = createEmitter();
  const X = die(FACES);
  const Y = die(FACES);
  const exact = moments(convolve(X.grid, Y.grid));
  const dice = diceCounts(FACES);
  const countFor = (s) => dice.counts[s - 2] ?? 0;

  let picture = isPicture(start.picture) ? start.picture : DEFAULTS.picture;
  let sum = isSum(Number(start.sum)) ? Number(start.sum) : DEFAULTS.sum;
  const picked = new Set([sum]);
  const drawSum = (rng) => X.sample(rng) + Y.sample(rng);
  let samples = createSampleSet({ seed: isSeed(start.seed) ? start.seed : newSeed(), draw: drawSum });

  const getState = () => {
    const st = samples.stats();
    return {
      mode: id,
      picture,
      sum,
      count: countFor(sum),
      sigmaX: X.sigma,
      sigmaY: Y.sigma,
      sigmaSum: exact.sigma,
      sigmaSampled: Number.isFinite(st.sigma) ? st.sigma : null,
      sigmaLinear: X.sigma + Y.sigma,
      sigmaQuad: Math.hypot(X.sigma, Y.sigma),
      n: samples.n,
      seed: samples.seed,
    };
  };

  // ── Controls ──
  const pictureCtl = select({ id: 'picture', name: 'Picture', options: PICTURES, value: picture,
    onChange: (v) => { picture = v; update(); } });
  const sumSlider = slider({ id: 'sum', name: 'Sum s', label: 'Sum <i>s</i>', min: 2, max: 2 * FACES, step: 1,
    decimals: 0, value: sum, reset: DEFAULTS.sum, onChange: (v) => { sum = Math.round(v); picked.add(sum); update(); } });
  // The sum is one Control: its lock and hide also stop picking it on the Displays.
  const sumCtl = {
    ...sumSlider,
    lock() { sumSlider.lock(); update(); },
    unlock() { sumSlider.unlock(); update(); },
    hide() { sumSlider.hide(); update(); },
    show() { sumSlider.show(); update(); },
  };
  const canPick = () => !sumSlider.isLocked() && !sumSlider.isHidden();
  const pick = (s) => sumSlider.set(s);

  const drawButtons = DRAWS.map((k) => button({ id: `draw${k}`, name: `Draw ${k === 10000 ? '10 000' : k}`,
    label: `Draw ${grouped(k)}`, onClick: () => { samples.add(k); update(); } }));
  const clearBtn = button({ id: 'clear', name: 'Clear', onClick: () => { samples.clear(); update(); } });
  const samplesNote = h('div', { class: 'fw-hint gs-samples-note', role: 'status', 'aria-label': 'Samples' });

  // The σ triangle takes its σ's from State, so it follows whatever shapes the Picture has.
  const triangle = sigmaTriangle({ get: () => ({ ...getState(), unit: '' }), onChange: () => { update(); } });

  const controls = { picture: pictureCtl, sum: sumCtl, ...Object.fromEntries(drawButtons.map((b) => [b.id, b])), clear: clearBtn,
    triangle: triangle.control };

  // ── Displays ──
  const grid = diceGrid({ faces: FACES, get: () => sum, pick, enabled: canPick });
  const histogram = sumHistogram({ ...dice, get: () => sum, pick, enabled: canPick });
  const pictures = { dice: grid };

  const readout = (name, label) => metric({ name, label, format: (v) => sig(v, 3) });
  const readouts = {
    sigmaX: readout('σ_X', 'σ<sub>X</sub>'),
    sigmaY: readout('σ_Y', 'σ<sub>Y</sub>'),
    sigmaSum: readout('σ of X + Y, exact', 'σ of <i>X</i> + <i>Y</i>, exact'),
    sigmaSampled: readout('σ of X + Y, sampled', 'σ of <i>X</i> + <i>Y</i>, sampled'),
    sigmaLinear: readout('σ_X + σ_Y', 'σ<sub>X</sub> + σ<sub>Y</sub>'),
    sigmaQuad: readout('√(σ_X² + σ_Y²)', '√(σ<sub>X</sub><sup>2</sup> + σ<sub>Y</sub><sup>2</sup>)'),
  };
  const col = (...keys) => h('div', { class: 'gs-readout-col' }, keys.map((k) => readouts[k].el));
  const readoutRow = h('div', { class: 'gs-readouts', role: 'group', 'aria-label': 'σ readouts' },
    col('sigmaX', 'sigmaY'), col('sigmaSum', 'sigmaSampled'), col('sigmaLinear', 'sigmaQuad'));

  const stage = h('div', { class: 'gs-stage' }, grid.el, histogram.el);
  // The board: the stage, with the σ triangle beside it (below it on a narrow Display).
  const board = h('div', { class: 'gs-board' }, stage, triangle.el);
  const legendRow = (cls, text) => h('div', { class: 'fw-legend-row' }, h('span', { class: `gs-swatch ${cls}` }), h('span', {}, text));
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Picture', pictureCtl.el),
      section('Sum', sumSlider.el,
        h('div', { class: 'fw-hint' }, 'Or pick s on the grid or the histogram.')),
      section('Samples of X + Y', h('div', { class: 'gs-draws' }, ...drawButtons.map((b) => b.el), clearBtn.el), samplesNote),
      section('Legend',
        legendRow('gs-swatch-counted', 'Counted: cells with sum s'),
        legendRow('gs-swatch-sampled', 'Sampled: fraction × 36')),
      section('Quadrature', triangle.control.el)),
    h('div', { class: 'fw-displays' }, board, readoutRow));
  container.append(root);

  function update() {
    const pic = PICTURES.find((p) => p.value === picture);
    stage.dataset.arrange = pic.arrange;
    for (const [key, p] of Object.entries(pictures)) p.el.hidden = key !== picture;
    pictures[picture].render();
    histogram.render({ picked, tally: samples.tally, n: samples.n });
    triangle.render();
    const st = getState();
    for (const [k, m] of Object.entries(readouts)) m.update(st[k] ?? NaN);
    samplesNote.textContent = samples.n === 1 ? '1 sample' : `${grouped(samples.n)} samples`;
    changes.emit(st);
  }
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'picture', label: 'Picture', snapshot: () => pictures[picture].snapshot(),
        toScreen: (x, y) => pictures[picture].toScreen(x, y) },
      { id: 'sum', label: 'Sum histogram', snapshot: histogram.snapshot, toScreen: histogram.toScreen },
    ],
    serialize: () => ({ picture, sum, picked: [...picked].sort((a, b) => a - b), ...samples.toJSON(),
      triangle: triangle.control.get() }),
    restore(saved = {}) {
      if (isPicture(saved.picture)) { picture = saved.picture; pictureCtl.el.querySelector('select').value = picture; }
      if (Array.isArray(saved.picked)) { picked.clear(); for (const v of saved.picked) if (isSum(v)) picked.add(v); }
      if (typeof saved.triangle === 'boolean') triangle.control.el.querySelector('input').checked = saved.triangle;
      if (isSeed(saved.seed)) {
        const drawn = isCount(saved.drawn) ? saved.drawn : 0;
        samples = createSampleSet({ seed: saved.seed, draw: drawSum, drawn, n: isCount(saved.n) ? saved.n : 0 });
      }
      sumSlider.set(isSum(saved.sum) ? saved.sum : sum); // updates and reports once
    },
    resize() { pictures[picture].resize(); histogram.resize(); triangle.resize(); },
    destroy() {
      grid.destroy();
      histogram.destroy();
      triangle.destroy();
      changes.clear();
      root.remove();
    },
  };
}
