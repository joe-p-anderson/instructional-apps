// The aether engine's Michelson–Morley pieces (the engine seam, tools/aether/engine.js): the exact
// fringe shift ΔN(θ) as the slab turns, the normalization of an M–M prediction, and the M–M CSV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, MM, mmFactor, mmPeakToPeak, mmShift, model } from '../../../tools/aether/engine.js';
import { PREDICTIONS, mmCurvePoints, readPrediction } from '../../../tools/aether/predictions.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const deg = (d) => (d * Math.PI) / 180;
const thetas = Array.from({ length: 73 }, (_, i) => deg(5 * i)); // 0° to 360° every 5°

test('the exact M–M shift has period 180°, and its peak-to-peak value is 2Lv²/(λc²)', () => {
  // A shorter arm and a faster wind than the historical ones, and an off-axis wind, so the
  // check is not tied to the defaults: L = 1.2 m (Michelson 1881), v = 100 km/s, λ = 600 nm.
  const setup = { L: 1.2, v: 1e5, lambda: 600e-9, phi: deg(30) };
  for (const th of thetas) {
    close(mmShift('stationary', th + Math.PI, setup), mmShift('stationary', th, setup), 1e-12, `θ ${th}`);
  }
  const shifts = thetas.map((th) => mmShift('stationary', th, setup));
  const pp = Math.max(...shifts) - Math.min(...shifts);
  // 2Lv²/(λc²) = 2·1.2·1e10 / (600e-9 · 8.98755e16) = 0.445058 fringe.
  close(pp, 0.445058, 1e-5, 'peak-to-peak');
  // The exact value differs from the second-order formula only at order β² ≈ 1e-7 relative.
  close(pp, (2 * 1.2 * 1e10) / (600e-9 * C * C), 1e-6, 'against the second-order formula');
  // The largest shift is with an arm along the wind (θ = φ), the smallest a quarter turn on.
  close(mmShift('stationary', deg(30), setup), 0.445058 / 2, 1e-5, 'at θ = φ');
  close(mmShift('stationary', deg(120), setup), -0.445058 / 2, 1e-5, 'at θ = φ + 90°');
});

test('the historical setup (L = 11 m, v = 30 km/s, λ = 550 nm) gives about 0.4 fringe', () => {
  assert.deepEqual({ L: MM.L, v: MM.v, lambda: MM.lambda }, { L: 11, v: 30e3, lambda: 550e-9 });
  const shifts = thetas.map((th) => mmShift('fresnel', th, MM));
  // 2·11·9e8 / (550e-9 · 8.98755e16) = 0.400554 fringe.
  close(Math.max(...shifts) - Math.min(...shifts), 0.400554, 1e-5, 'Fresnel');
  close(mmShift('stationary', deg(17), MM), mmShift('fresnel', deg(17), MM), 1e-15, 'Fresnel drag is nil in air');
});

test('the null Models (Total drag, Lorentz/Einstein) give 0 at every θ', () => {
  for (const id of ['total', 'lorentz']) {
    for (const th of thetas) assert.equal(mmShift(id, th, MM), 0, `${id} at ${th}`);
  }
});

test('a normalized M–M prediction becomes the cos 2θ fringe curve the plot draws, and back again', () => {
  // 1 means the full second-order peak-to-peak, 2Lv²/(λc²): 0.400554 fringe at the historical setup.
  close(mmPeakToPeak(1, MM), 0.400554, 1e-5, 'k = 1');
  close(mmPeakToPeak(0.5, MM), 0.200277, 1e-5, 'k = ½');
  for (const k of [0, 0.25, 1, 1.7, -0.4]) {
    const ys = mmCurvePoints(k, MM, 0.3).map(([, y]) => y); // drawn about a centre of 0.3 fringe
    const pp = Math.max(...ys) - Math.min(...ys);
    close(mmFactor(Math.sign(k) * pp, MM), k, 1e-9, `k = ${k} round trip`);
  }
  // The curve spans a full turn in degrees; with the wind at φ = 0 it peaks at 0° and dips at 90°.
  const points = mmCurvePoints(1, MM, 0.3);
  assert.deepEqual([points[0][0], points.at(-1)[0]], [0, 360]);
  close(points[0][1], 0.3 + 0.400554 / 2, 1e-5, 'at 0°');
  close(points.find(([th]) => th === 90)[1], 0.3 - 0.400554 / 2, 1e-5, 'at 90°');
});

test('an entered M–M prediction equal to a Model\'s factor draws that Model\'s curve, which follows the exact shift', () => {
  for (const id of ['stationary', 'total', 'fresnel', 'lorentz']) {
    const entered = readPrediction(String(model(id).mm)); // what the student types, as text
    assert.deepEqual(mmCurvePoints(entered, MM, 0), mmCurvePoints(model(id).mm, MM, 0), id);
    for (const [th, y] of mmCurvePoints(model(id).mm, MM, 0)) close(y, mmShift(id, deg(th), MM), 1e-6, `${id} at ${th}°`);
  }
  assert.equal(mmCurvePoints(null, MM, 0), null, 'an empty entry draws no curve');
  assert.deepEqual([...PREDICTIONS.mm], ['mmStationary', 'mmTotal', 'mmFresnel', 'mmLorentz']);
});

test('in mm, a curve is the fringe curve scaled by the fringe spacing, about a centre in mm', () => {
  // At 550 nm the spacing is 550e-9 / (2 · 0.8e-3) = 0.34375 mm, so the historical 0.400554-fringe
  // peak-to-peak is 0.137690 mm.
  const points = mmCurvePoints(1, MM, 0.1, 0.34375);
  close(points[0][1], 0.1 + 0.137690 / 2, 1e-5, 'at 0°');
  close(points.find(([th]) => th === 90)[1], 0.1 - 0.137690 / 2, 1e-5, 'at 90°');
  assert.deepEqual(mmCurvePoints(0.5, MM, 0.3), mmCurvePoints(0.5, MM, 0.3, 1), 'the default scale is fringes');
});
