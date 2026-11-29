// Light's lab speed in a moving medium under each Model (the engine seam, tools/aether/engine.js),
// which the Moving medium Mode's panels follow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, labSpeed } from '../../../tools/aether/engine.js';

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
