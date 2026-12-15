import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { NICKEL, collectorCurrent } from '../../../tools/electron-diffraction/engine.js';
import { LAYERS, STANDALONE_ONLY } from '../../../tools/electron-diffraction/layers.js';
import { READING_INFO } from '../../../tools/electron-diffraction/readings.js';
import { conditionTypes } from '../../../tools/electron-diffraction/conditions.js';
import { stubTool } from '../runner/stub-tool.js';

// The Activity "Electron diffraction" through the runner core, with a stub Tool per Part (Mode
// modules need a DOM) and the Tool's own registered Condition types. Part 1 is Davisson–Germer:
// each λ Task is judged on the live State (V and the collector angle φ, which the student leaves
// on the lobe) and on the Log (a Collector reading recorded there). The lobe angles come from the
// engine: the φ of the largest noise-free current at the preset azimuth.

const ACTIVITY_FILE = new URL('../../../tools/electron-diffraction/activities/electron-diffraction.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));

// Every Control id the Davisson–Germer Mode registers, so a Task naming an id it lacks throws here.
const CONTROLS = {
  'davisson-germer': ['V', 'phi', 'sweepFrom', 'sweepTo', 'sweep', 'record', 'resetMax', 'copy-csv',
    ...LAYERS['davisson-germer'], ...STANDALONE_ONLY['davisson-germer']],
};

const dg = activity.parts.find((p) => p.id === 'davisson-germer');
const LAMBDA_TASKS = [['lambda-54', 54], ['lambda-44', 44], ['lambda-65', 65]];

/** The engine's lobe: the φ (0.5° steps, as the Control) of the largest current at V. */
function lobeAngle(V) {
  let best = { phi: NICKEL.phiMin, i: -Infinity };
  for (let phi = NICKEL.phiMin; phi <= NICKEL.phiMax; phi += 0.5) {
    const i = collectorCurrent(V, phi, NICKEL.presetAzimuth);
    if (i > best.i) best = { phi, i };
  }
  return best.phi;
}

function stateAt(V, phi) {
  return { mode: 'davisson-germer', V, phi, azimuth: 0, sweepFrom: 20, sweepTo: 90, current: collectorCurrent(V, phi, 0) };
}

function start() {
  const s = dg.setup;
  const state = Object.fromEntries(Object.entries(stateAt(s.V, s.phi)).map(([k, value]) => [k, { value }]));
  const tool = stubTool({ state, controls: CONTROLS[dg.mode], displays: ['apparatus'], log: READING_INFO });
  const runner = createRunner(activity, { tools: { [dg.id]: tool }, conditionTypes });
  runner.start('Ada');
  return { runner, tool };
}

let n = 0;
const record = (tool, V, phi, current = 3) => tool.addEntry({ n: ++n, V, phi, azimuth: 0, current });
const task = (id) => dg.tasks.find((t) => t.id === id);

/** The student's answers worked out by hand from what they see: D sin φ and h/√(2meV), in nm. */
function answers(id, V, phi) {
  const [fromAngle, fromVoltage] = task(id).questions.filter((q) => q.kind === 'numeric').map((q) => q.id);
  return { [fromAngle]: NICKEL.D * Math.sin((phi * Math.PI) / 180), [fromVoltage]: 1.2264 / Math.sqrt(V) };
}

/** Pass every Task before `id`, so it is unlocked. */
function reach(runner, tool, id) {
  for (const t of dg.tasks) {
    if (t.id === id) return;
    const V = LAMBDA_TASKS.find(([tid]) => tid === t.id)?.[1];
    if (V === undefined) { runner.submit(dg.id, t.id, Object.fromEntries((t.questions ?? []).map((q) => [q.id, 'It moves.']))); continue; }
    const phi = lobeAngle(V);
    tool.setState(stateAt(V, phi));
    record(tool, V, phi);
    assert.equal(runner.submit(dg.id, t.id, answers(t.id, V, phi)).passed, true, t.id);
  }
}

test('the Activity is for PHY 2300 on the electron-diffraction Tool, Part 1 on the Davisson–Germer Mode', () => {
  assert.equal(activity.id, 'electron-diffraction');
  assert.equal(activity.course, 'PHY 2300');
  assert.equal(activity.tool, 'electron-diffraction');
  assert.deepEqual([activity.parts[0].id, activity.parts[0].mode], ['davisson-germer', 'davisson-germer']);
  assert.equal(dg.setup.azimuth, NICKEL.presetAzimuth);
  assert.ok(dg.setup.V < 32, 'Part 1 opens below the lobe\'s threshold');
  assert.doesNotThrow(() => start());
});

test('Part 1 explores the lobe, then judges λ at 54 V, near 44 V and near 65 V', () => {
  assert.deepEqual(dg.tasks.map((t) => t.id), ['explore', ...LAMBDA_TASKS.map(([id]) => id)]);
  const explore = task('explore');
  assert.equal(explore.condition, undefined);
  assert.ok(explore.questions.some((q) => q.kind === 'text' && /angle/i.test(q.prompt)));
  const { runner } = start();
  assert.equal(runner.submit(dg.id, 'explore', { [explore.questions[0].id]: 'It moves inward.' }).passed, true);
});

test('the λ keys are State expressions on the live V and φ, in nm', () => {
  for (const [id] of LAMBDA_TASKS) {
    const keys = task(id).questions.filter((q) => q.kind === 'numeric').map((q) => decodeKey(q.answer));
    assert.deepEqual(keys, [{ expr: '0.215 * sin(rad(phi))' }, { expr: '1.226 / sqrt(V)' }], id);
  }
});

test('correct answers pass at all three voltages, with the collector on the engine\'s lobe and a reading recorded', () => {
  for (const [id, V] of LAMBDA_TASKS) {
    const { runner, tool } = start();
    reach(runner, tool, id);
    const phi = lobeAngle(V);
    tool.setState(stateAt(V, phi));
    record(tool, V, phi);
    const attempt = runner.submit(dg.id, id, answers(id, V, phi));
    assert.equal(attempt.passed, true, `${id} at φ = ${phi}: ${JSON.stringify(attempt.results.filter((r) => !r.pass))}`);
  }
});

test('"near" 44 V and 65 V allows a couple of volts either side; 54 V is exact', () => {
  for (const [id, V, passed] of [['lambda-44', 46, true], ['lambda-44', 48, false], ['lambda-65', 63, true], ['lambda-65', 61, false],
    ['lambda-54', 55, false]]) {
    const { runner, tool } = start();
    reach(runner, tool, id);
    const phi = lobeAngle(V);
    tool.setState(stateAt(V, phi));
    record(tool, V, phi);
    assert.equal(runner.submit(dg.id, id, answers(id, V, phi)).passed, passed, `${id} at ${V} V`);
  }
});

test('a collector off the lobe fails, and the feedback says so without giving the angle away', () => {
  const V = 54;
  const lobe = lobeAngle(V);
  for (const [phi, passed] of [[lobe + 2.5, true], [lobe - 2.5, true], [lobe + 5, false], [lobe - 5, false], [75, false]]) {
    const { runner, tool } = start();
    reach(runner, tool, 'lambda-54');
    tool.setState(stateAt(V, phi));
    record(tool, V, phi);
    const attempt = runner.submit(dg.id, 'lambda-54', answers('lambda-54', V, phi));
    assert.equal(attempt.passed, passed, `φ = ${phi}`);
    if (!passed) {
      const feedback = attempt.results.filter((r) => !r.pass).map((r) => r.feedback).join(' ');
      assert.match(feedback, /lobe/i);
      assert.equal(feedback.includes(String(lobe)), false, feedback);
      assert.equal(/need \d/.test(feedback), false, feedback);
    }
  }
});

test('no Collector reading, or one at another voltage or angle, fails with feedback naming the reading', () => {
  const V = 54;
  const phi = lobeAngle(V);
  for (const [why, readings] of [['none', []], ['another voltage', [[50, phi]]], ['another angle', [[V, phi - 4]]]]) {
    const { runner, tool } = start();
    reach(runner, tool, 'lambda-54');
    tool.setState(stateAt(V, phi));
    for (const [v, p] of readings) record(tool, v, p);
    const attempt = runner.submit(dg.id, 'lambda-54', answers('lambda-54', V, phi));
    assert.equal(attempt.passed, false, why);
    const feedback = attempt.results.filter((r) => !r.pass).map((r) => r.feedback).join(' ');
    assert.match(feedback, /Collector reading/, why);
    assert.match(feedback, /54 V/, why);
  }
});

test('the typed current is not judged', () => {
  const V = 54;
  const phi = lobeAngle(V);
  for (const current of [0, 1.5, 5]) {
    const { runner, tool } = start();
    reach(runner, tool, 'lambda-54');
    tool.setState(stateAt(V, phi));
    record(tool, V, phi, current);
    assert.equal(runner.submit(dg.id, 'lambda-54', answers('lambda-54', V, phi)).passed, true, `current ${current}`);
  }
});

test('the Standalone-only Controls (nickel azimuth, Sweep azimuth, the azimuth column) are hidden in every Task', () => {
  assert.deepEqual([...STANDALONE_ONLY['davisson-germer']].sort(), ['azimuth', 'azimuthColumn', 'azimuthSweep']);
  for (const t of dg.tasks) {
    for (const id of STANDALONE_ONLY['davisson-germer']) assert.ok((t.hide ?? []).includes(id), `${t.id} hides ${id}`);
  }
  const { runner, tool } = start();
  const hidden = () => STANDALONE_ONLY['davisson-germer'].every((id) => tool.controls.get(id).isVisible === false);
  assert.ok(hidden(), 'at the start');
  reach(runner, tool, 'end');
  assert.ok(hidden(), 'after every Task');
});

test('the layer waves are left in place (minimized by the Mode, not hidden), and the Setup does not open them', () => {
  assert.equal('wavesOpen' in dg.setup, false);
  for (const t of dg.tasks) assert.equal((t.hide ?? []).includes('layerWaves'), false, t.id);
});

test('every judged Condition and answer key is encoded; the history is in the prompts', () => {
  for (const t of dg.tasks) {
    if (t.condition !== undefined) assert.ok(isEncodedKey(t.condition), t.id);
    for (const q of t.questions ?? []) if (q.kind === 'numeric') assert.ok(isEncodedKey(q.answer), `${t.id} ${q.id}`);
  }
  const prompts = dg.tasks.map((t) => t.prompt).join(' ');
  assert.match(prompts, /1925/);
  assert.match(prompts, /G\.&#8239;P\. Thomson|G\. P\. Thomson/);
  assert.match(prompts, /J\.&#8239;J\. Thomson|J\. J\. Thomson/);
});
