import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { operatingPoint } from '../../../tools/diodes/engine.js';
import { LAYERS } from '../../../tools/diodes/layers.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/diodes/activities/diodes-load-line.json', import.meta.url);
const SOURCE = readFileSync(ACTIVITY_FILE, 'utf8');
const activity = JSON.parse(SOURCE);

// The Activity "Diodes and the Load Line" through the runner core, with a stub Tool per Part
// (Mode modules need a DOM). LOADLINE lists every Control id the Load line Mode registers, so a
// Task naming an id the Mode lacks throws here as it would in the page.
const DIODE = ['model', 'V_on', 'n', 'I0', 'T'];
const LOADLINE = ['V_in', 'R', ...DIODE, ...LAYERS.loadline, 'clearDots'];

// A stub diodes Tool for one Part: the Load line Mode's Controls, and State that starts at the
// Setup. The operating point and dot count are left out unless a test sets them.
function diodes(part) {
  const state = { mode: { value: part.mode }, transfer_dots: { value: 0 } };
  for (const [k, value] of Object.entries(part.setup)) state[k] = { value };
  return stubTool({ state, controls: LOADLINE, displays: ['iv', 'transfer'] });
}

function start() {
  const tools = Object.fromEntries(activity.parts.map((p) => [p.id, diodes(p)]));
  const runner = createRunner(activity, { tools });
  runner.start('Ada');
  return { runner, tools };
}

const partOf = (id) => activity.parts.find((p) => p.id === id);
const taskOf = (part, id) => part.tasks.find((t) => t.id === id);
const allTasks = () => activity.parts.flatMap((p) => p.tasks);
const allQuestions = () => allTasks().flatMap((t) => t.questions ?? []);

// Submit every Task of a Part before `stopAt`, passing each with its answers (and State).
function passUpTo(runner, tools, part, stopAt, answers) {
  for (const task of part.tasks) {
    if (task.id === stopAt) return;
    if (answers[task.id]?.state) tools[part.id].setState(answers[task.id].state);
    const attempt = runner.submit(part.id, task.id, answers[task.id]?.answers ?? {});
    assert.equal(attempt.passed, true, `Task "${task.id}" should pass`);
  }
}

// Each [state, answers, passed] case submitted to a fresh Run at Task `taskId`.
function checkJudging(part, answers, taskId, cases) {
  for (const [state, given, passed] of cases) {
    const { runner, tools } = start();
    passUpTo(runner, tools, part, taskId, answers);
    tools[part.id].setState({ ...answers[taskId]?.state, ...state });
    assert.equal(runner.submit(part.id, taskId, given).passed, passed, `${taskId} ${JSON.stringify(state)} ${JSON.stringify(given)}`);
  }
}

// A Task whose one choice Question passes on `right` alone (its State and other answers as given).
function checkChoice(part, answers, taskId, right) {
  const q = taskOf(part, taskId).questions.find((x) => x.kind === 'choice');
  assert.ok(q.choices.some((c) => c.id === right), `${taskId} offers ${right}`);
  const cases = q.choices.map((c) => [{}, { ...answers[taskId]?.answers, [q.id]: c.id }, c.id === right]);
  checkJudging(part, answers, taskId, cases);
}

// Every Task is passed in order, checking which layers are visible as each one opens.
function checkReveals(part, answers, hiddenAt) {
  const { runner, tools } = start();
  const visible = (id) => tools[part.id].controls.get(id).isVisible;
  for (const task of part.tasks) {
    for (const id of LAYERS.loadline) {
      assert.equal(visible(id), !(hiddenAt[task.id] ?? []).includes(id), `layer ${id} as Task "${task.id}" opens`);
    }
    if (answers[task.id]?.state) tools[part.id].setState(answers[task.id].state);
    assert.equal(runner.submit(part.id, task.id, answers[task.id]?.answers ?? {}).passed, true, task.id);
  }
}

const locked = (tools, part, id) => tools[part.id].controls.get(id).isLocked;

test('the Activity names the diodes Tool, for PHY/EGR 3120, with four Parts on the Load line Mode', () => {
  assert.equal(activity.id, 'diodes-load-line');
  assert.equal(activity.title, 'Diodes and the Load Line');
  assert.equal(activity.course, 'PHY/EGR 3120');
  assert.equal(activity.tool, 'diodes');
  assert.deepEqual(activity.parts.map((p) => [p.id, p.title, p.mode]), [
    ['diode', 'Part 1: The diode alone', 'loadline'],
    ['load-line', 'Part 2: The load line', 'loadline'],
    ['reading', 'Part 3: Reading the operating point', 'loadline'],
    ['transfer', 'Part 4: The transfer curve', 'loadline'],
  ]);
  assert.doesNotThrow(() => start());
});

