import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLASHES_PER_S, atomsPerCm2, crossSection, detectedParticles, recordedCounts, windowCrossSection, expectedCounts, generateMeasurement, playbackLength, rutherford } from '../../../tools/rutherford/nature.js';
import { E_CHARGE_C } from '../../../tools/rutherford/particles.js';

// The nature engine behind the Counting Mode: kinematics, detection, the collimator, counting.
// Its elastic amplitude (partial waves, ticket 06) is tested in partial-waves.test.js; well below
// the barrier it is point-Coulomb (Rutherford) scattering, with relativistic two-body kinematics,
// which is what most tests here use: the lab cross-section sums the scattered beam particles
// that reach the detector (on each branch); recoiling target nuclei are not counted (instructor's
// decision, 2026-12-13). The analytic formula in the fixed-target limit is
//   dσ/dΩ = (zZe² / 4K)² / sin⁴(θ/2),  e² = 1.43996 MeV·fm,  1 b = 100 fm².

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} vs ${b}`);
const alphaOnGold = (K, angle) => crossSection({ beam: 'alpha', foil: 'Au', K, angle });

test('the analytic Rutherford formula: 5 MeV alphas on gold at 90° scatter with 5.18 b/sr', () => {
  // (2·79·1.43996 / 20)² / sin⁴45° = 129.41 × 4 = 517.6 fm²/sr
  close(rutherford(2, 79, 5, 90), 517.6, 1e-3, 'σ(90°), fm²/sr');
  // A worked ratio: σ(10°)/σ(170°) = (sin 85° / sin 5°)⁴ ≈ 1.707 × 10⁴
  close(rutherford(2, 79, 5, 10) / rutherford(2, 79, 5, 170), 17068, 1e-3, 'σ(10°)/σ(170°)');
});

test('α on gold on the tandem scatters within 0.5 % of the fixed-target Rutherford formula from 10° to 170°', () => {
  for (const K of [1, 5]) {
    for (let angle = 10; angle <= 170; angle += 10) close(alphaOnGold(K, angle), rutherford(2, 79, K, angle), 5e-3, `${K} MeV, ${angle}°`);
  }
});

test('p on gold is within 1 % of the fixed-target limit at every arm angle across the tandem\'s range', () => {
  for (const K of [0.5, 1, 2, 3]) {
    for (let angle = 10; angle <= 170; angle += 5) {
      close(crossSection({ beam: 'p', foil: 'Au', K, angle }), rutherford(1, 79, K, angle), 0.01, `${K} MeV, ${angle}°`);
    }
  }
});

test('at fixed angle, the cross-section falls as 1/K²: doubling K quarters it', () => {
  for (const angle of [20, 90, 160]) close(alphaOnGold(2, angle) / alphaOnGold(4, angle), 4, 2e-3, `σ(2 MeV)/σ(4 MeV) at ${angle}°`);
  close(alphaOnGold(1, 60) / alphaOnGold(6, 60), 36, 3e-3, 'σ(1 MeV)/σ(6 MeV)');
});

test('16O on carbon sends no beam particles past about 48.6° lab, and two branches of them below it', () => {
  for (const K of [2, 15, 400]) {
    for (const angle of [49, 60, 90, 120, 170]) {
      assert.deepEqual(detectedParticles({ beam: 'O16', foil: 'C', K, angle }), [], `${K} MeV at ${angle}°`);
      assert.equal(crossSection({ beam: 'O16', foil: 'C', K, angle }), 0, `σ, ${K} MeV at ${angle}°`);
    }
  }
  assert.equal(detectedParticles({ beam: 'O16', foil: 'C', K: 15, angle: 30 }).length, 2);
  assert.equal(detectedParticles({ beam: 'O16', foil: 'C', K: 15, angle: 48 }).length, 2);
});

test('12C on carbon gives nothing past 90° lab', () => {
  for (const K of [2, 12, 300]) {
    for (const angle of [90.5, 100, 135, 170]) assert.equal(crossSection({ beam: 'C12', foil: 'C', K, angle }), 0, `${K} MeV at ${angle}°`);
  }
});

// The non-relativistic lab-frame Rutherford cross-section for a recoiling target, x = m1/m2 < 1:
//   (zZe²/4K)² · 4/sin⁴θ · (√(1 − x² sin²θ) + cos θ)² / √(1 − x² sin²θ).
const labRutherford = (z, Z, K, angle, x) => {
  const t = (angle * Math.PI) / 180;
  const root = Math.sqrt(1 - (x * Math.sin(t)) ** 2);
  return ((z * Z * 1.43996) / (4 * K)) ** 2 * (4 / Math.sin(t) ** 4) * (root + Math.cos(t)) ** 2 / root;
};

test('the detector counts only scattered beam particles: α on aluminium at forward angles is the lab Rutherford value, with no aluminium recoils added', () => {
  const x = 4.0026 / 26.9815;
  for (const angle of [20, 30, 45, 60]) {
    close(crossSection({ beam: 'alpha', foil: 'Al', K: 2, angle }), labRutherford(2, 13, 2, angle, x), 2e-3, `2 MeV, ${angle}°`);
  }
  // 6 MeV, 60°: just above the barrier the nucleus absorbs a little, so slightly below Rutherford
  // (counting the Al recoils as well would put it at about 3.8 times Rutherford).
  const ratio = crossSection({ beam: 'alpha', foil: 'Al', K: 6, angle: 60 }) / rutherford(2, 13, 6, 60);
  assert.ok(ratio > 0.85 && ratio < 1, `6 MeV, 60°: σ/σ_R = ${ratio}`);
});

test('well below the barrier, counts per atom and per beam particle scale as Z² of the target and z² of the beam', () => {
  const perAtomPerParticle = (s) => {
    const full = { machine: 'tandem', K: 3, angle: 90, charge: 1, collimator: 'wide', current: 1, ...s };
    const particles = (full.charge * 1e-6) / ({ p: 1, alpha: 2 }[full.beam] * E_CHARGE_C);
    return expectedCounts(full) / (particles * atomsPerCm2(full.foil, full.thickness));
  };
  for (const angle of [30, 90, 150]) {
    const au = perAtomPerParticle({ beam: 'p', foil: 'Au', thickness: 0.02, angle });
    close(perAtomPerParticle({ beam: 'p', foil: 'Ag', thickness: 0.02, angle }) / au, (47 / 79) ** 2, 0.01, `Ag/Au at ${angle}°`);
    close(perAtomPerParticle({ beam: 'p', foil: 'Cu', thickness: 0.02, angle }) / au, (29 / 79) ** 2, 0.01, `Cu/Au at ${angle}°`);
    close(perAtomPerParticle({ beam: 'alpha', foil: 'Au', thickness: 0.01, angle }) / au, 4, 0.01, `α/p on Au at ${angle}°`);
  }
});

const setup = (extra = {}) => ({ machine: 'tandem', beam: 'alpha', K: 5, foil: 'Au', thickness: 0.05, angle: 45, charge: 0.1, collimator: 'wide', ...extra });

test('expected counts grow in proportion to the preset beam charge', () => {
  const base = expectedCounts(setup());
  assert.ok(base > 0);
  close(expectedCounts(setup({ charge: 1 })), 10 * base, 1e-9, '1 µC vs 0.1 µC');
  close(expectedCounts(setup({ charge: 0.001 })), base / 100, 1e-9, '1 nC vs 0.1 µC');
});

test('expected counts grow in proportion to the foil thickness, within a few per cent at the bottom of the tandem\'s range', () => {
  // The thicker foil slows the beam a little more, so it counts slightly more than in proportion.
  const at = (K, thickness) => expectedCounts(setup({ K, thickness }));
  close(at(5, 0.05) / at(5, 0.02), 2.5, 0.01, '5 MeV α, Au 0.05 vs 0.02 µm');
  const low = at(1, 0.05) / at(1, 0.01);
  assert.ok(low > 5 && low < 5 * 1.04, `1 MeV α, Au 0.05 vs 0.01 µm: ${low}`);
});

test('expected counts use the beam\'s mean energy in the foil, below K', () => {
  // 1 MeV α lose 37.6 keV in 0.05 µm of gold (ASTAR): mean energy 0.981 MeV, so σ rises by (1/0.981)²
  close(expectedCounts(setup({ K: 1 })) / atomsPerCm2('Au', 0.05), expectedCounts(setup({ K: 1, thickness: 0.01 })) / atomsPerCm2('Au', 0.01) * 1.031, 0.005, 'thick vs thin foil per atom');
});

test('expected counts follow the cross-section across angles: back angles count far less', () => {
  const narrow = (angle) => expectedCounts(setup({ angle, collimator: 'narrow' }));
  close(narrow(30) / narrow(150), alphaOnGold(5, 30) / alphaOnGold(5, 150), 1e-3, 'counts ratio = σ ratio');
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

// ── Rate and resolution: the collimator, the beam current and the counter's dead time ──

test('averaging over the collimator approaches the point cross-section as the window narrows: the bias falls as the half-width squared', () => {
  const s = { beam: 'alpha', foil: 'Au', K: 5, angle: 20 };
  const bias = (collimator) => windowCrossSection({ ...s, collimator }) / crossSection(s) - 1;
  const [wide, medium, narrow] = ['wide', 'medium', 'narrow'].map(bias);
  assert.ok(wide > 0, `1/sin⁴ is convex, so the window reads high: ${wide}`);
  close(wide / medium, (2.5 / 1) ** 2, 0.05, 'Wide over Medium');
  close(medium / narrow, (1 / 0.25) ** 2, 0.05, 'Medium over Narrow');
  assert.ok(Math.abs(narrow) < 1e-3, `Narrow reads the point value: ${narrow}`);
});

test('on a flat cross-section a wider window counts in proportion to its solid angle: Wide counts 100 times Narrow', () => {
  // Near 180° the cross-section is flat; the apertures' solid angles go as the half-width squared,
  // (2.5° / 0.25°)² = 100.
  const s = setup({ beam: 'p', K: 2, angle: 170 });
  close(expectedCounts({ ...s, collimator: 'wide' }) / expectedCounts({ ...s, collimator: 'narrow' }), 100, 0.005, 'Wide over Narrow');
  close(expectedCounts({ ...s, collimator: 'medium' }) / expectedCounts({ ...s, collimator: 'narrow' }), 16, 0.005, 'Medium over Narrow');
});

test('the counter loses counts by the non-paralysable formula m = n / (1 + nτ), τ = 10 µs: at 100 kHz it records half', () => {
  assert.equal(recordedCounts(100000, 1), 50000); // n τ = 1
  assert.equal(recordedCounts(1000, 1), 990); // 1000 / 1.01 = 990.1: 1 % lost at 1 kHz
  assert.equal(recordedCounts(25, 3600), 25); // a slow back-angle Measurement loses nothing
  assert.equal(recordedCounts(0, 0.001), 0);
});

/** The beam current (nA) that sends counts at `rate` per second (before dead time) for Setup s. */
const currentFor = (s, rate) => (s.charge * 1000 * rate) / expectedCounts(s);

test('a Measurement records its counts through the dead time: at a true 100 kHz it keeps about half', () => {
  const s = setup({ angle: 20, charge: 1 });
  const m = generateMeasurement({ ...s, current: currentFor(s, 100000) }, seeded(21));
  close(m.counts, expectedCounts(s) / 2, 0.01, 'recorded counts');
});

test('the rate-high flag sets when the recorded rate passes 5 kHz, and not below it', () => {
  const s = setup({ angle: 20, charge: 1 });
  // True rates that record about 6 kHz and 4 kHz: n = m / (1 − mτ).
  const at = (recorded) => generateMeasurement({ ...s, current: currentFor(s, recorded / (1 - recorded * 10e-6)) }, seeded(31));
  const high = at(6000);
  const low = at(4000);
  close(high.counts / high.beamTime, 6000, 0.01, 'recorded rate, high');
  close(low.counts / low.beamTime, 4000, 0.01, 'recorded rate, low');
  assert.equal(high.rateHigh, true);
  assert.equal(low.rateHigh, false);
});
