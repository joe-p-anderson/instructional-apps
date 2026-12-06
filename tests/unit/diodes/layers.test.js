import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRunner } from '../../../framework/v1/runner/index.js';
import { stubTool } from '../runner/stub-tool.js';
import { LAYERS } from '../../../tools/diodes/layers.js';

// The operating point and the load line visibility are Controls, so a Task's `hide` list hides one
// until a later Task's `show` brings it back. The stub stands in for the Tool (Modes need a DOM).
// (tests/e2e/diodes-standalone.spec.js checks that the Load line Mode registers both ids and what
// hiding each one hides.)

test('Load line Mode has the operating-point layer, the load line visibility and the full transfer curve', () => {
  assert.deepEqual([...LAYERS.loadline].sort(), ['fullCurve', 'loadLine', 'opPoint']);
});

for (const layer of LAYERS.loadline) {
  test(`a Task that hides ${layer} followed by a Task that shows it`, () => {
    const activity = { id: 'layers', version: 1, title: 'Layers', tool: 'diodes',
      parts: [{ id: 'p', title: 'Part 1', mode: 'loadline', setup: {}, tasks: [
        { id: 'read', title: 'Read it', prompt: 'Read I_d off the grid.', hide: [layer], points: 0,
          questions: [{ id: 'q', kind: 'numeric', prompt: 'I_d (mA)', answer: 2.6, tol: 0.2, points: 1 }] },
        { id: 'look', title: 'Look', prompt: 'Compare.', show: [layer], points: 0,
          questions: [{ id: 'q', kind: 'text', prompt: 'How close were you?', points: 1 }] },
      ] }] };
    const tool = stubTool({ state: { mode: { value: 'loadline' }, I_d_mA: { value: 2.6 } }, controls: LAYERS.loadline });
    const runner = createRunner(activity, { tools: { p: tool } });
    runner.start('Ada');
    const visible = (id) => tool.controls.get(id).isVisible;

    assert.equal(visible(layer), false, `${layer} hidden while the first Task asks for the reading`);
    for (const other of LAYERS.loadline.filter((id) => id !== layer)) assert.equal(visible(other), true, `${other} untouched`);
    assert.equal(runner.submit('p', 'read', { q: '2.6' }).passed, true);
    assert.equal(visible(layer), true, `${layer} shown by the next Task`);
  });
}

test('Rectifier Mode has the value-label layer, which a Task hides until a later Task shows it', () => {
  assert.deepEqual([...LAYERS.rectifier], ['values', 'waveform']);
  const activity = { id: 'values', version: 1, title: 'Values', tool: 'diodes',
    parts: [{ id: 'p', title: 'Part 1', mode: 'rectifier', setup: { phase: 90 }, tasks: [
      { id: 'predict', title: 'Predict', prompt: 'Find v_out.', hide: ['values'], points: 0,
        questions: [{ id: 'q', kind: 'numeric', prompt: 'v_out (V)', answer: 2.3, tol: 0.05, points: 1 }] },
      { id: 'look', title: 'Look', prompt: 'Compare.', show: ['values'], points: 0,
        questions: [{ id: 'q', kind: 'text', prompt: 'Were you right?', points: 1 }] },
    ] }] };
  const tool = stubTool({ state: { mode: { value: 'rectifier' }, v_out: { value: 2.3 } }, controls: LAYERS.rectifier });
  const runner = createRunner(activity, { tools: { p: tool } });
  runner.start('Ada');
  assert.equal(tool.controls.get('values').isVisible, false);
  assert.equal(runner.submit('p', 'predict', { q: '2.3' }).passed, true);
  assert.equal(tool.controls.get('values').isVisible, true);
});
