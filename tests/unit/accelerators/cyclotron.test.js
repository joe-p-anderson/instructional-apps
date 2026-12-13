import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCyclotron } from '../../../tools/accelerators/engine.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ''} ${a} vs ${b}`);

// A 1 T proton cyclotron: f_c = eB/2πm_p = 15.2451 MHz (by hand from CODATA e and m_p).
const PROTON_1T = { particle: 'proton', B: 1, Rext: 0.4, V: 20e3, detuning: 0, relativistic: false };

test('Newtonian: f_orbit = qB/2πm at every crossing, whatever r and K', () => {
  const run = runCyclotron(PROTON_1T);
  close(run.fc, 15.2451e6, 1e-5, 'f_c');
  assert.ok(run.n > 100, 'many crossings');
  assert.ok(run.r[run.n - 1] > 10 * run.r[0], 'the radius grows (as √K)');
  for (let i = 0; i < run.n; i++) close(run.fOrbit[i], 15.2451e6, 1e-5, `f_orbit at crossing ${i}`);
});

// K_max = q²B²R_ext²/2m for that proton: (e · 1 T · 0.4 m)²/2m_p = 7.6635 MeV (by hand).
test('Newtonian at Match f_c: φ stays on crest and the beam is extracted at K_max = q²B²R_ext²/2m', () => {
  const run = runCyclotron(PROTON_1T);
  close(run.Kmax, 7.6635e6, 1e-4, 'K_max');
  for (let i = 0; i < run.n; i++) close(run.phi[i], 90, 1e-9, `φ at crossing ${i}`);
  assert.equal(run.outcome, 'extracted');
  const last = run.K[run.n - 1];
  assert.ok(last >= run.Kmax && last < run.Kmax + 20e3, `extracted within one crossing of K_max: ${last}`);
  assert.ok(run.r[run.n - 1] >= 0.4 && run.r[run.n - 2] < 0.4, 'extracted at the first crossing past R_ext');
  assert.equal(run.Kpeak, last);
  close(run.Kpeak_mc2, last / 938.27208816e6, 1e-12, 'K_peak/mc²');
  // Every crossing adds the full qV: K = (i + 1)·20 keV.
  close(run.K[99], 100 * 20e3, 1e-9, 'K after 100 crossings');
});

test('an off-resonance f_RF walks φ off crest, and the run stalls once K falls below half its peak', () => {
  const run = runCyclotron({ ...PROTON_1T, detuning: 0.005 });
  assert.equal(run.outcome, 'stalled');
  assert.ok(run.Kpeak < run.Kmax, 'never reaches K_max');
  const last = run.K[run.n - 1];
  assert.ok(last < run.Kpeak / 2, 'ends below half the peak');
  assert.ok(run.K[run.n - 2] >= run.Kpeak / 2, 'and no later than that');
  // The phase walks steadily: by +2π·Δf/f_c·(1/2) per crossing, here 0.9° (by hand).
  close(run.phi[1] - run.phi[0], 0.9, 1e-6, 'phase step');
  assert.ok(run.phi.every((p) => p >= -180 && p <= 180), 'φ in −180°…+180°');
  assert.ok(run.phi.some((p) => p > 180 - 1 || p < 0), 'φ has walked a long way off crest');
});

// Lawrence's 27-inch: B ≈ 1.5 T, R_ext = 0.39 m, deuterons to about 8 MeV.
// (e · 1.5 T · 0.39 m)²/2m_d = 8.2 MeV (by hand).
test('a deuteron at R_ext = 0.39 m and B = 1.5 T is extracted near 8 MeV', () => {
  const run = runCyclotron({ particle: 'deuteron', B: 1.5, Rext: 0.39, V: 50e3, detuning: 0, relativistic: false });
  assert.equal(run.outcome, 'extracted');
  close(run.K[run.n - 1], 8.2e6, 0.02, 'K at extraction');
});

test('the turn count scales as 1/V', () => {
  const at = (V) => runCyclotron({ ...PROTON_1T, V }).turns;
  // K_max/(2qV) turns: 7.66 MeV / 40 keV ≈ 192, and 10× that at a tenth of the voltage.
  assert.ok(Math.abs(at(20e3) - 192) <= 1, `turns at 20 kV: ${at(20e3)}`);
  assert.ok(Math.abs(at(2e3) - 1916) <= 1, `turns at 2 kV: ${at(2e3)}`);
});

// Relativity on, f_RF at the rest-mass f_c: f_orbit = f_c/γ falls, φ slips by π·K/mc² per crossing,
// and over n ≈ K/qV crossings that caps K at about √(qV/mc²)·mc². Integrating dφ/dn = πK/mc²,
// dK/dn = qV sin φ from crest to φ = 180° gives the constant by hand: K_peak/mc² = √(2/π)·√(qV/mc²)
// ≈ 0.80·√(qV/mc²). The stated band: 0.7 … 0.9 of √(qV/mc²).
const BIG = { B: 1, Rext: 1, detuning: 0, relativistic: true };
for (const [particle, mc2] of [['proton', 938.27208816e6], ['electron', 0.51099895e6]]) {
  test(`relativity on, f_RF = rest-mass f_c: a ${particle}'s K_peak/mc² rises as √V, within 0.7–0.9 of √(qV/mc²)`, () => {
    const peaks = [];
    for (const V of [1e3, 1e4, 1e5]) {
      const run = runCyclotron({ ...BIG, particle, V });
      assert.equal(run.outcome, 'stalled', `${particle} at ${V} V`);
      const ratio = run.Kpeak_mc2 / Math.sqrt(V / mc2);
      assert.ok(ratio > 0.7 && ratio < 0.9, `${particle} at ${V} V: K_peak/mc² = ${ratio}·√(qV/mc²)`);
      peaks.push(run.Kpeak);
    }
    // 10× the voltage, √10 ≈ 3.16× the peak.
    close(peaks[1] / peaks[0], Math.sqrt(10), 0.05, 'peak ratio 10 kV / 1 kV');
    close(peaks[2] / peaks[1], Math.sqrt(10), 0.05, 'peak ratio 100 kV / 10 kV');
  });
}

