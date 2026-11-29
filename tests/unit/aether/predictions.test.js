// The student's prediction entries (tools/aether/predictions.js): an entered value becomes the
// same plotted line a Model draws, and an empty or invalid entry draws nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIZEAU, model } from '../../../tools/aether/engine.js';
import { PREDICTIONS, fizeauLinePoints, readPrediction } from '../../../tools/aether/predictions.js';

const fixed = { n: FIZEAU.n, L: FIZEAU.L, lambda: FIZEAU.lambda };

test('an entered f that agrees with a Model draws exactly that Model\'s fringe line', () => {
  for (const id of ['stationary', 'total', 'fresnel', 'lorentz']) {
    const drag = model(id).drag(fixed.n);
    const entered = readPrediction(String(drag)); // what the student types, as text
    assert.deepEqual(fizeauLinePoints(entered, fixed, 8), fizeauLinePoints(drag, fixed, 8), id);
  }
  // f = 1 at the historical setup: 0.1340463 fringe per (m/s), so 1.072370 fringes at 8 m/s.
  const [origin, [x, y]] = fizeauLinePoints(readPrediction('1'), fixed, 8);
  assert.deepEqual(origin, [0, 0]);
  assert.equal(x, 8);
  assert.ok(Math.abs(y - 1.07237) < 1e-5, `${y}`);
});

test('an empty or invalid entry reads as no prediction and draws no line', () => {
  for (const text of ['', '   ', 'abc', '0.4.4', null, undefined, 'Infinity', NaN]) {
    assert.equal(readPrediction(text), null, String(text));
    assert.equal(fizeauLinePoints(readPrediction(text), fixed, 8), null, String(text));
  }
  assert.equal(readPrediction(' 0.44 '), 0.44);
  assert.equal(readPrediction('-0.2'), -0.2);
  assert.equal(readPrediction(0), 0, 'f = 0 is a prediction (Stationary aether)');
});

test('the Fizeau entries publish State under stable names, one per Model in display order', () => {
  assert.deepEqual([...PREDICTIONS.fizeau], ['fStationary', 'fTotal', 'fFresnel', 'fLorentz']);
});
