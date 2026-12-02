// The aether Tool's shared number helpers (tools/aether/draw.js): clamp, tidy and wrap, used by
// the drum, the mirror handle, the wind dial and the M–M slab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, tidy, wrap } from '../../../tools/aether/draw.js';

test('clamp keeps a value within its range', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
});

test('tidy rounds off float dust', () => {
  assert.equal(tidy(0.1 + 0.2), 0.3);
  assert.equal(tidy(3 * 0.016), 0.048);
});

test('wrap brings a value into [0, period), from either side and over many periods', () => {
  assert.equal(wrap(370, 360), 10);
  assert.equal(wrap(-10, 360), 350);
  assert.equal(wrap(-2, 16), 14);
  assert.equal(wrap(720, 360), 0);
});
