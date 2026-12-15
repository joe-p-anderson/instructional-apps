// Gaussian Statistics Tool, Tests Mode: turning "do these agree?" into a number of σ, a p and a
// decision. The student times 10 swings of a 1.000 m pendulum n times, gets g ± σ_g, and tests
// it against the accepted 9.80 m/s² (the one-sample test; ticket 09 adds group B).
// The statistics are in ../hypothesis-tests.js.
//
// Setup: { nA, cut, seed } (any subset). nA is the number of timings, 2 … 20 (default 5); cut is
//   the Cut in σ, 2, 3 or 5 (default 2); seed is the experiment's seed, a whole number (default:
//   a fresh one per mount, so each new Run gets its own; serialize() keeps it).
// State (state.snapshot()): mode ('tests'), testType ('one-sample'), cut (σ), alpha (the Cut's
//   two-tailed α), nA, gA and sigmaA (g and σ_g, m/s²), z ((g_A − 9.80)/σ_A), p (two-tailed),
//   reject (the decision: 1 to reject H₀, 0 not to; a number, so State expressions can key it),
//   seed. Single values only: the timings are regenerated from the seed, not a Log.
// Controls: slider 'nA' ("Timings n"); select 'cut' ("Cut", each option with its α); button
//   'newExperiment' ("New experiment": the seed moves on by one, so every experiment can be
//   reproduced from its seed).
// Displays: 'timings' (the timed periods as dots, with T̄ ± σ_T̄), 'g' (g ± σ_g on a number line
//   with 9.80 and a ruler marked in σ_g between them) and 'gaussian' (the standard Gaussian with
//   z, both tails shaded and the Cut). Below them, the readouts (DOM text, not a Display): the
//   disagreement in σ with p beside it, the decision, g and T̄, and σ_g with its formula.
// serialize() is { nA, cut, seed }; restore() validates each and redraws once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { fixed, sig } from '../../../framework/v1/format.js';
import { SEED_MAX, newSeed } from '../engine.js';
import { CUTS, PENDULUM, nextSeed, oneSampleTest, rejects } from '../hypothesis-tests.js';
import { timingDots } from '../timing-dots.js';
import { gLine } from '../g-line.js';
import { gaussianTails } from '../gaussian-tails.js';
import { toolStyles } from '../styles.js';

export const id = 'tests';
export const title = 'Tests';
export const setupKeys = ['nA', 'cut', 'seed'];

export const N_MIN = 2;
export const N_MAX = 20;
const DEFAULTS = { nA: 5, cut: 2 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  testType: { label: 'Test type', unit: '' },
  cut: { label: 'Cut', unit: 'σ' },
  alpha: { label: 'α of the Cut (two-tailed)', unit: '' },
  nA: { label: 'Timings n (group A)', unit: '' },
  gA: { label: 'g (group A)', unit: 'm/s²' },
  sigmaA: { label: 'σ_g (group A)', unit: 'm/s²' },
  z: { label: 'z, the disagreement in σ', unit: '' },
  p: { label: 'p (two-tailed)', unit: '' },
  reject: { label: 'Decision: reject H₀ (1) or not (0)', unit: '' },
  seed: { label: 'Experiment seed', unit: '' },
};

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isN = (v) => Number.isInteger(v) && v >= N_MIN && v <= N_MAX;
const isCut = (v) => CUTS.some((c) => c.value === v);
const alphaText = (a) => sig(a, 3);

