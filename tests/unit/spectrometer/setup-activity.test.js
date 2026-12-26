import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRunner, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { collimatorFocus, correctAt, drawStart, eyepieceFocus, isSquare, parallaxSlide, reflectionGap, reflectionPlace, telescopeFocus, tiltsState } from '../../../tools/spectrometer/engine.js';
import { stubTool } from '../runner/stub-tool.js';

// The Activity "Spectrometer setup" through the runner core, with a stub Tool (Mode modules need a
// DOM). The stub's starts and focus words are the engine's, as in the Mode. CONTROLS lists every
// Control id the Focus and align Mode registers, so a Task naming an id it lacks throws here as it
// would in the page.
const ACTIVITY_FILE = new URL('../../../tools/spectrometer/activities/spectrometer-setup.json', import.meta.url);
const activity = existsSync(ACTIVITY_FILE) ? JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8')) : { parts: [{}] };
const [part, squaringPart] = activity.parts;

const SEEDS = [1, 7, 42, 1234, 2 ** 30];
const CONTROLS = ['step', 'eyepiece', 'telescope', 'collimator', 'eye', 'rock', 'card', 'rays', 'new-start', 'check',
  'face', 'telescopeScrew', 'tableScrew', 'tilts'];
const mm = (label) => ({ label, unit: 'mm' });
const LABELS = {
  step: { label: 'Step' }, start: { label: 'Start' }, seed: { label: 'Seed' },
  eyepiece: mm('Eyepiece (L)'), telescope: mm('Ring (M)'), collimator: mm('Slit (A)'),
  eyepieceFocus: { label: 'Eyepiece focus' }, telescopeFocus: { label: 'Telescope focus' }, collimatorFocus: { label: 'Collimator focus' },
  face: { label: 'Face toward the telescope' }, reflection: { label: 'Reflection' }, square: { label: 'Square' },
  telescopeTilt: { label: 'Telescope tilt', unit: '′' }, tableTilt1: { label: 'Tilt of face 1', unit: '′' },
  tableTilt2: { label: 'Tilt of face 2', unit: '′' }, tableTilt3: { label: 'Tilt of face 3', unit: '′' },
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

/** A stub of the same Mode in its squaring step, in focus, at the first start of a seed. */
function squaringTool(seed) {
  let { tilts } = drawStart(seed, 1), face = 1;
  const state = () => ({ step: 'squaring', seed, start: 1, telescopeFocus: IN_FOCUS, face, ...tiltsState(tilts),
    reflection: reflectionPlace(tilts, face), square: isSquare(tilts) });
  const tool = stubTool({
    state: Object.fromEntries(Object.entries(state()).map(([k, value]) => [k, { value, ...LABELS[k] }])),
    controls: CONTROLS, displays: ['squaring', 'view'],
  });
  const show = () => tool.setState(state());
  return {
    tool,
    turnTo(n) { face = n; show(); },
    /** Brings the Reflection onto the Cross hairs at the face in front, `share` of it with the telescope screw. */
    match(share) { tilts = correctAt(tilts, face, share); show(); },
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
  const runner = createRunner(activity, { tools: { [part.id]: focus.tool, [squaringPart.id]: squaringTool(seed).tool } });
  runner.start('Ada');
  const submit = (id, answers = DONE[id].answers) => runner.submit(part.id, id, answers);
  for (const task of part.tasks) {
    if (task.id === taskId) break;
    DONE[task.id].act(focus);
    assert.equal(submit(task.id).passed, true, `Task "${task.id}" should pass`);
  }
  return { ...focus, runner, submit: (answers) => submit(taskId, answers) };
}
// The same for the Squaring Part.
const SQUARED = {
  'one-face': { act: (t) => { t.match(0); t.turnTo(2); }, answers: { predict: 'On the cross hairs again.' } },
  square: {
    act: (t) => { for (const face of [1, 2, 3, 1, 2, 3, 1, 2, 3]) { t.turnTo(face); t.match(0.5); } },
    answers: { proof: 'cancel' },
  },
};
function squaringAt(taskId, seed = SEEDS[0]) {
  const squaring = squaringTool(seed);
  const runner = createRunner(activity, { tools: { [part.id]: focusTool(seed).tool, [squaringPart.id]: squaring.tool } });
  runner.start('Ada');
  const submit = (id, answers = SQUARED[id].answers) => runner.submit(squaringPart.id, id, answers);
  if (taskId === 'square') {
    SQUARED['one-face'].act(squaring);
    assert.equal(submit('one-face').passed, true, `seed ${seed}`);
  }
  return { ...squaring, runner, submit: (answers) => submit(taskId, answers) };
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
    assert.ok(runner.parts()[0].tasks.every((t) => t.status === 'passed'), `seed ${seed}`);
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

test('no Task passes with blurred cross hairs, and going back to the eyepiece’s step puts that right', () => {
  for (const taskId of ['telescope-rays', 'collimator']) {
    const run = at(taskId);
    DONE[taskId].act(run);
    for (const [off, word] of [[2, 'blurred'], [-1.5, 'sharp, but the eye is straining']]) {
      run.set('eyepiece', off);
      const attempt = run.submit();
      assert.equal(attempt.passed, false);
      assert.equal(feedbackOf(attempt), `Eyepiece focus = ${word}; need in focus`);
    }
    for (const id of ['step', 'eyepiece', 'telescope']) assert.equal(run.tool.controls.get(id).isLocked, false, `${taskId}: ${id}`);
    assert.match(taskOf(taskId).hint.text, /step 1/);
    run.set('eyepiece');
    assert.equal(run.submit().passed, true);
  }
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
  const runner = createRunner(activity, { tools: { [part.id]: fresh.tool, [squaringPart.id]: squaringTool(7).tool } });
  assert.equal(runner.restore(saved), true);
  const { seed, start } = fresh.tool.state.snapshot();
  assert.deepEqual({ seed, start }, { seed: 42, start: 2 });
  assert.deepEqual(runner.parts()[0].tasks.map((t) => t.status), ['passed', 'passed', 'open', 'locked']);
  assert.equal(fresh.tool.controls.get('rays').isVisible, false);
  assert.equal(fresh.tool.controls.get('new-start').isLocked, false);
});

test('the Conditions are encoded in the file', () => {
  for (const task of [...part.tasks, ...squaringPart.tasks]) assert.ok(isEncodedKey(task.condition), task.id);
});

// ── Part 2: Squaring ──

test('the Squaring Part comes after Focus, with its two Tasks, already in focus and with no seed', () => {
  assert.deepEqual(activity.parts.map((p) => p.id), ['focus', 'squaring']);
  assert.equal(squaringPart.mode, 'focus');
  assert.deepEqual(squaringPart.setup, { step: 'squaring', focused: true });
  assert.deepEqual(squaringPart.tasks.map((t) => t.id), Object.keys(SQUARED));
});

test('finished States pass both squaring Tasks, for several seeds, whichever screw matched face 1', () => {
  for (const seed of SEEDS) {
    for (const share of [0, 0.5, 1]) {
      const run = squaringAt('one-face', seed);
      run.match(share);
      run.turnTo(2);
      assert.equal(run.submit().passed, true, `seed ${seed}`);
    }
    const run = squaringAt('square', seed);
    SQUARED.square.act(run);
    assert.equal(run.submit().passed, true, `seed ${seed}`);
  }
});

test('the first squaring Task needs face 1 matched, the turn to face 2, and nothing adjusted there', () => {
  const run = squaringAt('one-face');
  assert.match(feedbackOf(run.submit()), /need face 2/);
  run.turnTo(2);
  const unmatched = feedbackOf(run.submit());
  assert.equal(unmatched, 'Face toward the telescope = 2; need face 1 matched first, and no screw turned after that');
  run.turnTo(1);
  run.match(1);
  assert.equal(feedbackOf(run.submit()), 'Face toward the telescope = 1; need face 2');
  run.turnTo(2);
  run.match(0.5);
  assert.equal(feedbackOf(run.submit()), unmatched);
  run.turnTo(1);
  run.match(0);
  run.turnTo(2);
  assert.equal(run.submit().passed, true);
});

test('the prediction is recorded and never judged', () => {
  const run = squaringAt('one-face');
  SQUARED['one-face'].act(run);
  const attempt = run.submit({ predict: 'It will be on the cross hairs.' });
  assert.equal(attempt.passed, true);
  assert.equal(attempt.answers.predict, 'It will be on the cross hairs.');
});

test('one matched face with a tilted telescope isn’t square, and the feedback says what is needed', () => {
  for (const seed of SEEDS) {
    const run = squaringAt('square', seed);
    for (const face of [3, 1, 2]) {
      run.turnTo(face);
      run.match(0); // at the table only: the telescope stays tilted
      assert.equal(run.tool.state.snapshot().reflection, 'on the cross hairs');
      const attempt = run.submit();
      assert.equal(attempt.passed, false);
      assert.equal(feedbackOf(attempt), 'Square = false; need the reflection on the cross hairs at all three faces');
    }
  }
});

test('only the choice that the two tilts can cancel answers why one face proves nothing', () => {
  const q = squaringPart.tasks[1].questions[0];
  assert.ok(isEncodedKey(q.correct));
  assert.ok(q.choices.length >= 3);
  for (const { id } of q.choices) {
    const run = squaringAt('square');
    SQUARED.square.act(run);
    assert.equal(run.submit({ proof: id }).passed, id === 'cancel', id);
  }
});

test('Check and New start wait for the squaring Task; the step stays locked, and the tilts’ toggle is there throughout', () => {
  const exposure = (taskId) => {
    const { controls } = squaringAt(taskId).tool;
    return { hidden: CONTROLS.filter((id) => !controls.get(id).isVisible), locked: CONTROLS.filter((id) => controls.get(id).isLocked) };
  };
  assert.deepEqual(exposure('one-face'), { hidden: ['check'], locked: ['step', 'new-start'] });
  assert.deepEqual(exposure('square'), { hidden: [], locked: ['step'] });
});

test('nothing in the squaring Tasks prints a tilt, or gives away the sharing of a correction too soon', () => {
  const numbers = (text) => text.replace(/Face toward the telescope = \d|face \d/gi, '');
  for (const seed of SEEDS) {
    for (const taskId of Object.keys(SQUARED)) {
      const run = squaringAt(taskId, seed);
      for (const face of [1, 3, 2, 1, 3]) {
        run.turnTo(face);
        const attempt = run.submit({});
        if (attempt.passed) break; // a match by chance
        assert.doesNotMatch(numbers(feedbackOf(attempt)), /\d/, taskId);
        run.match(face / 4);
      }
    }
  }
  const [first, second] = squaringPart.tasks;
  assert.doesNotMatch(JSON.stringify([first.prompt, first.questions, first.hint, second.prompt, second.questions]), /half|share|split/i);
  assert.ok(second.hint.after >= 2);
  for (const { hint } of [first, second]) assert.doesNotMatch(numbers(hint.text), /half|\d/);
});

test('a Run saved before the Squaring Part keeps its Focus Part, and starts Squaring afresh', () => {
  const old = at('collimator', 42);
  old.set('collimator');
  old.submit();
  const saved = JSON.parse(JSON.stringify(old.runner.save()));
  delete saved.parts[squaringPart.id];
  saved.completionShown = true; // the old Activity was complete
  const focus = focusTool(7), squaring = squaringTool(7);
  const runner = createRunner(activity, { tools: { [part.id]: focus.tool, [squaringPart.id]: squaring.tool } });
  assert.equal(runner.restore(saved), true);
  assert.deepEqual(runner.save().parts[part.id], saved.parts[part.id]);
  assert.deepEqual(runner.parts().map((p) => p.tasks.map((t) => t.status)), [['passed', 'passed', 'passed', 'passed'], ['open', 'locked']]);
  assert.equal(runner.complete, false);
  assert.equal(squaring.tool.controls.get('check').isVisible, false);
  SQUARED['one-face'].act(squaring);
  assert.equal(runner.submit(squaringPart.id, 'one-face', {}).passed, true);
  SQUARED.square.act(squaring);
  assert.equal(runner.submit(squaringPart.id, 'square', SQUARED.square.answers).passed, true);
  assert.equal(runner.complete, true);
});
