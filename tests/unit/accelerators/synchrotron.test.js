import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, E_CHARGE, kinematics, radiationLoss, runSynchrotron, synchrotronAt, SYNCHROTRON_OUTCOMES } from '../../../tools/accelerators/engine.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ''} ${a} vs ${b}`);

// The ring (spec, Synchrotron Mode): 8 bending arcs of radius ρ joined by straights of 0.7ρ.
const circumference = (rho) => 2 * Math.PI * rho + 8 * 0.7 * rho;

/** The field and frequency the beam needs at energy K: B = p/qρ and f = v/C. */
function needed(particle, relativistic, rho, K) {
  const k = kinematics(particle, relativistic);
  const s = k.fromK(K);
  return { B: s.p / (Math.abs(k.particle.q) * rho), f: s.v / circumference(rho) };
}

const PROTON = { particle: 'proton', rho: 10, Kinj: 50e6, V: 1e4, rampB: true, rampF: true, Bmax: 1.5 };

test('with both ramps on the orbit stays at ρ, and B = p/qρ and f = v/C every turn, in both kinematics', () => {
  for (const relativistic of [false, true]) {
    for (const machine of [{ ...PROTON, rho: 2, V: 1e5 }, { ...PROTON, particle: 'electron', rho: 1, Kinj: 1e6, V: 2e5, Bmax: 0.02 }]) {
      const run = runSynchrotron({ ...machine, relativistic });
      assert.ok(run.samples.length > 10, 'the run has turns');
      let lastN = -1;
      for (const s of run.samples) {
        assert.ok(s.n > lastN, 'turns rise');
        lastN = s.n;
        const need = needed(machine.particle, relativistic, machine.rho, s.K);
        close(s.r, machine.rho, 1e-12, 'orbit radius');
        assert.ok(Math.abs(s.x) < 1e-12, `beam position x ${s.x}`);
        close(s.B, need.B, 1e-12, `B at turn ${s.n}`);
        close(s.Bneeded, need.B, 1e-12, 'needed B');
        close(s.fRF, need.f, 1e-12, `f_RF at turn ${s.n}`);
        close(s.fNeeded, need.f, 1e-12, 'needed f');
        close(s.phi, 90, 1e-12, 'on crest');
      }
      assert.equal(run.outcome.id, 'bMaxReached', `${machine.particle} relativistic=${relativistic}`);
    }
  }
});

test('with B frozen the orbit radius grows as p/qB until the beam position reaches +30 mm: "hit wall"', () => {
  for (const [relativistic, V] of [[false, 1e4], [true, 1e4], [false, 10]]) {
    const run = runSynchrotron({ ...PROTON, rampB: false, V, relativistic });
    assert.equal(run.outcome.id, 'hitWall');
    const first = run.samples[0];
    for (const s of run.samples) {
      close(s.B, first.B, 1e-15, 'B stays at its injection value');
      const p = kinematics('proton', relativistic).fromK(s.K).p;
      close(s.r, p / (E_CHARGE * s.B), 1e-9, 'r = p/qB');
      close(s.x, s.r - PROTON.rho, 1e-9, 'x = r − ρ');
      // Ramp f_RF follows the beam round its longer orbit, so the beam stays on crest.
      close(s.fRF, s.beta * C / (2 * Math.PI * s.r + 5.6 * PROTON.rho), 1e-12, 'f_RF = v / path length');
      close(s.phi, 90, 1e-9, 'on crest');
    }
    const xs = run.samples.map((s) => s.x);
    assert.ok(xs.every((x, i) => i === 0 || x >= xs[i - 1]), 'x only grows');
    assert.ok(run.samples.at(-1).x >= 0.03, 'the last turn is at the outer wall');
    assert.ok(run.samples.at(-2).x < 0.03, 'the turn before is inside it');
  }
});

test('with f_RF frozen the beam speeds up past the RF, the phase slips off crest and the run ends "lost phase"', () => {
  for (const relativistic of [false, true]) {
    const run = runSynchrotron({ ...PROTON, rampF: false, relativistic });
    assert.equal(run.outcome.id, 'lostPhase');
    const f0 = run.samples[0].fRF;
    for (const s of run.samples) {
      close(s.fRF, f0, 1e-15, 'f_RF stays at its injection value');
      close(s.r, PROTON.rho, 1e-12, 'B still ramps, so the orbit stays at ρ');
    }
    const last = run.samples.at(-1);
    assert.ok(last.phi <= 0 && last.phi > -90, `the phase has slid below 0° (${last.phi})`);
    assert.ok(last.gain <= 0, 'the cavity no longer accelerates');
    assert.ok(last.K < run.Ktarget, 'before the end of the ramp');
    assert.ok(last.fNeeded > f0, 'the beam needs a higher f_RF than it gets');
  }
});

test('turning a ramp off changes the outcome; Newtonian kinematics needs both ramps too', () => {
  const outcomes = [[true, true], [false, true], [true, false]].map(([rampB, rampF]) => runSynchrotron({ ...PROTON, rampB, rampF }).outcome.id);
  assert.deepEqual(outcomes, ['bMaxReached', 'hitWall', 'lostPhase']);
});

