// The Spectrometer Tool's Condenser Mode: how much of the collimator lens a light source fills.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backTrace, collimatorFill, collimatorLens, CONDENSER_RANGE, CONDENSER_START, condenserBench, condenserVerdict, DIM, flameVerdict, focusRays, imageFocusAt, imageOnSlit, jawsPicture, LENS_RANGE, lensWidth, lensWidthBench, litPicture, litSpan, narrowestLens, sentWidth, slitCover, slitImage, SOURCES, throughLens, tubeVerdict, wedgeWidth } from '../../../tools/spectrometer/engine.js';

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
  const bench = { source: 'flame', distance: 225, lens: { f: 50, width: 25, distance: 150 } };
  for (const c of [-12, 0, 7]) near(backTrace(2, c, bench).atSource, -1, 1e-9, `from ${c} mm on the collimator lens`);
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

test('both steps without a lens start unfilled, with room to come closer', () => {
  for (const source of ['tube', 'flame']) {
    const distance = CONDENSER_START[source];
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

// ── With the given condenser: 50 mm focal length, 25 mm wide, the flame at 225 mm ──

const condenser = (distance) => ({ source: 'flame', distance: 225, lens: { f: 50, width: 25, distance } });

test('the condenser step’s bench is the 50 / 25 lens, with the flame at 225 mm', () => {
  assert.deepEqual(condenserBench(150), condenser(150));
});

test('the flame’s image on the slit: sharp at two places, half the flame’s size at one and twice at the other', () => {
  const small = imageOnSlit(condenser(75)), large = imageOnSlit(condenser(150));
  near(small.height, 5, 1e-9, 'height at 75 mm');
  near(small.blur, 0, 1e-9, 'blur at 75 mm');
  near(large.height, 20, 1e-9, 'height at 150 mm');
  near(large.width, 10, 1e-9, 'width at 150 mm');
  near(large.blur, 0, 1e-9, 'blur at 150 mm');
  assert.equal(imageOnSlit(flame(150)), null);
});

test('the image in words', () => {
  assert.equal(slitImage(flame(150)), 'no image');
  assert.equal(slitImage(condenser(75)), 'sharp, but too short');
  assert.equal(slitImage(condenser(110)), 'blurred');
  assert.equal(slitImage(condenser(150)), 'sharp and covers the slit');
});

test('Slit cover: 1 when the slit is evenly lit up its height, less when its ends get less light', () => {
  near(slitCover(tube(20)), 1, 1e-9, 'the tall tube');
  // Too short an image: the slit's middle is fully lit and its ends are dark, so its 6 mm average 5/6.
  near(slitCover(condenser(75)), 5 / 6, 0.005, 'image 5 mm tall on a 6 mm slit');
});

test('the condenser step passes from 147 to 152 mm, and nowhere else', () => {
  const passes = [];
  for (let d = CONDENSER_RANGE.min; d <= CONDENSER_RANGE.max; d += 1) {
    if (slitImage(condenser(d)) === 'sharp and covers the slit' && collimatorLens(condenser(d)) === 'filled') passes.push(d);
  }
  assert.deepEqual(passes, [147, 148, 149, 150, 151, 152]);
});

test('a short image leaves the collimator lens unfilled, and a blurred one can fill it', () => {
  for (const d of [60, 75, 85]) assert.equal(collimatorLens(condenser(d)), 'not filled', `${d} mm`);
  assert.equal(collimatorLens(condenser(110)), 'filled');
});

test('Check takes the sharp image as the method and the filled lens as the test', () => {
  const says = (distance) => condenserVerdict(condenser(distance));
  assert.match(says(110).text, /blurred.*lens is filled, but each point of the slit gets light from a mix of places in the flame/);
  assert.match(says(30).text, /blurred\.$/); // and it doesn't fill the lens
  assert.match(says(75).text, /sharp, but too short to cover the slit/);
  assert.match(says(150).text, /sharp and covers the slit, and the collimator lens is filled/);
  for (let d = CONDENSER_RANGE.min; d <= CONDENSER_RANGE.max; d += 1) {
    assert.equal(says(d).ok, d >= 147 && d <= 152, `${d} mm`);
    assert.doesNotMatch(says(d).text, /\d|bright/);
  }
});

test('a sharp image that covers the slit isn’t enough if the lens is too narrow', () => {
  const narrow = { ...condenser(150), lens: { f: 50, width: 10, distance: 150 } };
  assert.equal(slitImage(narrow), 'sharp and covers the slit');
  assert.equal(condenserVerdict(narrow).ok, false);
  assert.match(condenserVerdict(narrow).text, /isn’t filled/);
});

test('the image forms where the thin lens puts it, and never does with the flame inside the focal length', () => {
  near(imageFocusAt(condenser(150)).beforeSlit, 0, 1e-9, 'sharp on the slit');
  const early = imageFocusAt(condenser(125)); // 100 mm from the flame: 100 mm past the lens, life size
  near(early.beforeSlit, 25, 1e-9, 'before the slit');
  near(early.scale, 1, 1e-9, 'scale');
  assert.equal(imageFocusAt(condenser(180)), null);
  assert.equal(imageFocusAt(flame(150)), null);
});

test('three rays from the flame’s tip use the foci, and meet at the image', () => {
  // Lens at 150 mm, flame 75 mm before it, tip 5 mm up: the image of the tip is 10 mm below the axis.
  const bench = condenser(150), rays = focusRays(5, bench);
  assert.deepEqual(rays, [5, 0, -10]); // parallel; through the centre; through the near focus
  for (const at of rays) near(throughLens(5, at, bench).atSlit, -10, 1e-9, `through the lens at ${at} mm`);
  near(throughLens(5, 5, bench).slope, -5 / 50, 1e-9, 'the parallel ray leaves through the far focus');
  near(throughLens(5, -10, bench).slope, 0, 1e-9, 'the ray through the near focus leaves parallel');
  assert.deepEqual(focusRays(5, condenser(100)).length, 3); // the near-focus ray hits 3.3 mm down
  assert.deepEqual(focusRays(5, condenser(165)), [5, 0]); // it would pass outside the lens
  assert.deepEqual(focusRays(5, condenser(180)), [5, 0]); // the flame is inside the near focus
});

test('rays traced forward and backward agree', () => {
  const bench = condenser(120), { atSlit, atCollimator } = throughLens(1, 4, bench);
  const back = backTrace(atSlit, atCollimator, bench);
  near(back.atLens, 4, 1e-9, 'at the lens');
  near(back.atSource, 1, 1e-9, 'at the flame');
});

test('the picture on the jaws: the flame’s cone upside down, and spread out when blurred', () => {
  const sharp = jawsPicture(condenser(150)); // 20 mm tall, 10 mm wide at its base, which is now at the top
  assert.equal(sharp(4, 9.5), 1);
  assert.equal(sharp(4, -9.5), 0);
  assert.equal(sharp(0, -9.5), 1); // the tip
  assert.equal(sharp(0, 10.5), 0);
  const blurred = jawsPicture(condenser(155));
  assert.ok(blurred(0, 11.5) > 0 && blurred(0, 11.5) < 1);
  assert.equal(blurred(0, 0), 1); // its middle is no brighter or dimmer
});

test('the condenser step starts with the image blurred', () => {
  assert.equal(slitImage(condenserBench(CONDENSER_START.lens)), 'blurred');
});

// ── A lens of any width, the flame following it: the Lens width step ──

const positions = Array.from({ length: LENS_RANGE.position.max - LENS_RANGE.position.min + 1 }, (_, i) => LENS_RANGE.position.min + i);

test('the narrowest lens, by the wedge and to 90% fill, is the spec’s at each distance', () => {
  for (const [position, byWedge, byFill] of [[120, 17, 19], [180, 25, 27], [220, 31, 32], [300, 42, 42]]) {
    assert.deepEqual(narrowestLens(position), { byWedge, byFill }, `${position} mm`);
  }
});

test('the lens has a 75 mm focal length, is 10 to 50 mm wide, and stands 120 to 350 mm from the slit', () => {
  assert.deepEqual(LENS_RANGE, { diameter: { min: 10, max: 50 }, position: { min: 120, max: 350 } });
  assert.deepEqual(lensWidthBench(20, 150), { source: 'flame', distance: 300, lens: { f: 75, width: 20, distance: 150 } }); // 2f each side
});

test('the flame follows, so the image is sharp and covers the slit at every position, without leaving the rail', () => {
  for (const position of positions) for (const diameter of [10, 50]) {
    const bench = lensWidthBench(diameter, position);
    assert.equal(slitImage(bench), 'sharp and covers the slit', `${diameter} mm at ${position} mm`);
    assert.ok(bench.distance >= SOURCES.flame.closest && bench.distance <= DIM.railLength, `flame at ${bench.distance} mm`);
  }
});

test('at every position the diameter slider reaches a lens too narrow and one wide enough, by either picture', () => {
  const { min, max } = LENS_RANGE.diameter;
  for (const position of positions) {
    const { byWedge, byFill } = narrowestLens(position);
    assert.ok(byWedge > min && byWedge <= max && byFill > min && byFill <= max, `${position} mm: ${byWedge}, ${byFill}`);
    assert.equal(lensWidth(min, position), 'too narrow');
    assert.equal(collimatorLens(lensWidthBench(min, position)), 'not filled');
    assert.equal(collimatorLens(lensWidthBench(max, position)), 'filled');
  }
});

test('the lens’s width in words: the narrowest by either picture, and anything between, is just wide enough', () => {
  const says = (position, ...diameters) => diameters.map((d) => lensWidth(d, position));
  const [narrow, just, wide] = ['too narrow', 'just wide enough', 'wider than needed'];
  assert.deepEqual(says(180, 24, 25, 26, 27, 28), [narrow, just, just, just, wide]);
  assert.deepEqual(says(300, 41, 42, 43), [narrow, just, wide]);
  // Far out the full trace is the more lenient one: 48 mm fills to 90%, 49 mm reaches the wedge's edges.
  assert.deepEqual(says(350, 47, 48, 49, 50), [narrow, just, just, wide]);
  for (const position of positions) {
    const { byWedge, byFill } = narrowestLens(position);
    assert.deepEqual(says(position, byWedge, byFill), [just, just], `${position} mm`);
  }
});

test('the step starts with a lens too narrow for its distance', () => {
  assert.equal(lensWidth(CONDENSER_START.lensDiameter, CONDENSER_START.lensPosition), 'too narrow');
});

test('a lens wider than needed lights the collimator lens’s plane past its edges', () => {
  near(sentWidth(50, 180), 50, 1e-9, 'twice the 25 mm lens');
  const [low, high] = litSpan(0, lensWidthBench(50, 180), 'height');
  assert.ok(low < -12.5 && high > 12.5, `${low} to ${high}`);
  assert.equal(collimatorFill(lensWidthBench(50, 180)).width, 1); // and never more than all of it
});
