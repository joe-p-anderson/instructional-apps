// The aether engine's Models and Fizeau physics (the engine seam, tools/aether/engine.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIZEAU, MODELS, dragOfLine, fizeauLine, fizeauShift, fringeSpacing, model } from '../../../tools/aether/engine.js';
import { fizeauLinePoints } from '../../../tools/aether/predictions.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the Model table gives each Model its drag coefficient f(n) and normalized M–M factor', () => {
  assert.deepEqual(MODELS.map((m) => m.id), ['stationary', 'total', 'fresnel', 'lorentz']);
  // Worked values of 1 − 1/n²: water 1.333 → 0.437219..., glass 1.5 → 5/9, n = 2 → 3/4, air 1 → 0.
  const cases = [[1, 0], [1.333, 0.4372186], [1.5, 5 / 9], [2, 0.75]];
  for (const [n, fresnel] of cases) {
    assert.equal(model('stationary').drag(n), 0, `stationary at n ${n}`);
    assert.equal(model('total').drag(n), 1, `total at n ${n}`);
    close(model('fresnel').drag(n), fresnel, 1e-7, `fresnel at n ${n}`);
    close(model('lorentz').drag(n), fresnel, 1e-7, `lorentz at n ${n}`);
  }
  assert.deepEqual(MODELS.map((m) => m.mm), [1, 0, 1, 0]);
});

test('every Model has a label; the two strawmen say so, and Total drag and Lorentz/Einstein carry notes', () => {
  for (const m of MODELS) assert.ok(m.label.length > 0, m.id);
  assert.deepEqual(MODELS.filter((m) => m.strawman).map((m) => m.id), ['stationary', 'total']);
  for (const m of MODELS) assert.equal(m.label.includes('strawman'), m.strawman, `${m.id} label`);
  assert.match(model('total').note, /Stokes/);
  assert.match(model('lorentz').note, /agree/);
  assert.equal(model('stationary').note, '');
  assert.equal(model('fresnel').note, '');
  assert.equal(model('nope'), undefined);
});

test('at small v the exact reversal shift matches the first order 8Ln²fv/(λc), and Fresnel and Lorentz/Einstein agree', () => {
  const setup = { n: 1.333, L: 1.5, lambda: 500e-9 };
  // 8 × 1.5 × 1.333² / (500e-9 × 299792458) = 0.1422495... fringe per (m/s) per unit f.
  const perUnitF = 0.14224953;
  for (const m of MODELS) {
    for (const v of [0.01, 0.5, 2]) {
      const first = perUnitF * m.drag(setup.n) * v;
      close(fizeauShift(m, { ...setup, v }), first, 1e-6 * v + 1e-12, `${m.id} at v ${v}`);
    }
  }
  for (const v of [0.1, 3, 7]) {
    const fresnel = fizeauShift('fresnel', { ...setup, v });
    close(fizeauShift('lorentz', { ...setup, v }), fresnel, 1e-6 * fresnel, `first-order agreement at ${v}`);
  }
  assert.equal(fizeauShift('stationary', { ...setup, v: 7 }), 0, 'no drag, no shift');
  assert.equal(fizeauShift('fresnel', { ...setup, v: 0 }), 0, 'still water, no shift');
  close(fizeauShift('total', { ...setup, v: -2 }), -fizeauShift('total', { ...setup, v: 2 }), 1e-15, 'odd in v');
});

test('the historical Fizeau setup gives about 0.4 fringe for Fresnel at the top speed, and Total drag about 2.3× that', () => {
  assert.deepEqual({ ...FIZEAU }, { L: 1.487, n: 1.333, lambda: 526e-9, vMax: 7.06 });
  const at = (id) => fizeauShift(id, { ...FIZEAU, v: FIZEAU.vMax });
  close(at('fresnel'), 0.41, 0.01, 'Fresnel');
  close(at('lorentz'), 0.41, 0.01, 'Lorentz/Einstein');
  close(at('total') / at('fresnel'), 2.29, 0.01, 'Total drag ratio, 1/(1 − 1/n²)');
});

test('normalization turns a dimensionless f into the plotted fringe line and back', () => {
  // The historical setup: 8 × 1.487 × 1.333² / (526e-9 × c) = 0.1340463... fringe per (m/s) per unit f.
  close(fizeauLine(1, FIZEAU), 0.1340463, 1e-6, 'unit f');
  assert.equal(fizeauLine(0, FIZEAU), 0);
  // A Model's line is its reversal shift per unit speed (to first order).
  for (const m of MODELS) {
    close(fizeauLine(m.drag(FIZEAU.n), FIZEAU) * 0.01, fizeauShift(m, { ...FIZEAU, v: 0.01 }), 1e-9, m.id);
  }
  for (const f of [-0.3, 0, 0.25, 0.4372186, 1, 1.7]) {
    for (const setup of [FIZEAU, { n: 1.5, L: 3, lambda: 600e-9 }]) {
      close(dragOfLine(fizeauLine(f, setup), setup), f, 1e-12, `f ${f} at n ${setup.n}`);
    }
  }
});

test('in the eyepiece the line is a length: the fringe line times the fringe spacing, in mm per (m/s)', () => {
  // Historical setup: 0.1340463 fringe per (m/s) × 0.32875 mm (526 nm) = 0.0440677 mm per (m/s) per unit f.
  const mmSlope = (f, setup) => fizeauLinePoints(f, setup, 1, fringeSpacing(setup.lambda))[1][1];
  close(mmSlope(1, FIZEAU), 0.0440677, 1e-6, 'unit f');
  close(mmSlope(0.4372186, FIZEAU), 0.0192673, 1e-6, 'Fresnel in water');
  assert.equal(mmSlope(0, FIZEAU), 0);
  // The spacing grows with λ as the fringe count falls, so the length does not depend on λ.
  close(mmSlope(1, { ...FIZEAU, lambda: 400e-9 }), 0.0440677, 1e-6, '400 nm');
  close(mmSlope(1, { ...FIZEAU, lambda: 700e-9 }), 0.0440677, 1e-6, '700 nm');
  assert.deepEqual(fizeauLinePoints(0.5, FIZEAU, 8), fizeauLinePoints(0.5, FIZEAU, 8, 1), 'the default scale is fringes');
});