// ── Part 1: The diode alone ──
const part1 = partOf('diode');
const P1 = { models: { state: { model: 'shockley' }, answers: { ideal: 'flat-then-vertical' } } };

test('Part 1 starts on the ideal model, and runs the model switch, then T, n and I₀', () => {
  assert.deepEqual(part1.setup, { V_in: 2, R: 500, model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25 });
  assert.deepEqual(part1.tasks.map((t) => t.id), ['models', 'temperature', 'ideality', 'leakage']);
});

test('the load line is hidden for all of Part 1', () => {
  checkReveals(part1, P1, {
    models: ['loadLine'], temperature: ['loadLine'], ideality: ['loadLine'], leakage: ['loadLine'],
  });
});

test('the model Task passes only on the Shockley model with the ideal model read right', () => {
  checkJudging(part1, P1, 'models', [
    [{ model: 'ideal' }, { ideal: 'flat-then-vertical' }, false],
    [{ model: 'shockley' }, { ideal: 'flat-then-vertical' }, true],
  ]);
  checkChoice(part1, P1, 'models', 'flat-then-vertical');
});

test('after the switch the model is locked on Shockley, and each knee Task is one text Question on its slider', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part1, 'temperature', P1);
  assert.equal(locked(tools, part1, 'model'), true);
  for (const [taskId, word] of [['temperature', /temperature/i], ['ideality', /\bn\b/], ['leakage', /leakage current/]]) {
    const task = taskOf(part1, taskId);
    assert.deepEqual(task.questions.map((q) => q.kind), ['text'], taskId);
    assert.match(task.questions[0].prompt, word, taskId);
    assert.match(task.questions[0].prompt, /knee/, taskId);
    const attempt = runner.submit(part1.id, taskId, {});
    assert.equal(attempt.passed, true, taskId);
    assert.ok(attempt.results.filter((r) => r.kind === 'question').every((r) => r.graded === false), taskId);
  }
});

// ── Part 2: The load line ──
const part2 = partOf('load-line');
const P2 = {
  derivation: { answers: { depends: 'all' } },
  'drag-vin': { state: { V_in: 1 }, answers: { slide: 'parallel' } },
  'drag-r': { state: { V_in: 1, R: 200 }, answers: { pivot: 'about-vin' } },
  'switch-models': { state: { V_in: 1, R: 200, model: 'shockley' }, answers: { line: 'stays' } },
};

test('Part 2 runs the derivation, each intercept, then the model switch, with the load line shown', () => {
  assert.deepEqual(part2.setup, { V_in: 2, R: 500, model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25 });
  assert.deepEqual(part2.tasks.map((t) => t.id), ['derivation', 'drag-vin', 'drag-r', 'switch-models']);
  checkReveals(part2, P2, {});
});

test('the derivation Task passes only on "it depends on all of them"', () => {
  const q = taskOf(part2, 'derivation').questions[0];
  assert.match(q.prompt, /does <b>not<\/b> depend on/);
  assert.deepEqual(q.choices.map((c) => c.id), ['kvl', 'kcl', 'ohm', 'all']);
  checkChoice(part2, P2, 'derivation', 'all');
});

test('the V_in intercept Task locks R and passes only with V_in dragged to 1 V and the line sliding parallel', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part2, 'drag-vin', P2);
  assert.equal(locked(tools, part2, 'R'), true);
  assert.equal(locked(tools, part2, 'V_in'), false);
  checkJudging(part2, P2, 'drag-vin', [
    [{ V_in: 2 }, { slide: 'parallel' }, false],
    [{ V_in: 1.2 }, { slide: 'parallel' }, false],
    [{ V_in: 1.04 }, { slide: 'parallel' }, true],
  ]);
  checkChoice(part2, P2, 'drag-vin', 'parallel');
});

test('the R intercept Task locks V_in and passes only with the I-axis intercept at 5 mA and the line pivoting about V_in', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part2, 'drag-r', P2);
  assert.equal(locked(tools, part2, 'V_in'), true);
  assert.equal(locked(tools, part2, 'R'), false);
  checkJudging(part2, P2, 'drag-r', [
    [{ R: 500 }, { pivot: 'about-vin' }, false], // not dragged: 2 mA
    [{ R: 250 }, { pivot: 'about-vin' }, false], // 4 mA
    [{ R: 204 }, { pivot: 'about-vin' }, true], // 4.9 mA
  ]);
  checkChoice(part2, P2, 'drag-r', 'about-vin');
});

