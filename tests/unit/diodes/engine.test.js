// The diode engine (tools/diodes/engine.js): the Diodes Tool's only physics, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diodeCurrent, diodeCurve, loadLine, operatingPoint, thermalVoltage, transferCurve } from '../../../tools/diodes/engine.js';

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

// ── Shockley ──
const K = (C) => C + 273.15;
const shockley = ({ n = 1, I0 = 1e-14, C = 25 } = {}) => ({ kind: 'shockley', n, I0, T: K(C) });

test('V_T = kT/q: about 25.7 mV at 25 °C, and raising T raises V_T', () => {
  close(thermalVoltage(K(25)), 0.025693, 1e-6);
  close(thermalVoltage(K(0)), 0.023539, 1e-6);
  assert.ok(thermalVoltage(K(100)) > thermalVoltage(K(50)));
  assert.ok(thermalVoltage(K(50)) > thermalVoltage(K(0)));
});

test('Shockley I–V: I(0) = 0, and I → −I₀ in reverse', () => {
  for (const d of [shockley(), shockley({ n: 2, I0: 1e-9, C: 100 }), shockley({ I0: 1e-15, C: 0 })]) {
    assert.equal(diodeCurrent(d, 0), 0);
    close(diodeCurrent(d, -1), -d.I0, d.I0 * 1e-6, 'at −1 V');
    close(diodeCurrent(d, -3), -d.I0, d.I0 * 1e-12, 'at −3 V');
  }
  // forward: I = I₀(e^{V/(nV_T)} − 1)
  const d = shockley();
  close(diodeCurrent(d, 0.6), 1e-14 * (Math.exp(0.6 / 0.025693) - 1), 1e-7);
});

/** The knee: the V_d at which the diode carries 1 mA. */
function knee(d) {
  let lo = 0, hi = 3;
  for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (diodeCurrent(d, m) < 1e-3) lo = m; else hi = m; }
  return lo;
}

test('the Shockley knee is near 0.6–0.7 V at I₀ = 10⁻¹⁴ A, n = 1 and 25 °C', () => {
  const v = knee(shockley());
  assert.ok(v > 0.6 && v < 0.7, `knee ${v}`);
});

test('raising I₀ or lowering n moves the knee down', () => {
  assert.ok(knee(shockley({ I0: 1e-12 })) < knee(shockley({ I0: 1e-14 })));
  assert.ok(knee(shockley({ I0: 1e-9 })) < knee(shockley({ I0: 1e-12 })));
  assert.ok(knee(shockley({ n: 1 })) < knee(shockley({ n: 1.5 })));
  assert.ok(knee(shockley({ n: 1.5 })) < knee(shockley({ n: 2 })));
});

test('the Shockley operating point lies on both the curve and the load line across every slider range', () => {
  let cases = 0;
  for (const Vin of [-3, -1, -0.01, 0, 0.01, 0.3, 0.6, 0.7, 1, 2, 3]) {
    for (const R of [100, 220, 1000]) {
      for (const n of [1, 1.5, 2]) {
        for (const I0 of [1e-15, 1e-14, 1e-12, 1e-9]) {
          for (const C of [0, 25, 100]) {
            const d = shockley({ n, I0, C });
            const op = operatingPoint(Vin, R, d);
            const tag = `V_in ${Vin}, R ${R}, n ${n}, I₀ ${I0}, ${C} °C`;
            assert.ok([op.Vd, op.Id, op.VR].every(Number.isFinite), tag);
            close(op.Id, (Vin - op.Vd) / R, 1e-15, `load line: ${tag}`);
            close(diodeCurrent(d, op.Vd), op.Id, 1e-12 + 1e-9 * Math.abs(op.Id), `curve: ${tag}`);
            close(op.VR, Vin - op.Vd, 1e-15, `V_R: ${tag}`);
            cases++;
          }
        }
      }
    }
  }
  assert.equal(cases, 11 * 3 * 3 * 4 * 3);
});

test('Shockley in reverse: I ≈ −I₀ and V_d ≈ V_in; forward at 3 V the drop sits near the knee', () => {
  const rev = operatingPoint(-2, 500, shockley({ I0: 1e-9 }));
  close(rev.Id, -1e-9, 1e-15);
  close(rev.Vd, -2, 1e-6);
  const fwd = operatingPoint(3, 100, shockley());
  assert.ok(fwd.Vd > 0.6 && fwd.Vd < 0.8, `V_d ${fwd.Vd}`);
  close(fwd.Id, (3 - fwd.Vd) / 100, 1e-15);
});

