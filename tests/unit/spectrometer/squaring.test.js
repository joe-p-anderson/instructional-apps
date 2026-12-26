// The Spectrometer Tool's engine: squaring the telescope and the prism.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleError, correctAt, drawStart, FIELD_RADIUS, gapAtHairs, isSquare, reflectionOffset, reflectionPlace, SCREWS, squaringAssumed,
  squaringVerdict, tiltsFrom, turnScrew } from '../../../tools/spectrometer/engine.js';

const LEVEL = { telescope: 4, faces: [0, 0, 0] }; // the spec's reference case, arcminutes
const FACES = [1, 2, 3];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const near = (a, b, within) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b} within ${within}`);
/** The tilts after so many trips round the prism, a share of each correction made at the telescope. */
function trips(tilts, share, n) {
  for (let k = 0; k < n; k += 1) for (const face of FACES) tilts = correctAt(tilts, face, share);
  return tilts;
}
const starts = Array.from({ length: 200 }, (_, i) => i * 7919 + 3).flatMap((seed) => [1, 2, 3].map((n) => drawStart(seed, n).tilts));

test('the Reflection lies off by twice the telescope’s tilt and the face’s together', () => {
  assert.equal(reflectionOffset({ telescope: 4, faces: [3, -5, 2] }, 1), 14);
  assert.equal(reflectionOffset({ telescope: 4, faces: [3, -5, 2] }, 2), -2);
  // 10′ of beam over the objective's 200 mm is 0.58 mm at the Cross hairs.
  near(gapAtHairs(10), 0.582, 0.001);
});

test('raising table screw O raises the Reflection, and tilts the other two faces half as much the other way', () => {
  const { tilts, turns } = turnScrew(LEVEL, 'table', 2, 0.5); // 20′ a turn
  assert.equal(turns, 0.5);
  assert.deepEqual(tilts, { telescope: 4, faces: [-5, 10, -5] });
  assert.ok(reflectionOffset(tilts, 2) > reflectionOffset(LEVEL, 2));
});

test('raising telescope screw P lowers the Reflection, with the hinge at the front', () => {
  const { tilts } = turnScrew(LEVEL, 'telescope', 1, 0.5);
  assert.deepEqual(tilts, { telescope: -6, faces: [0, 0, 0] });
  assert.ok(reflectionOffset(tilts, 1) < reflectionOffset(LEVEL, 1));
  assert.match(squaringAssumed(), /hinged at the front, with P toward the eyepiece, so raising P lowers the reflection/);
});

test('with the hinge at the other end, the direction and the words turn round together', () => {
  assert.equal(turnScrew(LEVEL, 'telescope', 1, 0.5, 'eyepiece').tilts.telescope, 14);
  assert.match(squaringAssumed('eyepiece'), /hinged near the eyepiece, with P toward the front, so raising P raises the reflection/);
});

test('whatever is turned, the face tilts add to zero', () => {
  for (const start of starts) {
    let tilts = start;
    near(sum(tilts.faces), 0, 1e-9);
    for (const [screw, face, turns] of [['table', 1, 0.37], ['telescope', 2, -1.03], ['table', 3, -2.99], ['table', 2, 3]]) {
      ({ tilts } = turnScrew(tilts, screw, face, turns));
      near(sum(tilts.faces), 0, 1e-9);
    }
  }
});

test('a screw stops at its end, and says how far it went; turning it back returns every tilt', () => {
  const far = turnScrew({ telescope: 40, faces: [50, -25, -25] }, 'table', 1, 3);
  assert.deepEqual(far, { tilts: { telescope: 40, faces: [60, -30, -30] }, turns: 0.5 });
  assert.equal(turnScrew({ telescope: 40, faces: [0, 0, 0] }, 'telescope', 1, -3).turns, -0.5);
  assert.deepEqual(turnScrew(far.tilts, 'table', 1, -0.5).tilts, { telescope: 40, faces: [50, -25, -25] });
});

test('the reference case: half at each leaves 0.63′, 0.04′ and 0.002′ of telescope tilt after each trip', () => {
  near(Math.abs(trips(LEVEL, 0.5, 1).telescope), 0.63, 0.006);
  near(Math.abs(trips(LEVEL, 0.5, 2).telescope), 0.04, 0.006);
  near(Math.abs(trips(LEVEL, 0.5, 3).telescope), 0.002, 0.0006);
});

test('correcting only at the table leaves the telescope’s tilt unchanged, and never squares it', () => {
  assert.equal(trips(LEVEL, 0, 4).telescope, 4);
  assert.equal(isSquare(trips(LEVEL, 0, 4)), false);
  for (const start of starts) {
    assert.equal(isSquare(trips(start, 0, 8)), false);
    assert.equal(isSquare(trips(start, 1, 8)), false); // nor does the telescope alone, with the table leaning
  }
});

test('half at each squares every start within three trips', () => {
  for (const start of starts) assert.equal(isSquare(trips(start, 0.5, 3)), true);
});

test('one matched face with a tilted telescope is not square', () => {
  const tilts = correctAt(LEVEL, 1, 0);
  assert.equal(reflectionOffset(tilts, 1), 0);
  assert.equal(reflectionPlace(tilts, 1), 'on the cross hairs');
  assert.equal(isSquare(tilts), false);
});

test('square means the telescope’s tilt and all three gaps within 2′', () => {
  assert.equal(isSquare({ telescope: 1, faces: [0, 0, 0] }), true);
  assert.equal(isSquare({ telescope: 0, faces: [1, -0.5, -0.5] }), true);
  assert.equal(isSquare({ telescope: 0, faces: [1.1, -0.5, -0.6] }), false);
  assert.equal(isSquare({ telescope: 1.1, faces: [0, 0, 0] }), false);
});

test('where the Reflection lies, in words', () => {
  const at = (telescope) => reflectionPlace({ telescope, faces: [0, 0, 0] }, 1);
  assert.deepEqual([at(5), at(-5), at(1), at(52), at(-52)],
    ['above the cross hairs', 'below the cross hairs', 'on the cross hairs', 'out of view', 'out of view']);
});

test('no start is square, each part is 10′ to 20′ off, and a matched first face leaves the second clearly off', () => {
  for (const tilts of starts) {
    assert.ok(Math.abs(tilts.telescope) >= 10 && Math.abs(tilts.telescope) <= 20);
    const lean = Math.sqrt(sum(tilts.faces.map((p) => p * p)) * 2 / 3); // the table's, whichever way it leans
    assert.ok(lean > 9.8 && lean < 20.2, `${lean}`);
    assert.equal(isSquare(tilts), false);
    assert.ok(Math.abs(reflectionOffset(tilts, 1)) > 15);
    for (const share of [0, 0.5, 1]) assert.ok(Math.abs(reflectionOffset(correctAt(tilts, 1, share), 2)) > 11.5);
  }
});

test('however the match at face 1 is split between the two screws, face 2 is left clearly off', () => {
  for (const tilts of starts) {
    for (let share = 0; share <= 1; share += 0.05) {
      assert.ok(Math.abs(reflectionOffset(correctAt(tilts, 1, share), 2)) > 11.5, `${JSON.stringify(tilts)}, ${share}`);
    }
  }
});

test('the Reflection stays in the field from every start, however it is corrected', () => {
  for (const start of starts) {
    for (const share of [0, 0.5, 1]) {
      let tilts = start;
      for (const face of [...FACES, ...FACES, ...FACES]) {
        assert.ok(Math.abs(gapAtHairs(reflectionOffset(tilts, face))) < FIELD_RADIUS);
        tilts = correctAt(tilts, face, share);
      }
    }
  }
});

test('tilts from a file or a Setup are kept if they can be, and always made to add to zero', () => {
  const start = { telescope: 12, faces: [10, -4, -6] };
  assert.deepEqual(tiltsFrom({}, start), start);
  assert.deepEqual(tiltsFrom({ telescopeTilt: -3.4, tableTilt1: 1, tableTilt2: 2, tableTilt3: -3 }, start), { telescope: -3.4, faces: [1, 2, -3] });
  assert.deepEqual(tiltsFrom({ tableTilt2: 8 }, start), { telescope: 12, faces: [-4, 8, -4] }); // the others share what is left
  assert.deepEqual(tiltsFrom({ telescopeTilt: 'high', tableTilt1: '', tableTilt3: null }, start), start);
  near(sum(tiltsFrom({ tableTilt1: 5, tableTilt2: 5, tableTilt3: 5 }, start).faces), 0, 1e-9);
  assert.equal(tiltsFrom({ telescopeTilt: 999 }, start).telescope, 50);
});

test('Check says no more than what a student could see, and nothing until it is in focus', () => {
  const check = (more) => squaringVerdict({ out: 0, delta: 0, tilts: LEVEL, face: 1, arrivals: 1, turned: { telescope: false, table: false }, ...more });
  assert.deepEqual(check(), { ok: false, text: 'At face 1 the reflection isn’t on the cross hairs.' });
  assert.deepEqual(check({ tilts: correctAt(LEVEL, 1, 0) }),
    { ok: false, text: 'Face 1 matches. That doesn’t prove the instrument is square: see what the other faces do.' });
  const square = check({ tilts: { telescope: 0, faces: [0, 0, 0] } });
  assert.deepEqual(square, { ok: true, text: 'Square. The reflection stays on the cross hairs at all three faces.' });
  assert.match(check({ out: 3 }).text, /cross hairs are blurred.*Set the eyepiece first/);
  assert.deepEqual(check({ delta: 2, tilts: { telescope: 0, faces: [0, 0, 0] } }),
    { ok: false, text: 'The reflection is blurred, so where it lies is hard to judge. Focus the telescope first.' });
});

test('after four arrivals, Check says if only one kind of screw has been turned', () => {
  const check = (arrivals, turned) => squaringVerdict({ out: 0, delta: 0, tilts: LEVEL, face: 1, arrivals, turned }).text;
  assert.doesNotMatch(check(3, { telescope: false, table: true }), /So far/);
  assert.match(check(4, { telescope: false, table: true }), /So far you have turned only the table screws\.$/);
  assert.match(check(4, { telescope: true, table: false }), /So far you have turned only the telescope screw\.$/);
  assert.doesNotMatch(check(4, { telescope: true, table: true }), /So far/);
  assert.doesNotMatch(check(4, { telescope: false, table: false }), /So far/);
});

test('small tilts barely change a measured angle: 10′ opposite ways costs about 0.02′, and 1° about 0.6′', () => {
  near(Math.abs(angleError(120, 10, -10)), 0.02, 0.005);
  near(Math.abs(angleError(120, 60, -60)), 0.6, 0.02);
});

test('the slider’s finest step is finer than square', () => {
  assert.ok(SCREWS.step * SCREWS.perTurn < 0.5);
});
