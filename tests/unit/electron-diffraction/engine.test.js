import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NICKEL, collectorCurrent, layerWaves, measuredCurrent, wavelength, wavelengthNewtonian } from '../../../tools/electron-diffraction/engine.js';

// The Electron Diffraction Tool's physics engine, through its one entry (engine.js), which every
// Mode and test imports. Wavelengths in nm, voltages in V:
//   Newtonian    λ = h / √(2 m e V)                ≈ 1.22643 nm / √(V/volt)
//   relativistic λ = h / √(2 m e V (1 + eV/2mc²)),  2mc²/e = 1 021 998 V.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('an electron accelerated through 54 V has λ = 0.167 nm', () => {
  close(wavelength(54), 0.167, 0.0005, 'λ(54 V), nm');
});

test('at 200 kV, λ is 2.51 pm relativistic and 2.74 pm Newtonian', () => {
  close(wavelength(200e3) * 1000, 2.51, 0.005, 'relativistic λ(200 kV), pm');
  close(wavelengthNewtonian(200e3) * 1000, 2.74, 0.005, 'Newtonian λ(200 kV), pm');
});

test('at the bench tube\'s 2–5 kV, relativity changes λ by under 0.3 %', () => {
  for (const V of [2000, 5000]) assert.ok(1 - wavelength(V) / wavelengthNewtonian(V) < 0.003, `${V} V`);
});

// ── The nickel lobe (Davisson–Germer Mode) ──
// Electrons at normal incidence on Ni(111); the collector swings from φ = 20° to 90°, measured
// from the incoming beam, in the plane of the preset azimuth. Surface rows D = 0.215 nm apart
// send a lobe out at sin φ = λ/D (refraction at the surface keeps the parallel momentum, so the
// angle outside is exact); it exists only once λ < D, above (1.22643/0.215)² ≈ 32.5 V.

/** The current along the arm's whole swing, every 0.1°: [{ phi, i }]. */
const swing = (V, azimuth = NICKEL.presetAzimuth) => Array.from({ length: 701 }, (_, k) => {
  const phi = 20 + k / 10;
  return { phi, i: collectorCurrent(V, phi, azimuth) };
});
/** The angles where the current has a local maximum inside the swing. */
const peaks = (curve) => curve.filter((p, k) => k > 0 && k < curve.length - 1 && p.i > curve[k - 1].i && p.i >= curve[k + 1].i);

test('no lobe below about 32 V: the current only falls as the collector swings out to 90°', () => {
  for (const V of [20, 26, 30, 32]) assert.deepEqual(peaks(swing(V)), [], `${V} V`);
});

test('just above 32 V a lobe appears near 90°', () => {
  const found = peaks(swing(36));
  assert.equal(found.length, 1, 'one lobe at 36 V');
  assert.ok(found[0].phi > 65, `at ${found[0].phi}°`);
});

test('the current\'s maximum, background included, is within 1° of arcsin(λ/D) at 44, 54 and 65 V', () => {
  // Expected (spec): 59° at 44 V, 51° at 54 V, 45° at 65 V.
  for (const [V, expected] of [[44, 59], [54, 51], [65, 45]]) {
    const top = swing(V).reduce((a, b) => (b.i > a.i ? b : a));
    const bragg = Math.asin(wavelength(V) / NICKEL.D) * 180 / Math.PI;
    close(top.phi, bragg, 1, `maximum at ${V} V, degrees`);
    close(bragg, expected, 0.6, `arcsin(λ/D) at ${V} V`);
  }
});

test('the lobe moves inward as V rises', () => {
  const at = (V) => swing(V).reduce((a, b) => (b.i > a.i ? b : a)).phi;
  for (const [lo, hi] of [[40, 50], [50, 60], [60, 80], [80, 105]]) assert.ok(at(hi) < at(lo), `${lo} V → ${hi} V`);
});

// The lobe's strength is the sum of the waves from successive (111) layers (layerWaves), 1 when
// they are all in step. With the inner potential and the stacking shift, the preset azimuth
// brings them into step near 54 V and again near 105 V.

/** The strength at the preset azimuth from `from` to `to` volts, every 0.1 V: [{ V, s }]. */
const strengths = (from, to, azimuth = NICKEL.presetAzimuth) => Array.from({ length: Math.round((to - from) * 10) + 1 }, (_, k) => {
  const V = from + k / 10;
  return { V, s: layerWaves(V, azimuth).strength };
});
const strongest = (list) => list.reduce((a, b) => (b.s > a.s ? b : a));

test('at the preset azimuth the strength peaks at 54 ± 1 V, and again between 100 and 110 V', () => {
  const first = strongest(strengths(33, 90));
  close(first.V, 54, 1, 'first peak, V');
  close(first.s, 1, 0.01, 'in step at the first peak');
  const second = strongest(strengths(90, 110));
  assert.ok(second.V > 100 && second.V < 110, `second peak at ${second.V} V`);
  assert.ok(second.s > 0.95, `in step again: ${second.s}`);
  assert.ok(strongest(strengths(70, 85)).s < 0.3, 'out of step between');
});

