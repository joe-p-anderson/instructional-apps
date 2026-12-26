// The Spectrometer Tool's instrument dimensions: one module, each size marked assumed or measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assumedText, DIM, DIMENSIONS } from '../../../tools/spectrometer/engine.js';

test('every dimension has a positive size in mm, a name and a basis, and DIM gives its bare number', () => {
  for (const [key, d] of Object.entries(DIMENSIONS)) {
    assert.ok(d.mm > 0, key);
    assert.ok(d.name, key);
    assert.ok(['assumed', 'measured'].includes(d.basis), key);
    assert.equal(DIM[key], d.mm);
  }
});

test('it holds the two distances the spec had missed', () => {
  assert.equal(DIM.objectiveToFace, 100);
  assert.equal(DIM.objectiveToCollimator, 100);
});

test('the page marks assumed sizes, and stops marking one once it is measured', () => {
  const dims = { a: { mm: 200, name: 'objective', basis: 'assumed' }, b: { mm: 25, name: 'eyepiece', basis: 'measured' } };
  assert.equal(assumedText(['a', 'b'], dims), 'Assumed, not measured: objective 200\u202Fmm.');
  assert.equal(assumedText(['b'], dims), '');
});
