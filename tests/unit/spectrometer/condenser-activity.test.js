import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { collimatorLens, condenserBench, lensWidth, lensWidthBench, slitImage } from '../../../tools/spectrometer/engine.js';
import { stubTool } from '../runner/stub-tool.js';

// The Activity "Condenser" through the runner core, with a stub Tool (Mode modules need a DOM).
// The stub's words (collimatorLens, image, lensWidth) are the engine's for its positions, as in
// the Mode. CONTROLS lists every Control id the Condenser Mode registers, so a Task naming an id
// it lacks throws here as it would in the page.
const ACTIVITY_FILE = new URL('../../../tools/spectrometer/activities/condenser.json', import.meta.url);
const activity = JSON.parse(readFileSync(ACTIVITY_FILE, 'utf8'));
const part = activity.parts[0];

const PARTS = ['tube', 'flame', 'lens', 'lensDiameter', 'lensPosition'];
const CONTROLS = ['step', ...PARTS, 'collimatorWedge', 'sentWedge', 'rays', 'check'];
const BENCHES = {
  tube: ({ tube }) => ({ source: 'tube', distance: tube }),
  flame: ({ flame }) => ({ source: 'flame', distance: flame }),
  condenser: ({ lens }) => condenserBench(lens),
  lensWidth: ({ lensDiameter, lensPosition }) => lensWidthBench(lensDiameter, lensPosition),
};
const mm = (label) => ({ label, unit: 'mm' });
const LABELS = {
  step: { label: 'Step' }, tube: mm('Tube to slit'), flame: mm('Flame to slit'), lens: mm('Lens to slit'),
  lensDiameter: mm('Lens diameter'), lensPosition: mm('Lens to slit'), lensWidth: { label: 'Lens width' },
  collimatorLens: { label: 'Collimator lens' }, image: { label: 'Image on the slit' },
};
const withWords = (at) => {
  const bench = BENCHES[at.step](at);
  return { ...at, lensWidth: lensWidth(at.lensDiameter, at.lensPosition), collimatorLens: collimatorLens(bench), image: slitImage(bench) };
};

// What a finished student submits at each Task, in order.
const DONE = {
  tube: { state: { step: 'tube', tube: 10 }, answers: { back: 'narrows' } },
  flame: { state: { step: 'flame', flame: 150 }, answers: { why: 'too-narrow' } },
  condenser: { state: { step: 'condenser', lens: 150 } },
  'narrowest-near': { state: { step: 'lensWidth', lensPosition: 160, lensDiameter: 23 } },
  'narrowest-far': { state: { step: 'lensWidth', lensPosition: 240, lensDiameter: 34 }, answers: { ratio: 'same' } },
  explain: { answers: { will: 'No: 25/300 is less than 25/180.', lens: 'bigger' } },
};

const taskOf = (id) => part.tasks.find((t) => t.id === id);
const choiceOf = (id) => (taskOf(id).questions ?? []).find((q) => q.kind === 'choice');

// A fresh Run with every Task before `taskId` passed; move(state) and submit(answers) act on it.
function at(taskId) {
  const now = { ...part.setup };
  const tool = stubTool({
    state: Object.fromEntries(Object.entries(withWords(now)).map(([k, value]) => [k, { value, ...LABELS[k] }])),
    controls: CONTROLS, displays: ['rail', 'jaws', 'through-slit'],
  });
  const runner = createRunner(activity, { tools: { [part.id]: tool } });
  runner.start('Ada');
  const move = (state = {}) => tool.setState(withWords(Object.assign(now, state)));
  for (const task of part.tasks) {
    if (task.id === taskId) break;
    move(DONE[task.id].state);
    assert.equal(runner.submit(part.id, task.id, DONE[task.id].answers).passed, true, `Task "${task.id}" should pass`);
  }
  return { runner, tool, move, submit: (answers = DONE[taskId].answers) => runner.submit(part.id, taskId, answers) };
}

