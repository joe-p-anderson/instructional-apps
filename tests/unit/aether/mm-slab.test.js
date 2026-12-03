// The M–M slab's drag geometry (tools/aether/mm-slab.js): which of the 16 marks a dragged slab
// snaps to on release.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestMark } from '../../../tools/aether/mm-slab.js';

const deg = (d) => (d * Math.PI) / 180;

test('a released slab snaps to the nearest of the 16 marks (mark 1 at θ = 0, 22.5° apart)', () => {
  assert.equal(nearestMark(deg(0), 16), 1);
  assert.equal(nearestMark(deg(11), 16), 1, 'just under half a step stays');
  assert.equal(nearestMark(deg(12), 16), 2, 'just over half a step moves on');
  assert.equal(nearestMark(deg(90), 16), 5);
  assert.equal(nearestMark(deg(350), 16), 1, 'near a full turn wraps to mark 1');
  assert.equal(nearestMark(deg(-22.5), 16), 16, 'a negative angle is a turn the other way');
  assert.equal(nearestMark(deg(90 - 135), 16), 15, 'mark 5 turned back 135° is mark 15 (θ = 315°)');
  assert.equal(nearestMark(deg(720 + 45), 16), 3, 'whole turns drop out');
});
