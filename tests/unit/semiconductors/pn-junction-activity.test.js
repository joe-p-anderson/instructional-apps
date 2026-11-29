import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import tool from '../../../tools/semiconductors/semiconductors.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/semiconductors/activities/pn-junction.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));

// The Activity "The p–n Junction" through the runner core, with a stub Tool per Part (Mode
// modules need a DOM). JUNCTION lists every Control id Junction Mode registers, so a Task
// naming an id the Mode lacks throws here as it would in the page.
const JUNCTION = ['view', 'pause', 'join', 'play', 'tau', 'bias'];

// A stub semiconductors Tool for one Part: Junction Mode's Controls, and State that starts at
// the Setup (the derived values are left out unless a test sets them).
function semiconductors(part) {
  const state = { mode: { value: part.mode }, view: { value: 'water' }, paused: { value: false } };
  for (const [k, value] of Object.entries(part.setup)) state[k] = { value };
  return stubTool({ state, controls: JUNCTION, displays: ['junction', 'row', 'rho', 'field'] });
}

function start() {
  const tools = Object.fromEntries(activity.parts.map((p) => [p.id, semiconductors(p)]));
  const runner = createRunner(activity, { tools });
  runner.start('Ada');
  return { runner, tools };
}

const partOf = (id) => activity.parts.find((p) => p.id === id);

test('the Activity names the semiconductors Tool, for PHY/EGR 3120', () => {
  assert.equal(activity.id, 'pn-junction');
  assert.equal(activity.title, 'The p–n Junction');
  assert.equal(activity.course, 'PHY/EGR 3120');
  assert.equal(activity.tool, 'semiconductors');
  assert.doesNotThrow(() => start());
});

test('its three Parts are Join, Equilibrium anatomy and Bias, all on Junction Mode', () => {
  assert.deepEqual(activity.parts.map((p) => [p.id, p.title, p.mode]), [
    ['join', 'Part 1: Join', 'junction'],
    ['anatomy', 'Part 2: Equilibrium anatomy', 'junction'],
    ['bias', 'Part 3: Bias', 'junction'],
  ]);
});

test('Join starts with the slabs apart at zero bias; the other Parts start joined and settled at zero bias', () => {
  assert.deepEqual(partOf('join').setup, { joined: false, tau: 0, bias: 0 });
  assert.deepEqual(partOf('anatomy').setup, { joined: true, tau: 1, bias: 0 });
  assert.deepEqual(partOf('bias').setup, { joined: true, tau: 1, bias: 0 });
});

// The passing State and answers for each Task, written from the physics (not read from the keys).
const PASS = {
  join: {
    'predict-join': {},
    early: { state: { joined: true, tau: 0.1 }, answers: { early: 'big-flow' } },
    late: { state: { joined: true, tau: 1 }, answers: { late: 'level' } },
    'why-stop': {},
  },
  anatomy: {
    fullness: { answers: { fullness: 'puddle-dry' } },
    depletion: { answers: { depletion: 'exposed' } },
    chain: { answers: { chain: 'ions-first' } },
    balance: { answers: { arrows: 'balance' } },
  },
  bias: {
    'predict-bias': {},
    forward: { state: { bias: 0.7 }, answers: { forward: 'narrows' } },
    reverse: { state: { bias: -1 }, answers: { reverse: 'minority' } },
    photons: { state: { bias: 0.7 }, answers: { photon: 'gap' } },
    'one-way': {},
  },
};
const passing = (partId, taskId) => PASS[partId][taskId].answers ?? {};

// ── Prediction gates ──
// Two gates: Part 1's first Task hides Join, Part 3's hides the bias slider; the Task after
// each shows it. Gate Questions are recorded, never judged, so any answer passes.
const GATES = [['join', 'predict-join', 'join'], ['bias', 'predict-bias', 'bias']];

test('each prediction gate hides its Control, and Submitting the gate shows it', () => {
  for (const [partId, gateId, controlId] of GATES) {
    const { runner, tools } = start();
    const control = tools[partId].controls.get(controlId);
    const part = partOf(partId);
    assert.equal(part.tasks[0].id, gateId, `${partId} opens on its gate`);
    assert.equal(control.isVisible, false, `${controlId} hidden at the gate`);
    assert.equal(runner.submit(partId, gateId, {}).passed, true);
    assert.equal(control.isVisible, true, `${controlId} shown after the gate`);
    assert.equal(control.isLocked, false, `${controlId} usable after the gate`);
  }
});