test('the other three directions come into step at a different voltage, near 69 V', () => {
  const peak = strongest(strengths(33, 100, 60));
  close(peak.V, 69, 1.5, 'peak at azimuth 60°, V');
});

test('the pattern repeats every 120° of azimuth and not every 60°', () => {
  for (const az of [0, 15, 40, 60, 95]) {
    close(collectorCurrent(54, 51, az + 120), collectorCurrent(54, 51, az), 1e-9, `120° on from ${az}°`);
  }
  const lobe = collectorCurrent(54, 51, 0);
  assert.ok(collectorCurrent(54, 51, 60) < 0.5 * lobe, `60° on: ${collectorCurrent(54, 51, 60)} vs ${lobe}`);
});

test('the layer waves: four layers, each weaker than the one above, each lagging the one above by the same phase', () => {
  const w = layerWaves(54, NICKEL.presetAzimuth);
  assert.equal(w.layers.length, 4);
  for (let n = 1; n < 4; n++) {
    assert.ok(w.layers[n].amplitude < w.layers[n - 1].amplitude, `layer ${n + 1} weaker`);
    const step = w.layers[n].lag - w.layers[n - 1].lag;
    close(step, w.lag, 1e-12, `layer ${n + 1}'s lag`);
  }
  // In step at 54 V: the sum of every layer is as big as the layers can make it.
  close(w.total.amplitude, w.maxAmplitude, 0.01 * w.maxAmplitude, 'sum in step');
  const off = layerWaves(75, NICKEL.presetAzimuth);
  assert.ok(off.total.amplitude < 0.5 * off.maxAmplitude, 'out of step at 75 V');
  close((off.total.amplitude / off.maxAmplitude) ** 2, off.strength, 1e-9, 'strength = (sum / most)²');
});

test('below threshold there is no lobe, so no layer waves', () => {
  assert.equal(layerWaves(30, 0), null);
});

// ── Noise ── measuredCurrent adds Gaussian noise from an injected uniform random source.

/** A seeded uniform random source (mulberry32), so the tests are reproducible. */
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
const samples = (V, phi, random, n = 4000) => Array.from({ length: n }, () => measuredCurrent(V, phi, NICKEL.presetAzimuth, random));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const lobeAt = (V) => Math.asin(wavelength(V) / NICKEL.D) * 180 / Math.PI;

test('the same random source gives the same readings', () => {
  assert.deepEqual(samples(54, 51, seeded(7), 20), samples(54, 51, seeded(7), 20));
});

test('the noise is about 1 % of the 54 V peak, and averages to the noise-free current', () => {
  const peak = collectorCurrent(54, lobeAt(54), 0);
  const xs = samples(54, lobeAt(54), seeded(1));
  close(sd(xs) / peak, 0.01, 0.002, 'σ / peak');
  close(mean(xs), peak, 0.002 * peak, 'mean');
});

test('the lobes at 44 V and 65 V stand clear of the noise, about a quarter of the 54 V lobe', () => {
  const peak54 = collectorCurrent(54, lobeAt(54), 0) - collectorCurrent(30, lobeAt(54), 0);
  for (const V of [44, 65]) {
    const phi = lobeAt(V);
    const lobe = collectorCurrent(V, phi, 0) - collectorCurrent(30, phi, 0); // over the diffuse current alone
    const sigma = sd(samples(V, phi, seeded(V)));
    assert.ok(lobe > 10 * sigma, `${V} V: lobe ${lobe} vs σ ${sigma}`);
    assert.ok(lobe / peak54 > 0.15 && lobe / peak54 < 0.4, `${V} V: ${lobe / peak54} of the 54 V lobe`);
  }
});

test('a measured current is never below zero', () => {
  for (const x of samples(20, 90, seeded(3), 500)) assert.ok(x >= 0);
});

// ── The second set of surface rows ── D/√3 = 0.124 nm apart, 30° in azimuth from the first;
// its lobe exists only once λ < D/√3, above (1.22643·√3/0.215)² ≈ 97.6 V.

test('above about 98 V the rows D/√3 apart send a lobe 30° in azimuth from the first, at sin φ = λ√3/D', () => {
  const second = (V) => Math.asin(wavelength(V) * Math.sqrt(3) / NICKEL.D) * 180 / Math.PI;
  const found = peaks(swing(108, 30)).filter((p) => p.phi > 55);
  assert.equal(found.length, 1, 'one lobe at 108 V, azimuth 30°');
  // Weak and near grazing exit, so the background and the grazing fade pull it in a little more.
  close(found[0].phi, second(108), 2, 'its angle');
  assert.deepEqual(peaks(swing(96, 30)).filter((p) => p.phi > 55), [], 'none at 96 V');
});

test('at the preset azimuth only the first set reaches the collector, up to 110 V', () => {
  for (const V of [100, 105, 110]) assert.equal(peaks(swing(V)).length, 1, `${V} V`);
});
