// The Activity "Gaussian Statistics: Why σ, Why Gaussian" through the runner core, with a stub
// Tool per Part (Mode modules need a DOM). CONTROLS lists every Control id each Mode registers,
// so a Task naming an id the Mode lacks throws here as it would in the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { workOut } from '../../../framework/v1/expression.js';
import {
  SHAPES, cltDistribution, convolve, densityAt, diceCounts, gridStep, moments, nFold, parent, shape,
} from '../../../tools/gaussian-stats/engine.js';
import { LAYERS } from '../../../tools/gaussian-stats/layers.js';
import * as convolutionMode from '../../../tools/gaussian-stats/modes/convolution.js';
import * as cltMode from '../../../tools/gaussian-stats/modes/clt.js';
import * as testsMode from '../../../tools/gaussian-stats/modes/tests.js';
import { CUTS, oneSampleTest, rejects, twoSampleTest } from '../../../tools/gaussian-stats/hypothesis-tests.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/gaussian-stats/activities/why-sigma-why-gaussian.json', import.meta.url);
const SOURCE = readFileSync(ACTIVITY_FILE, 'utf8');
const activity = JSON.parse(SOURCE);

const DRAWS = ['draw1', 'draw100', 'draw10000', 'clear'];
const CONTROLS = {
  convolution: ['picture', 'sum', 'shapeX', 'sigmaX', 'shapeY', 'sigmaY', 'z', ...LAYERS.convolution, ...DRAWS],
  clt: ['parent', 'n', 'quantity', ...LAYERS.clt, ...DRAWS],
  // sigmaSource is ticket 11's σ-source selector ("σ from"), which the Activity hides throughout.
  tests: ['testType', 'sigmaSource', 'nA', 'nB', 'offset', 'cut', 'newExperiment', 'repeat'],
};
const SETUP_KEYS = { convolution: convolutionMode.setupKeys, clt: cltMode.setupKeys, tests: testsMode.setupKeys };
const DISPLAYS = { convolution: ['picture', 'sum'], clt: ['parent', 'histogram', 'width'], tests: ['timings', 'g', 'gaussian', 'repeats'] };

// A stub Tool for one Part: its Mode's Controls, and State that starts at the Setup.
function gaussianStats(part) {
  const state = { mode: { value: part.mode }, n: { value: 0 }, samples: { value: 0 } };
  for (const [k, value] of Object.entries(part.setup)) state[k] = { value };
  return stubTool({ state, controls: CONTROLS[part.mode], displays: DISPLAYS[part.mode] });
}

function start() {
  const tools = Object.fromEntries(activity.parts.map((p) => [p.id, gaussianStats(p)]));
  const runner = createRunner(activity, { tools });
  runner.start('Ada');
  return { runner, tools };
}

const taskOf = (part, id) => part.tasks.find((t) => t.id === id);
const allTasks = () => activity.parts.flatMap((p) => p.tasks);
const allQuestions = () => allTasks().flatMap((t) => t.questions ?? []);
const questionOf = (part, taskId, qId) => taskOf(part, taskId).questions.find((q) => q.id === qId);
const keyOf = (part, taskId, qId) => decodeKey(questionOf(part, taskId, qId).answer);

// Submit every Task of a Part before `stopAt`, passing each with its State and answers.
function passUpTo(runner, tools, part, stopAt, answers) {
  for (const task of part.tasks) {
    if (task.id === stopAt) return;
    if (answers[task.id]?.state) tools[part.id].setState(answers[task.id].state);
    const attempt = runner.submit(part.id, task.id, answers[task.id]?.answers ?? {});
    assert.equal(attempt.passed, true, `Task "${task.id}" should pass: ${JSON.stringify(attempt.results)}`);
  }
}

// Each [state, answers, passed] case submitted to a fresh Run at Task `taskId`.
function checkJudging(part, answers, taskId, cases) {
  for (const [state, given, passed] of cases) {
    const { runner, tools } = start();
    passUpTo(runner, tools, part, taskId, answers);
    tools[part.id].setState({ ...answers[taskId]?.state, ...state });
    const attempt = runner.submit(part.id, taskId, { ...answers[taskId]?.answers, ...given });
    assert.equal(attempt.passed, passed, `${taskId} ${JSON.stringify(state)} ${JSON.stringify(given)}: ${JSON.stringify(attempt.results)}`);
  }
}

// ---- Engine values the keys must agree with ----

