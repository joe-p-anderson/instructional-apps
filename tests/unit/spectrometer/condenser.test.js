// The Spectrometer Tool's Condenser Mode: how much of the collimator lens a light source fills.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backTrace, collimatorFill, collimatorLens, CONDENSER_START, DIM, flameVerdict, litPicture, litSpan, SOURCES, tubeVerdict, wedgeWidth } from '../../../tools/spectrometer/engine.js';

const near = (actual, expected, within, what) => assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual}, expected ${expected}`);
const tube = (distance) => ({ source: 'tube', distance });
const flame = (distance) => ({ source: 'flame', distance });

test('with no lens, the discharge tube fills the collimator’s width at 10 mm and only part of it farther back', () => {
  near(collimatorFill(tube(10)).width, 1, 1e-9, '10 mm');
  near(collimatorFill(tube(20)).width, 0.54, 0.005, '20 mm');
  near(collimatorFill(tube(50)).width, 0.21, 0.01, '50 mm');
});

test('the flame at its closest fills about a quarter of the width', () => {
  near(collimatorFill(flame(150)).width, 0.25, 0.015, '150 mm');
});

test('width and height are separate: the tall tube fills the height even where it is too narrow', () => {
  near(collimatorFill(tube(50)).height, 1, 1e-9, 'tube');
  near(collimatorFill(flame(300)).height, 2 * collimatorFill(flame(300)).width, 1e-6, 'a flame twice as tall as wide');
});

test('fill is never more than 100%, and never grows as a source moves back', () => {
  for (const source of ['tube', 'flame']) {
    let last = { width: 1, height: 1 };
    for (let d = SOURCES[source].closest; d <= DIM.railLength; d += 1) {
      const fill = collimatorFill({ source, distance: d });
      for (const across of ['width', 'height']) {
        assert.ok(fill[across] >= 0 && fill[across] <= last[across] + 1e-9, `${source} at ${d} mm, ${across}: ${fill[across]}`);
      }
      last = fill;
    }
  }
});

test('the trace takes an optional lens: every ray through one point of the slit comes from one point of a source in focus', () => {
  // f = 50 mm: 75 mm before the lens and 150 mm after it are in focus, at twice the size, upside down.
  const setup = { source: 'flame', distance: 225, lens: { f: 50, width: 25, distance: 150 } };
  for (const c of [-12, 0, 7]) near(backTrace(2, c, setup).atSource, -1, 1e-9, `from ${c} mm on the collimator lens`);
  // A lens the collimator's own width, at the collimator's own distance, just fills it from the slit's middle.
  const [low, high] = litSpan(0, { source: 'flame', distance: 180 + 128.6, lens: { f: 75, width: 25, distance: 180 } }, 'height');
  near(low, -12.5, 1e-9, 'low edge');
  near(high, 12.5, 1e-9, 'high edge');
});

test('the wedge is as wide as the collimator lens at its own distance, and narrows to the slit', () => {
  near(wedgeWidth(180), 25, 1e-9, '180 mm');
  near(wedgeWidth(18), 2.5, 1e-9, '18 mm');
});

test('the collimator lens in words: filled only by the tube close to the slit', () => {
  assert.equal(collimatorLens(tube(10)), 'filled');
  assert.equal(collimatorLens(tube(20)), 'not filled');
  assert.equal(collimatorLens(flame(150)), 'not filled');
});

test('both steps start unfilled, with room to come closer', () => {
  for (const [source, distance] of Object.entries(CONDENSER_START)) {
    assert.equal(collimatorLens({ source, distance }), 'not filled');
    assert.ok(distance > SOURCES[source].closest, source);
  }
});

test('Check says when the tube fills the lens, and that the flame can’t even at its closest', () => {
  assert.equal(tubeVerdict(tube(10)).ok, true);
  assert.equal(tubeVerdict(tube(50)).ok, false);
  assert.match(tubeVerdict(tube(50)).text, /too narrow for its distance/);
  assert.equal(flameVerdict(flame(300)).ok, false);
  assert.equal(flameVerdict(flame(150)).ok, true);
  assert.match(flameVerdict(flame(150)).text, /still too narrow.*needs a condenser/);
});

test('Check never gives a position', () => {
  for (let d = 10; d <= 75; d += 1) assert.doesNotMatch(tubeVerdict(tube(d)).text, /\d/);
  for (let d = 150; d <= 450; d += 1) assert.doesNotMatch(flameVerdict(flame(d)).text, /\d/);
});

test('the picture through the slit: a strip as wide as the fill, dimmer where only part of the slit sends light', () => {
  const n = 40, strip = litPicture(tube(20), n);
  const across = Array.from({ length: n }, (_, i) => strip(i, n / 2));
  assert.equal(across.filter((v) => v === 1).length, 22); // 54% of 40, centred
  assert.equal(across.filter((v) => v === 0).length, 18);
  const up = Array.from({ length: n }, (_, j) => litPicture(flame(300), n)(n / 2, j));
  assert.equal(up[0], 0);
  assert.ok(up.some((v) => v > 0 && v < 1));
  up.forEach((v, j) => near(v, up[n - 1 - j], 1e-9, `row ${j}, upside down`));
});
