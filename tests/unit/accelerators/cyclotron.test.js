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