const pairOf = (shapeX, sigmaX, shapeY, sigmaY) => {
  const dx = gridStep(sigmaX, sigmaY);
  return convolve(shape(shapeX, { sigma: sigmaX, dx }).grid, shape(shapeY, { sigma: sigmaY, dx }).grid);
};
// The timing error built in Flip and slide: stop delay plus the start delay, subtracted.
const SLIDE = pairOf('stopDelay', 36, 'startDelaySubtracted', 36);
const SLIDE_PEAK = Math.max(...SLIDE.p) / SLIDE.dx;

// The State a student's Tool would publish for a pair of shapes, by the engine, with a sampled σ.
function pairState(shapeX, sigmaX, shapeY, sigmaY, sampledFactor = 1, n = 10000) {
  const sigmaSum = moments(pairOf(shapeX, sigmaX, shapeY, sigmaY)).sigma;
  return {
    picture: 'slide', shapeX, sigmaX, shapeY, sigmaY, n, sigmaSum, sigmaSampled: sigmaSum * sampledFactor,
    sigmaLinear: sigmaX + sigmaY, sigmaQuad: Math.hypot(sigmaX, sigmaY),
  };
}

// The State the CLT Mode would publish, by the engine: parent, n and quantity, sampled σ scaled.
function cltState(parentId, n, quantity, sampledFactor = 1, samples = 10000) {
  const P = parent(parentId);
  const exact = cltDistribution(P, nFold(P.grid), n, quantity).sigma;
  return {
    parent: parentId, n, quantity, samples, sigmaParent: P.sigma, sigmaExact: exact, sigmaSampled: exact * sampledFactor,
    sigmaSqrtN: P.sigma * Math.sqrt(n), sigmaOverSqrtN: P.sigma / Math.sqrt(n),
  };
}

// The State the Tests Mode would publish for an experiment seed, by the engine (hypothesis-tests.js),
// with the Part 3 Setup's group sizes and offset (cm in State, metres in the engine).
function testsState(seed, { testType = 'one-sample', cut = 2, repeats = 0, rejectionFraction = null } = {}) {
  const { nA, nB, offset } = part3.setup;
  const two = twoSampleTest({ seed, nA, nB, offset: offset / 100 });
  const { z, p } = testType === 'two-sample' ? two : oneSampleTest({ seed, n: nA });
  return {
    testType, cut, alpha: CUTS.find((c) => c.value === cut).alpha, nA, nB, offset, seed,
    gA: two.a.g, sigmaA: two.a.sigmaG, gB: two.b.g, sigmaB: two.b.sigmaG,
    z, p, reject: rejects(z, cut) ? 1 : 0, repeats, rejectionFraction,
  };
}
// Seeds found by the engine: 170 puts the one-sample z at about +2.46 (rejects at 2σ), 2 at
// about +0.53; with the Part 3 offset, 3 puts the two-sample z at about 4.5 and 128, one of the
// rare seeds where the groups agree, at about 1.6.
const ONE_REJECTS = 170;
const ONE_KEEPS = 2;
const TWO_REJECTS = 3;
const TWO_AGREES = 128;
const zText = (z) => Math.abs(z).toPrecision(2);
const ZERO = { testType: 'one-sample' };

// ---- Correct work, Part by Part ----

const P1 = {
  'dice-count': { state: { picture: 'dice', sum: 7, n: 10000 }, answers: { ways7: '6', p7: '0.167', ways10: '3' } },
  'flip-slide': { state: { picture: 'slide', z: 0, hz: SLIDE_PEAK }, answers: { hzPeak: SLIDE_PEAK.toPrecision(3), area: 'area' } },
  quadrature: { state: pairState('startDelay', 36, 'stopDelay', 36, 1.006), answers: { sigmaMeasured: '51.2', rule: 'quadrature' } },
  'why-sigma': { answers: { whySigma: 'Variances add under convolution.' } },
};

// A student's own draws: the sampled σ of the mean sits off the exact one, as 10 000 means allow.
const width4State = cltState('startDelay', 4, 'mean', 1.01);
const width16State = cltState('startDelay', 16, 'mean', 0.99);
const P2 = {
  'dice-bell': { state: cltState('die', 5, 'sum'), answers: { shape2: 'triangle' } },
  'delay-skew': { state: cltState('startDelay', 10, 'sum'), answers: { skew: 'slower' } },
  'mean-width-4': { state: width4State, answers: { width4: width4State.sigmaSampled.toPrecision(3) } },
  'mean-width-16': { state: width16State, answers: { width16: width16State.sigmaSampled.toPrecision(3), fall: 'half' } },
  'z-closing': { state: cltState('die', 30, 'z', 1.01), answers: { sigmaZ: '1.01', same: 'same' } },
  'why-gaussian': { answers: { whyGaussian: 'Only μ and σ survive repeated convolution.' } },
};
const part1 = activity.parts[0];
const part2 = activity.parts[1];
const part3 = activity.parts[2];