test('a ramp ends at B_max: the target K is where p/qρ reaches B_max', () => {
  const run = runSynchrotron(PROTON);
  // pc = c·qρB = 299.792458 MeV/T/m × 10 m × 1.5 T = 4496.89 MeV; Newtonian K = (pc)²/2mc².
  const pc = 299.792458e6 * 10 * 1.5;
  close(run.Ktarget, (pc * pc) / (2 * 938.27208816e6), 1e-9, 'K target');
  close(run.samples.at(-1).B, 1.5, 1e-4, 'B at the end');
  assert.equal(run.turns, run.samples.at(-1).n);
  assert.ok(run.tEnd > 0);
});

test('the coarse step agrees with turn by turn where they overlap', () => {
  const machines = [
    { ...PROTON, rho: 3, Kinj: 10e6 }, // both ramps: on crest to the target
    { ...PROTON, rampB: false, V: 10 }, // the wall, after tens of thousands of turns
    { ...PROTON, rampF: false, V: 0.1 }, // a slow phase slip
    { ...PROTON, rampF: false, V: 0.1, rho: 100, Kinj: 1e9, relativistic: true },
    { ...PROTON, particle: 'electron', rho: 2, Kinj: 5e6, V: 50, Bmax: 0.05, relativistic: true },
    { ...PROTON, particle: 'electron', relativistic: true }, // the radiation ceiling
  ];
  for (const m of machines) {
    const fine = runSynchrotron({ ...m, coarse: false });
    const rough = runSynchrotron({ ...m, coarse: true });
    assert.equal(rough.outcome.id, fine.outcome.id, `${JSON.stringify(m)} outcome`);
    assert.ok(fine.turns > 20000, `a long run (${fine.turns} turns)`);
    assert.ok(rough.samples.length < fine.turns / 5, `the coarse run takes many turns per step (${rough.samples.length} steps)`);
    close(rough.turns, fine.turns, 0.01, 'turns to the end');
    close(rough.tEnd, fine.tEnd, 0.01, 'time to the end');
    // At each coarse sample, the turn-by-turn run at the same turn (between its samples).
    for (const s of rough.samples.filter((_, i) => i % 50 === 0)) {
      const f = nearest(fine.samples, s.n);
      if (Math.abs(f.n - s.n) > fine.turns / 2000) continue;
      const dn = s.n - f.n; // carry the turn-by-turn sample on to the coarse sample's turn
      close(s.K, f.K + dn * (f.gain - f.loss), 0.005, `K at turn ${s.n}`);
      close(s.t, f.t + dn / f.fOrbit, 0.005, `t at turn ${s.n}`);
      assert.ok(Math.abs(s.phi - f.phi) < 2, `φ at turn ${s.n}: ${s.phi} vs ${f.phi}`);
      assert.ok(Math.abs(s.x - f.x) < 1e-3, `x at turn ${s.n}`);
    }
  }
});

test('a run of a million turns or more steps coarsely, and still reaches the target on crest', () => {
  const run = runSynchrotron({ ...PROTON, rho: 4000, Kinj: 450e9, V: 8e6, Bmax: 8.3, relativistic: true }); // LHC-like
  assert.equal(run.outcome.id, 'bMaxReached');
  assert.ok(run.coarse);
  assert.ok(run.turns > 1e6, `${run.turns} turns`);
  assert.ok(run.samples.length <= 8001);
  close(run.samples.at(-1).K, run.Ktarget, 1e-3, 'K at the end');
  for (const s of run.samples) close(s.phi, 90, 1e-9, 'on crest');
});

const nearest = (samples, n) => samples.reduce((a, b) => (Math.abs(b.n - n) < Math.abs(a.n - n) ? b : a));

test('synchrotronAt gives the run at a time between its samples, held at the ends', () => {
  const run = runSynchrotron(PROTON);
  const [a, b] = [run.samples[100], run.samples[101]];
  const mid = synchrotronAt(run, (a.t + b.t) / 2);
  close(mid.K, (a.K + b.K) / 2, 1e-9, 'K halfway');
  close(mid.n, (a.n + b.n) / 2, 1e-9, 'turn halfway');
  assert.equal(synchrotronAt(run, -1).n, 0);
  assert.deepEqual(synchrotronAt(run, run.tEnd * 2), run.samples.at(-1));
});

/* ── Radiation (ticket 09) ── */

const EPS0 = 8.8541878128e-12; // F/m, CODATA 2018
const M_E = 9.1093837015e-31; // kg

test('relativity off: the loss per turn is Larmor, U = q²v³/(3ε₀c³ρ)', () => {
  // A 1 keV electron on ρ = 1 m: v = √(2K/m), U in joules, then in eV.
  const K = 1e3;
  const v = Math.sqrt((2 * K * E_CHARGE) / M_E);
  const U = (E_CHARGE ** 2 * v ** 3) / (3 * EPS0 * C ** 3 * 1) / E_CHARGE;
  close(radiationLoss('electron', K, 1, false), U, 1e-6, 'Larmor U');
  // U ∝ 1/ρ.
  close(radiationLoss('electron', K, 10, false), U / 10, 1e-6, 'U ∝ 1/ρ');
});

