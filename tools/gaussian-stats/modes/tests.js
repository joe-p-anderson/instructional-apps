// Gaussian Statistics Tool, Tests Mode: turning "do these agree?" into a number of σ, a p and a
// decision. The student times 10 swings of a 1.000 m pendulum n times, gets g ± σ_g, and tests
// it against the accepted 9.80 m/s² (the one-sample test), or against a second lab group B's g
// (the two-sample test, z = (g_A − g_B)/√(σ_A² + σ_B²)). The statistics are in
// ../hypothesis-tests.js.
//
// Setup: { testType, sigmaSource, nA, nB, offset, cut, seed } (any subset). testType is
//   'one-sample' (default) or 'two-sample'; sigmaSource is where the test gets its σ: 'known'
//   (default: the engine's true timing σ, a z test), 's' (the sample's s in a z test; pooled over
//   both groups for two samples) or 't' (the same statistic read against Student's t, n − 1 or
//   n_A + n_B − 2 d.o.f., with the Cut's threshold moved out to keep its α); nA and nB are each group's number of timings, 2 … 20 (default 5); offset is
//   how much longer group B's pendulum truly is, 0 … 3 cm (default 0; B still computes g with
//   1.000 m); cut is the Cut in σ, 2, 3 or 5 (default 2); seed is the experiment's seed, a whole
//   number (default: a fresh one per mount, so each new Run gets its own; serialize() keeps it).
// The hidden offset: a Setup sets offset and a Task hides the 'offset' Control. Nothing else on
//   the page names it (no heading, hint, readout or Display label refers to it), so with the
//   Control hidden the student sees only its effect on g_B. Keep it that way: text about the
//   offset belongs inside the offset Control's own element.
// State (state.snapshot()): mode ('tests'), testType, sigmaSource, df (the degrees of freedom of
//   the sample s: nA − 1, or nA + nB − 2 for two samples; t uses them), cut (σ), alpha (the Cut's two-tailed α),
//   nA, gA and sigmaA (g and σ_g, m/s²), nB, gB and sigmaB (group B's, computed in either test
//   type), offset (cm), z ((g_A − 9.80)/σ_A, or (g_A − g_B)/√(σ_A² + σ_B²); with s or t the σ's are the sample's s, and
//   with t this is t), p (two-tailed, from t with t),
//   reject (the decision: 1 to reject H₀, 0 not to; a number, so State expressions can key it),
//   seed, repeats (how many repeats Repeat ×1000 has run: 1000, or 0 before a run or once
//   cleared), rejectionFraction (the fraction of them the Cut rejects, null with no repeats; the
//   Cut recounts it). Single values only: the timings are regenerated from the seed, not a Log.
// Controls: select 'testType' ("Test type": "Against 9.80 m/s²" / "Against group B"); select
//   'sigmaSource' ("σ from": "σ known" / "s from the sample" / "t (Student)"; for Standalone
//   mode: an Activity hides it and keeps σ known); slider
//   'nA' ("Timings n"); slider 'nB' ("Timings n (group B)") and slider 'offset' ("Length
//   offset of B’s pendulum", cm), both shown only in the two-sample test; select 'cut' ("Cut",
//   each option with its α); button 'newExperiment' ("New experiment": the seed moves on by one,
//   so every experiment can be reproduced from its seed; B's timings come from a seed derived
//   from it, and keep their random errors when the offset changes); button 'repeat' ("Repeat
//   ×1000": runs the experiment 1000 times with H₀ true, any offset set aside, from a seeded
//   stream of its own, in chunks so the page stays responsive; each press runs a fresh set.
//   Changing the test type, the σ source or either n clears the repeats; the Cut recounts them; a new
//   experiment or the offset leaves them).
// Displays: 'timings' (the timed periods as dots, with T̄ ± σ_T̄, one band per group), 'g' (g ±
//   σ_g on a number line with 9.80, or with B's g ± σ_B, and a ruler marked in the test's σ
//   between them), 'gaussian' (the standard Gaussian with z, both tails shaded and the Cut) and
//   'repeats' (the 1000 z values over φ(z) on the same z axis, rejected ones coloured, values
//   off the axis counted at its ends; while the offset Control shows a non-zero offset it notes
//   "B’s offset set aside", and with that Control hidden it says nothing). On a narrow frame
//   'gaussian' and 'repeats' are tabs ("Your test" / "1000 repeats"); Repeat brings its tab forward.
//   Below them, the readouts (DOM text, not a Display): the disagreement in σ with p beside it,
//   the decision, the repeats' rejected count ("51 of 1000 rejected at 2σ (5.1%)"), g and T̄ (g_A, g_B and √(σ_A² + σ_B²) for two samples), and the formula.
// With s or t the readouts, labels and formula write s for σ and give the disagreement in
// estimated σ; with t the Gaussian and the repeats' curve are Student's t with its d.o.f., and
// the Cut is drawn (and decides) at the t with the Cut's α.
// serialize() is { testType, sigmaSource, nA, nB, offset, cut, seed, repeatSeed, repeats }: the repeats are
// not stored but rerun from repeatSeed (the seed of the last run). restore() validates each and
// redraws once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, section, select, slider } from '../../../framework/v1/ui-kit.js';
import { fixed, sig } from '../../../framework/v1/format.js';
import { SEED_MAX, newSeed } from '../engine.js';
import { CUTS, PENDULUM, REPEATS, SIGMA_SOURCES, cutThreshold, nextRepeatSeed, nextSeed, oneSampleTest, rejected, rejects,
  repeatSeed, repeatUnderH0, twoSampleTest } from '../hypothesis-tests.js';
