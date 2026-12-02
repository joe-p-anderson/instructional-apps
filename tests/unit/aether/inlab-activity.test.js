import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { workOut } from '../../../framework/v1/expression.js';
import { FIZEAU, MM, model } from '../../../tools/aether/engine.js';
import { LAYERS } from '../../../tools/aether/layers.js';
import { PREDICTIONS } from '../../../tools/aether/predictions.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/aether/activities/aether-experiments.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));

// The Activity "Aether experiments" through the runner core, with a stub Tool per Part (Mode
// modules need a DOM). Each list is every Control id that Mode registers, so a Task naming an id
// the Mode lacks throws here as it would in the page.
const CONTROLS = {
  medium: ['shown', 'v', 'reverse', 'n', 'wind', 'windAngle'],
  fizeau: ['v', 'reverse', 'drum', 'record', 'copy-csv', ...LAYERS.fizeau, ...PREDICTIONS.fizeau],
  mm: ['rotate', 'drum', 'record', 'copy-csv', ...LAYERS.mm, ...PREDICTIONS.mm],
};
const READING = { fizeau: ['reverse', 'drum', 'record', 'copy-csv'], mm: ['rotate', 'drum', 'record', 'copy-csv'] };
const DISPLAYS = { medium: ['stationary', 'total', 'fresnel', 'lorentz'], fizeau: ['apparatus', 'eyepiece', 'plot'], mm: ['slab', 'eyepiece', 'plot'] };

const partOf = (id) => activity.parts.find((p) => p.id === id);
const fizeau = partOf('fizeau');
const mm = partOf('mm');

// Each Mode's State at its Part's Setup, in State units (as the Modes publish it), with the
// student's prediction entries empty and no readings.
function stateOf(part) {
  const s = part.setup;
  if (part.mode === 'medium') return { mode: 'medium', v: s.v, n: s.n, shown: 'stationary,total,fresnel,lorentz', wind: false, windAngle: 0 };
  const none = Object.fromEntries(PREDICTIONS[part.mode].map((name) => [name, null]));
  if (part.mode === 'fizeau') {
    return { mode: 'fizeau', v: s.v, flow: s.flow, n: s.n, L: s.L, lambda: s.lambda, reading: s.reading, sigma: s.sigma, readings: 0, ...none };
  }
  return { mode: 'mm', L: s.L, v: s.v, lambda: s.lambda, sigma: s.sigma, mark: s.mark, theta: 0, reading: s.reading, readings: 0, ...none };
}

function start() {
  const tools = {};
  for (const part of activity.parts) {
    const state = Object.fromEntries(Object.entries(stateOf(part)).map(([k, value]) => [k, { value }]));
    tools[part.id] = stubTool({ state, controls: CONTROLS[part.mode], displays: DISPLAYS[part.mode] });
  }
  const runner = createRunner(activity, { tools });
  runner.start('Ada');
  return { runner, tools };
}

const taskIds = (part) => part.tasks.map((t) => t.id);
const conditionOf = (part, taskId) => decodeKey(part.tasks.find((t) => t.id === taskId).condition);
const enter = (tool, values) => tool.setState({ ...tool.state.snapshot(), ...values });

// Worked predictions: f = 0, 1, 1 − 1/1.333² = 0.437 and 0.437; the normalized M–M shift 1, 0, 1, 0.
const RIGHT = {
  fizeau: { fStationary: 0, fTotal: 1, fFresnel: 0.437, fLorentz: 0.437 },
  mm: { mmStationary: 1, mmTotal: 0, mmFresnel: 1, mmLorentz: 0 },
};
const predictTask = (part) => part.tasks[0].id;

test('the Activity names the aether Tool, for PHY 2300, with Moving medium, Fizeau and Michelson–Morley Parts', () => {
  assert.equal(activity.id, 'aether-experiments');
  assert.equal(activity.title, 'Aether experiments');
  assert.equal(activity.course, 'PHY 2300');
  assert.equal(activity.tool, 'aether');
  assert.deepEqual(activity.parts.map((p) => [p.id, p.mode]), [['medium', 'medium'], ['fizeau', 'fizeau'], ['mm', 'mm']]);
  assert.doesNotThrow(() => start());
});

