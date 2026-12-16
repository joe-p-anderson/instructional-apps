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
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/gaussian-stats/activities/why-sigma-why-gaussian.json', import.meta.url);
const SOURCE = readFileSync(ACTIVITY_FILE, 'utf8');
const activity = JSON.parse(SOURCE);

const DRAWS = ['draw1', 'draw100', 'draw10000', 'clear'];
const CONTROLS = {
  convolution: ['picture', 'sum', 'shapeX', 'sigmaX', 'shapeY', 'sigmaY', 'z', ...LAYERS.convolution, ...DRAWS],
  clt: ['parent', 'n', 'quantity', ...LAYERS.clt, ...DRAWS],
};
const SETUP_KEYS = { convolution: convolutionMode.setupKeys, clt: cltMode.setupKeys };

// A stub Tool for one Part: its Mode's Controls, and State that starts at the Setup.
function gaussianStats(part) {
  const state = { mode: { value: part.mode }, n: { value: 0 }, samples: { value: 0 } };
  for (const [k, value] of Object.entries(part.setup)) state[k] = { value };
  return stubTool({ state, controls: CONTROLS[part.mode], displays: part.mode === 'clt' ? ['parent', 'histogram', 'width'] : ['picture', 'sum'] });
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

// ---- Correct work, Part by Part ----

const P1 = {
  'dice-count': { state: { picture: 'dice', sum: 7, n: 10000 }, answers: { ways7: '6', p7: '0.167', ways10: '3' } },
  'flip-slide': { state: { picture: 'slide', z: 0, hz: SLIDE_PEAK }, answers: { hzPeak: SLIDE_PEAK.toPrecision(3), area: 'area' } },
  quadrature: { state: pairState('startDelay', 36, 'stopDelay', 36, 1.006), answers: { sigmaMeasured: '51.2', rule: 'quadrature' } },
  'why-sigma': { answers: { whySigma: 'Variances add under convolution.' } },
};

const P2 = {
  'dice-bell': { state: cltState('die', 5, 'sum'), answers: { shape2: 'triangle' } },
  'delay-skew': { state: cltState('startDelay', 10, 'sum'), answers: { skew: 'slower' } },
  'mean-width': {
    state: cltState('startDelay', 16, 'mean', 0.99),
    answers: { width4: '18.1', width16: '8.95', fall: 'half' },
  },
  'z-closing': { state: cltState('die', 30, 'z', 1.01), answers: { sigmaZ: '1.01', same: 'same' } },
  'why-gaussian': { answers: { whyGaussian: 'Only μ and σ survive repeated convolution.' } },
};
const ANSWERS = { convolution: P1, clt: P2 };

const part1 = activity.parts[0];
const part2 = activity.parts[1];

// ---- The Activity ----

test('the Activity names the gaussian-stats Tool, for PHY 4120, with Parts on Convolution then the CLT', () => {
  assert.equal(activity.id, 'why-sigma-why-gaussian');
  assert.equal(activity.tool, 'gaussian-stats');
  assert.equal(activity.course, 'PHY 4120');
  assert.equal(activity.title, 'Gaussian Statistics: Why σ, Why Gaussian');
  assert.deepEqual(activity.parts.slice(0, 2).map((p) => [p.id, p.mode]), [['convolution', 'convolution'], ['clt', 'clt']]);
  assert.match(part1.title, /^Part 1: Convolution/);
  assert.match(part2.title, /^Part 2: /);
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

test('every Task of Parts 1 and 2 passes with correct work, in order', () => {
  const { runner, tools } = start();
  for (const part of [part1, part2]) passUpTo(runner, tools, part, null, ANSWERS[part.mode]);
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

test('quadrature: two Error sources of similar σ, 10 000 sums, and the measured σ is judged against the exact σ of the sum', () => {
  const key = decodeKey(questionOf(part1, 'quadrature', 'sigmaMeasured').answer);
  const s = pairState('startDelay', 36, 'stopDelay', 36);
  assert.ok(Math.abs(workOut(key.expr, s).value - Math.SQRT2 * 36) < 0.1, 'σ of the sum by the engine is √2·36');
  const resolution = SHAPES.find((x) => x.value === 'resolution').sigma;
  checkJudging(part1, P1, 'quadrature', [
    [{}, {}, true],
    [pairState('stopDelay', 36, 'startDelaySubtracted', 36, 0.99), { sigmaMeasured: '50.4' }, true],
    [pairState('timingError', 51, 'startDelay', 36, 1.01), { sigmaMeasured: '63' }, true],
    [{}, { sigmaMeasured: '72' }, false], // σ_X + σ_Y
    [{}, { sigmaMeasured: '48' }, false], // 6% low: outside what 10 000 sums allow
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
  assert.deepEqual(part2.tasks.map((t) => t.id), ['dice-bell', 'delay-skew', 'mean-width', 'z-closing', 'why-gaussian']);
});

test('the parent is locked on the die, opened for the reaction delay, locked on it for the width, then opened again', () => {
  const { runner, tools } = start();
  const locked = () => tools[part2.id].controls.get('parent').isLocked;
  const expected = { 'dice-bell': true, 'delay-skew': false, 'mean-width': true, 'z-closing': false };
  for (const task of part2.tasks.slice(0, 4)) {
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

test('the width of the mean at n = 4 and 16 is keyed to σ/√n of the parent, with a 5% tolerance for 10 000 means', () => {
  // The keys agree with the engine's exact σ of the mean at each n.
  for (const [qId, n] of [['width4', 4], ['width16', 16]]) {
    const s = cltState('startDelay', 16, 'mean');
    const P = parent('startDelay');
    assert.ok(Math.abs(workOut(keyOf(part2, 'mean-width', qId).expr, s).value - cltDistribution(P, nFold(P.grid), n, 'mean').sigma) < 0.05, qId);
  }
  checkJudging(part2, P2, 'mean-width', [
    [{}, {}, true],
    [{}, { width4: '17.3', width16: '9.4' }, true],
    [{}, { width4: '9', width16: '2.25' }, false], // σ/n
    [{}, { width4: '36', width16: '36' }, false], // the parent's σ
    [{}, { width16: '8.4' }, false], // 7% low
    [{}, { fall: 'quarter' }, false],
    [cltState('startDelay', 16, 'sum'), {}, false],
    [cltState('startDelay', 16, 'mean', 1, 1000), {}, false],
  ]);
});

test('the closing z Task passes with z shown at large n and its sampled σ read within 5% of the engine\'s 1', () => {
  const P = parent('die');
  const key = keyOf(part2, 'z-closing', 'sigmaZ');
  assert.ok(Math.abs(workOut(key.expr, cltState('die', 30, 'z')).value - cltDistribution(P, nFold(P.grid), 30, 'z').sigma) < 1e-9);
  assert.ok(Math.abs(cltDistribution(P, nFold(P.grid), 30, 'z').sigma - 1) < 1e-6);
  checkJudging(part2, P2, 'z-closing', [
    [{}, {}, true],
    [cltState('startDelay', 30, 'z', 0.98), { sigmaZ: '0.98' }, true],
    [cltState('die', 30, 'mean'), {}, false],
    [cltState('die', 10, 'z'), {}, false],
    [{}, { sigmaZ: '1.71' }, false], // the die's σ
    [{}, { sigmaZ: '0.9' }, false],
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
  for (const task of part2.tasks.slice(0, 3)) {
    const texts = [task.title, task.prompt, ...(task.questions ?? []).flatMap((q) => [q.prompt, ...(q.choices ?? []).map((c) => c.text)])];
    for (const text of texts) assert.doesNotMatch(text, /√n|\bz\b/, `Task "${task.id}": ${text}`);
  }
});

// ---- Shared ----

test('free-text Questions are recorded and not graded, and each Part closes on one', () => {
  for (const part of [part1, part2]) {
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
});

test('Conditions, numeric and choice keys are encoded, and numeric keys on draws are State expressions', () => {
  for (const task of allTasks().filter((t) => t.condition)) assert.ok(isEncodedKey(task.condition), task.id);
  for (const q of allQuestions()) {
    if (q.kind === 'numeric') assert.ok(isEncodedKey(q.answer), q.id);
    if (q.kind === 'choice') assert.ok(isEncodedKey(q.correct), q.id);
  }
  for (const [part, taskId, qId] of [[part1, 'flip-slide', 'hzPeak'], [part1, 'quadrature', 'sigmaMeasured'],
    [part2, 'mean-width', 'width4'], [part2, 'mean-width', 'width16'], [part2, 'z-closing', 'sigmaZ']]) {
    assert.equal(typeof keyOf(part, taskId, qId).expr, 'string', `${taskId} ${qId}`);
  }
  for (const leak of ['sigmaSum', 'sigmaOverSqrtN', 'sigmaParent', 'sigmaExact', '"equals"', '"above"', '"below"', '0.1666']) {
    assert.ok(!SOURCE.includes(leak), `source contains "${leak}"`);
  }
});

test('no Hint states the value that passes its Task', () => {
  const leaks = {
    'dice-count': [/\b6\b/, /\b3\b/, /0\.16/, /1\/6/],
    'flip-slide': [/z\s*=\s*0/, /\b0 ms/, /0\.009/],
    quadrature: [/5[01](\.\d)?\s*ms/, /√2/],
    'mean-width': [/18/, /\b9\b/, /√n|sqrt/, /\bhalf/i],
    'z-closing': [/σ\s*=\s*1\b/, /\b1\.0/],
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