import { timingDots } from '../timing-dots.js';
import { gLine } from '../g-line.js';
import { gaussianTails, testReach } from '../gaussian-tails.js';
import { zHistogram } from '../z-histogram.js';
import { toolStyles } from '../styles.js';

export const id = 'tests';
export const title = 'Tests';
export const setupKeys = ['testType', 'sigmaSource', 'nA', 'nB', 'offset', 'cut', 'seed'];

export const N_MIN = 2;
export const N_MAX = 20;
export const OFFSET_MAX = 3; // cm
const TEST_TYPES = ['one-sample', 'two-sample'];
const DEFAULTS = { testType: 'one-sample', sigmaSource: 'known', nA: 5, nB: 5, offset: 0, cut: 2 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  testType: { label: 'Test type', unit: '' },
  sigmaSource: { label: 'σ from: known, s (the sample) or t', unit: '' },
  df: { label: 'Degrees of freedom of the sample s (used by t)', unit: '' },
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
  repeats: { label: 'Repeats run with H₀ true (0 before Repeat)', unit: '' },
  rejectionFraction: { label: 'Fraction of the repeats rejected at the Cut', unit: '' },
};
const CHUNK = 100; // repeats per task, so the page stays responsive while Repeat runs

const isSeed = (v) => Number.isInteger(v) && v >= 0 && v <= SEED_MAX;
const isN = (v) => Number.isInteger(v) && v >= N_MIN && v <= N_MAX;
const isCut = (v) => CUTS.some((c) => c.value === v);
const isType = (v) => TEST_TYPES.includes(v);
const isSource = (v) => SIGMA_SOURCES.includes(v);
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
  let sigmaSource = isSource(start.sigmaSource) ? start.sigmaSource : DEFAULTS.sigmaSource;
  let nA = isN(Number(start.nA)) ? Number(start.nA) : DEFAULTS.nA;
  let nB = isN(Number(start.nB)) ? Number(start.nB) : DEFAULTS.nB;
  let offset = isOffset(Number(start.offset)) ? Number(start.offset) : DEFAULTS.offset;
  let cut = isCut(Number(start.cut)) ? Number(start.cut) : DEFAULTS.cut;
  let seed = isSeed(start.seed) ? start.seed : newSeed();
  let result = null; // the current test: { z, p, a, b, sigma (the test's σ), sigmaPeriod (σ_T or s_T), df }
  // Repeat: runSeed is the seed of the last run (or, before any, derived from the experiment's),
  // zs its z values (null when cleared), running the token of a run in progress.
  let runSeed = repeatSeed(seed);
  let zs = null;
  let running = null;
  let tab = 'gaussian'; // which Display a narrow frame shows: 'gaussian' (the test) or 'repeats'

  const run = () => {
    const two = twoSampleTest({ seed, nA, nB, offset: offset / 100, sigmaSource });
    if (testType === 'two-sample') { result = two; return; }
    const { periods, n, meanPeriod, sigmaMean, g, sigmaG, sigmaPeriod, df, z, p } = oneSampleTest({ seed, n: nA, sigmaSource });
    result = { z, p, a: { periods, n, meanPeriod, sigmaMean, g, sigmaG }, b: two.b, sigma: sigmaG, sigmaPeriod, df };
  };
  let quiet = false; // restore() sets several sliders, then redraws once
  const twoSample = () => testType === 'two-sample';
  const alpha = () => CUTS.find((c) => c.value === cut).alpha;
  const estimated = () => sigmaSource !== 'known';
  const tTest = () => sigmaSource === 't';
  /** Where the Cut falls for the test's statistic: the Cut in σ, or for t the t with its α. */
  const threshold = () => cutThreshold({ cut, sigmaSource, df: result.df });

  const getState = () => ({
    mode: id,
    testType,
    sigmaSource,
    df: result.df,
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
    reject: rejects(result.z, threshold()) ? 1 : 0,
    seed,
    repeats: zs ? zs.length : 0,
    rejectionFraction: zs ? rejected(zs, threshold()).fraction : null,
  });

  // ── Controls ──
  const nSlider = slider({ id: 'nA', name: 'Timings n', label: 'Timings <i>n</i>', min: N_MIN, max: N_MAX, step: 1,
    decimals: 0, value: nA, reset: DEFAULTS.nA, onChange: (v) => { const next = Math.round(v); if (next !== nA) clearRepeats(); nA = next; if (!quiet) update(); } });
  const cutCtl = select({ id: 'cut', name: 'Cut', value: cut,
    options: CUTS.map((c) => ({ value: c.value, label: `${c.label} (α = ${alphaText(c.alpha)})` })),
    onChange: (v) => { cut = v; update(); } });
  const newBtn = button({ id: 'newExperiment', name: 'New experiment', onClick: () => { seed = nextSeed(seed); update(); } });
  const typeCtl = select({ id: 'testType', name: 'Test type', value: testType,
    options: [{ value: 'one-sample', label: `Against ${fixed(PENDULUM.gAccepted, 2)} m/s²` }, { value: 'two-sample', label: 'Against group B' }],
    onChange: (v) => { if (v !== testType) clearRepeats(); testType = v; update(); } });
  const sourceCtl = select({ id: 'sigmaSource', name: 'σ from', value: sigmaSource,
    options: [{ value: 'known', label: 'σ known' }, { value: 's', label: 's from the sample' }, { value: 't', label: 't (Student)' }],
    onChange: (v) => { if (v !== sigmaSource) clearRepeats(); sigmaSource = v; update(); } });
  const nBSlider = slider({ id: 'nB', name: 'Timings n (group B)', label: 'Timings <i>n</i> (group B)', min: N_MIN, max: N_MAX, step: 1,
    decimals: 0, value: nB, reset: DEFAULTS.nB, onChange: (v) => { const next = Math.round(v); if (next !== nB) clearRepeats(); nB = next; if (!quiet) update(); } });
  const offsetSlider = slider({ id: 'offset', name: 'Length offset of B’s pendulum', label: 'Offset of B', unit: 'cm', min: 0, max: OFFSET_MAX,
    step: 0.1, decimals: 1, value: offset, reset: DEFAULTS.offset,
    onChange: (v) => { offset = Math.round(v * 10) / 10; if (!quiet) update(); } });
  // The offset's explanation lives inside its Control, so hiding the Control hides it too.
  offsetSlider.el.append(h('div', { class: 'fw-hint' }, `B’s pendulum is this much longer than B thinks; B still computes g with ${fixed(PENDULUM.length, 3)} m.`));
  // The offset is one Control: hiding or showing it also redraws the repeats, whose note names it only while it shows.
  const offsetCtl = {
    ...offsetSlider,
    hide() { offsetSlider.hide(); update(); },
    show() { offsetSlider.show(); update(); },
  };
  const repeatBtn = button({ id: 'repeat', name: 'Repeat ×1000', onClick: () => startRepeat() });
  const controls = { testType: typeCtl, sigmaSource: sourceCtl, nA: nSlider, nB: nBSlider, offset: offsetCtl, cut: cutCtl, newExperiment: newBtn, repeat: repeatBtn };

  // ── Displays ──
  const dots = timingDots();
  const line = gLine();
  const tails = gaussianTails();
  const hist = zHistogram();
  // On a narrow frame the test's Gaussian and the repeats are tabs (CSS shows the tab bar only there).
  const tabButtons = [['gaussian', 'Your test'], ['repeats', '1000 repeats']].map(([value, label]) => {
    const b = h('button', { type: 'button', role: 'tab', class: 'gs-tab', 'data-tab': value }, label);
    b.addEventListener('click', () => showTab(value));
    return b;
  });
  const tabBar = h('div', { class: 'gs-tests-tabs', role: 'tablist', 'aria-label': 'Test or repeats' }, ...tabButtons);

  const readout = (name, label, cls) => {
    const m = metric({ name, label });
    if (cls) m.el.classList.add(cls);
    return m;
  };
  const disagreement = h('span', { class: 'gs-disagreement', role: 'status', 'aria-label': 'Disagreement' });
  const pText = h('span', { class: 'gs-p', role: 'status', 'aria-label': 'p (two-tailed)' });
  const decision = h('span', { class: 'gs-decision', role: 'status', 'aria-label': 'Decision' });
  const repeatsText = h('span', { class: 'gs-repeats', role: 'status', 'aria-label': 'Repeats' });
  const gReadout = readout('g', '<i>g</i>');
  const tReadout = readout('T̄', '<i>T̄</i>');
  const gAReadout = readout('g_A', '<i>g</i><sub>A</sub>');
  const gBReadout = readout('g_B', '<i>g</i><sub>B</sub>');
  const sigmaReadout = readout('√(σ_A² + σ_B²)', '√(σ<sub>A</sub>² + σ<sub>B</sub>²)');
  const formula = h('div', { class: 'gs-formula' });
  const readoutBox = h('div', { class: 'gs-test-readouts', role: 'group', 'aria-label': 'Test readouts' },
    h('div', { class: 'gs-test-main' }, disagreement, pText, decision, repeatsText),
    h('div', { class: 'gs-test-values' }, gReadout.el, tReadout.el, gAReadout.el, gBReadout.el, sigmaReadout.el),
    formula);

  const stage = h('div', { class: 'gs-tests-stage' }, dots.el, line.el, tabBar, tails.el, hist.el);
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
      section('Test', typeCtl.el, testHint, sourceCtl.el, cutCtl.el, repeatBtn.el),
      section('Experiment', experimentHint, nSlider.el, groupB, newBtn.el)),
    h('div', { class: 'fw-displays' }, stage, readoutBox));
  container.append(root);

  function showTab(value) {
    tab = value;
    stage.dataset.tab = tab;
    for (const b of tabButtons) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  }
  showTab(tab);

  const syncRepeatBtn = () => { repeatBtn.el.disabled = Boolean(running) || repeatBtn.isLocked(); };
  function clearRepeats() {
    zs = null;
    running = null;
    syncRepeatBtn();
  }
  // Repeat ×1000: a fresh seeded run of honest experiments (any offset set aside), computed in
  // chunks so the page stays responsive; a change that clears the repeats cancels it.
  function startRepeat() {
    if (running) return;
    const token = {};
    running = token;
    const config = { testType, sigmaSource, seed: nextRepeatSeed(runSeed), nA, nB };
    const out = [];
    syncRepeatBtn();
    showTab('repeats');
    const step = () => {
      if (running !== token) return;
      out.push(...repeatUnderH0({ ...config, from: out.length, count: Math.min(CHUNK, REPEATS - out.length) }));
      if (out.length < REPEATS) { setTimeout(step, 0); return; }
      running = null;
      runSeed = config.seed;
      zs = out;
      syncRepeatBtn();
      update();
    };
    setTimeout(step, 0);
  }

  function update() {
    run();
    const st = getState();
    const two = twoSample();
    const { a, b } = result;
    const center = 2 * Math.PI * Math.sqrt(PENDULUM.length / PENDULUM.gAccepted);
    const groupOf = (id_, gr) => ({ id: id_, periods: gr.periods, meanPeriod: gr.meanPeriod, sigmaMean: gr.sigmaMean });
    const est = estimated();
    const t = tTest();
    const df = t ? result.df : null;
    const cutAt = threshold();
    dots.render({ groups: two ? [groupOf('A', a), groupOf('B', b)] : [groupOf('A', a)], sigmaPeriod: PENDULUM.sigmaPeriod, center, estimated: est });
    const reference = PENDULUM.gAccepted;
    line.render(two
      ? { g: a.g, sigma: a.sigmaG, b: { g: b.g, sigma: b.sigmaG }, unit: result.sigma, estimated: est }
      : { g: a.g, sigma: a.sigmaG, reference, referenceLabel: `${fixed(reference, 2)} accepted`, unit: result.sigma, estimated: est });
    tails.render({ z: result.z, cut, threshold: cutAt, df, estimated: est });
    const offsetShown = two && offset > 0 && !offsetSlider.isHidden();
    hist.render({ zs: zs ?? [], cut, threshold: cutAt, df, reach: testReach(result.z, cutAt), note: offsetShown ? ['B’s offset', 'set aside'] : null });
    repeatsText.hidden = !zs;
    if (zs) {
      const r = rejected(zs, cutAt);
      repeatsText.textContent = `${r.count} of ${zs.length} rejected at ${cut}σ${t ? '’s α' : ''} (${fixed(100 * r.fraction, 1)}%)`;
    }
    groupB.hidden = !two;
    experimentHint.textContent = two
      ? `Group A times ${PENDULUM.swings} swings of a ${fixed(PENDULUM.length, 3)} m pendulum, n times.`
      : `Time ${PENDULUM.swings} swings of a ${fixed(PENDULUM.length, 3)} m pendulum, n times.`;
    nSlider.el.querySelector('.fw-control-name').innerHTML = two ? 'Timings <i>n</i> (group A)' : 'Timings <i>n</i>';
    testHint.innerHTML = two ? 'H₀: <i>g</i><sub>A</sub> = <i>g</i><sub>B</sub>. Two-tailed.' : `H₀: <i>g</i> = ${fixed(reference, 2)} m/s². Two-tailed.`;
    const by = `disagrees by ${sig(Math.abs(result.z), 2)}${est ? ' estimated σ' : 'σ'}`;
    disagreement.textContent = t ? `t = ${sig(result.z, 2)}: ${by}` : by;
    pText.textContent = `p = ${sig(result.p, 2)} (the shaded tails)`;
    const at = t ? `${cut}σ’s α (|t| > ${sig(cutAt, 3)})` : `${cut}σ`;
    decision.textContent = st.reject ? `Reject H₀ at ${at}` : `Don’t reject H₀ at ${at}`;
    decision.dataset.reject = String(st.reject);
    for (const m of [gReadout, tReadout]) m.el.hidden = two;
    for (const m of [gAReadout, gBReadout, sigmaReadout]) m.el.hidden = !two;
    gReadout.update(`${plusMinus(a.g, a.sigmaG)} m/s²`);
    tReadout.update(`${plusMinus(a.meanPeriod, a.sigmaMean)} s`);
    gAReadout.update(`${plusMinus(a.g, a.sigmaG)} m/s²`);
    gBReadout.update(`${plusMinus(b.g, b.sigmaG)} m/s²`);
    sigmaReadout.update(`${sig(result.sigma, 2)} m/s²`);
    // With s or t, s stands for σ in the readouts and the formula.
    const sd = est ? '<i>s</i>' : 'σ';
    sigmaReadout.el.firstElementChild.innerHTML = `√(${sd}<sub>A</sub>² + ${sd}<sub>B</sub>²)`;
    sigmaReadout.el.querySelector('[role="status"]').setAttribute('aria-label', est ? '√(s_A² + s_B²)' : '√(σ_A² + σ_B²)');
    const stat = t ? '<i>t</i>' : '<i>z</i>';
    const sT = `${sig(result.sigmaPeriod * 1000, 3)} ms`;
    const source = !est ? 'known' : two ? `pooled from both samples${t ? `, ${result.df} d.o.f.` : ''}`
      : `from the sample${t ? `, ${result.df} d.o.f.` : ''}`;
    formula.innerHTML = two
      ? `${stat} = (<i>g</i><sub>A</sub> − <i>g</i><sub>B</sub>) / √(${sd}<sub>A</sub>² + ${sd}<sub>B</sub>²) = `
        + `(${fixed(a.g, 3)} − ${fixed(b.g, 3)}) m/s² / ${sig(result.sigma, 3)} m/s² = ${fixed(result.z, 2)},`
        + ` each ${sd}<sub>g</sub> = 2<i>g</i>·${sd}<sub>T̄</sub> / <i>T̄</i> with ${sd}<sub>T</sub> = ${sT} ${source}`
      : `${sd}<sub>g</sub> = 2<i>g</i>·${sd}<sub>T̄</sub> / <i>T̄</i> = 2 × ${fixed(a.g, 3)} m/s² × `
        + `${sig(a.sigmaMean * 1000, 3)} ms / ${fixed(a.meanPeriod, 4)} s = ${sig(a.sigmaG, 3)} m/s²,`
        + ` with ${sd}<sub>T̄</sub> = ${sd}<sub>T</sub>/√<i>n</i> and ${sd}<sub>T</sub> = ${sT} ${source}`;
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
      { id: 'repeats', label: '1000 repeats with H₀ true', snapshot: () => hist.snapshot(), toScreen: (z, y) => hist.toScreen(z, y) },
    ],
    serialize: () => ({ testType, sigmaSource, nA, nB, offset, cut, seed, repeatSeed: runSeed, repeats: zs ? zs.length : 0 }),
    restore(saved = {}) {
      if (isSeed(saved.seed)) seed = saved.seed;
      if (isCut(saved.cut)) { cut = saved.cut; cutCtl.el.querySelector('select').value = String(cut); }
      if (isType(saved.testType)) {
        if (saved.testType !== testType) clearRepeats();
        testType = saved.testType;
        typeCtl.el.querySelector('select').value = testType;
      }
      if (isSource(saved.sigmaSource)) {
        if (saved.sigmaSource !== sigmaSource) clearRepeats();
        sigmaSource = saved.sigmaSource;
        sourceCtl.el.querySelector('select').value = sigmaSource;
      }
      quiet = true;
      nBSlider.set(isN(saved.nB) ? saved.nB : nB);
      offsetSlider.set(isOffset(saved.offset) ? saved.offset : offset);
      nSlider.set(isN(saved.nA) ? saved.nA : nA);
      quiet = false;
      if (isSeed(saved.repeatSeed) && saved.repeatSeed > 0) runSeed = saved.repeatSeed;
      if (saved.repeats === REPEATS) { clearRepeats(); zs = repeatUnderH0({ testType, sigmaSource, seed: runSeed, nA, nB }); }
      else if (saved.repeats === 0) clearRepeats();
      update(); // redraws and reports once
    },
    resize() { dots.resize(); line.resize(); tails.resize(); hist.resize(); },
    destroy() {
      running = null;
      hist.destroy();
      dots.destroy();
      line.destroy();
      tails.destroy();
      changes.clear();
      root.remove();
    },
  };
}