test('relativity on: f_orbit falls as 1/γ below a fixed f_RF', () => {
  const run = runCyclotron({ ...BIG, particle: 'proton', V: 20e3 });
  const mc2 = 938.27208816e6;
  for (const i of [0, 50, run.peakIndex]) {
    close(run.fOrbit[i], run.fc / (1 + run.K[i] / mc2), 1e-9, `f_orbit at crossing ${i}`);
    assert.equal(run.fRF[i], run.fc, `f_RF fixed at crossing ${i}`);
  }
  assert.ok(run.fOrbit[run.peakIndex] < run.fc * 0.997, 'f_orbit has fallen well below f_RF by the peak');
});

test('Track f_RF follows f_orbit at each gap, so φ stays on crest and the beam extracts at R_ext', () => {
  const run = runCyclotron({ ...BIG, particle: 'proton', Rext: 0.4, V: 20e3, track: true });
  assert.equal(run.outcome, 'extracted');
  assert.ok(run.r[run.n - 1] >= 0.4 && run.r[run.n - 2] < 0.4, 'extracted at the first crossing past R_ext');
  for (let i = 0; i < run.n; i++) {
    close(run.phi[i], 90, 1e-9, `φ at crossing ${i}`);
    assert.equal(run.fRF[i], run.fOrbit[i], `f_RF = f_orbit at crossing ${i}`);
  }
  assert.ok(run.fRF[run.n - 1] < run.fc * 0.995, 'f_RF has fallen with f_orbit');
  // Without Track, the same settings stall.
  assert.equal(runCyclotron({ ...BIG, particle: 'proton', Rext: 0.4, V: 20e3 }).outcome, 'stalled');
});

test('Track f_RF changes nothing in the Newtonian model, where f_orbit stays f_c', () => {
  const plain = runCyclotron(PROTON_1T);
  const tracked = runCyclotron({ ...PROTON_1T, detuning: 0.01, track: true });
  assert.equal(tracked.outcome, 'extracted');
  assert.equal(tracked.n, plain.n);
  for (let i = 0; i < tracked.n; i++) assert.equal(tracked.fRF[i], plain.fc);
});

// Retuning by hand cannot rescue the beam: a small drop in f_RF meets f_orbit part way and raises
// the stall a little, but every fixed f_RF still stalls, and lowering it further (or raising it)
// moves the stall to a lower energy.
test('relativity on: retuning f_RF by hand only moves the stall', () => {
  const at = (detuning) => runCyclotron({ ...BIG, particle: 'proton', V: 20e3, detuning });
  const matched = at(0);
  for (const d of [0.001, -0.001, -0.01]) assert.equal(at(d).outcome, 'stalled', `stalled at ${d * 100} %`);
  assert.ok(at(0.001).Kpeak < matched.Kpeak, 'raising f_RF lowers the stall');
  assert.ok(at(-0.001).Kpeak > matched.Kpeak, 'a small drop raises it a little');
  assert.ok(at(-0.01).Kpeak < matched.Kpeak / 2, 'lowering f_RF by 1 % moves the stall to a much lower energy');
});

// A realistic slow run: a proton at B = 2 T, R_ext = 1 m and V = 0.1 kV, Match f_c, Newtonian.
// K_max = (e · 2 T · 1 m)²/2m_p = 191.5767 MeV (by hand), so K_max/(2qV) ≈ 957,883 turns: about
// 1.9 million crossings, past the step budget. φ is locked on crest, so the run still extracts.
test('a locked-phase run longer than the crossing budget still extracts, keeping a bounded replay', () => {
  const run = runCyclotron({ particle: 'proton', B: 2, Rext: 1, V: 100, detuning: 0, relativistic: false });
  assert.equal(run.outcome, 'extracted');
  close(run.Kmax, 191.58e6, 1e-4, 'K_max');
  const last = run.K[run.n - 1];
  assert.ok(last >= run.Kmax && last < run.Kmax + 100, `extracted within one crossing of K_max: ${last}`);
  assert.ok(Math.abs(run.turns - 957883) <= 1, `turns: ${run.turns}`);
  assert.ok(run.r[run.n - 1] >= 1 && run.r[run.n - 2] < 1, 'extracted at the first crossing past R_ext');
  assert.ok(run.n <= 1_000_000, `the replay keeps a bounded number of crossings: ${run.n}`);
  assert.equal(run.crossing[run.n - 1] + 1, 2 * run.turns + (run.crossing[run.n - 1] % 2 === 0 ? 1 : 0),
    'the last kept entry is the extraction crossing');
  for (let i = 1; i < run.n; i++) assert.equal(run.crossing[i] % 2, i % 2, 'kept entries alternate dees');
});

test('Track f_RF with relativity on also extracts past the crossing budget', () => {
  const run = runCyclotron({ particle: 'proton', B: 2, Rext: 1, V: 100, relativistic: true, track: true });
  assert.equal(run.outcome, 'extracted');
  assert.ok(run.r[run.n - 1] >= 1 && run.r[run.n - 2] < 1, 'extracted at the first crossing past R_ext');
});
