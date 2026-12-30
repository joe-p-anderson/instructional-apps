// The Spectrometer Tool's engine: the starts of the Focus and align Mode, drawn from a seed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collimatorFocus, crossHairs, drawStart, eyepieceFocus, eyepieceLight, reflectionGap, seenImage, slitGap, telescopeFocus }
  from '../../../tools/spectrometer/engine.js';

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
const starts = seeds.flatMap((seed) => [1, 2, 3, 4, 5].map((n) => drawStart(seed, n)));
const out = (s) => s.at.eyepiece - s.focus.eyepiece;
const delta = (s) => s.at.telescope - s.focus.telescope;
const epsilon = (s) => s.at.collimator - s.focus.collimator;

test('the same seed and start give the same misfocus; another start or seed gives another', () => {
  assert.deepEqual(drawStart(42, 3), drawStart(42, 3));
  assert.notDeepEqual(drawStart(42, 3), drawStart(42, 4));
  assert.notDeepEqual(drawStart(42, 3), drawStart(43, 3));
  assert.notDeepEqual(drawStart(2 ** 31 - 1, 1), drawStart(2 ** 31 - 1, 2));
});

test('a seed saved before the slit had a start keeps its eyepiece and telescope', () => {
  const { focus, at } = drawStart(42, 3);
  assert.deepEqual([focus.eyepiece, focus.telescope, at.eyepiece, at.telescope], [2.09, 3.79, 4.97, 1.82]);
});

test('a seed saved before squaring had a start keeps all three parts', () => {
  const { focus, at } = drawStart(42, 3);
  assert.deepEqual([focus, at], [{ eyepiece: 2.09, telescope: 3.79, collimator: 3.87 }, { eyepiece: 4.97, telescope: 1.82, collimator: 5.91 }]);
  assert.deepEqual(drawStart(7, 1).at, { eyepiece: 5.18, telescope: 5.94, collimator: 5.26 });
});

test('every start has the eyepiece nearly pulled out, on its scale: blurred, with light converging', () => {
  for (const s of starts) {
    assert.ok(s.at.eyepiece > 4 && s.at.eyepiece <= 6);
    assert.equal(eyepieceFocus(out(s)), 'blurred');
    assert.equal(eyepieceLight(out(s)).light, 'converging');
  }
});

test('every start has the Reflection blurred, with the eyepiece as it starts and once it is right', () => {
  for (const s of starts) {
    assert.ok(s.at.telescope >= 0 && s.at.telescope <= 8);
    const gap = reflectionGap(delta(s));
    assert.equal(telescopeFocus(delta(s)), 'blurred');
    assert.equal(seenImage(out(s), gap).sharp, false);
    assert.equal(seenImage(0, gap).sharp, false);
    assert.equal(crossHairs(out(s)).sharp, false);
  }
});

test('starts fall evenly on both sides of focus, the small errors as well as the large', () => {
  const bySize = [...starts].sort((a, b) => Math.abs(delta(a)) - Math.abs(delta(b)));
  const quarter = bySize.length / 4;
  for (const group of [0, 1, 2, 3].map((i) => bySize.slice(i * quarter, (i + 1) * quarter))) {
    const outside = group.filter((s) => delta(s) > 0).length / group.length;
    assert.ok(outside > 0.4 && outside < 0.6, `${outside}`);
  }
});

test('every start has the slit blurred, before and after the eyepiece and the telescope are set', () => {
  for (const s of starts) {
    assert.ok(s.at.collimator >= 0 && s.at.collimator <= 8);
    for (const telescope of [delta(s), 0]) {
      assert.equal(collimatorFocus(epsilon(s), telescope), 'blurred');
      for (const eyepiece of [out(s), 0]) assert.equal(seenImage(eyepiece, slitGap(epsilon(s), telescope)).sharp, false);
    }
  }
});

test('the slit starts on both sides of focus evenly, whichever side the telescope is on', () => {
  for (const side of [-1, 1]) {
    const group = starts.filter((s) => Math.sign(delta(s)) === side);
    const outside = group.filter((s) => epsilon(s) > 0).length / group.length;
    assert.ok(outside > 0.45 && outside < 0.55, `${outside}`);
  }
});

test('the parallax can be removed at every start with the telescope left as it stands', () => {
  for (const s of starts) {
    const { collimator } = s.focus;
    assert.ok(slitGap(0 - collimator, delta(s)) < 0 && slitGap(8 - collimator, delta(s)) > 0);
  }
});