const one = testsState(ONE_REJECTS);
const two = testsState(TWO_REJECTS, { testType: 'two-sample' });
const repeated = { ...one, repeats: 1000, rejectionFraction: 0.051 };
const P3 = {
  'one-sample': { state: one, answers: { zOne: zText(one.z), decisionOne: '1' } },
  repeat: { state: repeated, answers: { fraction: '0.051', alphaMeans: 'honest' } },
  'two-sample': {
    state: two,
    answers: { sigmaAB: Math.hypot(two.sigmaA, two.sigmaB).toPrecision(2), quadrature: 'quadrature', zTwo: zText(two.z), decisionTwo: '1' },
  },
  'what-sigma-means': { answers: { whatSigma: 'Honest experiments disagree by 2.7σ or more only about 0.7% of the time.' } },
};
const ANSWERS = { convolution: P1, clt: P2, tests: P3 };

// ---- The Activity ----

test('the Activity names the gaussian-stats Tool, for PHY 4120, with Parts on Convolution, the CLT and Tests', () => {
  assert.equal(activity.id, 'why-sigma-why-gaussian');
  assert.equal(activity.tool, 'gaussian-stats');
  assert.equal(activity.course, 'PHY 4120');
  assert.equal(activity.title, 'Gaussian Statistics: Why σ, Why Gaussian');
  assert.deepEqual(activity.parts.map((p) => [p.id, p.mode]), [['convolution', 'convolution'], ['clt', 'clt'], ['tests', 'tests']]);
  assert.match(part1.title, /^Part 1: Convolution/);
  assert.match(part2.title, /^Part 2: /);
  assert.match(part3.title, /^Part 3: /);
});

test('every Setup key is a Setup key of its Mode, and every Task names only Controls its Mode registers', () => {
  for (const part of activity.parts) {
    for (const key of Object.keys(part.setup)) assert.ok(SETUP_KEYS[part.mode].includes(key), `${part.id} Setup ${key}`);
    for (const task of part.tasks) {
      for (const id of [...(task.show ?? []), ...(task.lock ?? []), ...(task.hide ?? [])]) {
        assert.ok(CONTROLS[part.mode].includes(id), `${part.id} Task ${task.id}: ${id}`);
      }
    }
  }
});

test('no Setup fixes the seed, so each student samples their own draws', () => {
  for (const part of activity.parts) assert.equal(part.setup.seed, undefined, part.id);
});

test('every Task of the three Parts passes with correct work, in order, and completes the Run', async () => {
  const { runner, tools } = start();
  for (const part of [part1, part2, part3]) passUpTo(runner, tools, part, null, ANSWERS[part.mode]);
  assert.deepEqual((await runner.report()).parts.map((p) => p.id), ['convolution', 'clt', 'tests']);
});

// ---- Part 1: Convolution ----

test('Part 1 opens on the Dice grid at s = 7, with the Flip and slide shapes set to the timing error', () => {
  assert.deepEqual(part1.setup, {
    picture: 'dice', sum: 7, shapeX: 'stopDelay', sigmaX: 36, shapeY: 'startDelaySubtracted', sigmaY: 36, z: -150,
  });
  assert.deepEqual(part1.tasks.map((t) => t.id), ['dice-count', 'flip-slide', 'quadrature', 'why-sigma']);
});

test('the Picture is locked on the Dice grid, opened to switch to Flip and slide, then locked there', () => {
  const { runner, tools } = start();
  const locked = (id) => tools[part1.id].controls.get(id).isLocked;
  assert.equal(locked('picture'), true, 'dice-count');
  for (const id of ['shapeX', 'shapeY', 'sigmaX', 'sigmaY', 'z']) assert.equal(locked(id), true, `dice-count ${id}`);
  passUpTo(runner, tools, part1, 'flip-slide', P1);
  assert.equal(locked('picture'), false, 'flip-slide');
  for (const id of ['shapeX', 'shapeY', 'sigmaX', 'sigmaY']) assert.equal(locked(id), true, `flip-slide ${id}`);
  assert.equal(locked('z'), false, 'flip-slide z');
  tools[part1.id].setState(P1['flip-slide'].state);
  assert.equal(runner.submit(part1.id, 'flip-slide', P1['flip-slide'].answers).passed, true);
  assert.equal(locked('picture'), true, 'quadrature');
  for (const id of ['shapeX', 'shapeY', 'sigmaX', 'sigmaY']) assert.equal(locked(id), false, `quadrature ${id}`);
});