// One Submit at a Task with the finished answers, from the finished State changed by `state`.
function submitWith(taskId, state, answers) {
  const run = at(taskId);
  run.move({ ...DONE[taskId].state, ...state });
  return run.submit(answers);
}
const feedbackOf = (attempt) => attempt.results.filter((r) => r.pass === false).map((r) => r.feedback).join('; ');

function checkChoice(taskId, right) {
  const q = choiceOf(taskId);
  assert.ok(isEncodedKey(q.correct));
  assert.ok(q.choices.length >= 3);
  for (const { id } of q.choices) {
    const attempt = submitWith(taskId, {}, { ...DONE[taskId].answers, [q.id]: id });
    assert.equal(attempt.passed, id === right, id);
    // The runner says only "Not quite", so the Hint must follow the first wrong choice.
    if (id !== right) assert.ok(attempt.hint, `${taskId}: a wrong choice brings the Hint`);
  }
}

test('the Activity is the Condenser Mode of the Spectrometer, for PHY 4120, opening on the tube 50 mm back', () => {
  assert.deepEqual([activity.id, activity.title, activity.course, activity.tool], ['condenser', 'Condenser', 'PHY 4120', 'spectrometer']);
  assert.equal(activity.parts.length, 1);
  assert.equal(part.mode, 'condenser');
  assert.deepEqual([part.setup.step, part.setup.tube], ['tube', 50]);
});

test('the tube Task passes only with the collimator lens filled and the lit part narrowing as the tube moves back', () => {
  assert.equal(submitWith('tube', {}).passed, true);
  const far = submitWith('tube', { tube: 50 });
  assert.equal(far.passed, false);
  assert.equal(feedbackOf(far), 'Collimator lens = not filled; need filled');
  checkChoice('tube', 'narrows');
});

test('the flame Task passes only with the flame as close as it may come, and the flame too narrow for its distance', () => {
  assert.equal(submitWith('flame', {}).passed, true);
  const far = submitWith('flame', { flame: 300 });
  assert.equal(far.passed, false);
  assert.equal(feedbackOf(far), 'Flame to slit = 300 mm; need the closest it is allowed');
  checkChoice('flame', 'too-narrow');
});

test('the condenser Task needs a sharp image that covers the slit, not only a filled collimator lens', () => {
  for (const lens of [147, 150, 152]) assert.equal(submitWith('condenser', { lens }).passed, true, `lens at ${lens} mm`);
  const blurred = submitWith('condenser', { lens: 110 }); // it fills the collimator lens
  assert.equal(blurred.passed, false);
  assert.equal(feedbackOf(blurred), 'Image on the slit = blurred; need sharp and covers the slit');
  const short = submitWith('condenser', { lens: 75 });
  assert.equal(short.passed, false);
  assert.match(feedbackOf(short), /sharp, but too short/);
});

test('the Lens width Tasks need the narrowest lens at one distance, then at the other', () => {
  for (const [taskId, mine, other, diameters] of [['narrowest-near', 160, 240, [23, 24]], ['narrowest-far', 240, 160, [34]]]) {
    for (const lensDiameter of diameters) assert.equal(submitWith(taskId, { lensDiameter }).passed, true, `${lensDiameter} mm at ${mine} mm`);
    const narrow = submitWith(taskId, { lensDiameter: diameters[0] - 1 });
    assert.equal(narrow.passed, false);
    assert.equal(feedbackOf(narrow), 'Lens width = too narrow; need just wide enough');
    const wide = submitWith(taskId, { lensDiameter: diameters.at(-1) + 1 });
    assert.equal(wide.passed, false);
    assert.equal(feedbackOf(wide), 'Lens width = wider than needed; need just wide enough');
    // The narrowest lens at the other Task's distance.
    const elsewhere = submitWith(taskId, { lensPosition: other, lensDiameter: other === 160 ? 23 : 34 });
    assert.equal(elsewhere.passed, false);
    assert.equal(feedbackOf(elsewhere), `Lens to slit = ${other} mm; need ${mine} ± 2 mm`);
  }
  checkChoice('narrowest-far', 'same');
});

