// Gaussian Statistics Tool, Tests Mode: turning "do these agree?" into a number of σ, a p and a
// decision. The student times 10 swings of a 1.000 m pendulum n times, gets g ± σ_g, and tests
// it against the accepted 9.80 m/s² (the one-sample test), or against a second lab group B's g
// (the two-sample test, z = (g_A − g_B)/√(σ_A² + σ_B²)). The statistics are in
// ../hypothesis-tests.js.
//
// Setup: { testType, nA, nB, offset, cut, seed } (any subset). testType is 'one-sample' (default)
//   or 'two-sample'; nA and nB are each group's number of timings, 2 … 20 (default 5); offset is
//   how much longer group B's pendulum truly is, 0 … 3 cm (default 0; B still computes g with
//   1.000 m); cut is the Cut in σ, 2, 3 or 5 (default 2); seed is the experiment's seed, a whole
//   number (default: a fresh one per mount, so each new Run gets its own; serialize() keeps it).
// The hidden offset: a Setup sets offset and a Task hides the 'offset' Control. Nothing else on
//   the page names it (no heading, hint, readout or Display label refers to it), so with the
//   Control hidden the student sees only its effect on g_B. Keep it that way: text about the
//   offset belongs inside the offset Control's own element.
// State (state.snapshot()): mode ('tests'), testType, cut (σ), alpha (the Cut's two-tailed α),
//   nA, gA and sigmaA (g and σ_g, m/s²), nB, gB and sigmaB (group B's, computed in either test
//   type), offset (cm), z ((g_A − 9.80)/σ_A, or (g_A − g_B)/√(σ_A² + σ_B²)), p (two-tailed),
//   reject (the decision: 1 to reject H₀, 0 not to; a number, so State expressions can key it),
//   seed. Single values only: the timings are regenerated from the seed, not a Log.
// Controls: select 'testType' ("Test type": "Against 9.80 m/s²" / "Against group B"); slider
//   'nA' ("Timings n"); slider 'nB' ("Timings n (group B)") and slider 'offset' ("Length
//   offset of B’s pendulum", cm), both shown only in the two-sample test; select 'cut' ("Cut",
//   each option with its α); button 'newExperiment' ("New experiment": the seed moves on by one,
//   so every experiment can be reproduced from its seed; B's timings come from a seed derived
//   from it, and keep their random errors when the offset changes).
// Displays: 'timings' (the timed periods as dots, with T̄ ± σ_T̄, one band per group), 'g' (g ±
//   σ_g on a number line with 9.80, or with B's g ± σ_B, and a ruler marked in the test's σ
//   between them) and 'gaussian' (the standard Gaussian with z, both tails shaded and the Cut).
//   Below them, the readouts (DOM text, not a Display): the disagreement in σ with p beside it,
//   the decision, g and T̄ (g_A, g_B and √(σ_A² + σ_B²) for two samples), and the formula.
// serialize() is { testType, nA, nB, offset, cut, seed }; restore() validates each and redraws
// once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { fixed, sig } from '../../../framework/v1/format.js';
import { SEED_MAX, newSeed } from '../engine.js';
import { CUTS, PENDULUM, nextSeed, oneSampleTest, rejects, twoSampleTest } from '../hypothesis-tests.js';
import { timingDots } from '../timing-dots.js';
import { gLine } from '../g-line.js';
import { gaussianTails } from '../gaussian-tails.js';
import { toolStyles } from '../styles.js';

export const id = 'tests';
export const title = 'Tests';
export const setupKeys = ['testType', 'nA', 'nB', 'offset', 'cut', 'seed'];