test('the dice counts pass only on 6 and 3 ways and P(7) = 6/36, with 1000 or more sums drawn', () => {
  const { counts } = diceCounts(6);
  assert.equal(keyOf(part1, 'dice-count', 'ways7'), counts[7 - 2]);
  assert.equal(keyOf(part1, 'dice-count', 'ways10'), counts[10 - 2]);
  assert.ok(Math.abs(keyOf(part1, 'dice-count', 'p7') - counts[7 - 2] / 36) < 1e-12);
  checkJudging(part1, P1, 'dice-count', [
    [{}, {}, true],
    [{}, { p7: '6/36' }, false], // a number is asked for
    [{}, { p7: '0.1667' }, true],
    [{}, { p7: '0.143' }, false], // 1/7
    [{}, { ways7: '7' }, false],
    [{}, { ways10: '4' }, false],
    [{ n: 100 }, {}, false],
  ]);
});

test('Flip and slide passes only with z at the peak of h, the engine\'s peak of the timing error', () => {
  // The engine puts the peak at z = 0, and h within 3% of it over the Condition's band.
  const peakAt = SLIDE.x0 + SLIDE.dx * SLIDE.p.indexOf(Math.max(...SLIDE.p));
  assert.equal(peakAt, 0);
  for (const z of [-8, 8]) assert.ok(densityAt(SLIDE, z) / SLIDE_PEAK > 0.97, `h(${z})`);
  const hz = (z) => ({ z, hz: densityAt(SLIDE, z) });
  checkJudging(part1, P1, 'flip-slide', [
    [hz(0), {}, true],
    [hz(5), { hzPeak: densityAt(SLIDE, 5).toPrecision(3) }, true],
    [hz(-150), { hzPeak: densityAt(SLIDE, -150).toPrecision(3) }, false],
    [hz(30), { hzPeak: densityAt(SLIDE, 30).toPrecision(3) }, false],
    [{ picture: 'dice' }, {}, false],
    [hz(0), { hzPeak: '0.0080' }, false],
    [hz(0), { area: 'height-f' }, false],
  ]);
});

test('quadrature: two Error sources of similar σ, 10 000 sums, and the measured σ is keyed on the student\'s own sampled σ', () => {
  const key = decodeKey(questionOf(part1, 'quadrature', 'sigmaMeasured').answer);
  const s = pairState('startDelay', 36, 'stopDelay', 36, 1.03);
  assert.ok(Math.abs(workOut(key.expr, s).value - s.sigmaSampled) < 1e-12, 'the key is the sampled σ of the sum');
  const resolution = SHAPES.find((x) => x.value === 'resolution').sigma;
  checkJudging(part1, P1, 'quadrature', [
    [{}, {}, true],
    [pairState('stopDelay', 36, 'startDelaySubtracted', 36, 0.99), { sigmaMeasured: '50.4' }, true],
    [pairState('timingError', 51, 'startDelay', 36, 1.01), { sigmaMeasured: '63' }, true],
    [{}, { sigmaMeasured: '72' }, false], // σ_X + σ_Y
    [{}, { sigmaMeasured: '48' }, false], // 6% below the student's own sampled σ
    [pairState('startDelay', 36, 'stopDelay', 36, 0.97), { sigmaMeasured: '49.4' }, true], // their own draws, 3% low
    [pairState('startDelay', 36, 'stopDelay', 36, 0.96), { sigmaMeasured: '50.9' }, false], // the exact σ, not their draws
    [{}, { rule: 'linear' }, false],
    [{ n: 1000 }, {}, false],
    [pairState('uniform', 36, 'stopDelay', 36), {}, false], // an abstract shape
    [pairState('startDelay', 36, 'resolution', resolution), { sigmaMeasured: '36.1' }, false], // too lopsided to judge
  ]);
});

test('the σ triangle is hidden until the Task after quadrature', () => {
  const { runner, tools } = start();
  const visible = () => tools[part1.id].controls.get('triangle').isVisible;
  for (const task of part1.tasks) {
    assert.equal(visible(), task.id === 'why-sigma', `triangle as Task "${task.id}" opens`);
    tools[part1.id].setState(P1[task.id].state ?? {});
    runner.submit(part1.id, task.id, P1[task.id].answers);
  }
});

// ---- Part 2: the CLT ----

