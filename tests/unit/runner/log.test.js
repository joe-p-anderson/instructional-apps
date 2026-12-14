import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRunner, scoreActivity } from '../../../framework/v1/runner/index.js';
import { verifyReport } from '../../../framework/v1/report.js';
import { stubTool } from './stub-tool.js';

// A registered Condition type that reads the Log: passes once `count` entries are logged.
function logged(c, state, info, { log }) {
  const n = log.length;
  return { pass: n >= c.count, feedback: `${n} entries logged; need ${c.count}` };
}
logged.readsLog = true;

const LOG = { t: { label: 'Beam time', unit: 's' }, counts: { label: 'Counts', unit: '' } };

const activity = {
  id: 'log', version: 1, title: 'Log', course: 'X', tool: 'stub',
  conditionTypes: { logged },
  parts: [{ id: 'p1', title: 'Part', mode: 'main', setup: {}, tasks: [
    { id: 'three', title: 'Log three', prompt: '', points: 2, condition: { type: 'logged', count: 3 } },
    { id: 'either', title: 'Log four or set x', prompt: '', points: 1,
      condition: { type: 'anyOf', conditions: [{ state: 'x', target: 9, tol: 0.1 }, [{ type: 'logged', count: 4 }]] } },
    { id: 'x', title: 'Set x', prompt: '', points: 1, condition: { state: 'x', target: 1, tol: 0.1 } },
  ] }],
};

function setup() {
  const tool = stubTool({ state: { x: { value: 0 } }, log: LOG });
  const r = createRunner(activity, { tools: { p1: tool } });
  r.start('Ada');
  return { r, tool };
}

test('a registered Log-reading Condition passes or fails on the Log entries', () => {
  const { r, tool } = setup();
  tool.addEntry({ t: 10, counts: 4 });
  const miss = r.submit('p1', 'three');
  assert.equal(miss.passed, false);
  assert.equal(miss.results[0].feedback, '1 entries logged; need 3');
  tool.addEntry({ t: 20, counts: 9 });
  tool.addEntry({ t: 30, counts: [1, 2] });
  assert.equal(r.submit('p1', 'three').passed, true);
});

test('a Log-reading type nested in anyOf sees the Log', () => {
  const { r, tool } = setup();
  for (let i = 0; i < 4; i++) tool.addEntry({ t: i, counts: i });
  r.submit('p1', 'three');
  assert.equal(r.submit('p1', 'either').passed, true);
});

test('built-in types never get the Log in their context', () => {
  let seen = 'unset';
  const spy = (c, state, info, context) => { seen = context.log; return true; };
  const a = structuredClone({ ...activity, conditionTypes: undefined });
  a.conditionTypes = { spy };
  a.parts[0].tasks = [{ id: 's', title: 'S', prompt: '', points: 0, condition: { type: 'spy' } }];
  const tool = stubTool({ state: { x: { value: 0 } }, log: LOG });
  const r = createRunner(a, { tools: { p1: tool } });
  r.start('Ada');
  tool.addEntry({ t: 1, counts: 1 });
  r.submit('p1', 's');
  assert.equal(seen, undefined);
});

test('resubmitting after only adding an entry is not refused as unchanged', () => {
  const { r, tool } = setup();
  tool.addEntry({ t: 10, counts: 4 });
  r.submit('p1', 'three');
  tool.addEntry({ t: 20, counts: 5 });
  const again = r.submit('p1', 'three');
  assert.notEqual(again.refused, true);
  assert.equal(r.task('p1', 'three').attempts.length, 2);
  // With the Log unchanged too, it is refused as before.
  assert.equal(r.submit('p1', 'three').refused, true);
});

test('only Attempts on a Log-reading Task carry a copy of the Log', () => {
  const { r, tool } = setup();
  tool.addEntry({ t: 10, counts: 4 });
  r.submit('p1', 'three');
  const [attempt] = r.task('p1', 'three').attempts;
  assert.deepEqual(attempt.log, [{ t: 10, counts: 4 }]);
  for (let i = 0; i < 3; i++) tool.addEntry({ t: i, counts: i });
  r.submit('p1', 'three');
  r.submit('p1', 'either');
  assert.equal(r.task('p1', 'either').attempts[0].log.length, 4);
  tool.setState({ x: 1 });
  r.submit('p1', 'x');
  assert.equal('log' in r.task('p1', 'x').attempts[0], false);
});

test('the Report carries each Part Log once, with its fields, and the checksum covers it', async () => {
  const { r, tool } = setup();
  tool.addEntry({ t: 10, counts: [1, 2, 3] });
  r.submit('p1', 'three');
  tool.addEntry({ t: 20, counts: 5 });
  const report = await r.report();
  assert.deepEqual(report.parts[0].log, {
    fields: LOG,
    entries: [{ t: 10, counts: [1, 2, 3] }, { t: 20, counts: 5 }],
  });
  assert.deepEqual(report.parts[0].tasks[0].attempts[0].log, [{ t: 10, counts: [1, 2, 3] }]);
  assert.equal(report.frameworkVersion, '1.2.0');
  assert.equal(verifyReport(report), true);
  const partLog = structuredClone(report);
  partLog.parts[0].log.entries[1].counts = 50;
  assert.equal(verifyReport(partLog), false);
  const attemptLog = structuredClone(report);
  attemptLog.parts[0].tasks[0].attempts[0].log.push({ t: 1, counts: 1 });
  assert.equal(verifyReport(attemptLog), false);
});

test('a Part whose Tool has no Log has no log in the Report', async () => {
  const a = structuredClone({ ...activity, conditionTypes: undefined });
  a.parts[0].tasks = [activity.parts[0].tasks[2]];
  const r = createRunner(a, { tools: { p1: stubTool({ state: { x: { value: 0 } } }) } });
  r.start('Ada');
  const report = await r.report();
  assert.equal('log' in report.parts[0], false);
});

test('a Log-reading Task is rescored from the Attempt\'s Log copy', () => {
  const { r, tool } = setup();
  for (let i = 0; i < 3; i++) tool.addEntry({ t: i, counts: i });
  r.submit('p1', 'three');
  const attempts = { p1: { three: r.task('p1', 'three').attempts } };
  assert.equal(scoreActivity(activity, attempts).parts[0].tasks[0].earned, 2);
  attempts.p1.three = attempts.p1.three.map((a) => ({ ...a, log: a.log.slice(1) }));
  assert.equal(scoreActivity(activity, attempts).parts[0].tasks[0].earned, 0);
});

test('a saved Run brings the Log back, and a fresh Run starts with an empty Log', () => {
  const { r, tool } = setup();
  tool.addEntry({ t: 10, counts: 4 });
  tool.addEntry({ t: 20, counts: [5, 6] });
  const saved = JSON.parse(JSON.stringify(r.save()));
  assert.deepEqual(saved.parts.p1.log, [{ t: 10, counts: 4 }, { t: 20, counts: [5, 6] }]);

  const again = stubTool({ state: { x: { value: 0 } }, log: LOG });
  const restored = createRunner(activity, { tools: { p1: again } });
  assert.equal(restored.restore(saved), true);
  assert.deepEqual(again.log.entries(), [{ t: 10, counts: 4 }, { t: 20, counts: [5, 6] }]);

  // Start over: the Run is discarded, so the next one has no saved Log to restore.
  const fresh = stubTool({ state: { x: { value: 0 } }, log: LOG });
  createRunner(activity, { tools: { p1: fresh } }).start('Ada');
  assert.deepEqual(fresh.log.entries(), []);
});
