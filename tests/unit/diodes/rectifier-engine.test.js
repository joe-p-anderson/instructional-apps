// The rectifier engine (tools/diodes/rectifier-engine.js): assume-and-verify with the
// constant-drop rules, and the true solution found by trying every assumption.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assumeAndVerify, assumptions, trueSolution } from '../../../tools/diodes/rectifier-engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('half-wave at v_in = 3 V: ON is consistent, with v_out = v_in − V_on and I = v_out/R', () => {
  const r = assumeAndVerify('half', 3, 1000, 0.7, { D1: 'on' });
  assert.equal(r.status, 'consistent');
  assert.deepEqual(r.flagged, []);
  close(r.v_out, 2.3, 1e-9, 'v_out');
  assert.equal(r.diodes.D1.state, 'on');
  close(r.diodes.D1.I, 2.3e-3, 1e-12, 'I');
  close(r.diodes.D1.Vd, 0.7, 1e-12, 'Vd');
});

// v_in = 3 V (forward, above V_on), −2 V (reverse) and 0.42 V (positive but below V_on: the dead zone).
const CASES = [
  { vin: 3, truth: 'on', why: 'forward' },
  { vin: -2, truth: 'off', why: 'reverse' },
  { vin: 0.42, truth: 'off', why: 'dead zone' },
];

test('half-wave: for both assumptions at forward, reverse and dead-zone v_in, exactly the true one is consistent', () => {
  assert.deepEqual(assumptions('half'), [{ D1: 'on' }, { D1: 'off' }]);
  for (const { vin, truth, why } of CASES) {
    for (const states of assumptions('half')) {
      const r = assumeAndVerify('half', vin, 1000, 0.7, states);
      if (states.D1 === truth) {
        assert.equal(r.status, 'consistent', `${why}: ${states.D1}`);
      } else {
        assert.equal(r.status, 'contradiction', `${why}: ${states.D1}`);
        assert.deepEqual(r.flagged, ['D1']);
        assert.equal(r.v_out, null, 'a contradiction carries no numbers');
        assert.equal(r.diodes, null);
      }
    }
    assert.equal(trueSolution('half', vin, 1000, 0.7).states.D1, truth, why);
  }
});

test('half-wave: OFF has I = 0 and V_d = v_in, and v_out = 0', () => {
  const r = assumeAndVerify('half', -2, 470, 0.7, { D1: 'off' });
  assert.equal(r.diodes.D1.I, 0);
  close(r.diodes.D1.Vd, -2, 1e-9);
  assert.equal(r.v_out, 0);
  assert.equal(r.I_R, 0);
});

test('half-wave v_out = v_in − V_on above V_on, and 0 otherwise', () => {
  for (const Von of [0, 0.3, 0.7]) {
    for (const vin of [-10, -3, -0.5, 0, 0.2, 0.69, 0.71, 1, 2.5, 10]) {
      const r = trueSolution('half', vin, 2200, Von);
      const expected = vin > Von ? vin - Von : 0;
      close(r.v_out, expected, 1e-9, `v_in ${vin}, V_on ${Von}`);
      close(r.I_R, expected / 2200, 1e-12);
    }
  }
});

test('at v_in = V_on exactly, only OFF is consistent: ON needs a current, not just no reverse one', () => {
  const statuses = assumptions('half').map((s) => assumeAndVerify('half', 0.7, 1000, 0.7, s).status);
  assert.deepEqual(statuses, ['contradiction', 'consistent']);
});

test('an unset diode is not an assumption the engine solves', () => {
  assert.throws(() => assumeAndVerify('half', 1, 1000, 0.7, { D1: 'unset' }), /D1/);
  assert.throws(() => assumeAndVerify('bogus', 1, 1000, 0.7, {}), /bogus/);
});