test('Part 2 opens on one die, n = 1, the sum', () => {
  assert.deepEqual(part2.setup, { parent: 'die', n: 1, quantity: 'sum' });
  assert.deepEqual(part2.tasks.map((t) => t.id), ['dice-bell', 'delay-skew', 'mean-width-4', 'mean-width-16', 'z-closing', 'why-gaussian']);
});

test('the parent is locked on the die, opened for the reaction delay, locked on it for the width, then opened again', () => {
  const { runner, tools } = start();
  const locked = () => tools[part2.id].controls.get('parent').isLocked;
  const expected = { 'dice-bell': true, 'delay-skew': false, 'mean-width-4': true, 'mean-width-16': true, 'z-closing': false };
  for (const task of part2.tasks.slice(0, 5)) {
    assert.equal(locked(), expected[task.id], task.id);
    for (const id of ['n', 'quantity', ...DRAWS]) assert.equal(tools[part2.id].controls.get(id).isLocked, false, `${task.id} ${id}`);
    tools[part2.id].setState(P2[task.id].state);
    runner.submit(part2.id, task.id, P2[task.id].answers);
  }
});

test('the dice Task passes at n of 3 or more with 1000 sums drawn and the triangle chosen for n = 2', () => {
  checkJudging(part2, P2, 'dice-bell', [
    [{}, {}, true],
    [cltState('die', 3, 'sum', 1, 1000), {}, true],
    [cltState('die', 2, 'sum'), {}, false],
    [cltState('die', 5, 'sum', 1, 100), {}, false],
    [{}, { shape2: 'bell' }, false],
  ]);
});

test('the reaction-delay Task passes on a delay parent at n of 10 or more, with the skew washing out more slowly', () => {
  checkJudging(part2, P2, 'delay-skew', [
    [{}, {}, true],
    [cltState('stopDelay', 12, 'sum'), {}, true],
    [cltState('die', 10, 'sum'), {}, false],
    [cltState('timingError', 10, 'sum'), {}, false],
    [cltState('startDelay', 5, 'sum'), {}, false],
    [{}, { skew: 'faster' }, false],
  ]);
});

test('the width of the mean at n = 4, then at 16, is keyed on the student\'s own sampled σ of the mean', () => {
  for (const [taskId, qId, st] of [['mean-width-4', 'width4', width4State], ['mean-width-16', 'width16', width16State]]) {
    assert.ok(Math.abs(workOut(keyOf(part2, taskId, qId).expr, st).value - st.sigmaSampled) < 1e-12, qId);
  }
  const P = parent('startDelay');
  const exact4 = cltDistribution(P, nFold(P.grid), 4, 'mean').sigma;
  checkJudging(part2, P2, 'mean-width-4', [
    [{}, {}, true],
    [cltState('startDelay', 4, 'mean', 0.97), { width4: (exact4 * 0.97).toPrecision(3) }, true], // their own draws, 3% low
    [cltState('startDelay', 4, 'mean', 0.96), { width4: exact4.toPrecision(3) }, false], // the exact σ, not their draws
    [{}, { width4: (P.sigma / 4).toPrecision(3) }, false], // σ/n
    [{}, { width4: P.sigma.toPrecision(3) }, false], // the parent's σ
    [cltState('startDelay', 16, 'mean'), { width4: (P.sigma / 4).toPrecision(3) }, false], // n = 16, not 4
    [cltState('startDelay', 4, 'sum'), {}, false],
    [cltState('startDelay', 4, 'mean', 1, 1000), {}, false],
  ]);
  checkJudging(part2, P2, 'mean-width-16', [
    [{}, {}, true],
    [{}, { width16: (width16State.sigmaSampled * 0.94).toPrecision(3) }, false], // 6% low
    [{}, { width16: (P.sigma / 16).toPrecision(3) }, false], // σ/n
    [{}, { fall: 'quarter' }, false],
    [cltState('startDelay', 4, 'mean'), { width16: (P.sigma / 2).toPrecision(3) }, false], // n = 4, not 16
    [cltState('startDelay', 16, 'sum'), {}, false],
    [cltState('startDelay', 16, 'mean', 1, 1000), {}, false],
  ]);
});

test('the closing z Task passes with z shown at large n, its σ keyed on the student\'s own sampled σ of z', () => {
  const key = keyOf(part2, 'z-closing', 'sigmaZ');
  const st = cltState('die', 30, 'z', 1.03);
  assert.ok(Math.abs(workOut(key.expr, st).value - st.sigmaSampled) < 1e-12);
  checkJudging(part2, P2, 'z-closing', [
    [{}, {}, true],
    [cltState('startDelay', 30, 'z', 0.98), { sigmaZ: '0.98' }, true],
    [cltState('die', 30, 'mean'), {}, false],
    [cltState('die', 10, 'z'), {}, false],
    [{}, { sigmaZ: '1.71' }, false], // the die's σ
    [{}, { sigmaZ: '0.9' }, false],
    [cltState('die', 30, 'z', 0.96), { sigmaZ: '1.00' }, false], // the exact 1, not their draws
    [{}, { same: 'different' }, false],
  ]);
});

