import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { setupKeys as atomsSetupKeys } from '../../../tools/semiconductors/modes/atoms.js';
import { setupKeys as bulkSetupKeys } from '../../../tools/semiconductors/modes/bulk.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/semiconductors/activities/energy-bands-and-doping.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));

// The Activity "Energy Bands and Doping" through the runner core, with a stub Tool per Part
// (Mode modules need a DOM). CONTROLS lists every Control id each Mode registers, so a Task
// naming an id the Mode lacks throws here as it would in the page.
const CONTROLS = {
  atoms: ['N', 'spacing'],
  bulk: ['material', 'Eg', 'T', 'doping', 'N', 'tilt', 'view', 'pause'],
};
const SETUP_KEYS = { atoms: atomsSetupKeys, bulk: bulkSetupKeys };

// A stub semiconductors Tool for one Part: its Mode's Controls, and State that starts at the Setup.
function semiconductors(part) {
  const state = { mode: { value: part.mode } };
  for (const [k, value] of Object.entries(part.setup)) state[k] = { value };
  return stubTool({ state, controls: CONTROLS[part.mode] });
}

function start() {
  const tools = Object.fromEntries(activity.parts.map((p) => [p.id, semiconductors(p)]));
  const runner = createRunner(activity, { tools });
  runner.start('Ada');
  return { runner, tools };
}

const partOf = (id) => activity.parts.find((p) => p.id === id);

test('the Activity names the semiconductors Tool, for PHY/EGR 3120', () => {
  assert.equal(activity.id, 'energy-bands-and-doping');
  assert.equal(activity.title, 'Energy Bands and Doping');
  assert.equal(activity.course, 'PHY/EGR 3120');
  assert.equal(activity.tool, 'semiconductors');
  assert.doesNotThrow(() => start());
});

test('the four Parts run Atoms to bands, Filling and headroom, Gap and temperature, Doping', () => {
  assert.deepEqual(activity.parts.map((p) => [p.id, p.title, p.mode]), [
    ['atoms', 'Part 1: Atoms to bands', 'atoms'],
    ['filling', 'Part 2: Filling and headroom', 'bulk'],
    ['gap', 'Part 3: Gap and temperature', 'bulk'],
    ['doping', 'Part 4: Doping', 'bulk'],
  ]);
});

test('each Setup uses only its Mode\'s Setup keys', () => {
  for (const part of activity.parts) {
    for (const key of Object.keys(part.setup)) assert.ok(SETUP_KEYS[part.mode].includes(key), `${part.id}: ${key}`);
  }
});

test('Part 1 starts from one atom, far from the crystal spacing', () => {
  assert.deepEqual(partOf('atoms').setup, { N: 1, spacing: 4 });
});

test('Part 2 starts with the metal at T = 0, undoped and untilted', () => {
  assert.deepEqual(partOf('filling').setup, { material: 'metal', Eg: 1.1, T: 0, tilt: 0, doping: 'none' });
});

test('Part 3 starts with a wide-gap filled band at room temperature, undoped and untilted', () => {
  assert.deepEqual(partOf('gap').setup, { material: 'filled', Eg: 4.5, T: 300, tilt: 0, doping: 'none' });
});

test('Part 4 starts with an undoped semiconductor at room temperature, untilted', () => {
  assert.deepEqual(partOf('doping').setup, { material: 'filled', Eg: 1.1, T: 300, tilt: 0, doping: 'none', N: 1e-6 });
});

const taskOf = (part, id) => part.tasks.find((t) => t.id === id);
const allTasks = () => activity.parts.flatMap((p) => p.tasks);
const allQuestions = () => allTasks().flatMap((t) => t.questions ?? []);

// The State that passes each Task's Condition, and its right answers, by Part and Task.
const PASS = {
  atoms: {
    split: { state: { N: 8 }, answers: { count: 'n' } },
    bands: { state: { N: 1000, many: true }, answers: { band: 'states' } },
    spacing: { state: { spacing: 2.35 }, answers: { squeeze: 'wider' } },
    why: { answers: { why: 'Neighbouring wells overlap more.' } },
  },
  filling: {
    'predict-current': { answers: { prediction: 'The full one.' } },
    'tilt-metal': { state: { tilt: 0.5, tiltApplied: true }, answers: { liquid: 'ripples' } },
    'tilt-full': { state: { material: 'filled' }, answers: { full: 'nothing' } },
    headroom: { answers: { why: 'No empty states to move into.' } },
  },
  gap: {
    'gap-class': { state: { Eg: 1.1, gapClass: 'semiconductor' }, answers: { decides: 'ratio' } },
    heat: { state: { T: 600 }, answers: { film: 'together' } },
    fermi: { answers: { where: 'mid-gap' } },
    voltage: { state: { tilt: -0.5, tiltApplied: true }, answers: { direction: 'same', why: 'Opposite charges.' } },
  },
  doping: {
    'predict-doping': { answers: { 'water-table': 'Down.', charge: 'Negative.' } },
    donors: { state: { doping: 'n', N: 1e-6 }, answers: { ef: 'up', charge: 'neutral' } },
    acceptors: { state: { doping: 'p' }, answers: { ef: 'down' } },
    minority: { state: { N: 1e-5 }, answers: { law: 'np', why: 'np = n_i² is fixed.' } },
  },
};

