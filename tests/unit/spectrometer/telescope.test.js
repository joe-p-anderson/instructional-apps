// The Spectrometer Tool's engine: focusing the telescope by auto-collimation. `delta` is how far,
// in mm, the Cross hairs stand outside the objective's focal plane, and `gap` how much farther from
// the eye than the Cross hairs the Reflection lies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnSlide, lineOfSight, parallaxSlide, rayToEye, reflectionGap, seenImage, telescopeFocus, telescopeVerdict }
  from '../../../tools/spectrometer/engine.js';

const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** The gap by tracing one ray from the axis: Cross hairs, objective, prism face, objective, and back to the axis. */
function tracedGap(delta, face, f = 200) {
  const ray = { y: 0, slope: 0.001 };
  const travel = (d) => { ray.y += ray.slope * d; };
  const lens = () => { ray.slope -= ray.y / f; };
  travel(f + delta); lens(); travel(2 * face); lens();
  return f + delta - -ray.y / ray.slope; // how much nearer to the objective than the Cross hairs it meets
}

test('the Reflection lies twice the telescope’s misfocus from the Cross hairs, within 1%, and on them in focus', () => {
  assert.equal(reflectionGap(0), 0);
  for (const face of [50, 100, 200]) {
    for (const delta of [-2, -1, -0.1, 0.1, 1, 2]) {
      const gap = reflectionGap(delta, face);
      assert.ok(Math.abs(gap / (2 * delta) - 1) <= 0.01 + 1e-9, `${delta} mm, face at ${face} mm: ${gap}`);
      assert.ok(Math.abs(gap - tracedGap(delta, face)) < 1e-6, `${delta} mm, face at ${face} mm`);
    }
  }
});

test('an image slides with the eye when farther than the Cross hairs, against it when nearer, not at all on them', () => {
  for (const eye of [-2, -0.5, 0.5, 2]) {
    for (const slide of [parallaxSlide, drawnSlide]) {
      assert.equal(Math.sign(slide(eye, 0.3)), Math.sign(eye));
      assert.equal(Math.sign(slide(eye, -0.3)), -Math.sign(eye));
      assert.equal(Math.abs(slide(eye, 0)), 0);
      assert.equal(Math.abs(slide(0, 0.3 * eye)), 0);
    }
  }
});

test('near focus the slide is drawn 40 times too large; far from focus less, but always more for a larger gap', () => {
  assert.ok(Math.abs(drawnSlide(1, 0.1) / parallaxSlide(1, 0.1) - 40) < 0.1);
  const slides = range(0, 9, 0.5).map((gap) => drawnSlide(2, gap));
  for (let i = 1; i < slides.length; i += 1) assert.ok(slides[i] > slides[i - 1]);
  assert.ok(slides.at(-1) < 6, 'it stays inside the field');
});

test('the Reflection looks sharp within 0.50 mm of the Cross hairs, whichever side it is on', () => {
  for (const side of [-1, 1]) {
    assert.equal(seenImage(0, side * 0.49).sharp, true);
    assert.equal(seenImage(0, side * 0.51).sharp, false);
  }
  assert.equal(seenImage(0, 0).blur, 0);
  assert.ok(seenImage(0, 3).blur > seenImage(0, 1).blur);
});

test('the Cross hairs and the Reflection blur separately: an eyepiece too far out sharpens a nearer image', () => {
  assert.equal(seenImage(2, 0).sharp, false);
  assert.equal(seenImage(2, -2).sharp, true);
  // An eye that works to focus the Cross hairs focuses what lies beside them too.
  assert.equal(seenImage(-1.5, 0).sharp, true);
});

test('the telescope’s focus in words: a range looks sharp but still shows parallax', () => {
  assert.equal(telescopeFocus(0), 'in focus');
  assert.equal(telescopeFocus(3), 'blurred');
  assert.equal(telescopeFocus(-3), 'blurred');
  // The gap is twice the misfocus: 0.12 mm is 0.06 on the ring, 0.50 mm is 0.25.
  for (const side of [-1, 1]) {
    assert.equal(telescopeFocus(side * 0.05), 'in focus');
    assert.equal(telescopeFocus(side * 0.07), 'sharp, but with parallax');
    assert.equal(telescopeFocus(side * 0.24), 'sharp, but with parallax');
    assert.equal(telescopeFocus(side * 0.26), 'blurred');
  }
});

test('Check passes only a Reflection without parallax, judged against sharp Cross hairs, and never gives a direction', () => {
  assert.equal(telescopeVerdict({ out: 0, delta: 0, card: false }).ok, true);
  const misses = [{ out: 0, delta: 1, card: false }, { out: 0, delta: 0.15, card: false }, { out: 0, delta: 0, card: true },
    { out: 3, delta: 0, card: false }].map(telescopeVerdict);
  assert.ok(misses.every((v) => !v.ok));
  assert.equal(new Set(misses.map((v) => v.text)).size, 4);
  for (const { text } of misses) assert.doesNotMatch(text, /\d|\bmm\b|\bin\b|\bout\b|inward|outward|left|right|farther|nearer/i);
});

test('a line of sight joins its point on the axis to the moved eye, through both lenses', () => {
  const height = lineOfSight(372, 12, 100, 320, 268);
  assert.ok(Math.abs(height(100) - 12) < 1e-9);
  assert.ok(Math.abs(height(372)) < 1e-9);
  const slope = height(371), same = rayToEye(372, slope, 320, 268);
  for (const X of [350, 300, 200]) assert.ok(Math.abs(height(X) - same(X)) < 1e-9);
});
