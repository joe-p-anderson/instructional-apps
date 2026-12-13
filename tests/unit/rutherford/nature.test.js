import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLASHES_PER_S, crossSection, expectedCounts, generateMeasurement, playbackLength } from '../../../tools/rutherford/nature.js';

// The nature engine behind the Counting Mode. For now its cross-section is the analytic
// point-Coulomb Rutherford formula in the fixed-target approximation:
//   dσ/dΩ = (zZe² / 4K)² / sin⁴(θ/2),  e² = 1.43996 MeV·fm,  1 b = 100 fm².

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} vs ${b}`);
const alphaOnGold = (K, angle) => crossSection({ beam: 'alpha', foil: 'Au', K, angle });

test('5 MeV alphas on gold at 90° scatter with the Rutherford cross-section, 5.18 b/sr', () => {
  // (2·79·1.43996 / 20)² / sin⁴45° = 129.41 × 4 = 517.6 fm²/sr
  close(alphaOnGold(5, 90), 517.6, 1e-3, 'σ(90°), fm²/sr');
});

test('at fixed K, the cross-section falls as 1/sin⁴(θ/2) from 10° to 170°', () => {
  const at90 = alphaOnGold(5, 90);
  for (const angle of [10, 30, 60, 120, 150, 170]) {
    const s = Math.sin((angle * Math.PI) / 360);
    close(alphaOnGold(5, angle) * s ** 4, at90 * Math.sin(Math.PI / 4) ** 4, 1e-9, `σ sin⁴(θ/2) at ${angle}°`);
  }
  // A worked ratio: σ(10°)/σ(170°) = (sin 85° / sin 5°)⁴ ≈ 1.707 × 10⁴
  close(alphaOnGold(5, 10) / alphaOnGold(5, 170), 17068, 1e-3, 'σ(10°)/σ(170°)');
});

test('at fixed angle, the cross-section falls as 1/K²: doubling K quarters it', () => {
  for (const angle of [20, 90, 160]) close(alphaOnGold(2, angle) / alphaOnGold(4, angle), 4, 1e-9, `σ(2 MeV)/σ(4 MeV) at ${angle}°`);
  close(alphaOnGold(1, 60) / alphaOnGold(6, 60), 36, 1e-9, 'σ(1 MeV)/σ(6 MeV)');
});

const setup = (extra = {}) => ({ machine: 'tandem', beam: 'alpha', K: 5, foil: 'Au', thickness: 0.05, angle: 45, charge: 0.1, ...extra });

test('expected counts grow in proportion to the preset beam charge', () => {
  const base = expectedCounts(setup());
  assert.ok(base > 0);
  close(expectedCounts(setup({ charge: 1 })), 10 * base, 1e-9, '1 µC vs 0.1 µC');
  close(expectedCounts(setup({ charge: 0.001 })), base / 100, 1e-9, '1 nC vs 0.1 µC');
});

test('expected counts grow in proportion to the foil thickness (atoms per cm²)', () => {
  const base = expectedCounts(setup());
  close(expectedCounts(setup({ thickness: 0.1 })), 2 * base, 1e-9, 'twice as thick');
});

test('expected counts follow the cross-section across angles: back angles count far less', () => {
  close(expectedCounts(setup({ angle: 30 })) / expectedCounts(setup({ angle: 150 })),
    alphaOnGold(5, 30) / alphaOnGold(5, 150), 1e-9, 'counts ratio = σ ratio');
});

// The Measurement generator, with an injected random source (a seeded mulberry32, so every run
// of these tests sees the same numbers).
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

const measure = (s, random) => generateMeasurement({ ...setup(), current: 1, ...s }, random);

test('the same random source gives the same Measurement, and fresh randomness a different one', () => {
  const a = measure({}, seeded(3));
  assert.deepEqual(measure({}, seeded(3)), a);
  assert.notEqual(measure({}, seeded(4)).counts, a.counts);
});

/** Mean and variance of `n` Measurements' counts. */
function moments(s, n, random) {
  const xs = Array.from({ length: n }, () => measure(s, random).counts);
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  return { mean, variance: xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) };
}

test('counts are Poisson: over many Measurements of a few counts, the mean and variance match the expected count', () => {
  const s = { angle: 150, charge: 0.001 }; // ~8 counts
  const mu = expectedCounts({ ...setup(), ...s });
  assert.ok(mu > 1 && mu < 10, `μ = ${mu}`);
  const { mean, variance } = moments(s, 4000, seeded(11));
  close(mean, mu, 0.04, 'mean'); // standard error ≈ 0.6 %
  close(variance, mu, 0.1, 'variance');
});

test('counts are Poisson at tens of counts too, where the sampler changes method', () => {
  const s = { angle: 150, charge: 0.01 }; // ~80 counts
  const mu = expectedCounts({ ...setup(), ...s });
  const { mean, variance } = moments(s, 4000, seeded(13));
  close(mean, mu, 0.01, 'mean'); // standard error ≈ 0.2 %
  close(variance, mu, 0.1, 'variance');
});

test('counts are Poisson for large means too: thousands of counts scatter by √N about the expected count', () => {
  const s = { angle: 60, charge: 1 };
  const mu = expectedCounts({ ...setup(), ...s });
  assert.ok(mu > 1e4, `μ = ${mu}`);
  const { mean, variance } = moments(s, 1000, seeded(12));
  close(mean, mu, 0.002, 'mean'); // standard error ≈ 0.03 %
  close(variance, mu, 0.15, 'variance');
});

test('beam time is the preset charge over the beam current', () => {
  assert.equal(measure({ charge: 0.1, current: 1 }, seeded(1)).beamTime, 100); // 0.1 µC at 1 nA
  assert.equal(measure({ charge: 10, current: 1 }, seeded(1)).beamTime, 10000);
});

test('hit times for the animation are in order inside the beam time, one per count while the playback can show them all', () => {
  const m = measure({ angle: 150, charge: 0.001 }, seeded(5)); // a few counts in 1 s of beam
  assert.ok(m.counts > 0 && m.counts <= FLASHES_PER_S * playbackLength(m.beamTime));
  assert.equal(m.hits.length, m.counts);
  m.hits.forEach((t, i) => assert.ok(t >= (m.hits[i - 1] ?? 0) && t <= m.beamTime, `hit ${i} at ${t}`));
});

test('a busy Measurement thins its hit times to the flashes the playback can show, 25 per second of playback', () => {
  const m = measure({ angle: 20, charge: 1 }, seeded(6));
  const cap = Math.round(FLASHES_PER_S * playbackLength(m.beamTime));
  assert.ok(m.counts > cap);
  assert.equal(m.hits.length, cap);
  m.hits.forEach((t, i) => assert.ok(t >= (m.hits[i - 1] ?? 0) && t <= m.beamTime));
});

test('playback lasts 2 s up to a minute of beam time, rises smoothly with log beam time, and lasts 15 s from 3 h', () => {
  assert.equal(playbackLength(1), 2);
  assert.equal(playbackLength(60), 2);
  assert.equal(playbackLength(3 * 3600), 15);
  assert.equal(playbackLength(86400), 15);
  close(playbackLength(60 * Math.sqrt(180)), 8.5, 1e-9, 'midway in log T'); // x = ½: 2 + 13·½
  let last = 2;
  for (let T = 60; T <= 3 * 3600; T *= 1.1) {
    const L = playbackLength(T);
    assert.ok(L >= last, `L(${T}) = ${L}`);
    last = L;
  }
});
