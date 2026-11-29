import { test } from 'node:test';
import assert from 'node:assert/strict';
import { A_CRYSTAL, A_MAX, A_MIN, ATOMIC_LEVELS, MANY, splitLevels } from '../../../tools/semiconductors/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const spacings = Array.from({ length: 40 }, (_, i) => A_MIN + ((A_MAX - A_MIN) * i) / 39);

test('the real crystal spacing lies inside the spacing range', () => {
  assert.ok(A_MIN < A_CRYSTAL && A_CRYSTAL < A_MAX);
});

test('one atom keeps each atomic level as a single, unsplit level', () => {
  const r = splitLevels(1, A_CRYSTAL);
  assert.equal(r.bands.length, ATOMIC_LEVELS.length);
  r.bands.forEach((b, i) => {
    assert.deepEqual(b.levels, [ATOMIC_LEVELS[i].E]);
    assert.equal(b.width, 0);
  });
  close(r.gap, ATOMIC_LEVELS[1].E - ATOMIC_LEVELS[0].E, 1e-12, 'gap is the atomic level spacing');
});

test('N atoms split each atomic level into N distinct levels, centred on it', () => {
  for (const N of [2, 4, 8, 16]) {
    const r = splitLevels(N, A_CRYSTAL);
    r.bands.forEach((b, i) => {
      assert.equal(b.levels.length, N, `N = ${N}`);
      assert.equal(new Set(b.levels.map((E) => E.toFixed(9))).size, N, 'distinct');
      const mean = b.levels.reduce((s, E) => s + E, 0) / N;
      close(mean, ATOMIC_LEVELS[i].E, 1e-9, 'centred on the atomic level');
      close(b.width, Math.max(...b.levels) - Math.min(...b.levels), 1e-12, 'width is the spread');
      close(b.bottom, Math.min(...b.levels), 1e-12);
      close(b.top, Math.max(...b.levels), 1e-12);
    });
  }
});

test('two atoms split a level symmetrically into a bonding and an antibonding pair', () => {
  const [lower] = splitLevels(2, A_CRYSTAL).bands;
  const d = lower.levels.map((E) => E - ATOMIC_LEVELS[0].E).sort((a, b) => a - b);
  close(d[0], -d[1], 1e-12, 'symmetric');
});

test('the splitting spreads monotonically as the spacing shrinks', () => {
  for (const N of [2, 4, 8, MANY]) {
    for (let k = 0; k < ATOMIC_LEVELS.length; k++) {
      const widths = spacings.map((a) => splitLevels(N, a).bands[k].width);
      for (let i = 1; i < widths.length; i++) assert.ok(widths[i] < widths[i - 1], `N = ${N}, level ${k}, a = ${spacings[i]}`);
    }
  }
});

test('far apart, the atoms barely interact: every split level is close to its atomic level', () => {
  for (const b of splitLevels(16, A_MAX).bands) assert.ok(b.width < 0.05, `width ${b.width}`);
});

test('more atoms fill the same range more densely, approaching the band at "many"', () => {
  for (let k = 0; k < ATOMIC_LEVELS.length; k++) {
    const widths = [1, 2, 4, 8, 16].map((N) => splitLevels(N, A_CRYSTAL).bands[k].width);
    for (let i = 1; i < widths.length; i++) assert.ok(widths[i] > widths[i - 1]);
    const band = splitLevels(MANY, A_CRYSTAL).bands[k];
    assert.ok(widths.at(-1) < band.width);
    close(widths.at(-1), band.width, 0.05 * band.width, '16 atoms already nearly fill the band');
  }
});

test('at "many" the levels merge into bands: extents and no individual levels', () => {
  const r = splitLevels(MANY, A_CRYSTAL);
  assert.equal(r.many, true);
  for (const [i, b] of r.bands.entries()) {
    assert.deepEqual(b.levels, []);
    assert.ok(b.bottom < ATOMIC_LEVELS[i].E && ATOMIC_LEVELS[i].E < b.top, 'the band surrounds its atomic level');
    close(b.width, b.top - b.bottom, 1e-12);
  }
});

test('at "many" a gap separates the bands across the whole spacing range, narrowing as the spacing shrinks', () => {
  const gaps = spacings.map((a) => {
    const r = splitLevels(MANY, a);
    close(r.gap, r.bands[1].bottom - r.bands[0].top, 1e-12, 'gap is the space between the bands');
    return r.gap;
  });
  for (const g of gaps) assert.ok(g > 0);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1]);
});

test('at the crystal spacing the gap is about 1 eV, a semiconductor-sized gap', () => {
  const { gap } = splitLevels(MANY, A_CRYSTAL);
  assert.ok(gap > 0.5 && gap < 2, `gap ${gap}`);
});

test('the spacing is clamped to the range and N to at least one atom', () => {
  assert.deepEqual(splitLevels(4, 0.1), splitLevels(4, A_MIN));
  assert.deepEqual(splitLevels(4, 99), splitLevels(4, A_MAX));
  assert.deepEqual(splitLevels(0, A_CRYSTAL), splitLevels(1, A_CRYSTAL));
});
