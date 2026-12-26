// The Spectrometer Tool's instrument dimensions: one module, each size marked assumed or measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assumedText, DIM, DIMENSIONS } from '../../../tools/spectrometer/engine.js';

test('every dimension has a positive size, a unit, a name and a basis, and DIM gives its bare number', () => {
  for (const [key, d] of Object.entries(DIMENSIONS)) {
    assert.ok(d.size > 0, key);
    assert.ok(['mm', '′'].includes(d.unit), key);
    assert.ok(d.name, key);
    assert.ok(['assumed', 'measured'].includes(d.basis), key);
    assert.equal(DIM[key], d.size);
  }
});

test('it holds the two distances the spec had missed', () => {
  assert.equal(DIM.objectiveToFace, 100);
  assert.equal(DIM.objectiveToCollimator, 100);
});

test('it holds the size of the field and what a turn of a screw does, both assumed', () => {
  assert.deepEqual([DIM.fieldRadius, DIM.screwTilt], [6, 20]);
  assert.match(assumedText(['fieldRadius', 'screwTilt']), /radius of the eyepiece’s field 6\u202Fmm, tilt for each turn of a screw 20′/);
});

test('the page marks assumed sizes, and stops marking one once it is measured', () => {
  const dims = { a: { size: 200, unit: 'mm', name: 'objective', basis: 'assumed' }, b: { size: 25, unit: 'mm', name: 'eyepiece', basis: 'measured' },
    c: { size: 20, unit: '′', name: 'tilt a turn', basis: 'assumed' } };
  assert.equal(assumedText(['a', 'b', 'c'], dims), 'Assumed, not measured: objective 200\u202Fmm, tilt a turn 20′.');
  assert.equal(assumedText(['b'], dims), '');
});
