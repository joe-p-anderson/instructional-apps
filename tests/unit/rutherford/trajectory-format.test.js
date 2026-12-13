import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleText, lengthText, scaleBarLength } from '../../../tools/rutherford/trajectory-format.js';

// The Trajectories Mode's lengths, angles and scale bar, across the zoom from 1 Å to a few fm.

test('lengths read in fm below 1 pm, in pm below 1 Å, and in Å above, to three figures', () => {
  assert.equal(lengthText(10.887), '10.9 fm');
  assert.equal(lengthText(4.2), '4.20 fm');
  assert.equal(lengthText(250), '250 fm');
  assert.equal(lengthText(2500), '2.50 pm');
  assert.equal(lengthText(1e5), '1.00 Å');
});

test('angles read to a tenth of a degree from 10°, and to three figures below', () => {
  assert.equal(angleText(180), '180.0°');
  assert.equal(angleText(53.13), '53.1°');
  assert.equal(angleText(2.345), '2.35°');
  assert.equal(angleText(0.01234), '0.0123°');
});

test('the scale bar is the longest 1, 2 or 5 × 10ⁿ fm that fits the room given', () => {
  assert.equal(scaleBarLength(7), 5);
  assert.equal(scaleBarLength(19.9), 10);
  assert.equal(scaleBarLength(20), 20);
  assert.equal(scaleBarLength(4.9e4), 2e4);
  assert.equal(scaleBarLength(0.3), 0.2);
});
