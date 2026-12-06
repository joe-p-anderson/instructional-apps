// The rectifier engine's true solution and waveform (tools/diodes/rectifier-engine.js): v_out(θ)
// over one cycle for either diode model, and the intervals where every diode is off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trueOutput, trueSolution, waveform } from '../../../tools/diodes/rectifier-engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const deg = (rad) => (rad * 180) / Math.PI;
const ideal = (Von) => ({ kind: 'ideal', Von });
const SILICON = { kind: 'shockley', n: 1, I0: 1e-14, T: 298.15 };
const peak = (w) => Math.max(...w.points.map((p) => p.v_out));

test('half-wave, ideal: the dead zone is sin⁻¹(V_on/V_p) wide each side of 0° and 180°, and the peak is V_p − V_on', () => {
  const w = waveform('half', 3, 1000, ideal(0.7));
  const t = deg(Math.asin(0.7 / 3)); // 13.49°
  assert.equal(w.off.length, 2);
  close(w.off[0][0], 0, 1e-12, 'first interval starts at 0°');
  close(w.off[0][1], t, 1e-9, 'turn-on angle');
  close(w.off[1][0], 180 - t, 1e-9, 'turn-off angle');
  close(w.off[1][1], 360, 1e-12, 'second interval runs to 360°');
  close(peak(w), 2.3, 1e-9, 'peak');
});

test('bridge, ideal: the dead zone is sin⁻¹(2V_on/V_p) wide each side of 0°, 180° and 360°, and the peak is V_p − 2V_on', () => {
  const w = waveform('bridge', 3, 1000, ideal(0.7));
  const t = deg(Math.asin(1.4 / 3)); // 27.82°
  assert.equal(w.off.length, 3);
  close(w.off[0][1], t, 1e-9);
  close(w.off[1][0], 180 - t, 1e-9);
  close(w.off[1][1], 180 + t, 1e-9);
  close(w.off[2][0], 360 - t, 1e-9);
  close(peak(w), 1.6, 1e-9, 'peak');
  // Both half-cycles give the same positive hump.
  const at = (theta) => w.points.find((p) => p.theta === theta).v_out;
  close(at(90), 1.6, 1e-9); close(at(270), 1.6, 1e-9);
});

test('ideal: the waveform is the true solution at every θ, flat zero in the dead zone, with sharp corners at turn-on', () => {
  for (const circuit of ['half', 'bridge']) {
    for (const [Vp, R, Von] of [[3, 1000, 0.7], [10, 100, 0.3], [1.2, 10000, 0.7], [5, 470, 0]]) {
      const w = waveform(circuit, Vp, R, ideal(Von));
      for (const { theta, v_out } of w.points) {
        const vin = Vp * Math.sin((theta * Math.PI) / 180);
        close(v_out, trueSolution(circuit, vin, R, Von).v_out, 1e-9, `${circuit} θ=${theta}`);
      }
      for (const [a, b] of w.off) {
        for (const p of w.points.filter((q) => q.theta >= a && q.theta <= b)) close(p.v_out, 0, 1e-9, 'off: v_out = 0');
        if (a > 0) assert.ok(w.points.some((p) => Math.abs(p.theta - a) < 1e-9), `a sample at the corner ${a}°`);
      }
    }
  }
});

test('V_p below the drop: every diode is off all cycle', () => {
  assert.deepEqual(waveform('half', 0.5, 1000, ideal(0.7)).off, [[0, 360]]);
  assert.deepEqual(waveform('bridge', 1.2, 1000, ideal(0.7)).off, [[0, 360]]);
  assert.equal(peak(waveform('bridge', 1.2, 1000, ideal(0.7))), 0);
});

test('trueOutput with the ideal model matches the single consistent assumption of the assume-and-verify engine', () => {
  for (const circuit of ['half', 'bridge']) {
    for (const vin of [-10, -3, -1.4, -1.03, -0.42, 0, 0.42, 0.7, 1.03, 1.41, 3, 10]) {
      for (const R of [100, 1000, 10000]) {
        const want = trueSolution(circuit, vin, R, 0.7);
        const got = trueOutput(circuit, vin, R, ideal(0.7));
        assert.deepEqual(got.states, want.states, `${circuit} v_in=${vin}`);
        close(got.v_out, want.v_out, 1e-12, `${circuit} v_in=${vin}`);
      }
    }
  }
});

const maxJump = (pts) => Math.max(...pts.slice(1).map((p, k) => Math.abs(p.v_out - pts[k].v_out)));
const maxBend = (pts) => Math.max(...pts.slice(2).map((p, k) => Math.abs(p.v_out - 2 * pts[k + 1].v_out + pts[k].v_out)));

