import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, PARTICLES, buildLinac, gapVoltage, linacAt, rfPhase, runLinac } from '../../../tools/accelerators/engine.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ''} ${a} vs ${b}`);

// The lab's reference machine: a proton linac, V₀ = 100 kV, f₀ = 10 MHz.
const PROTON = { particle: 'proton', V0: 100e3, f0: 10e6, N: 12, Kinj: 50e3, relativistic: false };

test('Build lays out each tube as L_n = v_n/2f₀, tube 1 at the injection speed', () => {
  const linac = buildLinac({ ...PROTON, Kinj: 1e6 });
  // A 1 MeV proton (Newtonian): v = √(2K/m) = 1.3841 × 10⁷ m/s, so L₁ = v/2f₀ = 0.6921 m.
  close(linac.tubes[0].v, 1.3841e7, 1e-4, 'v₁');
  close(linac.tubes[0].L, 0.6921, 1e-4, 'L₁');
  // Tube 2 holds the speed after one gap on crest: K = 1.1 MeV, v = 1.4517 × 10⁷ m/s.
  close(linac.tubes[1].L, 0.72585, 1e-4, 'L₂');
  for (const t of linac.tubes) close(t.L, t.v / (2 * 10e6), 1e-12, `L_${t.n}`);
  assert.equal(linac.tubes.length, 12);
});

test('L₁ shrinks to zero as K_inj → 0, which is why a linac needs an electrostatic first stage', () => {
  const L1 = (Kinj) => buildLinac({ ...PROTON, Kinj }).tubes[0].L;
  // L₁ ∝ √K_inj (Newtonian): a 100× lower K_inj gives a 10× shorter tube 1.
  close(L1(50e3) / L1(500), 10, 1e-9, 'L₁ ratio');
  assert.ok(L1(1e-6) < 1e-6, `L₁ at 1 µeV is ${L1(1e-6)} m`);
  // The later tubes barely notice: tube 2 still holds a ~100 keV proton.
  close(buildLinac({ ...PROTON, Kinj: 1e-6 }).tubes[1].L, 0.21883, 1e-3, 'L₂');
});

test('a Newtonian proton linac grows as √n once the gaps outweigh K_inj', () => {
  const { tubes } = buildLinac({ ...PROTON, N: 401, Kinj: 1 });
  // Tube n holds K ≈ (n − 1)qV₀, so L_n ∝ √(n − 1): tube 401 is twice tube 101 and 20× tube 2.
  close(tubes[400].L / tubes[100].L, 2, 1e-6, 'L₄₀₁/L₁₀₁');
  close(tubes[400].L / tubes[1].L, 20, 1e-4, 'L₄₀₁/L₂');
});

test('a relativistic electron linac levels off at L = c/2f₀, while a Newtonian one keeps growing past c', () => {
  const design = { particle: 'electron', V0: 500e3, f0: 100e6, N: 40, Kinj: 100e3 };
  const rel = buildLinac({ ...design, relativistic: true });
  const half = C / (2 * 100e6); // 1.499 m
  for (const t of rel.tubes) assert.ok(t.L < half, `tube ${t.n} is under c/2f₀`);
  close(rel.tubes[39].L, half, 4e-4, 'L₄₀ (K = 19.6 MeV, γ = 39.4, β = 0.99968)');
  close(rel.tubes[39].L / rel.tubes[9].L, 1, 6e-3, 'L₄₀/L₁₀ (tube 10: K = 4.6 MeV, β = 0.9950)');

  const newton = buildLinac({ ...design, relativistic: false });
  assert.ok(newton.tubes[39].L > 8 * half, 'Newtonian tube 40 is far past c/2f₀');
  assert.ok(newton.tubes[39].beta > 1);
});