/** g ± σ with g to the decimals of σ at 2 significant figures: '9.812 ± 0.022'. */
function plusMinus(v, sigma) {
  if (!(sigma > 0)) return sig(v, 4);
  const d = Math.max(0, 1 - Math.floor(Math.log10(sigma)));
  return `${fixed(v, d)} ± ${fixed(sigma, d)}`;
}

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS, ...setup };
  const changes = createEmitter();
  let nA = isN(Number(start.nA)) ? Number(start.nA) : DEFAULTS.nA;
  let cut = isCut(Number(start.cut)) ? Number(start.cut) : DEFAULTS.cut;
  let seed = isSeed(start.seed) ? start.seed : newSeed();
  let result = null; // the current experiment, from (seed, nA)

  const run = () => { result = oneSampleTest({ seed, n: nA }); };
  const alpha = () => CUTS.find((c) => c.value === cut).alpha;

  const getState = () => ({
    mode: id,
    testType: 'one-sample',
    cut,
    alpha: alpha(),
    nA,
    gA: result.g,
    sigmaA: result.sigmaG,
    z: result.z,
    p: result.p,
    reject: rejects(result.z, cut) ? 1 : 0,
    seed,
  });

  // ── Controls ──
  const nSlider = slider({ id: 'nA', name: 'Timings n', label: 'Timings <i>n</i>', min: N_MIN, max: N_MAX, step: 1,
    decimals: 0, value: nA, reset: DEFAULTS.nA, onChange: (v) => { nA = Math.round(v); update(); } });
  const cutCtl = select({ id: 'cut', name: 'Cut', value: cut,
    options: CUTS.map((c) => ({ value: c.value, label: `${c.label} (α = ${alphaText(c.alpha)})` })),
    onChange: (v) => { cut = v; update(); } });
  const newBtn = button({ id: 'newExperiment', name: 'New experiment', onClick: () => { seed = nextSeed(seed); update(); } });
  const controls = { nA: nSlider, cut: cutCtl, newExperiment: newBtn };

  // ── Displays ──
  const dots = timingDots();
  const line = gLine();
  const tails = gaussianTails();

  const readout = (name, label, cls) => {
    const m = metric({ name, label });
    if (cls) m.el.classList.add(cls);
    return m;
  };
  const disagreement = h('span', { class: 'gs-disagreement', role: 'status', 'aria-label': 'Disagreement' });
  const pText = h('span', { class: 'gs-p', role: 'status', 'aria-label': 'p (two-tailed)' });
  const decision = h('span', { class: 'gs-decision', role: 'status', 'aria-label': 'Decision' });
  const gReadout = readout('g', '<i>g</i>');
  const tReadout = readout('T̄', '<i>T̄</i>');
  const formula = h('div', { class: 'gs-formula' });
  const readoutBox = h('div', { class: 'gs-test-readouts', role: 'group', 'aria-label': 'Test readouts' },
    h('div', { class: 'gs-test-main' }, disagreement, pText, decision),
    h('div', { class: 'gs-test-values' }, gReadout.el, tReadout.el),
    formula);

  const stage = h('div', { class: 'gs-tests-stage' }, dots.el, line.el, tails.el);
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Experiment',
        h('div', { class: 'fw-hint' }, `Time ${PENDULUM.swings} swings of a ${fixed(PENDULUM.length, 3)} m pendulum, n times.`),
        nSlider.el, newBtn.el),
      section('Test', h('div', { class: 'fw-hint' }, `H₀: g = ${fixed(PENDULUM.gAccepted, 2)} m/s². Two-tailed.`), cutCtl.el)),
    h('div', { class: 'fw-displays' }, stage, readoutBox));
  container.append(root);

  function update() {
    run();
    const st = getState();
    const reference = PENDULUM.gAccepted;
    dots.render({ periods: result.periods, meanPeriod: result.meanPeriod, sigmaMean: result.sigmaMean,
      sigmaPeriod: PENDULUM.sigmaPeriod, center: 2 * Math.PI * Math.sqrt(PENDULUM.length / reference) });
    line.render({ g: result.g, sigma: result.sigmaG, reference, referenceLabel: `${fixed(reference, 2)} accepted`, unit: result.sigmaG });
    tails.render({ z: result.z, cut });
    disagreement.textContent = `disagrees by ${sig(Math.abs(result.z), 2)}σ`;
    pText.textContent = `p = ${sig(result.p, 2)} (the shaded tails)`;
    decision.textContent = st.reject ? `Reject H₀ at ${cut}σ` : `Don’t reject H₀ at ${cut}σ`;
    decision.dataset.reject = String(st.reject);
    gReadout.update(`${plusMinus(result.g, result.sigmaG)} m/s²`);
    tReadout.update(`${plusMinus(result.meanPeriod, result.sigmaMean)} s`);
    formula.innerHTML = `σ<sub>g</sub> = 2<i>g</i>·σ<sub>T̄</sub> / <i>T̄</i> = 2 × ${fixed(result.g, 3)} m/s² × `
      + `${sig(result.sigmaMean * 1000, 3)} ms / ${fixed(result.meanPeriod, 4)} s = ${sig(result.sigmaG, 3)} m/s²,`
      + ` with σ<sub>T̄</sub> = σ<sub>T</sub>/√<i>n</i> and σ<sub>T</sub> = ${sig(PENDULUM.sigmaPeriod * 1000, 3)} ms known`;
    changes.emit(st);
  }
  update();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry(controls),
    displays: [
      { id: 'timings', label: 'Timings', snapshot: () => dots.snapshot(), toScreen: (T, row) => dots.toScreen(T, row) },
      { id: 'g', label: 'g on a number line', snapshot: () => line.snapshot(), toScreen: (g) => line.toScreen(g) },
      { id: 'gaussian', label: 'Standard Gaussian', snapshot: () => tails.snapshot(), toScreen: (z, y) => tails.toScreen(z, y) },
    ],
    serialize: () => ({ nA, cut, seed }),
    restore(saved = {}) {
      if (isSeed(saved.seed)) seed = saved.seed;
      if (isCut(saved.cut)) { cut = saved.cut; cutCtl.el.querySelector('select').value = String(cut); }
      nSlider.set(isN(saved.nA) ? saved.nA : nA); // updates and reports once
    },
    resize() { dots.resize(); line.resize(); tails.resize(); },
    destroy() {
      dots.destroy();
      line.destroy();
      tails.destroy();
      changes.clear();
      root.remove();
    },
  };
}