// The State each Part starts in beyond its Setup: what the Mode publishes there.
const STARTING = {
  atoms: { many: false },
  filling: { tiltApplied: false, gapClass: 'semiconductor' },
  gap: { tiltApplied: false, gapClass: 'insulator' },
  doping: { tiltApplied: false, gapClass: 'semiconductor', N: 0 },
};

function startAt(partId) {
  const run = start();
  run.tools[partId].setState(STARTING[partId]);
  return run;
}

// Submit every Task of a Part before `stopAt`, passing each.
function passUpTo(runner, tools, part, stopAt) {
  for (const task of part.tasks) {
    if (task.id === stopAt) return;
    const given = PASS[part.id][task.id];
    if (given.state) tools[part.id].setState(given.state);
    const attempt = runner.submit(part.id, task.id, given.answers);
    assert.equal(attempt.passed, true, `Task "${task.id}" should pass: ${JSON.stringify(attempt.results)}`);
  }
}

test('every Task of every Part passes with its right answers in the intended State', () => {
  for (const part of activity.parts) {
    assert.deepEqual(part.tasks.map((t) => t.id), Object.keys(PASS[part.id]), part.id);
    const { runner, tools } = startAt(part.id);
    passUpTo(runner, tools, part, null);
  }
});

// ── Prediction gates ──

const GATES = [
  { part: 'filling', gate: 'predict-current', next: 'tilt-metal', controls: ['tilt'] },
  { part: 'doping', gate: 'predict-doping', next: 'donors', controls: ['doping', 'N'] },
];

for (const { part: partId, gate, next, controls } of GATES) {
  const part = partOf(partId);

  test(`the ${partId} gate is the Part's first Task, hiding ${controls.join(' and ')} until Submit, and the next Task shows them`, () => {
    assert.equal(part.tasks[0].id, gate);
    assert.equal(part.tasks[1].id, next);
    assert.deepEqual(taskOf(part, next).show, controls);
    const { runner, tools } = startAt(partId);
    const visible = (id) => tools[partId].controls.get(id).isVisible;
    for (const id of controls) assert.equal(visible(id), false, `${id} before the prediction`);
    runner.submit(partId, gate, PASS[partId][gate].answers);
    for (const id of controls) {
      assert.equal(visible(id), true, `${id} after the prediction`);
      assert.equal(tools[partId].controls.get(id).isLocked, false, `${id} unlocked`);
    }
  });

  test(`the ${partId} gate's Questions are text predictions that pass for any answer and are recorded`, () => {
    const questions = taskOf(part, gate).questions;
    assert.ok(questions.length >= 1);
    assert.ok(questions.every((q) => q.kind === 'text'));
    assert.equal(taskOf(part, gate).condition, undefined);
    for (const value of ['', 'The full one.', 'I have no idea', '42']) {
      const { runner } = startAt(partId);
      const answers = Object.fromEntries(questions.map((q) => [q.id, value]));
      const attempt = runner.submit(partId, gate, answers);
      assert.equal(attempt.passed, true, JSON.stringify(value));
      assert.deepEqual(attempt.answers, answers);
      assert.ok(attempt.results.every((r) => r.graded === false));
    }
  });
}

test('the Part 3 voltage Task shows the tilt its first Task hid', () => {
  const part = partOf('gap');
  const { runner, tools } = startAt('gap');
  const visible = () => tools.gap.controls.get('tilt').isVisible;
  for (const task of part.tasks) {
    assert.equal(visible(), task.id === 'voltage', `tilt as Task "${task.id}" opens`);
    const given = PASS.gap[task.id];
    if (given.state) tools.gap.setState(given.state);
    runner.submit('gap', task.id, given.answers);
  }
});

test('the doping Controls stay hidden through Parts 2 and 3, and T is locked at 0 in Part 2', () => {
  for (const partId of ['filling', 'gap']) {
    const { tools } = startAt(partId);
    for (const id of ['doping', 'N']) assert.equal(tools[partId].controls.get(id).isVisible, false, `${partId} ${id}`);
  }
  assert.equal(partOf('filling').setup.T, 0);
  assert.equal(start().tools.filling.controls.get('T').isLocked, true);
});

