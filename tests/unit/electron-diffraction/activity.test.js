import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner, decodeKey, isEncodedKey } from '../../../framework/v1/runner/index.js';
import { NICKEL, TEM, collectorCurrent } from '../../../tools/electron-diffraction/engine.js';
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

// Every Control id each Mode registers, so a Task naming an id its Mode lacks throws here.
const extras = (mode) => [...new Set([...(LAYERS[mode] ?? []), ...(STANDALONE_ONLY[mode] ?? [])])];
const CONTROLS = {
  'davisson-germer': ['V', 'phi', 'sweepFrom', 'sweepTo', 'sweep', 'record', 'resetMax', 'copy-csv', ...extras('davisson-germer')],
  transmission: ['V', 'rotation', 'flakes', 'reflection', 'spot', ...extras('transmission')],
  tem: ['aperture', 'showAtoms', ...extras('tem')],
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

function dgTool() {
  const s = dg.setup;
  const state = Object.fromEntries(Object.entries(stateAt(s.V, s.phi)).map(([k, value]) => [k, { value }]));
  return stubTool({ state, controls: CONTROLS[dg.mode], displays: ['apparatus'], log: READING_INFO });
}

/** A Run with a stub Tool for every Part; returns Part 1's. */
function start() {
  const tool = dgTool();
  const runner = createRunner(activity, { tools: { ...otherTools(), [dg.id]: tool }, conditionTypes });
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
  assert.match(dg.tasks.map((t) => t.prompt).join(' '), /1925/);
  const prompts = activity.parts.flatMap((p) => p.tasks.map((t) => t.prompt)).join(' ');
  assert.match(prompts, /G\.&#8239;P\. Thomson|G\. P\. Thomson/);
  assert.match(prompts, /J\.&#8239;J\. Thomson|J\. J\. Thomson/);
});

// ── Parts 2 and 3: Transmission and TEM ──
// Each Part has its own Tool instance and opens at its first Task, so a student can do them
// before or after their turn at the bench tube. Their Tasks are judged on the live State (the
// picked spot, the number of Flakes, V, the aperture, Show atoms) and on choice Questions.

const tr = activity.parts.find((p) => p.id === 'transmission');
const tem = activity.parts.find((p) => p.id === 'tem');

const TRANSMISSION_INFO = {
  mode: { label: 'Mode' }, V: { label: 'Accelerating voltage V', unit: 'kV' }, rotation: { label: 'Selected Flake rotation', unit: '°' },
  flakes: { label: 'Number of Flakes' }, reflection: { label: 'Picked reflection (hk)' }, spot: { label: 'Picked spot' },
};
const TEM_INFO = {
  mode: { label: 'Mode' }, apertureR: { label: 'Aperture centre r', unit: 'mrad' }, apertureTheta: { label: 'Aperture centre θ', unit: '°' },
  apertureRadius: { label: 'Aperture radius', unit: 'mrad' }, showAtoms: { label: 'Show atoms' },
  magnification: { label: 'Magnification' }, panelV: { label: 'Resolution panel voltage V', unit: 'kV' }, corrector: { label: 'Aberration corrector' },
};
const TEM_FIXED = { magnification: 'high', panelV: 200, corrector: false };
const presetRadius = (pid) => TEM.presets.find((p) => p.id === pid).radius;

/** A stub Tool for a Part, starting at its Setup, with State labels as the Mode describes them. */
function toolFor(part) {
  const info = { transmission: TRANSMISSION_INFO, tem: TEM_INFO }[part.mode];
  const initial = { mode: part.mode, ...(part.mode === 'tem' ? TEM_FIXED : {}), ...part.setup };
  const state = Object.fromEntries(Object.entries(initial).map(([k, value]) => [k, { value, ...info[k] }]));
  const displays = { transmission: ['flake', 'detector', 'side'], tem: ['image', 'ray', 'pattern'] }[part.mode];
  return stubTool({ state, controls: CONTROLS[part.mode], displays });
}

function otherTools() {
  return Object.fromEntries(activity.parts.filter((p) => p.id !== dg.id).map((p) => [p.id, toolFor(p)]));
}

function startPart(part) {
  const tool = toolFor(part);
  const runner = createRunner(activity, { tools: { [dg.id]: dgTool(), ...otherTools(), [part.id]: tool }, conditionTypes });
  runner.start('Ada');
  return { runner, tool };
}

/** A Task's correct choices, decoded, and a text answer for each text Question. */
function rightAnswers(t) {
  return Object.fromEntries((t.questions ?? []).map((q) => [q.id, q.kind === 'choice' ? decodeKey(q.correct) : 'An answer.']));
}
/** The first wrong choice for each choice Question; the rest right. */
function wrongAnswers(t) {
  return Object.fromEntries((t.questions ?? []).map((q) => {
    if (q.kind !== 'choice') return [q.id, 'An answer.'];
    const right = decodeKey(q.correct);
    return [q.id, q.choices.find((c) => c.id !== right).id];
  }));
}

// What a student does to pass each Task: the State it leaves.
const DOES = {
  transmission: {
    planes: { reflection: '11', spot: 2 },
    rings: { rotation: 0, flakes: 1000 },
    voltage: { V: 5 },
    side: {},
  },
  tem: {
    central: {},
    'admit-10': { apertureRadius: presetRadius('10'), showAtoms: true },
    'admit-11': { apertureRadius: presetRadius('11') },
  },
};

function passAll(runner, tool, part, upTo) {
  for (const t of part.tasks) {
    if (t.id === upTo) return;
    tool.setState(DOES[part.id][t.id]);
    const attempt = runner.submit(part.id, t.id, rightAnswers(t));
    assert.equal(attempt.passed, true, `${t.id}: ${JSON.stringify(attempt.results.filter((r) => !r.pass))}`);
  }
}

test('the Activity has three Parts in order: Davisson–Germer, Transmission, TEM, each on its Mode', () => {
  assert.deepEqual(activity.parts.map((p) => [p.id, p.mode]),
    [['davisson-germer', 'davisson-germer'], ['transmission', 'transmission'], ['tem', 'tem']]);
  assert.deepEqual(tr.setup, { V: 3, rotation: 0, flakes: 1, reflection: '10', spot: 0 });
  assert.deepEqual(tem.setup, { apertureR: 0, apertureTheta: 0, apertureRadius: presetRadius('central'), showAtoms: false });
});

test('Part 2: inner and outer spots, rotate then 1000 Flakes, raise V, θ or 2θ in the side view', () => {
  assert.deepEqual(tr.tasks.map((t) => t.id), ['planes', 'rings', 'voltage', 'side']);
  const { runner, tool } = startPart(tr);
  passAll(runner, tool, tr);
  assert.equal(runner.complete, false, 'Part 1 is still to do');
});

test('Part 3: the central beam only, then + (10) with Show atoms, then + (11)', () => {
  assert.deepEqual(tem.tasks.map((t) => t.id), ['central', 'admit-10', 'admit-11']);
  const { runner, tool } = startPart(tem);
  passAll(runner, tool, tem);
});

test('Parts 2 and 3 open at their first Task, whether or not Part 1 is done', () => {
  for (const part of [tr, tem]) {
    const { runner, tool } = startPart(part);
    tool.setState(DOES[part.id][part.tasks[0].id]);
    assert.equal(runner.submit(part.id, part.tasks[0].id, rightAnswers(part.tasks[0])).passed, true, part.id);
  }
});

test('the choice Questions\' keys are encoded and name the physics, not the first choice', () => {
  const keys = Object.fromEntries([...tr.tasks, ...tem.tasks].flatMap((t) => (t.questions ?? [])
    .filter((q) => q.kind === 'choice').map((q) => [`${t.id}.${q.id}`, decodeKey(q.correct)])));
  assert.deepEqual(keys, {
    'planes.closer': 'outer', 'rings.why': 'rotations', 'voltage.rings': 'shrink-lambda', 'side.turn': '2theta',
    'central.image': 'blank', 'admit-10.atoms': 'dark', 'admit-11.collect': 'beams',
  });
  for (const t of [...tr.tasks, ...tem.tasks]) {
    for (const q of t.questions ?? []) if (q.kind === 'choice') assert.notEqual(q.choices[0].id, decodeKey(q.correct), `${t.id}.${q.id}`);
  }
});

test('a wrong choice fails, and a Hint follows that steers without naming the answer', () => {
  for (const part of [tr, tem]) {
    for (const t of part.tasks) {
      const { runner, tool } = startPart(part);
      passAll(runner, tool, part, t.id);
      tool.setState(DOES[part.id][t.id]);
      const attempt = runner.submit(part.id, t.id, wrongAnswers(t));
      assert.equal(attempt.passed, false, t.id);
      assert.equal(typeof attempt.hint, 'string', `${t.id} has a Hint after one miss`);
      for (const q of t.questions ?? []) {
        if (q.kind !== 'choice') continue;
        const right = q.choices.find((c) => c.id === decodeKey(q.correct)).text;
        assert.equal(attempt.hint.includes(right), false, `${t.id}'s Hint gives the answer away`);
      }
    }
  }
});

test('Part 2 judges the State: an outer spot picked, 1000 Flakes, V raised; feedback says what is needed', () => {
  for (const [id, state, pattern] of [
    ['planes', { reflection: '10' }, /second ring/],
    ['planes', { reflection: '20' }, /second ring/],
    ['rings', { flakes: 100 }, /1000 Flakes/],
    ['voltage', { V: 3.5 }, /4\.5\skV/],
    ['voltage', { flakes: 10, V: 5 }, /1000 Flakes/],
  ]) {
    const { runner, tool } = startPart(tr);
    passAll(runner, tool, tr, id);
    tool.setState({ ...DOES.transmission[id], ...state });
    const attempt = runner.submit(tr.id, id, rightAnswers(tr.tasks.find((t) => t.id === id)));
    assert.equal(attempt.passed, false, `${id} ${JSON.stringify(state)}`);
    assert.match(attempt.results.filter((r) => !r.pass).map((r) => r.feedback).join(' '), pattern);
  }
});

test('Part 3 judges the aperture and Show atoms; feedback names the preset, not a radius', () => {
  for (const [id, state, pattern] of [
    ['central', { apertureRadius: presetRadius('10') }, /Central beam only/],
    ['admit-10', { apertureRadius: presetRadius('11') }, /\+ \(10\)/],
    ['admit-10', { showAtoms: false }, /Show atoms/],
    ['admit-11', { apertureRadius: presetRadius('10') }, /\+ \(11\)/],
    ['admit-11', { apertureR: 12 }, /\+ \(11\)/],
  ]) {
    const { runner, tool } = startPart(tem);
    passAll(runner, tool, tem, id);
    tool.setState({ ...DOES.tem[id], ...state });
    const attempt = runner.submit(tem.id, id, rightAnswers(tem.tasks.find((t) => t.id === id)));
    assert.equal(attempt.passed, false, `${id} ${JSON.stringify(state)}`);
    const feedback = attempt.results.filter((r) => !r.pass).map((r) => r.feedback).join(' ');
    assert.match(feedback, pattern);
    assert.equal(/need \d/.test(feedback), false, feedback);
  }
});

test('the Standalone-only Controls each Mode lists are hidden in every Task of its Part (tickets 12, 13 add TEM\'s)', () => {
  assert.deepEqual(Object.keys(STANDALONE_ONLY).sort(), ['davisson-germer', 'tem', 'transmission']);
  for (const part of activity.parts) {
    for (const t of part.tasks) {
      for (const id of STANDALONE_ONLY[part.mode]) assert.ok((t.hide ?? []).includes(id), `${part.id}/${t.id} hides ${id}`);
    }
  }
});

test('the TEM\'s manual aperture Controls, off-centre presets, dragging and magnification are hidden in every Task of Part 3', () => {
  const ids = ['apertureR', 'apertureTheta', 'apertureRadius', 'apertureOffCentre', 'aperturePosition', 'magnification'];
  for (const id of ids) assert.ok(STANDALONE_ONLY.tem.includes(id), `layers.js lists ${id}`);
  for (const t of tem.tasks) for (const id of ids) assert.ok((t.hide ?? []).includes(id), `${t.id} hides ${id}`);
  const { runner, tool } = startPart(tem);
  const hidden = () => ids.every((id) => tool.controls.get(id).isVisible === false);
  assert.ok(hidden(), 'at the start');
  for (const t of tem.tasks) {
    tool.setState(DOES.tem[t.id]);
    assert.equal(runner.submit(tem.id, t.id, rightAnswers(t)).passed, true, t.id);
    assert.ok(hidden(), `after ${t.id}`);
  }
});

test('the resolution panel (a Revealable layer) and its Controls are Standalone only: hidden from the start to the end of Part 3', () => {
  assert.ok(LAYERS.tem.includes('resolution'), 'the resolution panel is a Revealable layer');
  for (const id of ['resolution', 'panelV', 'corrector']) assert.ok(STANDALONE_ONLY.tem.includes(id), `${id} is Standalone only`);
  const { runner, tool } = startPart(tem);
  const hidden = () => ['resolution', 'panelV', 'corrector'].every((id) => tool.controls.get(id).isVisible === false);
  assert.ok(hidden(), 'at the start');
  for (const t of tem.tasks) {
    tool.setState(DOES.tem[t.id]);
    assert.equal(runner.submit(tem.id, t.id, rightAnswers(t)).passed, true, t.id);
    assert.ok(hidden(), `after ${t.id}`);
  }
});

test('Parts 2 and 3 assume nothing about the bench tube and give none of its results away', () => {
  for (const part of [tr, tem]) {
    for (const t of part.tasks) {
      const text = [t.prompt, t.hint?.text ?? '', ...(t.questions ?? []).flatMap((q) => [q.prompt, ...(q.choices ?? []).map((c) => c.text)])].join(' ');
      assert.equal(/tube|bench|ring diameter|diameter/i.test(text), false, `${part.id}/${t.id}`);
      assert.equal(/\d+(\.\d+)?(&#8239;|\s)?(pm|cm|mm)\b/.test(text), false, `${part.id}/${t.id} names a length`);
    }
  }
});

test('Part 3 opens with Ruska\'s worry about de Broglie\'s wavelength, as in his Nobel lecture', () => {
  const prompt = tem.tasks[0].prompt;
  assert.match(prompt, /Ruska/);
  assert.match(prompt, /de Broglie/);
  assert.match(prompt, /1931/);
  assert.match(prompt, /five orders of magnitude/);
});

test('every judged Condition and choice key in Parts 2 and 3 is encoded', () => {
  for (const t of [...tr.tasks, ...tem.tasks]) {
    if (t.condition !== undefined) assert.ok(isEncodedKey(t.condition), t.id);
    for (const q of t.questions ?? []) if (q.kind === 'choice') assert.ok(isEncodedKey(q.correct), `${t.id} ${q.id}`);
  }
});

test('a correct run of all three Parts completes, and the Report carries every Part and the Collector readings', async () => {
  const tools = { [dg.id]: dgTool(), [tr.id]: toolFor(tr), [tem.id]: toolFor(tem) };
  const full = createRunner(activity, { tools, conditionTypes });
  full.start('Ada');
  reach(full, tools[dg.id], 'end');
  passAll(full, tools[tr.id], tr);
  passAll(full, tools[tem.id], tem);
  assert.equal(full.complete, true);
  const report = await full.report();
  assert.deepEqual(report.parts.map((p) => p.id), ['davisson-germer', 'transmission', 'tem']);
  assert.ok(report.parts.every((p) => p.tasks.every((t) => t.passed)));
  assert.equal(report.parts[0].log.entries.length, 3);
  assert.deepEqual(Object.keys(report.parts[0].log.fields).sort(), Object.keys(READING_INFO).sort());
});
