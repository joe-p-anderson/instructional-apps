import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C, PARTICLES, PARTICLE_IDS, kinematics, particleOf } from '../../../tools/accelerators/engine.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ''} ${a} vs ${b}`);

// CODATA 2018 recommended values (physics.nist.gov/constants), copied from the tables.
const E = 1.602176634e-19; // C, exact
const CODATA_MEV = { electron: 0.51099895000, proton: 938.27208816, deuteron: 1875.61294257, alpha: 3727.3794066 };
const CODATA_KG = { electron: 9.1093837015e-31, proton: 1.67262192369e-27, deuteron: 3.3435837724e-27, alpha: 6.6446573357e-27 };

test('the four particles are e⁻, p, d and α, in that order', () => {
  assert.deepEqual(PARTICLE_IDS, ['electron', 'proton', 'deuteron', 'alpha']);
  assert.deepEqual(PARTICLE_IDS.map((id) => PARTICLES[id].symbol), ['e⁻', 'p', 'd', 'α']);
});

test('each particle has its CODATA charge and rest energy, and a mass in kg that agrees with CODATA', () => {
  const charges = { electron: -E, proton: E, deuteron: E, alpha: 2 * E };
  for (const id of PARTICLE_IDS) {
    const p = particleOf(id);
    assert.equal(p.q, charges[id], `${id} charge`);
    assert.equal(p.mc2, CODATA_MEV[id] * 1e6, `${id} rest energy (eV)`);
    close(p.m, CODATA_KG[id], 1e-9, `${id} mass`);
  }
});

test('an unknown particle is refused', () => {
  assert.throws(() => particleOf('muon'), /muon/);
});

// Worked values, by hand from the CODATA rest energies (0.51099895 and 938.27208816 MeV).
test('Newtonian: a 1 MeV proton has v/c = √(2K/mc²) = 0.046169, and a 1 MeV electron pc = √(2mc²K) = 1.01094 MeV', () => {
  const p = kinematics('proton', false).fromK(1e6);
  close(p.beta, 0.0461690140, 1e-9, 'proton β');
  close(p.v, 0.0461690140 * C, 1e-9, 'proton v');
  assert.equal(p.gamma, 1, 'the Newtonian model has no γ');
  const e = kinematics('electron', false).fromK(1e6);
  close(e.pc, 1.01093912e6, 1e-8, 'electron pc (eV)');
  close(e.p, (1.01093912e6 * 1.602176634e-19) / C, 1e-8, 'electron p (kg·m/s)');
});

test('relativistic: a 1 MeV electron has γ = 2.95695, v/c = 0.941079 and pc = 1.42197 MeV', () => {
  const e = kinematics('electron', true).fromK(1e6);
  close(e.gamma, 2.95695118, 1e-8, 'γ');
  close(e.beta, 0.94107923, 1e-8, 'β');
  close(e.pc, 1.42196973e6, 1e-8, 'pc (eV)');
});

test('K → v → K and K → p → K round trip in both kinematics, from meV to TeV', () => {
  for (const rel of [false, true]) {
    for (const id of PARTICLE_IDS) {
      const k = kinematics(id, rel);
      for (const K of [1e-3, 1, 1e3, 1e6, 3.7e8, 1e10, 7e12]) {
        const s = k.fromK(K);
        // Within 10⁻⁶ of c, v as a double no longer pins K down; p does.
        if (!rel || s.beta < 1 - 1e-6) close(k.fromV(s.v).K, K, 1e-9, `${id} rel=${rel} K=${K} via v`);
        close(k.fromP(s.p).K, K, 1e-9, `${id} rel=${rel} K=${K} via p`);
        close(k.fromK(K).K, K, 0, 'K is kept');
      }
    }
  }
});

test('v → K → v and p → K → p round trip, and the three routes agree on γ', () => {
  for (const id of PARTICLE_IDS) {
    for (const rel of [false, true]) {
      const k = kinematics(id, rel);
      for (const beta of [1e-6, 0.01, 0.5, 0.9, 0.999]) {
        const s = k.fromV(beta * C);
        close(s.beta, beta, 1e-12, `${id} rel=${rel} β=${beta}`);
        close(k.fromK(s.K).beta, beta, 1e-9, `${id} rel=${rel} β=${beta} via K`);
        close(k.fromP(s.p).beta, beta, 1e-9, `${id} rel=${rel} β=${beta} via p`);
        close(k.fromP(s.p).gamma, s.gamma, 1e-9, 'γ via p');
      }
    }
  }
});

test('Newtonian v > c is allowed, and flagged exactly when K > ½mc²', () => {
  for (const id of PARTICLE_IDS) {
    const k = kinematics(id, false);
    const half = CODATA_MEV[id] * 1e6 / 2;
    assert.equal(k.fromK(half * (1 - 1e-9)).fasterThanLight, false, `${id} just under ½mc²`);
    assert.equal(k.fromK(half * (1 + 1e-9)).fasterThanLight, true, `${id} just over ½mc²`);
    const far = k.fromK(100 * half);
    assert.ok(far.fasterThanLight && far.beta > 9.9, `${id}: v = 10c at 50mc², still Newtonian`);
    assert.equal(k.fromV(1.5 * C).fasterThanLight, true);
    assert.equal(k.fromV(0.5 * C).fasterThanLight, false);
  }
  // The pre-lab's speeds: c/2 at K = mc²/8 and 3c/4 at 9mc²/32.
  close(kinematics('electron', false).fromK(CODATA_MEV.electron * 1e6 / 8).beta, 0.5, 1e-12);
  close(kinematics('proton', false).fromK(CODATA_MEV.proton * 1e6 * 9 / 32).beta, 0.75, 1e-12);
});

test('relativistic v < c for every K, so the flag never shows', () => {
  for (const id of PARTICLE_IDS) {
    const k = kinematics(id, true);
    // Up to the LHC's 7 TeV: far beyond that, 1 − β for an electron is below what a double holds.
    for (const K of [1e-3, 1e3, 1e6, 1e9, 1e12, 7e12]) {
      const s = k.fromK(K);
      assert.ok(s.beta < 1 && s.v < C, `${id} K=${K}: β = ${s.beta}`);
      assert.equal(s.fasterThanLight, false);
    }
    assert.throws(() => k.fromV(C), /below c/);
  }
});

test('K/mc² is reported, and the two kinematics agree when K ≪ mc²', () => {
  for (const id of PARTICLE_IDS) {
    const K = CODATA_MEV[id] * 1e6 * 1e-6;
    const n = kinematics(id, false).fromK(K);
    const r = kinematics(id, true).fromK(K);
    close(n.K_mc2, 1e-6, 1e-12);
    close(r.beta, n.beta, 1e-5, `${id} β`);
    close(r.pc, n.pc, 1e-5, `${id} pc`);
  }
});