test('at equal Newtonian K an electron loses (m_p/m_e)^{3/2} times more than a proton', () => {
  const ratio = (938.27208816 / 0.51099895) ** 1.5; // ≈ 7.9 × 10⁴
  for (const K of [1e3, 1e6, 1e9]) close(radiationLoss('electron', K, 5, false) / radiationLoss('proton', K, 5, false), ratio, 1e-9, `K = ${K}`);
});

test('Liénard reduces to Larmor as β → 0, and exceeds it by γ⁴ (β/β_N)³ fast', () => {
  for (const K of [1, 100, 1e3]) close(radiationLoss('electron', K, 2, true), radiationLoss('electron', K, 2, false), 1e-2, `K = ${K} eV`);
  close(radiationLoss('proton', 1e3, 2, true), radiationLoss('proton', 1e3, 2, false), 1e-5, 'a slow proton');
  // A 1 GeV electron: γ ≈ 1958, so the relativistic loss dwarfs the (β > 1) Newtonian one... by γ⁴/(2K/mc²)^{3/2}.
  const g = 1 + 1e9 / 0.51099895e6;
  const want = (1 - 1 / g ** 2) ** 1.5 * g ** 4 / (2 * 1e9 / 0.51099895e6) ** 1.5;
  close(radiationLoss('electron', 1e9, 2, true) / radiationLoss('electron', 1e9, 2, false), want, 1e-9, 'fast electron');
});

// A modest ring with relativity on: ρ = 10 m, 50 MeV injection, 10 kV cavity, B_max 1.5 T.
const RING = { rho: 10, Kinj: 50e6, V: 1e4, Bmax: 1.5, relativistic: true };

test('with relativity on an electron ring stalls where U equals the gain: "radiation ceiling"', () => {
  const run = runSynchrotron({ ...RING, particle: 'electron' });
  assert.equal(run.outcome.id, 'radiationCeiling');
  // U = q²β³γ⁴/(3ε₀ρ) = qV: with β ≈ 1, γ⁴ = 3ε₀ρV/q, so K ≈ (γ − 1)mc² ≈ 1.03 GeV, below K at B_max.
  const gamma = (3 * EPS0 * RING.rho * RING.V / E_CHARGE) ** 0.25;
  const Kceil = (gamma - 1) * 0.51099895e6;
  close(run.Kceiling, Kceil, 1e-4, 'the ceiling K (U = qV on crest)');
  assert.ok(run.Kceiling < run.Ktarget, 'the ceiling is below B_max');
  close(run.outcome.K, Kceil, 0.01, 'the run ends at the ceiling');
  const last = run.samples.at(-1);
  close(last.loss, last.gain, 0.02, 'loss ≈ gain at the end');
  // Each turn gains qV sin φ − U.
  const [a, b] = [run.samples[10], run.samples[11]];
  close(b.K - a.K, (b.n - a.n) * (a.gain - a.loss), 1e-3, 'ΔK per turn = gain − loss');
  assert.ok(a.loss > 0 && a.loss < a.gain);
});

test('a proton ring at the same settings reaches B_max first: "B_max reached"', () => {
  const run = runSynchrotron({ ...RING, particle: 'proton' });
  assert.equal(run.outcome.id, 'bMaxReached');
  assert.ok(run.Kceiling > run.Ktarget, 'the proton ceiling is far beyond B_max');
  close(run.samples.at(-1).B, 1.5, 1e-4, 'B at the end is B_max');
  assert.ok(run.samples.at(-1).loss < 1e-6 * run.gainMax, 'protons barely radiate here');
});

test('Newtonian electrons radiate but never reach a ceiling before B_max at these settings', () => {
  const run = runSynchrotron({ ...RING, particle: 'electron', relativistic: false, Bmax: 0.02 });
  assert.equal(run.outcome.id, 'bMaxReached');
  assert.ok(run.samples.at(-1).loss > 0);
});

test('B_max below the injection field ends the run at once', () => {
  const run = runSynchrotron({ ...RING, particle: 'proton', Bmax: 0.05 }); // a 50 MeV proton needs 0.10 T
  assert.equal(run.outcome.id, 'injectedAboveBmax');
  assert.equal(run.turns, 0);
});

test('the Synchrotron Mode has an outcome line for every outcome the engine can return, the safeguard included', async () => {
  const { outcomeText } = await import('../../../tools/accelerators/modes/synchrotron.js');
  for (const id of SYNCHROTRON_OUTCOMES) {
    const text = outcomeText(id, 2.5e9);
    assert.equal(typeof text, 'string', id);
    assert.ok(text.length > 0, id);
  }
  assert.ok(SYNCHROTRON_OUTCOMES.includes('stopped'));
  assert.match(outcomeText('stopped', 2.5e9), /2\.5\u202FGeV/);
});
