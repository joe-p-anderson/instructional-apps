import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPairSet, createSampleSet, gridStep, shape } from '../../../tools/gaussian-stats/engine.js';

// The Joint plane (ticket 04): the sampled (x, y) points are the Mode's own draws, and the band
// x + y = z, one bin wide, holds exactly the draws counted in that bin of the sum histogram.

const pair = (idX, sx, idY, sy) => {
  const dx = gridStep(sx, sy);
  return [shape(idX, { sigma: sx, dx }), shape(idY, { sigma: sy, dx })];
};

test('the points in the band x + y = z number the same as the histogram bin at z, for several z', () => {
  const [X, Y] = pair('stopDelay', 36, 'startDelaySubtracted', 36);
  const w = 10;
  const set = createPairSet({ seed: 42, X, Y, w });
  set.add(5000);
  let total = 0;
  for (const z of [-95, -40, -12.5, 0, 3, 27, 60, 140]) {
    const band = set.band(z);
    const k = Math.floor(z / w);
    assert.equal(band.lo, k * w, `lo at z = ${z}`);
    assert.equal(band.hi, (k + 1) * w, `hi at z = ${z}`);
    assert.equal(band.count, set.tally.get(k) ?? 0, `count at z = ${z}`);
    total += band.count;
  }
  assert.ok(total > 1000, 'the bands chosen hold a good share of the draws');
});

test('the points are the same draws as the plain sample set of X + Y with that seed', () => {
  const [X, Y] = pair('exponential', 12, 'uniform', 20);
  const w = 5;
  const joint = createPairSet({ seed: 9, X, Y, w });
  const plain = createSampleSet({ seed: 9, draw: (rng) => X.sample(rng) + Y.sample(rng), bin: (v) => Math.floor(v / w) });
  joint.add(300);
  plain.add(300);
  assert.deepEqual([...joint.tally].sort(), [...plain.tally].sort());
  const { x, y } = joint.points();
  assert.equal(x.length, 300);
  assert.equal(y.length, 300);
  assert.ok(x.every((v) => v >= 0), 'x from the exponential');
  assert.ok(y.every((v) => Math.abs(v) <= 20 * Math.sqrt(3) + 1e-9), 'y from the uniform');
});

test('Clear empties the points; later draws carry on; a saved { drawn, n } replays the same points', () => {
  const [X, Y] = pair('gaussian', 20, 'bimodal', 15);
  const set = createPairSet({ seed: 3, X, Y, w: 5 });
  set.add(100);
  set.clear();
  assert.equal(set.points().x.length, 0);
  assert.equal(set.band(0).count, 0);
  set.add(250);
  const again = createPairSet({ seed: 3, X, Y, w: 5, ...set.toJSON() });
  assert.deepEqual(again.toJSON(), set.toJSON());
  assert.deepEqual([...again.points().x], [...set.points().x]);
  assert.deepEqual([...again.points().y], [...set.points().y]);
  for (const z of [-20, 0, 12]) assert.equal(again.band(z).count, set.band(z).count);
});
