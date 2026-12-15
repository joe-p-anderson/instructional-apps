// Gaussian Statistics Tool, Convolution Mode: the distribution of X + Y, built by convolution.
//
// Setup: { picture, sum, seed, shapeX, sigmaX, shapeY, sigmaY, z } (any subset). picture is a
//   Picture id (PICTURES below: 'dice', 'joint', 'slide'); sum is the dice sum s,
//   2 … 12 (default 7); seed is the sampling seed, a whole number (default: a fresh one per mount,
//   so each new Run gets its own; serialize() keeps it, so a reload brings the same draws back).
//   shapeX, shapeY (engine SHAPES ids; 'startDelaySubtracted' for Y only), sigmaX, sigmaY (2 … 60
//   ms) and z (ms) set up the continuous Pictures (../shape-pair.js); the Dice grid keeps dice.
// State (state.snapshot()): mode ('convolution'), picture, sum (s), count (cells of the grid
//   with sum s), shapeX, shapeY ('die' in the Dice grid), sigmaX, sigmaY (each shape's exact σ),
//   sigmaSum (exact σ of X + Y, from the convolution), sigmaSampled (sample σ of the drawn
//   X + Y; null below two samples), sigmaLinear (σ_X + σ_Y), sigmaQuad (√(σ_X² + σ_Y²)), n
//   (samples in the histogram shown), z and hz (z and h(z), the density of
//   X + Y there, whatever the Picture), seed. The σ's follow the Picture: the dice's in the Dice
//   grid, the shapes' otherwise. Units: '' for the dice (pips), ms for the shapes; describe()
//   gives the current Picture's. Single values only: samples are a summary regenerated from
//   the seed, not a Log.
// Controls: select 'picture'; slider 'sum' (also picked on the grid and on the histogram, by
//   mouse and keyboard; locking or hiding it stops that too); buttons 'draw1', 'draw100',
//   'draw10000' (append seeded samples of X + Y) and 'clear' (empty the histogram); toggle
//   'triangle' ("Show σ triangle"), a Revealable layer (../layers.js), off by default
//   (sigma-triangle.js); hiding it or unticking it removes the triangle, never the readouts.
//   In the continuous Pictures: selects 'shapeX', 'shapeY', sliders 'sigmaX', 'sigmaY' and 'z'
//   (a kit handle on the binned histogram), all from ../shape-pair.js. The Draw buttons and
//   Clear act on the sample set of the Picture shown (dice, or the shapes).
// Displays: 'picture' (the current Picture: the Dice grid; the Joint plane, the sampled (x, y)
//   points with the band x + y = z one bin wide, beside the histogram (../joint-plane.js); or
//   Flip and slide stacked above the histogram) and 'sum' (the Dice grid's sum histogram: the counted bar of each sum picked so
//   far and the sampled bars, on one "ways out of 36" scale; or, for the shapes, the binned
//   histogram with h(z) traced over the z visited, or whole in the Joint plane, which also
//   highlights the bar of the band, ../binned-histogram.js).
//   Beside them (below them on a narrow Display), while ticked and not hidden, the σ triangle,
//   which is not in displays: a hidden layer must leave no trace, not even a blank snapshot.
//   Below them, the σ readouts (DOM text, not a Display), which the triangle never changes.
// serialize() is { picture, sum, picked (sums picked so far), seed, drawn, n, triangle, pair
//   (shape-pair serialize()) }; restore() validates each and replays the draws from the seed.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { sig } from '../../../framework/v1/format.js';
import { SEED_MAX, convolve, createSampleSet, diceCounts, die, moments, newSeed } from '../engine.js';
import { diceGrid } from '../dice-grid.js';
import { flipSlide } from '../flip-slide.js';
import { jointPlane } from '../joint-plane.js';
import { shapePair } from '../shape-pair.js';
import { sumHistogram } from '../sum-histogram.js';
import { sigmaTriangle } from '../sigma-triangle.js';
import { toolStyles } from '../styles.js';

export const id = 'convolution';
export const title = 'Convolution';
export const setupKeys = ['picture', 'sum', 'seed', 'shapeX', 'sigmaX', 'shapeY', 'sigmaY', 'z'];

/** The Pictures: id, label, and how it sits beside the sum histogram ('side' or 'stack'). */
export const PICTURES = [
  { value: 'dice', label: 'Dice grid', arrange: 'side' },
  { value: 'joint', label: 'Joint plane', arrange: 'side' },
  { value: 'slide', label: 'Flip and slide', arrange: 'stack' },
];