test('the model switch Task locks the circuit and passes only on Shockley with the line staying put', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part2, 'switch-models', P2);
  assert.equal(locked(tools, part2, 'V_in'), true);
  assert.equal(locked(tools, part2, 'R'), true);
  assert.equal(locked(tools, part2, 'model'), false);
  checkJudging(part2, P2, 'switch-models', [
    [{ model: 'ideal' }, { line: 'stays' }, false],
    [{ model: 'shockley' }, { line: 'stays' }, true],
  ]);
  checkChoice(part2, P2, 'switch-models', 'stays');
});

// ── Part 3: Reading the operating point ──
const part3 = partOf('reading');
// The Setup's operating point, from the engine (Shockley, T in kelvin as the Mode passes it).
const s3 = part3.setup;
const op3 = operatingPoint(s3.V_in, s3.R, { kind: 'shockley', n: s3.n, I0: s3.I0, T: s3.T + 273.15 });
const AT_SETUP = { V_d: op3.Vd, I_d: op3.Id, I_d_mA: op3.Id * 1e3, V_R: op3.VR };
const P3 = {
  'read-point': { state: AT_SETUP, answers: { I: '9', Vd: '0.7' } },
  'below-on': { state: { V_in: 0.4, V_d: 0.3999, I_d: 5e-7, I_d_mA: 5e-4, V_R: 1e-4 }, answers: { off: 'off' } },
};

test('Part 3 is a Shockley diode in a fixed circuit whose operating point sits mid-plot, about 9 mA at 0.7 V', () => {
  assert.deepEqual(s3, { V_in: 2.5, R: 200, model: 'shockley', V_on: 0.7, n: 1, I0: 1e-14, T: 25 });
  assert.deepEqual(part3.tasks.map((t) => t.id), ['read-point', 'below-on', 'why-intersection']);
  assert.ok(Math.abs(op3.Id * 1e3 - 9) < 0.1, `I_d = ${op3.Id * 1e3} mA`);
  assert.ok(Math.abs(op3.Vd - 0.7) < 0.02, `V_d = ${op3.Vd} V`);
});

test('the reading Task hides the operating point and locks the circuit and the diode; the next Task reveals the point', () => {
  const { tools } = start();
  for (const id of ['V_in', 'R', ...DIODE]) assert.equal(locked(tools, part3, id), true, id);
  checkReveals(part3, P3, { 'read-point': ['opPoint', 'fullCurve'] });
});

test('the reading Task judges I_d within ±0.5 mA and V_d within ±0.05 V of the live operating point', () => {
  assert.deepEqual(taskOf(part3, 'read-point').questions.map((q) => [q.id, q.kind, q.tol]), [['I', 'numeric', 0.5], ['Vd', 'numeric', 0.05]]);
  checkJudging(part3, P3, 'read-point', [
    [{}, { I: '9', Vd: '0.7' }, true],
    [{}, { I: '8.5', Vd: '0.75' }, true],
    [{}, { I: '8.4', Vd: '0.7' }, false],
    [{}, { I: '9', Vd: '0.76' }, false],
    [{}, { I: '0.009', Vd: '0.7' }, false], // in A, not mA
    [{}, { I: '12.5', Vd: '2.5' }, false], // the intercepts
    // The key follows the State: a different operating point moves it.
    [{ I_d_mA: 5, V_d: 0.6 }, { I: '5.2', Vd: '0.62' }, true],
    [{ I_d_mA: 5, V_d: 0.6 }, { I: '9', Vd: '0.7' }, false],
  ]);
});

test('the reading keys are the State expressions I_d_mA and V_d', () => {
  const keys = taskOf(part3, 'read-point').questions.map((q) => decodeKey(q.answer));
  assert.deepEqual(keys, [{ expr: 'I_d_mA' }, { expr: 'V_d' }]);
});

test('the below-V_on Task opens V_in alone and passes only below 0.6 V (and above 0) with the diode read as off', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part3, 'below-on', P3);
  assert.equal(locked(tools, part3, 'V_in'), false);
  for (const id of ['R', ...DIODE]) assert.equal(locked(tools, part3, id), true, id);
  checkJudging(part3, P3, 'below-on', [
    [{ V_in: 2.5 }, { off: 'off' }, false],
    [{ V_in: 0.65 }, { off: 'off' }, false],
    [{ V_in: -1 }, { off: 'off' }, false],
    [{ V_in: 0.4 }, { off: 'off' }, true],
  ]);
  checkChoice(part3, P3, 'below-on', 'off');
});