test('the Water/Textbook toggle and pause are never hidden or locked by any Task', () => {
  for (const task of allTasks()) {
    for (const list of ['hide', 'lock']) {
      for (const id of ['view', 'pause']) assert.ok(!(task[list] ?? []).includes(id), `${task.id} ${list}s ${id}`);
    }
  }
  const { tools } = start();
  for (const partId of ['filling', 'gap', 'doping']) {
    for (const id of ['view', 'pause']) {
      const c = tools[partId].controls.get(id);
      assert.deepEqual([c.isVisible, c.isLocked], [true, false], `${partId} ${id}`);
    }
  }
});

// ── Conditions ──

test('each Condition holds back its Task until the State is right', () => {
  const cases = [
    ['atoms', 'split', { N: 4 }],
    ['atoms', 'bands', { N: 16, many: false }],
    ['atoms', 'spacing', { spacing: 3 }],
    ['filling', 'tilt-metal', { tilt: 0, tiltApplied: false }],
    ['filling', 'tilt-metal', { material: 'filled' }],
    ['filling', 'tilt-full', { material: 'metal' }],
    ['gap', 'gap-class', { Eg: 4.5, gapClass: 'insulator' }],
    ['gap', 'heat', { T: 400 }],
    ['gap', 'voltage', { tilt: 0, tiltApplied: false }],
    ['gap', 'voltage', { T: 0 }],
    ['doping', 'donors', { doping: 'p' }],
    ['doping', 'acceptors', { doping: 'n' }],
    ['doping', 'minority', { N: 1e-6 }],
  ];
  for (const [partId, taskId, wrong] of cases) {
    const part = partOf(partId);
    const { runner, tools } = startAt(partId);
    passUpTo(runner, tools, part, taskId);
    const given = PASS[partId][taskId];
    tools[partId].setState({ ...given.state, ...wrong });
    assert.equal(runner.submit(partId, taskId, given.answers).passed, false, `${taskId} with ${JSON.stringify(wrong)}`);
  }
});

// ── Questions ──

test('conceptual checks are choice Questions, explanations text, and nothing is a numeric hand calculation', () => {
  assert.deepEqual([...new Set(allQuestions().map((q) => q.kind))].sort(), ['choice', 'text']);
  assert.ok(allQuestions().filter((q) => q.kind === 'choice').length >= 10);
});

test('every choice Question passes on its right choice alone', () => {
  for (const part of activity.parts) {
    for (const task of part.tasks) {
      for (const q of (task.questions ?? []).filter((x) => x.kind === 'choice')) {
        const right = PASS[part.id][task.id].answers[q.id];
        assert.ok(q.choices.some((c) => c.id === right), `${task.id}/${q.id} offers ${right}`);
        for (const c of q.choices) {
          const { runner, tools } = startAt(part.id);
          passUpTo(runner, tools, part, task.id);
          const given = PASS[part.id][task.id];
          if (given.state) tools[part.id].setState(given.state);
          const attempt = runner.submit(part.id, task.id, { ...given.answers, [q.id]: c.id });
          assert.equal(attempt.passed, c.id === right, `${task.id}/${q.id}: ${c.id}`);
        }
      }
    }
  }
});

test('text Questions are recorded and never graded', () => {
  const { runner, tools } = startAt('gap');
  passUpTo(runner, tools, partOf('gap'), 'voltage');
  tools.gap.setState(PASS.gap.voltage.state);
  const attempt = runner.submit('gap', 'voltage', { direction: 'same', why: 'Opposite charge, opposite motion.' });
  assert.equal(attempt.passed, true);
  assert.equal(attempt.answers.why, 'Opposite charge, opposite motion.');
  assert.equal(attempt.results.find((r) => r.id === 'why').graded, false);
});

test('Part 3 carries the inline caveat that the water table is not a surface, with the 50% definition', () => {
  const prompt = taskOf(partOf('gap'), 'fermi').prompt;
  assert.match(prompt, /not a surface/);
  assert.match(prompt, /50% occupied/);
  assert.match(prompt, /f\(E\)/);
});

test('Conditions and choice keys are encoded answer keys', () => {
  for (const task of allTasks().filter((t) => t.condition)) assert.ok(isEncodedKey(task.condition), task.id);
  for (const q of allQuestions().filter((x) => x.kind === 'choice')) assert.ok(isEncodedKey(q.correct), q.id);
  const source = readFileSync(ACTIVITY_FILE, 'utf8');
  assert.doesNotMatch(source, /"correct": "(?!enc1:)/);
  for (const leak of ['"equals":', '"above":', '"below":', '"state":']) assert.ok(!source.includes(leak), `source contains ${leak}`);
});
