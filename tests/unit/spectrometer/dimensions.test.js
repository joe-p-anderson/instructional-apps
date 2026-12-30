// The Spectrometer Tool's sizes: one module, plain numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIM } from '../../../tools/spectrometer/engine.js';

test('every size is a positive number', () => {
  for (const [key, size] of Object.entries(DIM)) assert.ok(size > 0, key);
});

test('it holds the two distances the spec had missed, the size of the field and what a turn of a screw does', () => {
  assert.deepEqual([DIM.objectiveToFace, DIM.objectiveToCollimator, DIM.fieldRadius, DIM.screwTilt], [100, 100, 6, 20]);
});
