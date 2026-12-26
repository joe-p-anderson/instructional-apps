// The Spectrometer Tool's engine: focusing the eyepiece on the Cross hairs. `out` is how far, in
// mm, the eyepiece stands out from its relaxed setting (+ is toward the eye). Expected values are
// worked by hand for the assumed 25 mm eyepiece.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blurredLine, crossHairs, eyepieceFocus, eyepieceLight, eyepieceVerdict, EYEPIECE_START } from '../../../tools/spectrometer/engine.js';

const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test('light leaves the eyepiece parallel at the relaxed setting, converging outside it, spreading inside', () => {
  assert.equal(eyepieceLight(0).light, 'parallel');
  assert.equal(eyepieceLight(0).vergence, 0);
  for (const out of range(0.5, 4, 0.5)) {
    assert.equal(eyepieceLight(out).light, 'converging', `${out} mm out`);
    assert.equal(eyepieceLight(-out).light, 'spreading', `${out} mm in`);
  }
});

test('Cross hairs 30 mm from a 25 mm eyepiece are imaged 150 mm past it: 6.67 dioptres of converging light', () => {
  assert.ok(Math.abs(eyepieceLight(5).vergence - 1000 / 150) < 1e-9);
});

test('from the relaxed setting inward the Cross hairs stay perfectly sharp; too far out they blur, more and more', () => {
  for (const out of range(-2, 0, 0.1)) {
    assert.equal(crossHairs(out).blur, 0, `${out} mm`);
    assert.equal(crossHairs(out).sharp, true, `${out} mm`);
  }
  const blurs = range(0, 4, 0.5).map((out) => crossHairs(out).blur);
  for (let i = 1; i < blurs.length; i += 1) assert.ok(blurs[i] > blurs[i - 1]);
  assert.equal(crossHairs(1).sharp, false);
  assert.equal(crossHairs(3).sharp, false);
});

test('the eye works harder the farther in the eyepiece is, and rests at the relaxed setting and outside it', () => {
  assert.equal(crossHairs(0).effort, 0);
  assert.equal(crossHairs(2).effort, 0);
  assert.ok(crossHairs(-1.5).effort > crossHairs(-0.5).effort);
});

test('the focus in words: blurred, in focus, then sharp with the eye straining, going in', () => {
  assert.equal(eyepieceFocus(3), 'blurred');
  assert.equal(eyepieceFocus(0), 'in focus');
  assert.equal(eyepieceFocus(-1.5), 'sharp, but the eye is straining');
  const seen = range(-2, 3, 0.05).reverse().map(eyepieceFocus).filter((w, i, all) => w !== all[i - 1]);
  assert.deepEqual(seen, ['blurred', 'in focus', 'sharp, but the eye is straining']);
});

test('the start is nearly pulled out: blurred, with light converging', () => {
  const out = EYEPIECE_START.eyepiece - EYEPIECE_START.relaxed;
  assert.equal(eyepieceFocus(out), 'blurred');
  assert.equal(eyepieceLight(out).light, 'converging');
});

test('Check passes only a relaxed focus, and never gives a position or a direction', () => {
  assert.equal(eyepieceVerdict(0).ok, true);
  assert.equal(eyepieceVerdict(3).ok, false);
  assert.equal(eyepieceVerdict(-1.5).ok, false);
  const texts = [3, 0, -1.5].map((out) => eyepieceVerdict(out).text);
  assert.equal(new Set(texts).size, 3);
  for (const t of texts) assert.doesNotMatch(t, /\d|\bmm\b|\bin\b|\bout\b|inward|outward|left|right|push|pull|too far/i);
});

test('a blurred line spreads its darkness without losing any, and its middle fades', () => {
  const total = (blur) => range(-6, 6, 0.01).reduce((sum, s) => sum + blurredLine(s, 1, blur) * 0.01, 0);
  assert.equal(blurredLine(0, 1, 0), 1);
  assert.equal(blurredLine(0.6, 1, 0), 0);
  for (const blur of [0.5, 2, 5]) assert.ok(Math.abs(total(blur) - 1) < 0.01, `blur ${blur}`);
  assert.ok(blurredLine(0, 1, 5) < blurredLine(0, 1, 2));
});
