// Light's lab speed in a moving medium under each Model (the engine seam, tools/aether/engine.js),
// which the Moving medium Mode's panels follow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, aetherDrift, earthVelocity, labSpeed } from '../../../tools/aether/engine.js';
import { dialAngle, readShown, wrapAngle } from '../../../tools/aether/modes/medium.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('each Model\'s lab speed matches its formula, with and against the flow', () => {
  // Glass-like n = 1.5 moving at half the speed of light, so the four Models are far apart:
  // c/n = 2c/3, f = 1 − 1/n² = 5/9.
  const n = 1.5; const v = C / 2;
  close(labSpeed('stationary', n, v), (2 / 3) * C, 1e-6, 'Stationary c/n');
  close(labSpeed('stationary', n, -v), (2 / 3) * C, 1e-6, 'Stationary c/n against');
  close(labSpeed('total', n, v), (7 / 6) * C, 1e-6, 'Total drag c/n + v');
  close(labSpeed('total', n, -v), (1 / 6) * C, 1e-6, 'Total drag c/n − v');
  close(labSpeed('fresnel', n, v), (17 / 18) * C, 1e-6, 'Fresnel c/n + fv');
  close(labSpeed('fresnel', n, -v), (7 / 18) * C, 1e-6, 'Fresnel c/n − fv');
  // Relativistic addition: (2c/3 + c/2)/(1 + 1/3) = 7c/8; (2c/3 − c/2)/(1 − 1/3) = c/4.
  close(labSpeed('lorentz', n, v), (7 / 8) * C, 1e-6, 'Lorentz/Einstein with');
  close(labSpeed('lorentz', n, -v), (1 / 4) * C, 1e-6, 'Lorentz/Einstein against');
});

test('relativistic addition never takes light past c, and gives c in vacuum at any v', () => {
  assert.ok(labSpeed('lorentz', 1.5, 0.99 * C) < C);
  close(labSpeed('lorentz', 1, 0.9 * C), C, 1e-6, 'n = 1, v = 0.9c');
});

test('to first order in v the Lorentz/Einstein drift is Fresnel\'s, 1 − 1/n²', () => {
  // (labSpeed − c/n)/v at Fizeau's water speed: water 1.333 → 0.437219..., n = 1.5 → 5/9.
  for (const [n, f] of [[1.333, 0.4372194], [1.5, 5 / 9], [2, 0.75]]) {
    for (const v of [7.06, -7.06]) {
      close((labSpeed('lorentz', n, v) - C / n) / v, f, 1e-6, `n = ${n}, v = ${v}`);
    }
  }
});

test('at n = 1 the Fresnel and Lorentz/Einstein speeds equal Stationary\'s', () => {
  for (const v of [7.06, -7.06, 1000, 0.3 * C]) {
    assert.equal(labSpeed('fresnel', 1, v), labSpeed('stationary', 1, v), `Fresnel, v = ${v}`);
    assert.equal(labSpeed('lorentz', 1, v), labSpeed('stationary', 1, v), `Lorentz, v = ${v}`);
  }
});

// The aether's lab-frame drift in the water under each Model (engine aetherDrift), a 2-D vector
// { along, across } the light; null for Lorentz/Einstein, which has no aether.
test('each aether Model drifts along the light by its share of v, and nothing across it', () => {
  // n = 1.5, f = 5/9; water at 6 m/s, so Fresnel's drift is 10/3 m/s.
  const n = 1.5;
  for (const v of [6, -6]) {
    assert.deepEqual(aetherDrift('stationary', n, v), { along: 0, across: 0 }, `Stationary at ${v}`);
    assert.deepEqual(aetherDrift('total', n, v), { along: v, across: 0 }, `Total drag at ${v}`);
    const fresnel = aetherDrift('fresnel', n, v);
    close(fresnel.along, Math.sign(v) * (10 / 3), 1e-12, `Fresnel at ${v}`);
    assert.equal(fresnel.across, 0);
  }
  assert.equal(aetherDrift('lorentz', n, 6), null, 'Lorentz/Einstein has no aether');
});

test('at n = 1 the Fresnel aether is at rest, as Stationary\'s is', () => {
  for (const v of [7.06, -7.06, 0.3 * C]) {
    assert.deepEqual(aetherDrift('fresnel', 1, v), aetherDrift('stationary', 1, v), `v = ${v}`);
  }
});

test('the aether Models\' light runs at c/n plus the drift along the light', () => {
  for (const id of ['stationary', 'total', 'fresnel']) {
    close(labSpeed(id, 1.333, 5) - C / 1.333, aetherDrift(id, 1.333, 5).along, 1e-6, id);
  }
});

