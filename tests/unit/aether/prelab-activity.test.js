import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { workOut } from '../../../framework/v1/expression.js';
import { fringeSpacing, mirrorFringes, timeFringes } from '../../../tools/aether/engine.js';
import { stubTool } from '../runner/stub-tool.js';

const ACTIVITY_FILE = new URL('../../../tools/aether/activities/interferometry-prelab.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));

// The Activity "Interferometry pre-lab" through the runner core, with a stub Tool (Mode modules
// need a DOM). INTERFERENCE lists every Control id Interference Mode registers (without the
// Standalone-only white-light toggle), so a Task naming an id the Mode lacks throws here as it
// would in the page.
const INTERFERENCE = ['dd', 'lambda', 'shift', 'dt', 'drum'];
const [part] = activity.parts;

// Interference Mode's State at a mirror displacement dd (µm) and drum reading, from the Part's
// Setup; offset is the Mode's own sum, 2Δd/λ + shift + cΔt/λ, from the engine.
function stateAt({ dd = part.setup.dd, reading = part.setup.reading } = {}) {
  const { lambda, shift, dt } = part.setup;
  const offset = mirrorFringes(dd * 1e-6, lambda * 1e-9) + shift + timeFringes(dt * 1e-15, lambda * 1e-9);
  return { mode: 'interference', dd, lambda, shift, dt, reading, offset };
}

function start() {
  const state = Object.fromEntries(Object.entries(stateAt()).map(([k, value]) => [k, { value }]));
  const tool = stubTool({ state, controls: INTERFERENCE, displays: ['interferometer', 'eyepiece'] });
  const runner = createRunner(activity, { tools: { [part.id]: tool } });
  runner.start('Ada');
  return { runner, tool };
}

const taskOf = (id) => part.tasks.find((t) => t.id === id);
const questionOf = (taskId) => taskOf(taskId).questions[0];
const keyOf = (taskId) => decodeKey(questionOf(taskId).answer);

// Pass every Task before `stopAt` with its worked answer (λ 543.5 nm; the fractional shift
// 0.75 at the Setup; ΔN = (3.00e8 m/s)(2.50e-15 s)/(543.5e-9 m) = 1.379).
const PASS = { 'count-fringes': '543.5', 'fractional-shift': '0.75', 'time-difference': '1.379' };
function passUpTo(runner, stopAt) {
  for (const task of part.tasks) {
    if (task.id === stopAt) return;
    const attempt = runner.submit(part.id, task.id, { [task.questions[0].id]: PASS[task.id] });
    assert.equal(attempt.passed, true, `Task "${task.id}" should pass`);
  }
}

test('the Activity names the aether Tool, for PHY 2300, with one Part on Interference Mode', () => {
  assert.equal(activity.id, 'interferometry-prelab');
  assert.equal(activity.title, 'Interferometry pre-lab');
  assert.equal(activity.course, 'PHY 2300');
  assert.equal(activity.tool, 'aether');
  assert.equal(activity.parts.length, 1);
  assert.equal(part.mode, 'interference');
  assert.doesNotThrow(() => start());
});

test('the Setup fixes a green 543.5 nm laser, the mirror at home, a presented shift of 0.37 and Δt = 2.50 fs, without white light', () => {
  assert.deepEqual(part.setup, { dd: 0, lambda: 543.5, shift: 0.37, dt: 2.5, reading: 0 });
  assert.equal('whiteLight' in part.setup, false);
});

test('the Part runs fringe count → λ, a fractional shift on the drum, then Δt → ΔN, each one numeric Question', () => {
  assert.deepEqual(part.tasks.map((t) => t.id), ['count-fringes', 'fractional-shift', 'time-difference']);
  for (const task of part.tasks) {
    assert.deepEqual(task.questions.map((q) => q.kind), ['numeric'], task.id);
  }
});

test('λ and the presented shift stay hidden, Δt is shown locked, and the drum is open, throughout', () => {
  const { runner, tool } = start();
  const c = (id) => tool.controls.get(id);
  for (const task of part.tasks) {
    for (const id of ['lambda', 'shift']) assert.equal(c(id).isVisible, false, `${id} in ${task.id}`);
    assert.equal(c('dt').isVisible, true, task.id);
    assert.equal(c('dt').isLocked, true, task.id);
    assert.equal(c('drum').isLocked, false, task.id);
    runner.submit(part.id, task.id, { [task.questions[0].id]: PASS[task.id] });
  }
});

test('the counting prompt has the student drag the mirror itself, not a slider', () => {
  const { prompt, hint } = taskOf('count-fringes');
  assert.match(prompt, /drag the movable mirror/i);
  assert.doesNotMatch(`${prompt} ${hint.text}`, /slider|typing in its box/i);
});

test('the mirror moves in the counting Task and is locked for the reading and the Δt Task', () => {
  const { runner, tool } = start();
  assert.equal(tool.controls.get('dd').isLocked, false);
  passUpTo(runner, 'fractional-shift');
  assert.equal(tool.controls.get('dd').isLocked, true);
  assert.equal(runner.submit(part.id, 'fractional-shift', { shift: PASS['fractional-shift'] }).passed, true);
  assert.equal(tool.controls.get('dd').isLocked, true);
});

test('the fringe-count Task passes λ within 3% and fails a count off by one fringe in ten', () => {
  for (const [given, passed] of [
    ['543.5', true],
    ['540', true],
    ['555', true], // 2.1% high
    ['494', false], // 2Δd/11 for ten fringes
    ['604', false], // 2Δd/9
    ['632.8', false], // the red HeNe line, not this laser
    ['0.5435', false], // µm, not nm
  ]) {
    const { runner } = start();
    assert.equal(runner.submit(part.id, 'count-fringes', { lambda: given }).passed, passed, given);
  }
});

test('the fractional-shift Task passes position ÷ spacing for either neighbouring bright fringe within ±0.05', () => {
  for (const [given, passed] of [
    ['0.75', true],
    ['0.71', true],
    ['0.79', true],
    ['-0.25', true], // the bright fringe left of the fiducial
    ['1.75', true],
    ['0.37', false], // the presented shift alone, not what the eyepiece shows
    // The right fringe's position in mm, not divided by the spacing: 0.749 fringe × 0.3397 mm =
    // 0.254 mm, read on the drum as 0.25 (checked against the engine in the next test). It sits
    // near 0.251, the left fringe (−0.251) with its sign dropped, which fails too.
    ['0.254', false],
    ['0.25', false],
    ['0.68', false],
    ['0.82', false],
  ]) {
    const { runner } = start();
    passUpTo(runner, 'fractional-shift');
    assert.equal(runner.submit(part.id, 'fractional-shift', { shift: given }).passed, passed, given);
  }
});

test('the fractional-shift tolerance passes drum readings each 0.01 mm off, at the engine’s spacing', () => {
  // At 543.5 nm the spacing is 0.3397 mm and the bright fringe right of the fiducial sits at
  // 0.749 fringe, 0.2544 mm. The drum reads to 0.01 mm: read as 0.34 and 0.25, each 0.01 off.
  const spacing = fringeSpacing(part.setup.lambda * 1e-9);
  const offset = stateAt().offset;
  const position = (offset % 1) * spacing;
  assert.ok(Math.abs(spacing - 0.34) < 0.001 && Math.abs(position - 0.254) < 0.001, `${spacing}, ${position}`);
  for (const undivided of [position.toFixed(3), position.toFixed(2)]) { // the distractor above
    const { runner } = start();
    passUpTo(runner, 'fractional-shift');
    assert.equal(runner.submit(part.id, 'fractional-shift', { shift: undivided }).passed, false, `${undivided} mm undivided`);
  }
  for (const [s, p] of [[0.34, 0.25], [0.34, 0.24], [0.34, 0.26], [0.33, 0.25], [0.35, 0.25]]) {
    const { runner } = start();
    passUpTo(runner, 'fractional-shift');
    const given = (p / s).toFixed(3);
    assert.equal(runner.submit(part.id, 'fractional-shift', { shift: given }).passed, true, `${p} ÷ ${s}`);
  }
});

test('the fractional-shift prompt teaches the spacing, then the position, then position ÷ spacing', () => {
  const prompt = taskOf('fractional-shift').prompt;
  for (const words of ['fringe spacing', 'two neighbouring bright fringes', 'mm', '÷']) {
    assert.ok(prompt.includes(words), `prompt mentions ${words}`);
  }
  assert.ok(prompt.indexOf('spacing') < prompt.indexOf('÷'));
  assert.equal(questionOf('fractional-shift').prompt, 'Fringe shift (fringes)');
});

test('the fractional-shift key follows the mirror wherever the counting Task left it', () => {
  // Ten fringes and a little past: 2(2.75 µm)/(0.5435 µm) = 10.12, so the shift reads 0.87.
  const { runner, tool } = start();
  passUpTo(runner, 'fractional-shift');
  tool.setState(stateAt({ dd: 2.75 }));
  assert.equal(runner.submit(part.id, 'fractional-shift', { shift: '0.75' }).passed, false);
  assert.equal(runner.submit(part.id, 'fractional-shift', { shift: '0.87' }).passed, true);
});

test('the Δt Task passes ΔN within 4% (a λ measured 3% off still passes) and fails slips of the units', () => {
  for (const [given, passed] of [
    ['1.379', true],
    ['1.38', true],
    ['1.42', true], // from λ measured 3% low
    ['0.379', false], // the fraction only
    ['13.79', false],
    ['1.185', false], // red HeNe 632.8 nm
    ['1.6', false],
  ]) {
    const { runner } = start();
    passUpTo(runner, 'time-difference');
    assert.equal(runner.submit(part.id, 'time-difference', { dN: given }).passed, passed, given);
  }
});

test('the numeric keys agree with the engine at the Part\'s Setup', () => {
  const at = (taskId, state = stateAt()) => workOut(keyOf(taskId).expr, state).value;
  // λ: ten fringes past the fiducial at Δd = 5λ (2.7175 µm) give back λ = 2Δd/N.
  assert.ok(Math.abs(mirrorFringes(2.7175e-6, at('count-fringes') * 1e-9) - 10) < 1e-9);
  assert.ok(Math.abs(at('count-fringes') - 543.5) < 1e-9);
  // The shift the eyepiece shows: 0.37 + 1.379 = 1.749, read as 0.75 (modulus 1).
  assert.ok(Math.abs(at('fractional-shift') - 1.749) < 0.001);
  assert.equal(questionOf('fractional-shift').modulus, 1);
  // ΔN = cΔt/λ.
  assert.ok(Math.abs(at('time-difference') - timeFringes(2.5e-15, 543.5e-9)) < 1e-9);
  assert.ok(Math.abs(at('time-difference') - 1.379) < 0.001);
});

test('every key is an encoded State expression, and no hint states a passing value', () => {
  for (const task of part.tasks) {
    const q = task.questions[0];
    assert.ok(isEncodedKey(q.answer), task.id);
    assert.equal(typeof keyOf(task.id).expr, 'string', task.id);
    assert.ok(task.hint && task.hint.after >= 1, task.id);
    for (const leak of ['543', '0.75', '0.749', '1.37', '1.38', '−0.25', '-0.25']) {
      assert.equal(task.hint.text.includes(leak), false, `${task.id} hint mentions ${leak}`);
      assert.equal(task.prompt.includes(leak), false, `${task.id} prompt mentions ${leak}`);
    }
  }
});