test('at the design V and f every gap is crossed on crest, φ_n = 90°, and K_n = K_inj + n·qV₀', () => {
  const cases = [
    [PROTON, 100e3],
    [{ ...PROTON, particle: 'alpha', N: 20 }, 200e3], // q = 2e: 200 keV a gap
    [{ particle: 'electron', V0: 500e3, f0: 100e6, N: 40, Kinj: 100e3, relativistic: true }, 500e3],
  ];
  for (const [design, gain] of cases) {
    const run = runLinac(buildLinac(design));
    assert.equal(run.gaps.length, design.N);
    assert.equal(run.stoppedAt, null);
    for (const g of run.gaps) {
      close(g.phi, 90, 1e-9, `${design.particle} φ_${g.n}`);
      close(g.K, design.Kinj + g.n * gain, 1e-9, `${design.particle} K_${g.n}`);
    }
    close(run.Kfinal, design.Kinj + design.N * gain, 1e-9, 'final K');
    // Total K/q: the one potential difference that would do the same job, N·V₀.
    close(run.totalKq, design.N * design.V0, 1e-9, 'total K/q');
  }
});

/** φ_n with the 360° wraps taken out, so a steady drift reads as a steady climb. */
const unwrap = (phis) => phis.reduce((out, p) => {
  if (!out.length) return [p];
  const prev = out.at(-1);
  return [...out, p + 360 * Math.round((prev - p) / 360)];
}, []);

test('a detuned f makes φ drift steadily from gap to gap, and K turns over', () => {
  const linac = buildLinac({ ...PROTON, N: 40 });
  const run = runLinac(linac, { f: 1.04e7 }); // +4 %
  const Ks = run.gaps.map((g) => g.K);
  const peak = Ks.indexOf(Math.max(...Ks));
  // K rises, peaks inside the machine, then falls: the particle meets decelerating gaps.
  assert.ok(peak > 2 && peak < Ks.length - 1, `K peaks at gap ${peak + 1}`);
  assert.ok(Ks[peak + 1] < Ks[peak]);
  assert.ok(run.Kfinal < linac.designK.at(-1));
  // Up to the turnover φ climbs every gap, from crest to past 180°, by about 180°·Δf/f = 7.2° at
  // first. (Past it the slow particle meets tubes built for a fast one and φ scatters.)
  const phis = unwrap(run.gaps.slice(0, peak + 2).map((g) => g.phi));
  for (let i = 1; i < phis.length; i += 1) assert.ok(phis[i] > phis[i - 1], `φ climbs at gap ${i + 1}`);
  close(phis[1] - phis[0], 7.2, 0.05, 'the first slip');
  assert.ok(phis.at(-1) > 180, `φ passes 180° (${phis.at(-1)})`);

  // A lower f slips the other way.
  const low = runLinac(linac, { f: 0.96e7 }).gaps.map((g) => g.phi);
  assert.ok(low[1] < low[0] && low[2] < low[1], 'φ falls below crest');
});

test('a V above V₀ also makes the phase drift (the particle outruns the tubes), with relativity off', () => {
  const run = runLinac(buildLinac(PROTON), { V: 150e3 });
  const phis = run.gaps.map((g) => g.phi);
  // Faster than the design, it reaches each gap early: φ falls away from crest.
  for (let i = 1; i < 4; i += 1) assert.ok(phis[i] < phis[i - 1], `φ falls at gap ${i + 1}`);
  assert.ok(Math.min(...phis) < 30, `φ drifts by over 60° (${Math.min(...phis)})`);
});

test('a run decelerated to K ≤ 0 stops at that gap: K = 0 there and no gap after it', () => {
  // 1 keV injection, half the voltage and f −5 %: gap 3 and gap 4 both meet the wrong polarity.
  const linac = buildLinac({ ...PROTON, Kinj: 1e3 });
  const run = runLinac(linac, { V: 50e3, f: 0.95e7 });
  assert.equal(run.stoppedAt, 4);
  assert.equal(run.gaps.length, 4);
  assert.equal(run.gaps.at(-1).K, 0);
  assert.equal(run.Kfinal, 0);
  assert.ok(run.gaps.at(-1).dK < 0 && run.gaps[2].dK < 0, 'gaps 3 and 4 decelerate');
  close(run.totalKq, -1e3, 1e-12, 'total K/q: the 1 keV it came in with, lost');
  assert.equal(run.tEnd, run.gaps.at(-1).t, 'the run ends at the gap it stopped in');
});

