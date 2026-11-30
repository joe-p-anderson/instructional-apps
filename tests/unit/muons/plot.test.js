import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speedAxis } from '../../../tools/muons/plot.js';

// The v/c plot's axis closes in on the Energy band, so its edges can be read to about 0.0001
// off the minor grid, without the band's values being printed.

const covers = (axis, lo, hi) => axis.min <= lo && hi <= axis.max;

test("the paper's summit band (v/c 0.99485–0.99529) gets an axis with a minor line every 0.0001", () => {
  const axis = speedAxis(0.99485, 0.99529);
  assert.ok(covers(axis, 0.99485, 0.99529));
  assert.ok(Math.abs(axis.minor - 0.0001) < 1e-12);
  assert.ok(axis.max - axis.min <= 0.0041, 'few enough minor lines to tell apart');
  assert.equal(axis.format(0.995), '0.995');
});

test('the Cambridge band (6 layers) fits as well, at the same resolution', () => {
  const axis = speedAxis(0.98760, 0.98912);
  assert.ok(covers(axis, 0.98760, 0.98912));
  assert.ok(Math.abs(axis.minor - 0.0001) < 1e-12);
});

test('the axis never runs past v/c = 1', () => {
  const axis = speedAxis(0.99980, 0.99990);
  assert.ok(axis.max <= 1 + 1e-12);
  assert.ok(covers(axis, 0.99980, 0.99990));
});

test('a wide band (no iron) falls back to the whole 0–1 axis', () => {
  assert.deepEqual([speedAxis(0, 0.8156).min, speedAxis(0, 0.8156).max], [0, 1]);
});
