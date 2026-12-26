import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRunner, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { collimatorFocus, drawStart, eyepieceFocus, parallaxSlide, reflectionGap, telescopeFocus } from '../../../tools/spectrometer/engine.js';
import { stubTool } from '../runner/stub-tool.js';

// The Activity "Spectrometer setup" through the runner core, with a stub Tool (Mode modules need a
// DOM). The stub's starts and focus words are the engine's, as in the Mode. CONTROLS lists every
// Control id the Focus and align Mode registers, so a Task naming an id it lacks throws here as it
// would in the page.
const ACTIVITY_FILE = new URL('../../../tools/spectrometer/activities/spectrometer-setup.json', import.meta.url);
const activity = existsSync(ACTIVITY_FILE) ? JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8')) : { parts: [{}] };
const part = activity.parts[0];

const SEEDS = [1, 7, 42, 1234, 2 ** 30];
const CONTROLS = ['step', 'eyepiece', 'telescope', 'collimator', 'eye', 'rock', 'card', 'rays', 'new-start', 'check'];
const mm = (label) => ({ label, unit: 'mm' });
const LABELS = {
  step: { label: 'Step' }, start: { label: 'Start' }, seed: { label: 'Seed' },
  eyepiece: mm('Eyepiece (L)'), telescope: mm('Ring (M)'), collimator: mm('Slit (A)'),
  eyepieceFocus: { label: 'Eyepiece focus' }, telescopeFocus: { label: 'Telescope focus' }, collimatorFocus: { label: 'Collimator focus' },
};
const IN_FOCUS = 'in focus', PARALLAX = 'sharp, but with parallax';

/** A stub of the Focus and align Mode at the first start of a seed. */
function focusTool(seed) {
  let start, now;
  const words = () => ({
    eyepieceFocus: eyepieceFocus(now.eyepiece - start.focus.eyepiece),
    telescopeFocus: telescopeFocus(now.telescope - start.focus.telescope),
    collimatorFocus: collimatorFocus(now.collimator - start.focus.collimator, now.telescope - start.focus.telescope),
  });
  const begin = (n) => { start = drawStart(seed, n); now = { step: 'eyepiece', seed, start: n, ...start.at }; };
  begin(1);
  const tool = stubTool({
    state: Object.fromEntries(Object.entries({ ...now, ...words() }).map(([k, value]) => [k, { value, ...LABELS[k] }])),
    controls: CONTROLS, displays: ['cutaway', 'close-up', 'view'],
  });
  const show = () => tool.setState({ ...now, ...words() });
  return {
    tool,
    newStart() { begin(now.start + 1); show(); },
    /** Moves the part of a step to `off` mm from its focus. */
    set(step, off = 0) { now.step = step; now[step] = start.focus[step] + off; show(); },
  };
}

// What a finished student does in each Task, in order, and answers.
const DONE = {
  eyepiece: { act: (t) => t.set('eyepiece'), answers: { pulled: 'relaxed' } },
  'telescope-rays': { act: (t) => t.set('telescope'), answers: { nearer: 'hairs' } },
  'telescope-again': { act: (t) => { t.newStart(); t.set('eyepiece'); t.set('telescope'); }, answers: {} },
  collimator: { act: (t) => t.set('collimator'), answers: { ring: 'reference' } },
};

const taskOf = (id) => part.tasks.find((t) => t.id === id);

// A fresh Run with every Task before `taskId` passed.
function at(taskId, seed = SEEDS[0]) {
  const focus = focusTool(seed);
  const runner = createRunner(activity, { tools: { [part.id]: focus.tool } });
  runner.start('Ada');
  const submit = (id, answers = DONE[id].answers) => runner.submit(part.id, id, answers);
  for (const task of part.tasks) {
    if (task.id === taskId) break;
    DONE[task.id].act(focus);
    assert.equal(submit(task.id).passed, true, `Task "${task.id}" should pass`);
  }
  return { ...focus, runner, submit: (answers) => submit(taskId, answers) };
}
const feedbackOf = (attempt) => attempt.results.filter((r) => r.pass === false).map((r) => r.feedback).join('; ');

test('the Activity is the Focus and align Mode, for PHY 4120, with the four Focus Tasks and no seed', () => {
  assert.deepEqual([activity.id, activity.title, activity.course, activity.tool], ['spectrometer-setup', 'Spectrometer setup', 'PHY 4120', 'spectrometer']);
  assert.equal(part.mode, 'focus');
  assert.deepEqual(part.tasks.map((t) => t.id), Object.keys(DONE));
  assert.deepEqual(part.setup, { step: 'eyepiece', squaringStep: false });
});

test('finished States pass every Task, for several seeds', () => {
  for (const seed of SEEDS) {
    const { runner, submit, set } = at('collimator', seed);
    assert.match(feedbackOf(submit()), /Collimator focus = blurred/, `seed ${seed}`);
    set('collimator');
    assert.equal(submit().passed, true, `seed ${seed}`);
    assert.equal(runner.complete, true);
  }
});

test('the eyepiece Task needs a sharp view with a relaxed eye', () => {
  const run = at('eyepiece');
  assert.equal(feedbackOf(run.submit()), 'Eyepiece focus = blurred; need in focus');
  run.set('eyepiece', -1.5);
  assert.equal(feedbackOf(run.submit()), 'Eyepiece focus = sharp, but the eye is straining; need in focus');
  run.set('eyepiece');
  assert.equal(run.submit().passed, true);
});

