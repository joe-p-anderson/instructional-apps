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

// ── The full-wave bridge: D1 a→p and D4 n→0 conduct on the positive half-cycle, D2 0→p and
// D3 n→a on the negative one; the load runs from p (+) to n (−). ──
const PAIR_POS = { D1: 'on', D2: 'off', D3: 'off', D4: 'on' };
const PAIR_NEG = { D1: 'off', D2: 'on', D3: 'on', D4: 'off' };
const ALL_OFF = { D1: 'off', D2: 'off', D3: 'off', D4: 'off' };
const BRIDGE_CASES = [
  { vin: 3, truth: PAIR_POS, why: 'positive, above two drops' },
  { vin: -3, truth: PAIR_NEG, why: 'negative, above two drops' },
  { vin: 1.03, truth: ALL_OFF, why: 'between one and two drops (2V_on > v_in > V_on)' },
  { vin: -1.03, truth: ALL_OFF, why: 'negative, between one and two drops' },
  { vin: 0.42, truth: ALL_OFF, why: 'below one drop' },
  { vin: 0, truth: ALL_OFF, why: 'zero' },
];

test('bridge: for all 16 assumptions at positive, negative and dead-zone v_in, exactly the true one is consistent', () => {
  const all = assumptions('bridge');
  assert.equal(all.length, 16);
  for (const { vin, truth, why } of BRIDGE_CASES) {
    let consistent = 0;
    for (const states of all) {
      const r = assumeAndVerify('bridge', vin, 1000, 0.7, states);
      const isTruth = JSON.stringify(states) === JSON.stringify(truth);
      if (isTruth) {
        assert.equal(r.status, 'consistent', `${why}: ${JSON.stringify(states)}`);
      } else {
        assert.notEqual(r.status, 'consistent', `${why}: ${JSON.stringify(states)}`);
        assert.ok(r.flagged.length >= 1, `${why}: ${JSON.stringify(states)} flags a diode`);
        assert.equal(r.v_out, null);
      }
      if (r.status === 'consistent') consistent++;
    }
    assert.equal(consistent, 1, why);
    assert.deepEqual(trueSolution('bridge', vin, 1000, 0.7).states, truth, why);
  }
});

test('bridge at v_in > 2V_on: D1 and D4 conduct, v_out = v_in − 2V_on through both', () => {
  const r = assumeAndVerify('bridge', 3, 1000, 0.7, PAIR_POS);
  assert.equal(r.status, 'consistent');
  close(r.v_out, 1.6, 1e-9, 'v_out');
  close(r.diodes.D1.I, 1.6e-3, 1e-12, 'I_D1');
  close(r.diodes.D4.I, 1.6e-3, 1e-12, 'I_D4');
  assert.equal(r.diodes.D2.I, 0);
  assert.equal(r.diodes.D3.I, 0);
  close(r.diodes.D2.Vd, -2.3, 1e-9, 'D2 reverse biased by v_out + V_on');
  for (const vin of [1.41, 2, 5, 10]) close(trueSolution('bridge', vin, 470, 0.7).v_out, vin - 1.4, 1e-9, `v_in ${vin}`);
});

test('bridge at negative v_in: D2 and D3 conduct and v_out keeps its sign', () => {
  const r = assumeAndVerify('bridge', -3, 1000, 0.7, PAIR_NEG);
  assert.equal(r.status, 'consistent');
  close(r.v_out, 1.6, 1e-9, 'v_out is positive');
  close(r.diodes.D2.I, 1.6e-3, 1e-12);
  close(r.diodes.D3.I, 1.6e-3, 1e-12);
  for (const vin of [-1.41, -2, -5, -10]) close(trueSolution('bridge', vin, 2200, 0.7).v_out, -vin - 1.4, 1e-9, `v_in ${vin}`);
  for (const Von of [0, 0.3]) close(trueSolution('bridge', -3, 1000, Von).v_out, 3 - 2 * Von, 1e-9, `V_on ${Von}`);
});

test('an assumption with no consistent solution flags every diode involved', () => {
  // D1 and D2 ON put two V_on sources in a loop with the source (a → p ← 0): they fight it.
  const fight = assumeAndVerify('bridge', 3, 1000, 0.7, { D1: 'on', D2: 'on', D3: 'off', D4: 'off' });
  assert.equal(fight.status, 'no solution');
  assert.deepEqual(fight.flagged.sort(), ['D1', 'D2']);
  assert.equal(fight.v_out, null);
  const all = assumeAndVerify('bridge', 3, 1000, 0.7, { D1: 'on', D2: 'on', D3: 'on', D4: 'on' });
  assert.equal(all.status, 'no solution');
  assert.deepEqual(all.flagged.sort(), ['D1', 'D2', 'D3', 'D4']);
  // D4 ON as well is not part of the fight: only the diodes in the loop are flagged.
  const three = assumeAndVerify('bridge', 3, 1000, 0.7, { D1: 'on', D2: 'on', D3: 'off', D4: 'on' });
  assert.equal(three.status, 'no solution');
  assert.deepEqual(three.flagged.sort(), ['D1', 'D2']);
  // D3 and D4 ON make a loop with D1 and D2 OFF too: n → a and n → 0 fight the source from below.
  const below = assumeAndVerify('bridge', -3, 1000, 0.7, { D1: 'off', D2: 'off', D3: 'on', D4: 'on' });
  assert.equal(below.status, 'no solution');
  assert.deepEqual(below.flagged.sort(), ['D3', 'D4']);
});