test('Part 3 ends with the "why the intersection?" text Question, recorded and not graded', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part3, 'why-intersection', P3);
  const task = taskOf(part3, 'why-intersection');
  assert.deepEqual(task.questions.map((q) => q.kind), ['text']);
  assert.match(task.questions[0].prompt, /intersection/);
  const attempt = runner.submit(part3.id, 'why-intersection', {});
  assert.equal(attempt.passed, true);
  assert.ok(attempt.results.filter((r) => r.kind === 'question').every((r) => r.graded === false));
});

// ── Part 4: The transfer curve ──
const part4 = partOf('transfer');
const P4 = {
  sweep: { state: { transfer_dots: 8 } },
  regions: { answers: { edge: '0.7', slope: '1' } },
};

test('Part 4 starts V_in at −3 V on the ideal model, and runs the sweep, the regions, then on or off', () => {
  assert.deepEqual(part4.setup, { V_in: -3, R: 500, model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25 });
  assert.deepEqual(part4.tasks.map((t) => t.id), ['sweep', 'regions', 'on-off']);
});

test('the sweep Task hides the full curve and locks all but V_in; the next Task shows it', () => {
  const { tools } = start();
  assert.equal(locked(tools, part4, 'V_in'), false);
  for (const id of ['R', ...DIODE]) assert.equal(locked(tools, part4, id), true, id);
  checkReveals(part4, P4, { sweep: ['fullCurve'] });
});

test('the sweep Task passes only with at least 8 dots on the transfer plot', () => {
  checkJudging(part4, P4, 'sweep', [
    [{ transfer_dots: 0 }, {}, false],
    [{ transfer_dots: 7 }, {}, false],
    [{ transfer_dots: 8 }, {}, true],
    [{ transfer_dots: 20 }, {}, true],
  ]);
});

test('the regions Task judges the dead zone\'s edge against V_on and the slope above it against 1', () => {
  assert.deepEqual(decodeKey(taskOf(part4, 'regions').questions.find((q) => q.id === 'edge').answer), { expr: 'V_on' });
  checkJudging(part4, P4, 'regions', [
    [{}, { edge: '0.7', slope: '1' }, true],
    [{}, { edge: '0.68', slope: '0.95' }, true],
    [{}, { edge: '0', slope: '1' }, false],
    [{}, { edge: '0.7', slope: '0.5' }, false],
    [{}, { edge: '0.7', slope: '-1' }, false],
    [{ V_on: 0.5 }, { edge: '0.5', slope: '1' }, true],
  ]);
});

test('Part 4 ends with a text Question on why the circuit decides on or off', () => {
  const { runner, tools } = start();
  passUpTo(runner, tools, part4, 'on-off', P4);
  const task = taskOf(part4, 'on-off');
  assert.deepEqual(task.questions.map((q) => q.kind), ['text']);
  assert.match(task.questions[0].prompt, /circuit/);
  assert.equal(runner.submit(part4.id, 'on-off', {}).passed, true);
});

// ── The whole Activity ──

test('every hidden or shown id is a Control of the Load line Mode, and every hidden one a layer', () => {
  for (const part of activity.parts) {
    for (const task of part.tasks) {
      for (const id of [...(task.hide ?? []), ...(task.show ?? []), ...(task.lock ?? [])]) {
        assert.ok(LOADLINE.includes(id), `${part.id}/${task.id}: ${id}`);
      }
      for (const id of task.hide ?? []) assert.ok(LAYERS.loadline.includes(id), `${part.id}/${task.id} hides ${id}`);
    }
  }
});

test('Conditions, numeric answers and choice keys are encoded answer keys', () => {
  for (const task of allTasks().filter((t) => t.condition)) assert.ok(isEncodedKey(task.condition), task.id);
  for (const q of allQuestions()) {
    if (q.kind === 'numeric') assert.ok(isEncodedKey(q.answer), q.id);
    if (q.kind === 'choice') assert.ok(isEncodedKey(q.correct), q.id);
  }
  for (const leak of ['I_d_mA', '"expr"', '"equals"', '"target"', '"above"', '"below"', 'transfer_dots']) {
    assert.ok(!SOURCE.includes(leak), `source contains ${leak}`);
  }
});