test('a telescope that is sharp but shows parallax fails, in words', () => {
  for (const taskId of ['telescope-rays', 'telescope-again']) {
    for (const off of [0.15, -0.15]) {
      const run = at(taskId);
      DONE[taskId].act(run);
      run.set('telescope', off);
      const attempt = run.submit();
      assert.equal(attempt.passed, false);
      assert.equal(feedbackOf(attempt), `Telescope focus = ${PARALLAX}; need ${IN_FOCUS}`);
    }
  }
});

test('the second telescope Task fails without a second start, and with the eyepiece not set again', () => {
  const run = at('telescope-again'); // the first start, all in focus
  assert.equal(feedbackOf(run.submit()), 'Start = 1; need a second start (press New start)');
  run.newStart();
  assert.equal(feedbackOf(run.submit()), 'Eyepiece focus = blurred; need in focus; Telescope focus = blurred; need in focus');
  run.set('telescope');
  assert.equal(feedbackOf(run.submit()), 'Eyepiece focus = blurred; need in focus');
  run.set('eyepiece');
  assert.equal(run.submit().passed, true);
});

test('the collimator Task fails when the telescope is off, though the slit looks right through it', () => {
  const run = at('collimator');
  run.set('telescope', 0.3);
  let off = -2; // the slit's place that hides the telescope's error
  do { off += 0.01; run.set('collimator', off); } while (run.tool.state.snapshot().collimatorFocus !== IN_FOCUS);
  const attempt = run.submit();
  assert.equal(attempt.passed, false);
  assert.match(feedbackOf(attempt), /^Telescope focus = (blurred|sharp, but with parallax); need in focus$/);
});

test('each wrong choice fails and brings the Hint', () => {
  for (const [taskId, qid] of [['eyepiece', 'pulled'], ['telescope-rays', 'nearer'], ['collimator', 'ring']]) {
    const q = taskOf(taskId).questions.find((x) => x.id === qid);
    assert.ok(isEncodedKey(q.correct));
    assert.ok(q.choices.length >= 3);
    for (const { id } of q.choices) {
      const run = at(taskId);
      DONE[taskId].act(run);
      const attempt = run.submit({ [qid]: id });
      assert.equal(attempt.passed, id === DONE[taskId].answers[qid], `${taskId}: ${id}`);
      if (!attempt.passed) assert.ok(attempt.hint, `${taskId}: ${id}`); // the runner itself says only "Not quite"
    }
  }
});

test('"which is nearer" follows the optics: an image that moves with the eye is farther than the cross hairs', () => {
  const farther = 1; // mm: + is away from the eye (telescope.js)
  assert.ok(parallaxSlide(1, farther) > 0 && parallaxSlide(1, -farther) < 0);
  assert.ok(reflectionGap(0.3) > 0);
  const q = taskOf('telescope-rays').questions[0];
  assert.match(q.prompt, /same way as your eye/);
  assert.equal(q.choices.find((c) => c.id === DONE['telescope-rays'].answers.nearer).text, 'The cross hairs.');
});

test('the rays show in the first telescope Task and are hidden from the second on; Check is hidden throughout', () => {
  const rays = { eyepiece: true, 'telescope-rays': true, 'telescope-again': false, collimator: false };
  for (const [taskId, shown] of Object.entries(rays)) {
    const { controls } = at(taskId).tool;
    assert.equal(controls.get('rays').isVisible, shown, taskId);
    assert.equal(controls.get('check').isVisible, false, taskId);
  }
});

test('locks never trap a student: the step is locked only where the Setup put it, and New start opens only when asked for', () => {
  const locked = {
    eyepiece: ['step', 'collimator', 'new-start'], 'telescope-rays': ['collimator', 'new-start'],
    'telescope-again': ['collimator'], collimator: ['new-start'],
  };
  for (const [taskId, ids] of Object.entries(locked)) {
    const { controls } = at(taskId).tool;
    assert.deepEqual(CONTROLS.filter((id) => controls.get(id).isLocked), ids, taskId);
  }
});

test('no feedback or Hint prints a number, except which start this is', () => {
  for (const seed of SEEDS) {
    for (const taskId of Object.keys(DONE)) {
      const run = at(taskId, seed);
      for (const step of ['eyepiece', 'telescope', 'collimator']) {
        for (let off = -1.8; off <= 1.8; off += 0.3) {
          run.set(step, off);
          const attempt = run.submit({});
          assert.doesNotMatch(feedbackOf(attempt).replace('Start = 1;', ''), /\d/, taskId);
        }
        run.set(step, 1.8); // so that no Task passes on the way
      }
      assert.doesNotMatch(taskOf(taskId).hint.text.replace(/step \d/g, ''), /\d/, taskId);
    }
  }
});

test('saving and restoring a Run keeps its seed and the Tasks passed', () => {
  const run = at('telescope-again', 42);
  run.newStart();
  const saved = JSON.parse(JSON.stringify(run.runner.save()));
  const fresh = focusTool(7);
  const runner = createRunner(activity, { tools: { [part.id]: fresh.tool } });
  assert.equal(runner.restore(saved), true);
  const { seed, start } = fresh.tool.state.snapshot();
  assert.deepEqual({ seed, start }, { seed: 42, start: 2 });
  assert.deepEqual(runner.parts()[0].tasks.map((t) => t.status), ['passed', 'passed', 'open', 'locked']);
  assert.equal(fresh.tool.controls.get('rays').isVisible, false);
  assert.equal(fresh.tool.controls.get('new-start').isLocked, false);
});

test('the Conditions are encoded in the file', () => {
  for (const task of part.tasks) assert.ok(isEncodedKey(task.condition), task.id);
});