test('the bias slider stays hidden through Parts 1 and 2, so forward bias waits for Part 3\'s gate', () => {
  const { runner, tools } = start();
  for (const partId of ['join', 'anatomy']) {
    const bias = tools[partId].controls.get('bias');
    for (const task of partOf(partId).tasks) {
      assert.equal(bias.isVisible, false, `bias in ${partId}/${task.id}`);
      if (PASS[partId][task.id].state) tools[partId].setState(PASS[partId][task.id].state);
      assert.equal(runner.submit(partId, task.id, passing(partId, task.id)).passed, true, task.id);
    }
    assert.equal(bias.isVisible, false, `bias after ${partId}`);
  }
});

test('gate Questions are text Questions that pass for any answer, and the answer is recorded in the Report', async () => {
  for (const [partId, gateId] of GATES) {
    const gate = partOf(partId).tasks.find((t) => t.id === gateId);
    assert.ok(gate.questions.length > 0);
    assert.ok(gate.questions.every((q) => q.kind === 'text'), `${gateId} Questions are text`);
    assert.equal(gate.condition, undefined);
    for (const answer of ['', 'It will flow uphill.', 'No idea']) {
      const { runner } = start();
      const answers = Object.fromEntries(gate.questions.map((q) => [q.id, answer]));
      assert.equal(runner.submit(partId, gateId, answers).passed, true, `${gateId} "${answer}"`);
    }
  }
  const { runner } = start();
  runner.submit('join', 'predict-join', { flow: 'n to p', bands: 'they drop' });
  const report = await runner.report();
  const attempt = report.parts.find((p) => p.id === 'join').tasks.find((t) => t.id === 'predict-join').attempts[0];
  assert.deepEqual(attempt.answers, { flow: 'n to p', bands: 'they drop' });
});

// ── Task order, Conditions and checks ──

// Submit every Task of a Part before `stopAt`, passing each.
function passUpTo(runner, tools, partId, stopAt) {
  for (const task of partOf(partId).tasks) {
    if (task.id === stopAt) return;
    if (PASS[partId][task.id].state) tools[partId].setState(PASS[partId][task.id].state);
    assert.equal(runner.submit(partId, task.id, passing(partId, task.id)).passed, true, task.id);
  }
}

// Each [state, passed] pair submitted, with the passing answers, to a fresh Run at Task `taskId`.
function checkCondition(partId, taskId, cases) {
  for (const [state, passed] of cases) {
    const { runner, tools } = start();
    passUpTo(runner, tools, partId, taskId);
    tools[partId].setState(state);
    assert.equal(runner.submit(partId, taskId, passing(partId, taskId)).passed, passed, `${taskId} ${JSON.stringify(state)}`);
  }
}

test('each Part runs its Tasks in order, and the passing answers pass every Task', () => {
  for (const partId of Object.keys(PASS)) {
    assert.deepEqual(partOf(partId).tasks.map((t) => t.id), Object.keys(PASS[partId]), partId);
    const { runner, tools } = start();
    passUpTo(runner, tools, partId, null);
  }
});

test('the early join Task passes only once joined, at an early τ', () => {
  checkCondition('join', 'early', [
    [{ joined: false, tau: 0 }, false],
    [{ joined: true, tau: 0.5 }, false],
    [{ joined: true, tau: 1 }, false],
    [{ joined: true, tau: 0 }, true],
    [{ joined: true, tau: 0.15 }, true],
  ]);
});

test('the late join Task passes only once joined and settled at τ = 1', () => {
  checkCondition('join', 'late', [
    [{ joined: false, tau: 0 }, false],
    [{ joined: true, tau: 0.9 }, false],
    [{ joined: true, tau: 1 }, true],
  ]);
});

test('the forward and photon Tasks need bias above +0.5 V_bi, the reverse Task below −0.5 V_bi', () => {
  for (const taskId of ['forward', 'photons']) {
    checkCondition('bias', taskId, [[{ bias: 0 }, false], [{ bias: 0.4 }, false], [{ bias: -1 }, false], [{ bias: 0.6 }, true]]);
  }
  checkCondition('bias', 'reverse', [[{ bias: 0 }, false], [{ bias: -0.4 }, false], [{ bias: 0.7 }, false], [{ bias: -1.5 }, true]]);
});