test('the √n rule and the z choice are hidden until the Task after the width of the mean', () => {
  const { runner, tools } = start();
  for (const task of part2.tasks) {
    const revealed = ['z-closing', 'why-gaussian'].includes(task.id);
    for (const id of LAYERS.clt) assert.equal(tools[part2.id].controls.get(id).isVisible, revealed, `${id} as Task "${task.id}" opens`);
    tools[part2.id].setState(P2[task.id].state ?? {});
    runner.submit(part2.id, task.id, P2[task.id].answers);
  }
});

test('no Part 2 text before the z Task mentions √n or z', () => {
  for (const task of part2.tasks.slice(0, 4)) {
    const texts = [task.title, task.prompt, ...(task.questions ?? []).flatMap((q) => [q.prompt, ...(q.choices ?? []).map((c) => c.text)])];
    for (const text of texts) assert.doesNotMatch(text, /√n|\bz\b/, `Task "${task.id}": ${text}`);
  }
});

// ---- Part 3: Tests ----

test('Part 3 opens on the one-sample test at 2σ, with group B set to 5 timings on a pendulum 1.5 cm long, σ known', () => {
  assert.deepEqual(part3.setup, { testType: 'one-sample', sigmaSource: 'known', nA: 5, nB: 5, offset: 1.5, cut: 2 });
  assert.deepEqual(part3.tasks.map((t) => t.id), ['one-sample', 'repeat', 'two-sample', 'what-sigma-means']);
});

test('the offset and the σ-source selector are hidden by the first Task and never shown or locked', () => {
  assert.deepEqual([...part3.tasks[0].hide].sort(), ['offset', 'sigmaSource']);
  for (const task of part3.tasks) {
    for (const id of ['offset', 'sigmaSource']) {
      assert.ok(!(task.show ?? []).includes(id) && !(task.lock ?? []).includes(id), `Task "${task.id}" exposes ${id}`);
    }
  }
  const { runner, tools } = start();
  passUpTo(runner, tools, part1, null, P1);
  passUpTo(runner, tools, part2, null, P2);
  for (const task of part3.tasks) {
    for (const id of ['offset', 'sigmaSource']) assert.equal(tools[part3.id].controls.get(id).isVisible, false, `${id} as "${task.id}" opens`);
    tools[part3.id].setState(P3[task.id].state ?? {});
    runner.submit(part3.id, task.id, P3[task.id].answers);
  }
  for (const id of ['offset', 'sigmaSource']) assert.equal(tools[part3.id].controls.get(id).isVisible, false, `${id} at the end`);
});

test('the test type is locked on the one-sample test until the Task against group B, and n stays at 5 per group', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part1, null, P1);
  passUpTo(runner, tools, part2, null, P2);
  const ctl = (id) => tools[part3.id].controls.get(id);
  assert.equal(ctl('testType').isLocked, true, 'one-sample');
  assert.equal(ctl('nA').isLocked, true, 'one-sample nA');
  passUpTo(runner, tools, part3, 'two-sample', P3);
  assert.equal(ctl('testType').isLocked, false, 'two-sample');
  for (const id of ['nA', 'nB', 'cut']) assert.equal(ctl(id).isLocked, true, `two-sample ${id}`);
});

test('the Setup offset makes the two-sample test reject at 2σ for about 99% of seeds', () => {
  let rejected = 0;
  const seeds = 2000;
  for (let seed = 1; seed <= seeds; seed++) rejected += testsState(seed, { testType: 'two-sample' }).reject;
  assert.ok(rejected / seeds > 0.98 && rejected / seeds < 1, `rejected ${rejected} of ${seeds}`);
  assert.equal(testsState(TWO_REJECTS, { testType: 'two-sample' }).reject, 1);
  assert.equal(testsState(TWO_AGREES, { testType: 'two-sample' }).reject, 0);
});

