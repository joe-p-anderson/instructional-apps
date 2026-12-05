// The diode engine (tools/diodes/engine.js): the Diodes Tool's only physics, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diodeCurve, loadLine, operatingPoint } from '../../../tools/diodes/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const ideal = (Von) => ({ kind: 'ideal', Von });
const VIEW = { vMin: -3, vMax: 3, iMax: 0.03 };

test('the ideal curve is I = 0 below V_on, then a vertical segment at V_on', () => {
  const pts = diodeCurve(ideal(0.7), VIEW);
  assert.deepEqual(pts, [{ v: -3, i: 0 }, { v: 0.7, i: 0 }, { v: 0.7, i: 0.03 }]);
});

test('V_on = 0 gives the perfect switch: flat to the origin, then straight up the I axis', () => {
  assert.deepEqual(diodeCurve(ideal(0), VIEW), [{ v: -3, i: 0 }, { v: 0, i: 0 }, { v: 0, i: 0.03 }]);
});

test("the load line's intercepts are V_in on the V axis and V_in/R on the I axis", () => {
  const ll = loadLine(2, 500);
  assert.equal(ll.vIntercept, 2);
  close(ll.iIntercept, 0.004, 1e-15);
  close(ll.current(2), 0, 1e-15, 'I at V_d = V_in');
  close(ll.current(0), 0.004, 1e-15, 'I at V_d = 0');
  close(ll.current(1), 0.002, 1e-15, 'I = (V_in − V_d)/R');
  const rev = loadLine(-1.5, 100);
  assert.equal(rev.vIntercept, -1.5);
  close(rev.iIntercept, -0.015, 1e-15);
});

test('ideal operating point: V_in ≤ V_on gives I = 0 and V_d = V_in', () => {
  for (const Vin of [-3, -1, 0, 0.3, 0.7]) {
    const op = operatingPoint(Vin, 470, ideal(0.7));
    assert.equal(op.Id, 0, `I at V_in = ${Vin}`);
    assert.equal(op.Vd, Vin, `V_d at V_in = ${Vin}`);
    assert.equal(op.VR, 0, `V_R at V_in = ${Vin}`);
  }
});

test('ideal operating point above V_on: V_d = V_on and I = (V_in − V_on)/R', () => {
  const op = operatingPoint(3, 100, ideal(0.7));
  close(op.Vd, 0.7, 1e-15);
  close(op.Id, 0.023, 1e-15); // 2.3 V across 100 Ω
  close(op.VR, 2.3, 1e-15);
  const sw = operatingPoint(1, 1000, ideal(0));
  close(sw.Vd, 0, 1e-15, 'perfect switch V_d');
  close(sw.Id, 0.001, 1e-15, 'perfect switch I');
});

test('V_R = V_in − V_d, and the operating point lies on the load line', () => {
  for (const Vin of [-3, -0.5, 0.2, 0.69, 0.71, 1.5, 3]) {
    for (const R of [100, 330, 1000]) {
      for (const Von of [0, 0.3, 0.7, 1]) {
        const op = operatingPoint(Vin, R, ideal(Von));
        close(op.VR, Vin - op.Vd, 1e-12, `V_R at ${Vin}, ${R}, ${Von}`);
        close(op.Id, loadLine(Vin, R).current(op.Vd), 1e-12, `on the load line at ${Vin}, ${R}, ${Von}`);
      }
    }
  }
});