test('the last Task asks about a 25 mm lens at 300 mm in free text, with the lens locked; nothing before it mentions that distance', () => {
  const last = part.tasks.at(-1);
  assert.equal(last.id, 'explain');
  const q = last.questions.find((x) => x.kind === 'text');
  assert.match(q.prompt, /25 mm wide.*300 mm/);
  const { tool, submit } = at('explain');
  for (const id of ['step', ...PARTS]) assert.equal(tool.controls.get(id).isLocked, true, id);
  assert.equal(submit().results.find((r) => r.id === q.id).graded, false);
  for (const task of part.tasks.slice(0, -1)) {
    assert.doesNotMatch(JSON.stringify([task.title, task.prompt, task.questions, task.hint]), /300/, task.id);
  }
});

test('"makes the flame brighter" is a wrong choice, and so is bigger and brighter', () => {
  const texts = Object.fromEntries(choiceOf('explain').choices.map((c) => [c.id, c.text]));
  assert.match(texts.brighter, /makes the flame brighter/);
  assert.match(texts.both, /bigger and brighter/);
  checkChoice('explain', 'bigger');
});

test('each Task stays in its step: the State of another step fails, naming the step to press', () => {
  const steps = { tube: /step 1, Tube/, flame: /step 2, Flame/, condenser: /step 3, Condenser/, 'narrowest-near': /step 4, Lens width/, 'narrowest-far': /step 4, Lens width/ };
  for (const [taskId, named] of Object.entries(steps)) {
    for (const step of Object.keys(BENCHES)) {
      if (step === DONE[taskId].state.step) continue;
      const attempt = submitWith(taskId, { step });
      assert.equal(attempt.passed, false, `${taskId} in ${step}`);
      assert.match(feedbackOf(attempt), named);
    }
  }
});

test('Check is hidden throughout, and each Task opens only the parts it uses', () => {
  const opens = { tube: ['tube'], flame: ['step', 'flame'], condenser: ['step', 'lens'],
    'narrowest-near': ['step', 'lensDiameter', 'lensPosition'], 'narrowest-far': ['lensDiameter', 'lensPosition'], explain: [] };
  assert.deepEqual(part.tasks.map((t) => t.id), Object.keys(opens));
  for (const [taskId, open] of Object.entries(opens)) {
    const { controls } = at(taskId).tool;
    assert.equal(controls.get('check').isVisible, false, taskId);
    assert.deepEqual(['step', ...PARTS].filter((id) => !controls.get(id).isLocked), open, taskId);
  }
});

test('no feedback or Hint prints a position or a diameter that would pass, except the distance a Task asks for', () => {
  // Every value of each part the student moves, one at a time, from the Task's start and from its end.
  const ranges = { tube: [10, 75], flame: [150, 450], lens: [10, 215], lensDiameter: [10, 50], lensPosition: [120, 350] };
  const moves = { tube: ['tube'], flame: ['flame'], condenser: ['lens'], 'narrowest-near': ['lensDiameter', 'lensPosition'], 'narrowest-far': ['lensDiameter', 'lensPosition'] };
  const asked = { 'narrowest-near': [160], 'narrowest-far': [240] };
  for (const [taskId, keys] of Object.entries(moves)) {
    const passing = new Set(), printed = new Set();
    const numbersIn = (text) => (text.match(/\d+(\.\d+)?/g) ?? []).map(Number).forEach((n) => printed.add(n));
    for (const key of keys) {
      for (let v = ranges[key][0]; v <= ranges[key][1]; v += 1) {
        const attempt = submitWith(taskId, { [key]: v });
        if (attempt.passed) passing.add(v);
        else numbersIn(feedbackOf(attempt));
      }
    }
    assert.ok(passing.size > 0, taskId);
    numbersIn(taskOf(taskId).hint.text);
    assert.deepEqual([...printed].filter((n) => passing.has(n) && !(asked[taskId] ?? []).includes(n)), [], taskId);
  }
});

test('the Conditions are encoded in the file', () => {
  for (const task of part.tasks.filter((t) => t.condition)) assert.ok(isEncodedKey(task.condition), task.id);
});
