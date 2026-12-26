// The Spectrometer Tool's engine: focusing the collimator with the telescope. `epsilon` is how far,
// in mm, the slit stands outside the collimator lens's focal plane, `delta` the same for the Cross
// hairs and the objective, and `gap` how much farther from the eye than the Cross hairs the slit's
// image lies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beamFocus, beamIsParallel, collimatorFocus, collimatorVerdict, slitGap, telescopeFocus }
  from '../../../tools/spectrometer/engine.js';

const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** One ray from the middle of the slit through both lenses: where it meets the axis after each, and the gap. */
function traced(epsilon, delta, { fc = 180, f = 200, apart = 100 } = {}) {
  let y = 0.001 * (fc + epsilon), slope = 0.001 - y / fc;
  const beam = -y / slope; // beyond the collimator lens
  y += slope * apart; slope -= y / f;
  return { beam, gap: f + delta - -y / slope };
}

/** The slit's setting that removes all the parallax with the telescope off by delta, by bisection. */
function withoutParallax(delta) {
  let lo = -5, hi = 5;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (slitGap(mid, delta) > 0) hi = mid; else lo = mid;
  }
  return lo;
}

test('the slit’s image and the beam lie where a ray traced through both lenses puts them', () => {
  for (const epsilon of [-3, -1, -0.1, 0.1, 1, 3]) {
    for (const delta of [-3, 0, 0.5, 3]) {
      const ray = traced(epsilon, delta);
      assert.ok(Math.abs(slitGap(epsilon, delta) - ray.gap) < 1e-6, `slit ${epsilon}, telescope ${delta}`);
      assert.ok(Math.abs(beamFocus(epsilon) / ray.beam - 1) < 1e-6, `slit ${epsilon}`);
    }
  }
});

test('with both in focus the slit is on the Cross hairs and the beam is parallel', () => {
  assert.equal(slitGap(0, 0), 0);
  assert.equal(collimatorFocus(0, 0), 'in focus');
  assert.equal(beamFocus(0), Infinity);
  assert.equal(beamIsParallel(0), true);
});

test('with the telescope off, removing the collimator’s parallax leaves its beam not parallel', () => {
  for (const delta of [-3, -1, -0.5, 0.5, 1, 3]) {
    const epsilon = withoutParallax(delta);
    assert.equal(collimatorFocus(epsilon, delta), 'in focus');
    assert.equal(beamIsParallel(epsilon), false);
  }
  // A telescope 1 mm off leaves a beam that seems to come from about 40 m away.
  assert.ok(Math.abs(beamFocus(withoutParallax(1)) / -40000 - 1) < 0.02);
});

test('the collimator’s focus in words is judged against the Cross hairs, through the telescope as it is', () => {
  // 1 mm on the slit moves its image 1.23 mm: 0.12 mm is 0.097 there, and 0.50 mm is 0.405.
  for (const side of [-1, 1]) {
    assert.equal(collimatorFocus(side * 0.09, 0), 'in focus');
    assert.equal(collimatorFocus(side * 0.11, 0), 'sharp, but with parallax');
    assert.equal(collimatorFocus(side * 0.4, 0), 'sharp, but with parallax');
    assert.equal(collimatorFocus(side * 0.42, 0), 'blurred');
    assert.equal(collimatorFocus(0, side * 0.3), 'sharp, but with parallax');
  }
});

test('a telescope and a collimator that each just pass also give a parallel beam; a little past that is not parallel', () => {
  let passed = 0;
  for (const delta of range(-0.1, 0.1, 0.01)) {
    for (const epsilon of range(-0.3, 0.3, 0.01)) {
      if (telescopeFocus(delta) !== 'in focus' || collimatorFocus(epsilon, delta) !== 'in focus') continue;
      passed += 1;
      assert.equal(beamIsParallel(epsilon), true, `slit ${epsilon}, telescope ${delta}`);
    }
  }
  assert.ok(passed > 100);
  // 1.5 times the parallax limit is 0.18 mm at the image, 0.146 mm on the slit.
  for (const side of [-1, 1]) {
    assert.equal(beamIsParallel(side * 0.14), true);
    assert.equal(beamIsParallel(side * 0.15), false);
  }
});

test('Check says only that the beam isn’t parallel when the telescope is off, and never gives a position or direction', () => {
  assert.equal(collimatorVerdict({ out: 0, delta: 0, epsilon: 0 }).ok, true);
  const off = collimatorVerdict({ out: 0, delta: 1, epsilon: withoutParallax(1) });
  assert.equal(off.ok, false);
  assert.match(off.text, /beam isn’t parallel/);
  assert.doesNotMatch(off.text, /telescope|step/i);
  const misses = [off, ...[{ out: 0, delta: 0, epsilon: 1 }, { out: 0, delta: 0, epsilon: 0.2 }, { out: 3, delta: 0, epsilon: 0 }].map(collimatorVerdict)];
  assert.ok(misses.every((v) => !v.ok));
  assert.equal(new Set(misses.map((v) => v.text)).size, 4);
  for (const { text } of misses) assert.doesNotMatch(text, /\d|\bmm\b|\bin\b|\bout\b|inward|outward|left|right|farther|nearer/i);
});