test('each Part fixes the historical setup values and a default noise σ', () => {
  assert.deepEqual(partOf('medium').setup, { v: 4, n: 1.333 });
  assert.deepEqual(fizeau.setup, { v: 0, flow: 1, n: 1.333, L: 1.487, lambda: 526, reading: 0, sigma: 0.05 });
  assert.deepEqual(mm.setup, { L: 11, v: 30, lambda: 550, sigma: 0.02, mark: 1, reading: 0 });
});

test('the Moving medium Part is one exploratory Task with ungraded observation Questions only', () => {
  const [task, ...rest] = partOf('medium').tasks;
  assert.equal(rest.length, 0);
  assert.equal(task.condition, undefined);
  assert.equal(task.points, 0);
  for (const q of task.questions ?? []) assert.equal(q.kind, 'text', q.id);
  const { runner } = start();
  assert.equal(runner.submit('medium', task.id, {}).passed, true);
});

test('the Moving medium Part ends with the aether wind follow-up, recorded only', () => {
  const [task] = partOf('medium').tasks;
  const last = task.questions.at(-1);
  assert.equal(last.id, 'wind');
  assert.equal(last.kind, 'text');
  assert.match(last.prompt, /aether wind/i);
  assert.match(last.prompt, /dial/i);
});

test('the Fizeau and M–M Parts run predict, measure, export', () => {
  assert.deepEqual(taskIds(fizeau), ['predict', 'measure', 'export']);
  assert.deepEqual(taskIds(mm), ['predict', 'measure', 'export']);
});

test('correct predictions pass and wrong ones fail, including Fresnel and Total drag swapped', () => {
  for (const [part, values, passed, why] of [
    [fizeau, RIGHT.fizeau, true, 'worked'],
    [fizeau, { fStationary: 0.01, fTotal: 0.99, fFresnel: 0.44, fLorentz: 0.43 }, true, 'within ±0.02'],
    [fizeau, { ...RIGHT.fizeau, fFresnel: 1, fTotal: 0.437 }, false, 'Fresnel and Total swapped'],
    [fizeau, { ...RIGHT.fizeau, fFresnel: 0.25 }, false, '1 − 1/n'],
    [fizeau, { ...RIGHT.fizeau, fLorentz: 1 }, false, 'Lorentz as full drag'],
    [fizeau, { ...RIGHT.fizeau, fStationary: null }, false, 'an empty box'],
    [mm, RIGHT.mm, true, 'worked'],
    [mm, { ...RIGHT.mm, mmStationary: 0, mmTotal: 1 }, false, 'Stationary and Total swapped'],
    [mm, { ...RIGHT.mm, mmLorentz: 1 }, false, 'Lorentz not null'],
    [mm, { ...RIGHT.mm, mmFresnel: 0 }, false, 'Fresnel as null'],
  ]) {
    const { runner, tools } = start();
    enter(tools[part.id], values);
    assert.equal(runner.submit(part.id, predictTask(part), {}).passed, passed, `${part.id}: ${why}`);
  }
});

test('a missed prediction\'s feedback does not give the key away, and a Hint follows failed Attempts', () => {
  const { runner, tools } = start();
  enter(tools.fizeau, { ...RIGHT.fizeau, fFresnel: 0.3 });
  const attempt = runner.submit('fizeau', 'predict', {});
  const feedback = attempt.results.filter((r) => !r.pass).map((r) => r.feedback).join(' ');
  assert.match(feedback, /Fresnel/);
  for (const leak of ['0.437', '0.44', '0.43']) assert.equal(feedback.includes(leak), false, feedback);
  for (const part of [fizeau, mm]) {
    const task = part.tasks[0];
    assert.ok(task.hint && task.hint.after >= 1 && task.hint.after <= 3, part.id);
  }
});

