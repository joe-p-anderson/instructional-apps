// The aether engine's noisy readings and CSV text (the engine seam, tools/aether/engine.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIZEAU, MM, fizeauCsv, mmCsv, noisyReading } from '../../../tools/aether/engine.js';

// A small seeded uniform source on [0, 1) (mulberry32), so the tests can inject randomness.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('a noisy reading with an injected random source is reproducible, and σ = 0 gives the nature value', () => {
  const a = seeded(42);
  const b = seeded(42);
  const first = Array.from({ length: 5 }, () => noisyReading(0.4, 0.05, a));
  const again = Array.from({ length: 5 }, () => noisyReading(0.4, 0.05, b));
  assert.deepEqual(first, again);
  assert.ok(first.some((r) => r !== 0.4), 'the readings are not all the nature value');
  assert.equal(new Set(first).size, 5, 'each draw is fresh');
  assert.equal(noisyReading(0.4, 0, seeded(1)), 0.4);
});

test('a random source that returns 0 still gives a finite reading', () => {
  assert.ok(Number.isFinite(noisyReading(0.4, 0.05, () => 0)));
});

test('over many draws the readings centre on the nature value with standard deviation σ', () => {
  const random = seeded(2026);
  const N = 20000;
  const sigma = 0.05;
  const xs = Array.from({ length: N }, () => noisyReading(0.4, sigma, random));
  const mean = xs.reduce((s, x) => s + x, 0) / N;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (N - 1));
  // The mean's standard error is σ/√N ≈ 0.00035; allow 4 of them. The sd's is about σ/√(2N) ≈ 0.5%.
  assert.ok(Math.abs(mean - 0.4) < 0.0015, `mean ${mean}`);
  assert.ok(Math.abs(sd / sigma - 1) < 0.03, `sd ${sd}`);
  // Gaussian, not uniform: about 68% within ±σ and 95% within ±2σ.
  const within = (k) => xs.filter((x) => Math.abs(x - 0.4) <= k * sigma).length / N;
  assert.ok(Math.abs(within(1) - 0.6827) < 0.015, `±σ ${within(1)}`);
  assert.ok(Math.abs(within(2) - 0.9545) < 0.01, `±2σ ${within(2)}`);
});

test('the Fizeau CSV text has a short header with L, λ and n (no spacing), then v (m/s) and shift on reversal (mm) columns', () => {
  const text = fizeauCsv([{ v: 7.06, shift: 0.1323456 }, { v: 3.5, shift: -0.0071 }], FIZEAU);
  assert.equal(text, [
    '# Fizeau readings: L = 1.487 m (each arm), λ = 526 nm, n = 1.333',
    'v (m/s),shift on reversal (mm)',
    '7.06,0.1323',
    '3.5,-0.0071',
  ].join('\n'));
});

test('the Fizeau CSV text with no readings is the header alone', () => {
  assert.equal(fizeauCsv([], { L: 2, lambda: 500e-9, n: 1.5 }),
    '# Fizeau readings: L = 2 m (each arm), λ = 500 nm, n = 1.5\nv (m/s),shift on reversal (mm)');
});

test('the M–M CSV text has a short header with L, λ, v and n, then mark, θ (degrees) and reading (mm), one row per reading in recorded order', () => {
  // Two turns' worth at mark 4: both readings stay, so a student can find each mark's spread.
  const text = mmCsv([{ mark: 4, theta: 67.5, reading: 0.2734 }, { mark: 1, theta: 0, reading: -0.0451 },
    { mark: 16, theta: 337.5, reading: 1.1 }, { mark: 4, theta: 67.5, reading: 0.2512 }], MM);
  assert.equal(text, [
    '# Michelson–Morley readings: L = 11 m (each arm), λ = 550 nm, v = 30 km/s (aether wind), n = 1 (air)',
    'mark,θ (degrees),reading (mm)',
    '4,67.5,0.273',
    '1,0,-0.045',
    '16,337.5,1.1',
    '4,67.5,0.251',
  ].join('\n'));
  assert.equal(mmCsv([], { L: 1.2, lambda: 589e-9, v: 3e4 }),
    '# Michelson–Morley readings: L = 1.2 m (each arm), λ = 589 nm, v = 30 km/s (aether wind), n = 1 (air)\n'
    + 'mark,θ (degrees),reading (mm)');
});