// The Mode's `shown` State is the list of shown Model ids, as text in Model order
// ('stationary,total,fresnel,lorentz'). readShown reads a Setup, saved or set value: a list or
// that text, unknown ids dropped. An empty result means "nothing to show", which the Mode never
// takes (it keeps what it shows).
test('a shown list reads in Model order with unknown and repeated ids dropped', () => {
  assert.deepEqual(readShown(['lorentz', 'stationary']), ['stationary', 'lorentz']);
  assert.deepEqual(readShown('fresnel, total,fresnel'), ['total', 'fresnel']);
  assert.deepEqual(readShown(['fresnel', 'ether', 3]), ['fresnel']);
  assert.deepEqual(readShown('stationary,total,fresnel,lorentz'), ['stationary', 'total', 'fresnel', 'lorentz']);
  for (const nothing of [[], '', 'ether', null, undefined, 4, {}]) assert.deepEqual(readShown(nothing), [], String(nothing));
});

// The aether wind (ticket 17): Earth moves through the aether at E, in the plane of the picture
// at ψ from the light (earthVelocity(speed, ψ in degrees) gives E as { along, across }). Each
// aether Model's drift takes it as an optional fourth argument.
test('with the aether wind, Stationary drifts at −E, at ψ = 0, 90° and 180°', () => {
  const E = 30e3;
  const cases = [[0, -E, 0], [90, 0, -E], [180, E, 0]];
  for (const [psi, along, across] of cases) {
    const d = aetherDrift('stationary', 1.333, 5, earthVelocity(E, psi));
    close(d.along, along, 1e-9, `along at ψ = ${psi}`);
    close(d.across, across, 1e-9, `across at ψ = ${psi}`);
  }
});

test('with the aether wind, Total drag is unchanged: Earth drags its aether', () => {
  for (const psi of [0, 90, 180]) {
    assert.deepEqual(aetherDrift('total', 1.5, 6, earthVelocity(30e3, psi)), { along: 6, across: 0 }, `ψ = ${psi}`);
  }
});

test('with the aether wind, Fresnel drifts at fv along the light less (1 − f)E', () => {
  // n = 1.5: f = 5/9, so 1 − f = 4/9. v = 6 m/s, E = 9 m/s.
  const cases = [[0, 10 / 3 - 4, 0], [90, 10 / 3, -4], [180, 10 / 3 + 4, 0]];
  for (const [psi, along, across] of cases) {
    const d = aetherDrift('fresnel', 1.5, 6, earthVelocity(9, psi));
    close(d.along, along, 1e-9, `along at ψ = ${psi}`);
    close(d.across, across, 1e-9, `across at ψ = ${psi}`);
  }
});

test('with the aether wind at n = 1, Fresnel\'s drift equals Stationary\'s', () => {
  for (const psi of [0, 90, 180]) {
    const E = earthVelocity(30e3, psi);
    assert.deepEqual(aetherDrift('fresnel', 1, 5, E), aetherDrift('stationary', 1, 5, E), `ψ = ${psi}`);
  }
});

test('with the aether wind, Lorentz/Einstein is unchanged: no aether, the same lab speed', () => {
  for (const psi of [0, 90, 180]) {
    const E = earthVelocity(30e3, psi);
    assert.equal(aetherDrift('lorentz', 1.333, 5, E), null, `ψ = ${psi}`);
    assert.equal(labSpeed('lorentz', 1.333, 5, E), labSpeed('lorentz', 1.333, 5), `ψ = ${psi}`);
  }
});

test('with the aether wind, an aether Model\'s light runs at c/n plus the drift along the light', () => {
  for (const id of ['stationary', 'total', 'fresnel']) {
    for (const psi of [0, 90, 180]) {
      const E = earthVelocity(30e3, psi);
      close(labSpeed(id, 1.333, 5, E) - C / 1.333, aetherDrift(id, 1.333, 5, E).along, 1e-6, `${id}, ψ = ${psi}`);
    }
  }
});

test('the wind dial reads whole degrees, wrapped round to 0 to 359', () => {
  for (const [deg, want] of [[0, 0], [10, 10], [-15, 345], [360, 0], [365, 5], [-725, 355], [89.6, 90], [359.6, 0]]) {
    assert.equal(wrapAngle(deg), want, String(deg));
  }
});

test('the dial points Earth at the pointer, with y flipped: up on the screen is ψ = 90°', () => {
  assert.equal(dialAngle(40, 0), 0, 'right, along the light');
  assert.equal(dialAngle(0, -40), 90, 'up the screen');
  assert.equal(dialAngle(-40, 0), 180);
  assert.equal(dialAngle(0, 40), 270, 'down the screen');
  assert.equal(dialAngle(30, -30), 45);
  assert.equal(dialAngle(1, 1), null, 'too near the centre to read');
});