test('the one-sample Task keys |z| and the decision on the student\'s own result', () => {
  const keeps = testsState(ONE_KEEPS);
  assert.equal(keeps.reject, 0);
  checkJudging(part3, P3, 'one-sample', [
    [{}, {}, true],
    [{}, { zOne: (Math.abs(one.z) + 0.04).toFixed(2) }, true], // read off the 2 s.f. readout
    [{}, { zOne: '-' + zText(one.z) }, false], // a number of σ, not signed
    [{}, { zOne: (Math.abs(one.z) + 0.3).toFixed(2) }, false],
    [{}, { decisionOne: '0' }, false],
    [keeps, { zOne: zText(keeps.z), decisionOne: '0' }, true],
    [keeps, { zOne: zText(keeps.z), decisionOne: '1' }, false],
    [testsState(ONE_REJECTS, { cut: 3 }), { decisionOne: '0' }, true], // at a 3σ Cut the same z isn't rejected
  ]);
});

test('the Repeat Task needs 1000 repeats at the 2σ Cut, and its fraction is keyed on the student\'s own repeats', () => {
  assert.ok(Math.abs(workOut(keyOf(part3, 'repeat', 'fraction').expr, repeated).value - repeated.rejectionFraction) < 1e-12);
  const at2 = CUTS.find((c) => c.value === 2).alpha;
  checkJudging(part3, P3, 'repeat', [
    [{}, {}, true],
    [{}, { fraction: '0.05' }, true], // read to 2 figures
    [{ rejectionFraction: 0.038 }, { fraction: '0.038' }, true], // an unlucky set of repeats
    [{ rejectionFraction: 0.038 }, { fraction: at2.toPrecision(2) }, false], // the Cut's α, not their repeats
    [{}, { fraction: '0.062' }, false],
    [{}, { fraction: '5.1' }, false], // a percentage, not a fraction
    [{}, { fraction: '0.0027' }, false], // the 3σ Cut's α
    [{}, { fraction: '0.32' }, false], // a 1σ Cut's
    [{}, { alphaMeans: 'h0-true' }, false],
    [{ repeats: 0, rejectionFraction: null }, {}, false],
    [{ ...testsState(ONE_REJECTS, { cut: 3 }), repeats: 1000, rejectionFraction: 0.003 }, {}, false],
  ]);
});

test('the two-sample Task keys the combined σ, |z| and the decision on the student\'s own result, so a student whose groups agree passes too', () => {
  const agrees = testsState(TWO_AGREES, { testType: 'two-sample' });
  const sigmaAB = keyOf(part3, 'two-sample', 'sigmaAB');
  assert.ok(Math.abs(workOut(sigmaAB.expr, two).value - Math.hypot(two.sigmaA, two.sigmaB)) < 1e-12);
  assert.equal(decodeKey(questionOf(part3, 'two-sample', 'decisionTwo').answer).expr, 'reject');
  checkJudging(part3, P3, 'two-sample', [
    [{}, {}, true],
    [{}, { sigmaAB: (two.sigmaA + two.sigmaB).toPrecision(2) }, false], // σ_A + σ_B
    [{}, { quadrature: 'linear' }, false],
    [{}, { zTwo: (Math.abs(two.z) * Math.SQRT2).toFixed(1) }, false], // divided by one group's σ
    [{}, { decisionTwo: '0' }, false],
    [agrees, { zTwo: zText(agrees.z), decisionTwo: '0' }, true],
    [agrees, { zTwo: zText(agrees.z), decisionTwo: '1' }, false],
    [{ ...one }, { zTwo: zText(one.z) }, false], // still the test against 9.80
  ]);
});

test('no Part 3 text, Hint, Condition label or choice gives the offset away', () => {
  const leak = /offset|longer|shorter|systematic|true length|mis-?measur|hidden|\bcm\b|1\.5|0\.015|1\.015|mistake|wrong length/i;
  const decoded = (v) => (isEncodedKey(v) ? JSON.stringify(decodeKey(v)) : v ?? '');
  for (const task of part3.tasks) {
    const texts = [task.title, task.prompt, decoded(task.condition), decoded(task.hint?.text),
      ...(task.questions ?? []).flatMap((q) => [q.prompt, ...(q.choices ?? []).map((c) => c.text)])];
    for (const text of texts) assert.doesNotMatch(text, leak, `Task "${task.id}": ${text}`);
  }
  assert.doesNotMatch(part3.title, leak);
});

test('a Question ties the combined σ of the two groups to the quadrature of Part 1', () => {
  const q = questionOf(part3, 'two-sample', 'quadrature');
  const correct = q.choices.find((c) => c.id === decodeKey(q.correct));
  assert.match(correct.text, /quadrature/);
  assert.match(correct.text, /Part 1/);
});

// ---- Shared ----