test('Shockley: the waveform is continuous, with no sharp turn-on', () => {
  for (const circuit of ['half', 'bridge']) {
    const step = 0.1;
    const soft = waveform(circuit, 3, 1000, SILICON, { step }).points;
    const sharp = waveform(circuit, 3, 1000, ideal(0.65), { step }).points
      .filter((p) => Math.abs(p.theta / step - Math.round(p.theta / step)) < 1e-9); // the even grid only
    // Continuous: no step bigger than the sine's own slope allows (V_p · step in radians).
    assert.ok(maxJump(soft) <= 3 * (step * Math.PI) / 180 + 1e-12, `${circuit}: continuous`);
    // Smooth: the ideal waveform's corner bends the curve far more than the Shockley knee does.
    assert.ok(maxBend(soft) < 0.25 * maxBend(sharp), `${circuit}: ${maxBend(soft)} vs the ideal corner's ${maxBend(sharp)}`);
  }
});

test('Shockley half-wave: v_out is the load-line operating point, and the peak sits about one drop below V_p', async () => {
  const { operatingPoint } = await import('../../../tools/diodes/engine.js');
  for (const vin of [-10, -1, 0, 0.3, 0.6, 1, 3, 10]) {
    close(trueOutput('half', vin, 1000, SILICON).v_out, operatingPoint(vin, 1000, SILICON).VR, 1e-12, `v_in=${vin}`);
  }
  const p = peak(waveform('half', 3, 1000, SILICON));
  assert.ok(p > 2.25 && p < 2.45, `peak ${p}`);
});

test('Shockley bridge: KCL holds at every node, and the peak sits about two drops below V_p', async () => {
  const { diodeCurrent } = await import('../../../tools/diodes/engine.js');
  const I = (V) => diodeCurrent(SILICON, V);
  for (const vin of [-10, -3, -1, 0.5, 1, 3, 10]) {
    const R = 1000;
    const { v_out, nodes } = trueOutput('bridge', vin, R, SILICON);
    const { p, n } = nodes; // a = v_in, 0 = ground
    close(p - n, v_out, 1e-12, 'v_out = V_p − V_n');
    const load = v_out / R;
    close(I(vin - p) + I(0 - p), load, 1e-9 * Math.max(1e-3, Math.abs(load)), `KCL at p, v_in=${vin}`);
    close(I(n - vin) + I(n - 0), load, 1e-9 * Math.max(1e-3, Math.abs(load)), `KCL at n, v_in=${vin}`);
  }
  const pk = peak(waveform('bridge', 3, 1000, SILICON));
  assert.ok(pk > 1.55 && pk < 1.75, `peak ${pk}`);
});

test('Shockley true solution is robust over the slider ranges: finite, 0 ≤ v_out ≤ |v_in| for the bridge, rising with |v_in|', () => {
  for (const n of [1, 1.5, 2]) for (const I0 of [1e-15, 1e-12, 1e-9]) for (const T of [273.15, 298.15, 373.15]) {
    const model = { kind: 'shockley', n, I0, T };
    for (const R of [100, 1000, 10000]) for (const circuit of ['half', 'bridge']) {
      let last = -Infinity;
      for (let vin = 0; vin <= 10; vin += 0.25) {
        const { v_out } = trueOutput(circuit, vin, R, model);
        assert.ok(Number.isFinite(v_out), 'finite');
        assert.ok(v_out >= (circuit === 'bridge' ? 0 : -1e-9) && v_out <= vin, `${circuit} v_in=${vin} v_out=${v_out}`);
        assert.ok(v_out >= last, 'rises');
        last = v_out;
        if (circuit === 'bridge') close(trueOutput(circuit, -vin, R, model).v_out, v_out, 1e-12, 'same both half-cycles');
      }
    }
  }
});

test('Shockley states: the forward-biased diodes are on (D1 on the positive half-cycle; D1, D4 or D2, D3 for the bridge)', () => {
  assert.deepEqual(trueOutput('half', 3, 1000, SILICON).states, { D1: 'on' });
  assert.deepEqual(trueOutput('half', -3, 1000, SILICON).states, { D1: 'off' });
  assert.deepEqual(trueOutput('bridge', 3, 1000, SILICON).states, { D1: 'on', D2: 'off', D3: 'off', D4: 'on' });
  assert.deepEqual(trueOutput('bridge', -3, 1000, SILICON).states, { D1: 'off', D2: 'on', D3: 'on', D4: 'off' });
});

test('Shockley all-off intervals: where the load carries under 1 µA, centred on the zero crossings', () => {
  const w = waveform('half', 3, 1000, SILICON);
  assert.equal(w.off.length, 2);
  const at = (theta) => trueOutput('half', 3 * Math.sin((theta * Math.PI) / 180), 1000, SILICON).v_out / 1000;
  close(at(w.off[0][1]), 1e-6, 1e-12, 'the load current at the edge');
  close(w.off[1][0], 180 - w.off[0][1], 1e-9);
  const b = waveform('bridge', 3, 1000, SILICON);
  assert.equal(b.off.length, 3);
  assert.ok(b.off[0][1] > w.off[0][1], 'the bridge dead zone is wider');
});