export const N_MIN = 2;
export const N_MAX = 20;
export const OFFSET_MAX = 3; // cm
const TEST_TYPES = ['one-sample', 'two-sample'];
const DEFAULTS = { testType: 'one-sample', nA: 5, nB: 5, offset: 0, cut: 2 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  testType: { label: 'Test type', unit: '' },
  cut: { label: 'Cut', unit: 'σ' },
  alpha: { label: 'α of the Cut (two-tailed)', unit: '' },
  nA: { label: 'Timings n (group A)', unit: '' },
  gA: { label: 'g (group A)', unit: 'm/s²' },
  sigmaA: { label: 'σ_g (group A)', unit: 'm/s²' },
  nB: { label: 'Timings n (group B)', unit: '' },
  gB: { label: 'g (group B)', unit: 'm/s²' },
  sigmaB: { label: 'σ_g (group B)', unit: 'm/s²' },
  offset: { label: 'Length offset of group B’s pendulum', unit: 'cm' },
  z: { label: 'z, the disagreement in σ', unit: '' },
  p: { label: 'p (two-tailed)', unit: '' },
  reject: { label: 'Decision: reject H₀ (1) or not (0)', unit: '' },
  seed: { label: 'Experiment seed', unit: '' },
};

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isN = (v) => Number.isInteger(v) && v >= N_MIN && v <= N_MAX;
const isCut = (v) => CUTS.some((c) => c.value === v);
const isType = (v) => TEST_TYPES.includes(v);
const isOffset = (v) => typeof v === 'number' && v >= 0 && v <= OFFSET_MAX;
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
  let testType = isType(start.testType) ? start.testType : DEFAULTS.testType;
  let nA = isN(Number(start.nA)) ? Number(start.nA) : DEFAULTS.nA;
  let nB = isN(Number(start.nB)) ? Number(start.nB) : DEFAULTS.nB;
  let offset = isOffset(Number(start.offset)) ? Number(start.offset) : DEFAULTS.offset;
  let cut = isCut(Number(start.cut)) ? Number(start.cut) : DEFAULTS.cut;
  let seed = isSeed(start.seed) ? start.seed : newSeed();
  let result = null; // the current test: { z, p, a, b, sigma (the test's σ) }

  const run = () => {
    const two = twoSampleTest({ seed, nA, nB, offset: offset / 100 });
    if (testType === 'two-sample') { result = two; return; }
    const one = oneSampleTest({ seed, n: nA });
    result = { z: one.z, p: one.p, a: two.a, b: two.b, sigma: one.sigmaG };
  };
  let quiet = false; // restore() sets several sliders, then redraws once
  const twoSample = () => testType === 'two-sample';
  const alpha = () => CUTS.find((c) => c.value === cut).alpha;

  const getState = () => ({
    mode: id,
    testType,
    cut,
    alpha: alpha(),
    nA,
    gA: result.a.g,
    sigmaA: result.a.sigmaG,
    nB,
    gB: result.b.g,
    sigmaB: result.b.sigmaG,
    offset,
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
  const typeCtl = select({ id: 'testType', name: 'Test type', value: testType,
    options: [{ value: 'one-sample', label: `Against ${fixed(PENDULUM.gAccepted, 2)} m/s²` }, { value: 'two-sample', label: 'Against group B' }],
    onChange: (v) => { testType = v; update(); } });
  const nBSlider = slider({ id: 'nB', name: 'Timings n (group B)', label: 'Timings <i>n</i> (group B)', min: N_MIN, max: N_MAX, step: 1,
    decimals: 0, value: nB, reset: DEFAULTS.nB, onChange: (v) => { nB = Math.round(v); if (!quiet) update(); } });
  const offsetSlider = slider({ id: 'offset', name: 'Length offset of B’s pendulum', label: 'Offset of B', unit: 'cm', min: 0, max: OFFSET_MAX,
    step: 0.1, decimals: 1, value: offset, reset: DEFAULTS.offset,
    onChange: (v) => { offset = Math.round(v * 10) / 10; if (!quiet) update(); } });
  // The offset's explanation lives inside its Control, so hiding the Control hides it too.
  offsetSlider.el.append(h('div', { class: 'fw-hint' }, `B’s pendulum is this much longer than B thinks; B still computes g with ${fixed(PENDULUM.length, 3)} m.`));
  const controls = { testType: typeCtl, nA: nSlider, nB: nBSlider, offset: offsetSlider, cut: cutCtl, newExperiment: newBtn };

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
  const gAReadout = readout('g_A', '<i>g</i><sub>A</sub>');
  const gBReadout = readout('g_B', '<i>g</i><sub>B</sub>');
  const sigmaReadout = readout('√(σ_A² + σ_B²)', '√(σ<sub>A</sub>² + σ<sub>B</sub>²)');
  const formula = h('div', { class: 'gs-formula' });
  const readoutBox = h('div', { class: 'gs-test-readouts', role: 'group', 'aria-label': 'Test readouts' },
    h('div', { class: 'gs-test-main' }, disagreement, pText, decision),
    h('div', { class: 'gs-test-values' }, gReadout.el, tReadout.el, gAReadout.el, gBReadout.el, sigmaReadout.el),
    formula);

  const stage = h('div', { class: 'gs-tests-stage' }, dots.el, line.el, tails.el);
  // Group B's Controls, shown only in the two-sample test. Hiding this box is separate from a
  // Task hiding a Control, so switching the test type never reveals a Control a Task hid.
  const experimentHint = h('div', { class: 'fw-hint' });
  const groupB = h('div', { class: 'gs-group-b' },
    h('div', { class: 'fw-hint' }, `Group B times ${PENDULUM.swings} swings of its own ${fixed(PENDULUM.length, 3)} m pendulum.`),
    nBSlider.el, offsetSlider.el);
  const testHint = h('div', { class: 'fw-hint' });
  const root = h('div', { class: 'fw-tool gs-tool', 'data-tool': 'gaussian-stats', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Test', typeCtl.el, testHint, cutCtl.el),
      section('Experiment', experimentHint, nSlider.el, groupB, newBtn.el)),
    h('div', { class: 'fw-displays' }, stage, readoutBox));
  container.append(root);

  function update() {
    run();
    const st = getState();
    const two = twoSample();
    const { a, b } = result;
    const center = 2 * Math.PI * Math.sqrt(PENDULUM.length / PENDULUM.gAccepted);
    const groupOf = (id_, gr) => ({ id: id_, periods: gr.periods, meanPeriod: gr.meanPeriod, sigmaMean: gr.sigmaMean });
    dots.render({ groups: two ? [groupOf('A', a), groupOf('B', b)] : [groupOf('A', a)], sigmaPeriod: PENDULUM.sigmaPeriod, center });
    const reference = PENDULUM.gAccepted;
    line.render(two
      ? { g: a.g, sigma: a.sigmaG, b: { g: b.g, sigma: b.sigmaG }, unit: result.sigma }
      : { g: a.g, sigma: a.sigmaG, reference, referenceLabel: `${fixed(reference, 2)} accepted`, unit: result.sigma });
    tails.render({ z: result.z, cut });
    groupB.hidden = !two;
    experimentHint.textContent = two
      ? `Group A times ${PENDULUM.swings} swings of a ${fixed(PENDULUM.length, 3)} m pendulum, n times.`
      : `Time ${PENDULUM.swings} swings of a ${fixed(PENDULUM.length, 3)} m pendulum, n times.`;
    nSlider.el.querySelector('.fw-control-name').innerHTML = two ? 'Timings <i>n</i> (group A)' : 'Timings <i>n</i>';
    testHint.innerHTML = two ? 'H₀: <i>g</i><sub>A</sub> = <i>g</i><sub>B</sub>. Two-tailed.' : `H₀: <i>g</i> = ${fixed(reference, 2)} m/s². Two-tailed.`;
    disagreement.textContent = `disagrees by ${sig(Math.abs(result.z), 2)}σ`;
    pText.textContent = `p = ${sig(result.p, 2)} (the shaded tails)`;
    decision.textContent = st.reject ? `Reject H₀ at ${cut}σ` : `Don’t reject H₀ at ${cut}σ`;
    decision.dataset.reject = String(st.reject);
    for (const m of [gReadout, tReadout]) m.el.hidden = two;
    for (const m of [gAReadout, gBReadout, sigmaReadout]) m.el.hidden = !two;
    gReadout.update(`${plusMinus(a.g, a.sigmaG)} m/s²`);
    tReadout.update(`${plusMinus(a.meanPeriod, a.sigmaMean)} s`);
    gAReadout.update(`${plusMinus(a.g, a.sigmaG)} m/s²`);
    gBReadout.update(`${plusMinus(b.g, b.sigmaG)} m/s²`);
    sigmaReadout.update(`${sig(result.sigma, 2)} m/s²`);
    formula.innerHTML = two
      ? `<i>z</i> = (<i>g</i><sub>A</sub> − <i>g</i><sub>B</sub>) / √(σ<sub>A</sub>² + σ<sub>B</sub>²) = `
        + `(${fixed(a.g, 3)} − ${fixed(b.g, 3)}) m/s² / ${sig(result.sigma, 3)} m/s² = ${fixed(result.z, 2)},`
        + ` each σ<sub>g</sub> = 2<i>g</i>·σ<sub>T̄</sub> / <i>T̄</i> with σ<sub>T</sub> = ${sig(PENDULUM.sigmaPeriod * 1000, 3)} ms known`
      : `σ<sub>g</sub> = 2<i>g</i>·σ<sub>T̄</sub> / <i>T̄</i> = 2 × ${fixed(a.g, 3)} m/s² × `
        + `${sig(a.sigmaMean * 1000, 3)} ms / ${fixed(a.meanPeriod, 4)} s = ${sig(a.sigmaG, 3)} m/s²,`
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
    serialize: () => ({ testType, nA, nB, offset, cut, seed }),
    restore(saved = {}) {
      if (isSeed(saved.seed)) seed = saved.seed;
      if (isCut(saved.cut)) { cut = saved.cut; cutCtl.el.querySelector('select').value = String(cut); }
      if (isType(saved.testType)) { testType = saved.testType; typeCtl.el.querySelector('select').value = testType; }
      quiet = true;
      nBSlider.set(isN(saved.nB) ? saved.nB : nB);
      offsetSlider.set(isOffset(saved.offset) ? saved.offset : offset);
      quiet = false;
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