test('free-text Questions are recorded and not graded, and each Part closes on one', () => {
  for (const part of [part1, part2, part3]) {
    const last = part.tasks.at(-1);
    assert.deepEqual(last.questions.map((q) => q.kind), ['text'], part.id);
    const { runner, tools } = start();
    passUpTo(runner, tools, part, last.id, ANSWERS[part.mode]);
    const attempt = runner.submit(part.id, last.id, {});
    assert.equal(attempt.passed, true);
    assert.ok(attempt.results.filter((r) => r.kind === 'question').every((r) => r.graded === false));
  }
  assert.match(part1.tasks.at(-1).questions[0].prompt, /why σ|Why σ/);
  assert.match(part2.tasks.at(-1).questions[0].prompt, /why Gaussian|Why Gaussian|why the Gaussian/i);
  assert.match(part3.tasks.at(-1).questions[0].prompt, /2\.7σ/);
});

test('Conditions, numeric and choice keys are encoded, and numeric keys on draws are State expressions', () => {
  for (const task of allTasks().filter((t) => t.condition)) assert.ok(isEncodedKey(task.condition), task.id);
  for (const q of allQuestions()) {
    if (q.kind === 'numeric') assert.ok(isEncodedKey(q.answer), q.id);
    if (q.kind === 'choice') assert.ok(isEncodedKey(q.correct), q.id);
  }
  for (const [part, taskId, qId] of [[part1, 'flip-slide', 'hzPeak'], [part1, 'quadrature', 'sigmaMeasured'],
    [part2, 'mean-width-4', 'width4'], [part2, 'mean-width-16', 'width16'], [part2, 'z-closing', 'sigmaZ'],
    [part3, 'one-sample', 'zOne'], [part3, 'one-sample', 'decisionOne'], [part3, 'repeat', 'fraction'],
    [part3, 'two-sample', 'sigmaAB'], [part3, 'two-sample', 'zTwo'], [part3, 'two-sample', 'decisionTwo']]) {
    assert.equal(typeof keyOf(part, taskId, qId).expr, 'string', `${taskId} ${qId}`);
  }
  for (const leak of ['sigmaSum', 'sigmaSampled', 'sigmaOverSqrtN', 'sigmaParent', 'sigmaExact', '"equals"', '"above"', '"below"',
    '0.1666', 'reject"', 'rejectionFraction', 'sigmaA^2', 'abs(z)', '0.0455']) {
    assert.ok(!SOURCE.includes(leak), `source contains "${leak}"`);
  }
});

test('no notes give an answer away (they are stored unencoded)', () => {
  const leak = /σ\/√n|√n|sqrt|1\.5|\bcm\b|longer|offset|\d\s*%|\bhalf\b|reject|\bkeyed? (on|to) .*\(1\)|exact σ of z/i;
  const notes = [activity.notes, ...activity.parts.flatMap((p) => [p.notes, ...p.tasks.map((t) => t.notes)])].filter(Boolean);
  for (const text of notes) assert.doesNotMatch(text, leak, text);
});

test('no Hint states the value that passes its Task', () => {
  const leaks = {
    'dice-count': [/\b6\b/, /\b3\b/, /0\.16/, /1\/6/],
    'flip-slide': [/z\s*=\s*0/, /\b0 ms/, /0\.009/],
    quadrature: [/5[01](\.\d)?\s*ms/, /√2/],
    'mean-width-4': [/18/, /√n|sqrt/, /\bhalf/i],
    'mean-width-16': [/\b9\b/, /√n|sqrt/, /\bhalf/i],
    'z-closing': [/σ\s*=\s*1\b/, /\b1\.0/],
    'one-sample': [/\b[01]\b.*(reject|keep)/i],
    repeat: [/0\.04|4\.5|5\s*%|1 in 20/],
    'two-sample': [/0\.03/, /\bdisagree\b|\breject\b.*\b1\b/i],
  };
  for (const task of allTasks().filter((t) => t.hint)) {
    const text = isEncodedKey(task.hint.text) ? decodeKey(task.hint.text) : task.hint.text;
    for (const leak of leaks[task.id] ?? []) assert.doesNotMatch(text, leak, `Task "${task.id}" Hint: ${text}`);
  }
});

test('the pendulum-timing story runs through the Task text, with no Joint plane or t test', () => {
  const texts = allTasks().flatMap((t) => [t.title, t.prompt, ...(t.questions ?? []).flatMap((q) => [q.prompt, ...(q.choices ?? []).map((c) => c.text)])]);
  const all = texts.join('\n');
  assert.match(all, /pendulum/i);
  assert.match(all, /stopwatch|reaction/i);
  assert.doesNotMatch(all, /joint plane|t test|t-test|Student/i);
});