const FACES = 6;
const DEFAULTS = { picture: 'dice', sum: 7 };
export const DRAWS = [1, 100, 10000];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  picture: { label: 'Picture', unit: '' },
  sum: { label: 'Dice sum s', unit: '' },
  count: { label: 'Cells of the grid with sum s (of 36)', unit: '' },
  shapeX: { label: 'Shape of X', unit: '' },
  shapeY: { label: 'Shape of Y', unit: '' },
  sigmaX: { label: 'σ_X (exact)', unit: '' },
  sigmaY: { label: 'σ_Y (exact)', unit: '' },
  sigmaSum: { label: 'σ of X + Y (exact)', unit: '' },
  sigmaSampled: { label: 'σ of X + Y (sampled)', unit: '' },
  sigmaLinear: { label: 'σ_X + σ_Y', unit: '' },
  sigmaQuad: { label: '√(σ_X² + σ_Y²)', unit: '' },
  n: { label: 'Samples drawn', unit: '' },
  z: { label: 'z (Flip and slide, Joint plane)', unit: 'ms' },
  hz: { label: 'h(z), the density of X + Y at z', unit: 'ms⁻¹' },
  seed: { label: 'Sampling seed', unit: '' },
};

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isSum = (v) => Number.isInteger(v) && v >= 2 && v <= 2 * FACES;
const isPicture = (v) => PICTURES.some((p) => p.value === v);
const SIGMA_KEYS = ['sigmaX', 'sigmaY', 'sigmaSum', 'sigmaSampled', 'sigmaLinear', 'sigmaQuad'];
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
  // X and Y as continuous shapes, for the Joint plane and Flip and slide; same seed, its own sample set.
  const pair = shapePair({ setup: start, seed: samples.seed, onChange: () => update() });
  const isDice = () => picture === 'dice';
  const unit = () => (isDice() ? '' : 'ms');

  const getState = () => {
    const st = samples.stats();
    const ps = pair.state();
    const [sx, sy] = isDice() ? [X.sigma, Y.sigma] : [ps.sigmaX, ps.sigmaY];
    const sampled = isDice() ? (Number.isFinite(st.sigma) ? st.sigma : null) : ps.sigmaSampled;
    return {
      mode: id,
      picture,
      sum,
      count: countFor(sum),
      shapeX: isDice() ? 'die' : ps.shapeX,
      shapeY: isDice() ? 'die' : ps.shapeY,
      sigmaX: sx,
      sigmaY: sy,
      sigmaSum: isDice() ? exact.sigma : ps.sigmaSum,
      sigmaSampled: sampled,
      sigmaLinear: sx + sy,
      sigmaQuad: Math.hypot(sx, sy),
      n: isDice() ? samples.n : ps.n,
      z: ps.z,
      hz: ps.hz,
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
    label: `Draw ${grouped(k)}`, onClick: () => { if (isDice()) samples.add(k); else pair.draw(k); update(); } }));
  const clearBtn = button({ id: 'clear', name: 'Clear', onClick: () => { if (isDice()) samples.clear(); else pair.clear(); update(); } });
  const samplesNote = h('div', { class: 'fw-hint gs-samples-note', role: 'status', 'aria-label': 'Samples' });

  // The σ triangle takes its σ's from State, so it follows whatever shapes the Picture has.
  const triangle = sigmaTriangle({ get: () => ({ ...getState(), unit: unit() }), onChange: () => { update(); } });

  const controls = { picture: pictureCtl, sum: sumCtl, ...Object.fromEntries(drawButtons.map((b) => [b.id, b])), clear: clearBtn,
    triangle: triangle.control, ...pair.controls };

  // ── Displays ──
  const grid = diceGrid({ faces: FACES, get: () => sum, pick, enabled: canPick });
  const histogram = sumHistogram({ ...dice, get: () => sum, pick, enabled: canPick });
  const slide = flipSlide();
  const joint = jointPlane();
  const pictures = { dice: grid, joint, slide };
  // The histogram that goes with each Picture: the dice counts, or the binned one for the shapes.
  const sumDisplay = () => (isDice() ? histogram : pair.histogram);

  const readout = (name, label) => metric({ name, label,
    format: (v) => (Number.isFinite(v) && unit() ? `${sig(v, 3)} ${unit()}` : sig(v, 3)) });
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

  const stage = h('div', { class: 'gs-stage' }, grid.el, joint.el, slide.el, histogram.el, pair.histogram.el);
  // The board: the stage, with the σ triangle beside it (below it on a narrow Display).
  const board = h('div', { class: 'gs-board' }, stage, triangle.el);
  const legendRow = (cls, text) => h('div', { class: 'fw-legend-row' }, h('span', { class: `gs-swatch ${cls}` }), h('span', {}, text));
  const sumSection = section('Sum', sumSlider.el,
    h('div', { class: 'fw-hint' }, 'Or pick s on the grid or the histogram.'));
  const shapesSection = section('X and Y', pair.section);
  const diceLegend = section('Legend',
    legendRow('gs-swatch-counted', 'Counted: cells with sum s'),
    legendRow('gs-swatch-sampled', 'Sampled: fraction × 36'));
  const slideLegend = section('Legend',
    legendRow('gs-swatch-f', 'f(x): density of X'),
    legendRow('gs-swatch-g', 'g(z − x): Y’s, flipped, slid to z'),
    legendRow('gs-swatch-product', 'f·g, and h(z) where z has been'),
    legendRow('gs-swatch-binned', 'Sampled X + Y (density)'));
  const jointLegend = section('Legend',
    legendRow('gs-swatch-binned', 'Sampled (x, y) and X + Y'),
    legendRow('gs-swatch-band', 'The band x + y = z (one bin) and its bar'),
    legendRow('gs-swatch-h', 'h(z): exact density of X + Y'));
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Picture', pictureCtl.el),
      sumSection,
      shapesSection,
      section('Samples of X + Y', h('div', { class: 'gs-draws' }, ...drawButtons.map((b) => b.el), clearBtn.el), samplesNote),
      diceLegend,
      slideLegend,
      jointLegend,
      section('Quadrature', triangle.control.el)),
    h('div', { class: 'fw-displays' }, board, readoutRow));
  container.append(root);

  function update() {
    const pic = PICTURES.find((p) => p.value === picture);
    stage.dataset.arrange = pic.arrange;
    for (const [key, p] of Object.entries(pictures)) p.el.hidden = key !== picture;
    histogram.el.hidden = !isDice();
    pair.histogram.el.hidden = isDice();
    sumSection.hidden = !isDice();
    diceLegend.hidden = !isDice();
    shapesSection.hidden = isDice();
    slideLegend.hidden = picture !== 'slide';
    jointLegend.hidden = picture !== 'joint';
    if (isDice()) {
      grid.render();
      histogram.render({ picked, tally: samples.tally, n: samples.n });
    } else if (picture === 'joint') {
      joint.render(pair.jointView());
      pair.render({ joint: true });
    } else {
      slide.render(pair.slideView());
      pair.render();
    }
    triangle.render();
    const st = getState();
    for (const [k, m] of Object.entries(readouts)) m.update(st[k] ?? NaN);
    samplesNote.textContent = st.n === 1 ? '1 sample' : `${grouped(st.n)} samples`;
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
      { id: 'picture', label: 'Picture', snapshot: () => pictures[picture].snapshot(),
        toScreen: (x, y) => pictures[picture].toScreen(x, y) },
      { id: 'sum', label: 'Sum histogram', snapshot: () => sumDisplay().snapshot(),
        toScreen: (x, y) => sumDisplay().toScreen(x, y) },
    ],
    serialize: () => ({ picture, sum, picked: [...picked].sort((a, b) => a - b), ...samples.toJSON(),
      triangle: triangle.control.get(), pair: pair.serialize() }),
    restore(saved = {}) {
      if (isPicture(saved.picture)) { picture = saved.picture; pictureCtl.el.querySelector('select').value = picture; }
      if (Array.isArray(saved.picked)) { picked.clear(); for (const v of saved.picked) if (isSum(v)) picked.add(v); }
      if (typeof saved.triangle === 'boolean') triangle.control.el.querySelector('input').checked = saved.triangle;
      if (isSeed(saved.seed)) {
        const drawn = isCount(saved.drawn) ? saved.drawn : 0;
        samples = createSampleSet({ seed: saved.seed, draw: drawSum, drawn, n: isCount(saved.n) ? saved.n : 0 });
      }
      pair.setSeed(samples.seed);
      if (saved.pair && typeof saved.pair === 'object') pair.restore(saved.pair);
      sumSlider.set(isSum(saved.sum) ? saved.sum : sum); // updates and reports once
    },
    resize() { pictures[picture].resize(); sumDisplay().resize(); triangle.resize(); },
    destroy() {
      grid.destroy();
      histogram.destroy();
      slide.destroy();
      joint.destroy();
      pair.destroy();
      triangle.destroy();
      changes.clear();
      root.remove();
    },
  };
}
