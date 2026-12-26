// The Spectrometer Tool's engine: the starts of the Focus and align Mode, drawn from a seed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crossHairs, drawStart, eyepieceFocus, eyepieceLight, reflectionGap, seenImage, telescopeFocus } from '../../../tools/spectrometer/engine.js';

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
const starts = seeds.flatMap((seed) => [1, 2, 3, 4, 5].map((n) => drawStart(seed, n)));
const out = (s) => s.at.eyepiece - s.focus.eyepiece;
const delta = (s) => s.at.telescope - s.focus.telescope;

test('the same seed and start give the same misfocus; another start or seed gives another', () => {
  assert.deepEqual(drawStart(42, 3), drawStart(42, 3));
  assert.notDeepEqual(drawStart(42, 3), drawStart(42, 4));
  assert.notDeepEqual(drawStart(42, 3), drawStart(43, 3));
  assert.notDeepEqual(drawStart(2 ** 31 - 1, 1), drawStart(2 ** 31 - 1, 2));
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