test('the load line takes no diode model: switching the model leaves it unchanged and moves the point', () => {
  assert.equal(loadLine.length, 2);
  const a = operatingPoint(2, 500, ideal(0.7));
  const b = operatingPoint(2, 500, shockley());
  const ll = loadLine(2, 500);
  for (const op of [a, b]) close(op.Id, ll.current(op.Vd), 1e-15);
  assert.ok(Math.abs(a.Vd - b.Vd) > 1e-3, 'the operating point moves with the model');
});

test('the Shockley curve is a rising polyline on I = I₀(e^{V/(nV_T)} − 1) that runs from vMin up to iMax', () => {
  const d = shockley();
  const pts = diodeCurve(d, VIEW);
  assert.equal(pts[0].v, -3);
  close(pts.at(-1).i, 0.03, 1e-12, 'ends at iMax');
  assert.ok(pts.at(-1).v > 0.6 && pts.at(-1).v < 0.8);
  for (let k = 1; k < pts.length; k++) {
    assert.ok(pts[k].v > pts[k - 1].v && pts[k].i >= pts[k - 1].i, `rising at ${k}`);
    close(pts[k].i, diodeCurrent(d, pts[k].v), 1e-12 + 1e-9 * Math.abs(pts[k].i));
    // Fine enough to draw: no jump of more than 1 mA between neighbours.
    assert.ok(pts[k].i - pts[k - 1].i <= 1e-3, `step at ${k}`);
  }
  // A curve whose knee is past vMax stops at vMax.
  const late = diodeCurve(shockley({ n: 2, I0: 1e-15, C: 0 }), { vMin: -3, vMax: 1, iMax: 0.03 });
  assert.equal(late.at(-1).v, 1);
});

test('the ideal transfer curve is zero in the dead zone and has slope 1 above the knee', () => {
  for (const Von of [0, 0.3, 0.7, 1]) {
    const pts = transferCurve(500, ideal(Von), { vMin: -3, vMax: 3 });
    assert.equal(pts[0].vin, -3);
    assert.equal(pts.at(-1).vin, 3);
    assert.ok(pts.some((p) => p.vin === Von), `the knee at V_on = ${Von} is a sample`);
    for (const p of pts) {
      if (p.vin <= Von) assert.equal(p.vr, 0, `dead zone at V_in = ${p.vin}`);
      else close(p.vr, p.vin - Von, 1e-12, `V_R = V_in − V_on at V_in = ${p.vin}`);
    }
    // Slope 1 between neighbours above the knee, 0 below.
    for (let k = 1; k < pts.length; k++) {
      const slope = (pts[k].vr - pts[k - 1].vr) / (pts[k].vin - pts[k - 1].vin);
      close(slope, pts[k - 1].vin >= Von ? 1 : 0, 1e-9, `slope at V_in = ${pts[k].vin}`);
    }
  }
  // Worked example: V_on = 0.7, V_in = 2 gives V_R = 1.3 whatever R is.
  const at2 = transferCurve(100, ideal(0.7), { vMin: -3, vMax: 3 }).find((p) => Math.abs(p.vin - 2) < 1e-12);
  close(at2.vr, 1.3, 1e-12);
});

test('the Shockley transfer curve is monotonic and stays within a small band of the ideal curve near the knee', () => {
  const sh = { kind: 'shockley', n: 1, I0: 1e-14, T: 298.15 };
  for (const R of [100, 500, 1000]) {
    const pts = transferCurve(R, sh, { vMin: -3, vMax: 3 });
    assert.ok(pts.length >= 100, 'enough samples to draw');
    for (let k = 1; k < pts.length; k++) {
      assert.ok(pts[k].vin > pts[k - 1].vin, 'V_in rises');
      assert.ok(pts[k].vr >= pts[k - 1].vr, `V_R never falls (R = ${R}, V_in = ${pts[k].vin})`);
    }
    // V_on chosen at the knee: the diode voltage at the midpoint of the range of currents.
    const Von = operatingPoint(2, R, sh).Vd;
    for (const p of pts) {
      const vi = operatingPoint(p.vin, R, ideal(Von)).VR;
      assert.ok(Math.abs(p.vr - vi) <= 0.1, `|Shockley − ideal| ≤ 0.1 V at V_in = ${p.vin}, R = ${R}: ${p.vr} vs ${vi}`);
    }
    // Reverse bias: essentially no output.
    assert.ok(Math.abs(pts[0].vr) < 1e-9);
  }
});

test('the transfer curve takes its range: V_in from vMin to vMax', () => {
  const pts = transferCurve(500, ideal(0.7), { vMin: -1, vMax: 2, samples: 31 });
  assert.equal(pts[0].vin, -1);
  assert.equal(pts.at(-1).vin, 2);
  assert.ok(pts.length >= 31);
});