test('φ_n is reported from −180° to +180°, however far the phase has slipped', () => {
  const linac = buildLinac({ ...PROTON, N: 40 });
  const phis = [0.9e7, 0.97e7, 1.04e7, 1.1e7].flatMap((f) => runLinac(linac, { f }).gaps.map((g) => g.phi));
  for (const p of phis) assert.ok(p > -180 && p <= 180, `φ = ${p}`);
  assert.ok(phis.some((p) => p < -90), 'some arrivals wrap to negative φ');
  // The first decelerating arrival (past 180°) reads as a negative φ, never as, say, 190°.
  const run = runLinac(buildLinac({ ...PROTON, N: 40 }), { f: 1.04e7 });
  const past = run.gaps.find((g) => g.dK < 0);
  assert.ok(past.phi < 0, `the first decelerating arrival reads ${past.phi}°`);
});

test('the animation replays the run: at each crossing time it has crossed that gap with its K, and its end is the run\'s end', () => {
  const linac = buildLinac(PROTON);
  const run = runLinac(linac, { f: 1.03e7 });
  const start = linacAt(linac, run, run.tEntry);
  assert.deepEqual([start.x, start.crossed, start.K], [0, 0, PROTON.Kinj]);
  for (const g of run.gaps) {
    const at = linacAt(linac, run, g.t);
    assert.equal(at.crossed, g.n);
    assert.equal(at.K, g.K);
    close(at.x, linac.tubes[g.n - 1].x1, 1e-12, `x at gap ${g.n}`);
    const before = linacAt(linac, run, g.t - 1e-12);
    assert.equal(before.crossed, g.n - 1, `just before gap ${g.n}`);
    assert.ok(before.x < at.x);
  }
  // Run to end: the last crossing, then out of the machine at the final speed.
  const end = linacAt(linac, run, run.tEnd);
  assert.equal(end.crossed, linac.N);
  assert.equal(end.K, run.Kfinal);
  close(end.x, linac.totalLength + linac.exitLength, 1e-12, 'x at the end');
  assert.equal(linacAt(linac, run, run.tEnd + 1).x, end.x, 'it waits at the end');
  // Halfway along tube 1 in time is halfway along it in space (constant speed in a tube).
  close(linacAt(linac, run, run.tEntry / 2).x, linac.tubes[0].L / 2, 1e-12, 'mid tube 1');
});

test('a stopped run\'s particle stays at the gap it stopped in', () => {
  const linac = buildLinac({ ...PROTON, Kinj: 1e3 });
  const run = runLinac(linac, { V: 50e3, f: 0.95e7 });
  const end = linacAt(linac, run, run.tEnd + 1);
  assert.equal(end.crossed, 4);
  assert.equal(end.K, 0);
  close(end.x, linac.tubes[3].x1, 1e-12, 'x');
});

test('each kick is the charge times the gap voltage it meets, ΔK_n = qV_gap,n(t_n), for either sign of charge', () => {
  for (const particle of ['proton', 'electron', 'alpha']) {
    const linac = buildLinac({ ...PROTON, particle, N: 20 });
    const q = PARTICLES[particle].charge;
    for (const f of [1e7, 1.03e7]) {
      const run = runLinac(linac, { f });
      for (const g of run.gaps) close(q * gapVoltage(run, g.n, g.t), g.dK, 1e-9, `${particle} gap ${g.n}`);
    }
  }
  // Adjacent gaps have opposite polarity, and the RF phase repeats every period, in −180°…180°.
  const run = runLinac(buildLinac(PROTON));
  for (const t of [0, 1.7e-8, 4.2e-8]) {
    close(gapVoltage(run, 2, t), -gapVoltage(run, 1, t), 1e-12, 'gaps 1 and 2');
    close(rfPhase(run, t + 1e-7), rfPhase(run, t), 1e-6, 'one period later');
  }
  assert.equal(rfPhase(run, 0), 90, 'gap 1 is crossed on crest');
  close(rfPhase(run, 2.5e-8), 180, 1e-9, 'a quarter period later');
  close(rfPhase(run, 3e-8), -162, 1e-9, 'wrapped: 90° + 108° = 198°');
});