test('the prediction Task hides the Model layers and locks the reading Controls; the measurement Task shows and exposes them', () => {
  for (const part of [fizeau, mm]) {
    const { runner, tools } = start();
    const c = (id) => tools[part.id].controls.get(id);
    for (const id of LAYERS[part.mode]) assert.equal(c(id).isVisible, false, `${part.id} ${id}`);
    for (const id of READING[part.mode]) assert.equal(c(id).isLocked, true, `${part.id} ${id}`);
    for (const id of PREDICTIONS[part.mode]) assert.equal(c(id).isLocked, false, `${part.id} ${id}`);
    const predict = part.tasks[0];
    for (const id of READING[part.mode]) assert.equal((predict.show ?? []).includes(id), false, `${part.id} ${id}`);

    enter(tools[part.id], RIGHT[part.mode]);
    assert.equal(runner.submit(part.id, predict.id, {}).passed, true, part.id);
    for (const id of LAYERS[part.mode]) assert.equal(c(id).isVisible, true, `${part.id} ${id}`);
    for (const id of READING[part.mode]) {
      assert.equal(c(id).isLocked, false, `${part.id} ${id}`);
      assert.equal(c(id).isVisible, true, `${part.id} ${id}`);
    }
    // The predictions stay drawn but can't be changed once they have passed.
    for (const id of PREDICTIONS[part.mode]) assert.equal(c(id).isLocked, true, `${part.id} ${id}`);
  }
});

test('the measurement Task needs six Fizeau readings and one full M–M turn of 16 marks', () => {
  for (const [part, need] of [[fizeau, 6], [mm, 16]]) {
    const { runner, tools } = start();
    enter(tools[part.id], RIGHT[part.mode]);
    runner.submit(part.id, 'predict', {});
    enter(tools[part.id], { readings: need - 1 });
    assert.equal(runner.submit(part.id, 'measure', {}).passed, false, `${part.id} ${need - 1}`);
    enter(tools[part.id], { readings: need });
    assert.equal(runner.submit(part.id, 'measure', {}).passed, true, `${part.id} ${need}`);
    assert.equal(runner.submit(part.id, 'export', {}).passed, true, part.id);
  }
});

test('every prediction key agrees with the engine at the Part\'s Setup', () => {
  const keys = (part) => Object.fromEntries(conditionOf(part, 'predict').map((c) => [c.state, c]));
  const value = (c, state) => (typeof c.target === 'number' ? c.target : workOut(c.target.expr, state).value);
  const f = keys(fizeau);
  assert.deepEqual(Object.keys(f), [...PREDICTIONS.fizeau]);
  for (const [name, c] of Object.entries(f)) {
    const m = model(name.slice(1).toLowerCase());
    assert.ok(Math.abs(value(c, stateOf(fizeau)) - m.drag(fizeau.setup.n)) < 1e-12, name);
    assert.equal(c.tol, 0.02, name);
  }
  assert.equal(fizeau.setup.n, FIZEAU.n);
  assert.equal(fizeau.setup.L, FIZEAU.L);
  assert.equal(fizeau.setup.lambda, FIZEAU.lambda * 1e9);
  const k = keys(mm);
  assert.deepEqual(Object.keys(k), [...PREDICTIONS.mm]);
  for (const [name, c] of Object.entries(k)) {
    const m = model(name.slice(2).toLowerCase());
    assert.equal(value(c, stateOf(mm)), m.mm, name);
    assert.equal(c.tol, 0.02, name);
  }
  assert.deepEqual([mm.setup.L, mm.setup.v * 1e3, mm.setup.lambda * 1e-9], [MM.L, MM.v, MM.lambda]);
});

test('every Condition is encoded, and no prompt or Hint states a passing value', () => {
  for (const part of activity.parts) {
    for (const task of part.tasks) {
      if (task.condition !== undefined) assert.ok(isEncodedKey(task.condition), `${part.id} ${task.id}`);
      for (const text of [task.prompt, task.hint?.text ?? '']) {
        for (const leak of ['0.437', '0.44', '0.43']) {
          assert.equal(text.includes(leak), false, `${part.id} ${task.id} mentions ${leak}`);
        }
        assert.doesNotMatch(text, /=\s*[01](?![.\d])/, `${part.id} ${task.id} states a value of 0 or 1`);
      }
    }
  }
});

test('the Fizeau measurement prompt opens with measuring the fringe spacing (ungraded), then takes the shifts in mm', () => {
  const task = fizeau.tasks.find((t) => t.id === 'measure');
  assert.match(task.prompt, /^[^.]*measure the fringe spacing with the drum and note it/i);
  assert.ok(task.prompt.includes('mm'), 'the shift is read in mm');
  assert.equal(task.points, 0);
  const exportTask = fizeau.tasks.find((t) => t.id === 'export');
  assert.ok(exportTask.prompt.includes('spacing'), 'the export Task reminds them to convert with their spacing');
});