test('every choice Question passes on its right answer alone', () => {
  for (const [partId, tasks] of Object.entries(PASS)) {
    for (const [taskId, { state, answers = {} }] of Object.entries(tasks)) {
      const task = partOf(partId).tasks.find((t) => t.id === taskId);
      for (const q of (task.questions ?? []).filter((x) => x.kind === 'choice')) {
        assert.ok(q.choices.some((c) => c.id === answers[q.id]), `${taskId}/${q.id} offers ${answers[q.id]}`);
        for (const c of q.choices) {
          const { runner, tools } = start();
          passUpTo(runner, tools, partId, taskId);
          if (state) tools[partId].setState(state);
          const passed = runner.submit(partId, taskId, { ...answers, [q.id]: c.id }).passed;
          assert.equal(passed, c.id === answers[q.id], `${taskId}/${q.id} = ${c.id}`);
        }
      }
    }
  }
});

// ── The Activity as a whole ──
const allTasks = () => activity.parts.flatMap((p) => p.tasks);
const allQuestions = () => allTasks().flatMap((t) => t.questions ?? []);

test('every Part uses the Tool\'s Junction Mode and only its Setup keys', () => {
  const junction = tool.modes.find((m) => m.id === 'junction');
  assert.equal(tool.id, activity.tool);
  for (const part of activity.parts) {
    for (const key of Object.keys(part.setup)) assert.ok(junction.setupKeys.includes(key), `${part.id} Setup key ${key}`);
  }
});

test('the answer keys are encoded: every choice key and every Condition', () => {
  const choices = allQuestions().filter((q) => q.kind === 'choice');
  assert.ok(choices.length >= 8);
  for (const q of choices) {
    assert.ok(isEncodedKey(q.correct), `${q.id} key encoded`);
    assert.ok(q.choices.some((c) => c.id === decodeKey(q.correct)), `${q.id} key names a choice`);
  }
  const conditions = allTasks().filter((t) => t.condition !== undefined);
  assert.deepEqual(conditions.map((t) => t.id), ['early', 'late', 'forward', 'reverse', 'photons']);
  for (const t of conditions) assert.ok(isEncodedKey(t.condition), `${t.id} Condition encoded`);
  assert.doesNotMatch(JSON.stringify(activity), /"correct":"(?!enc1:)/);
});

test('the Questions are qualitative: choice checks and text explanations, no numeric hand calculations', () => {
  assert.deepEqual([...new Set(allQuestions().map((q) => q.kind))].sort(), ['choice', 'text']);
  assert.ok(allQuestions().some((q) => q.kind === 'text' && !['flow', 'bands', 'hill'].includes(q.id)), 'an explanation beyond the gates');
});

test('Part 3 carries the inline caveat that the films are exaggerated', () => {
  const forward = partOf('bias').tasks.find((t) => t.id === 'forward');
  assert.match(forward.prompt, /exaggerat/);
  assert.match(forward.prompt, /thicker than it really is/);
});

test('no Task hides or locks the Water/Textbook toggle or pause', () => {
  for (const task of allTasks()) {
    for (const list of ['hide', 'lock']) {
      for (const id of ['view', 'pause']) assert.ok(!(task[list] ?? []).includes(id), `${task.id} ${list} ${id}`);
    }
  }
  const { runner, tools } = start();
  for (const partId of Object.keys(PASS)) {
    passUpTo(runner, tools, partId, null);
    for (const id of ['view', 'pause']) {
      assert.equal(tools[partId].controls.get(id).isVisible, true, `${partId} ${id}`);
      assert.equal(tools[partId].controls.get(id).isLocked, false, `${partId} ${id}`);
    }
  }
});

test('points: 1 per Task with a Condition and 1 per choice Question', () => {
  for (const task of allTasks()) assert.equal(task.points, task.condition === undefined ? 0 : 1, task.id);
  for (const q of allQuestions()) assert.equal(q.points, q.kind === 'choice' ? 1 : undefined, q.id);
  const { runner } = start();
  assert.equal(runner.score().possible, 5 + allQuestions().filter((q) => q.kind === 'choice').length);
});
