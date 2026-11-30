import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyBand, energyForIronRange, gammaOf, ironOf, rangeInIron, speedOf, summitRate } from '../../../tools/muons/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

// Rows of the PDG muon table for iron (muE_iron_Fe.txt, Groom, Mokhov and Striganov): kinetic
// energy T in MeV and CSDA range in g/cm², copied from the table.
const M_MU = 105.6584; // MeV
const PDG_ROWS = [[10, 1.025], [100, 43.82], [200, 109.9], [900, 576.7], [1000, 640.2], [2000, 1248], [10000, 5532]];
const E = (T) => (T + M_MU) / M_MU; // total energy in units of m_μc²

test('range(E) in iron matches the PDG table at its tabulated points', () => {
  for (const [T, R] of PDG_ROWS) close(rangeInIron(E(T)), R, R * 1e-9, `T = ${T} MeV`);
});

test('E(range) inverts range(E), on and between the tabulated points', () => {
  for (const [T] of PDG_ROWS) close(energyForIronRange(rangeInIron(E(T))), E(T), 1e-9, `T = ${T} MeV`);
  for (const Ex of [1.2, 2.5, 7.3, 10, 10.5, 14, 20]) close(energyForIronRange(rangeInIron(Ex)), Ex, 1e-9, `E = ${Ex}`);
});

test('between tabulated points the range is log–log interpolated, and a muon at rest has no range', () => {
  // Halfway in log T between 900 and 1000 MeV, the range is the geometric mean of the two rows.
  close(rangeInIron(E(Math.sqrt(900 * 1000))), Math.sqrt(576.7 * 640.2), 1e-6);
  assert.equal(rangeInIron(1), 0);
  assert.equal(energyForIronRange(0), 1);
});

test('at E = 10 m_μc², v/c = 0.99499 and γ = 10', () => {
  close(speedOf(10), 0.99499, 5e-6);
  assert.equal(gammaOf(10), 10);
  assert.equal(speedOf(1), 0, 'at rest');
});

test("the paper's summit pile (2½ ft, 600 g/cm²) plus the plastic selects E ≈ 10.0–10.5 and v/c ≈ 0.9950–0.9954", () => {
  // Frisch and Smith read these off their Fig. 7 and Fig. 8; the PDG table puts the band a little
  // lower (about 9.87–10.30), so the tolerance is the width of one of their graph's grid lines.
  const b = energyBand(600);
  close(b.Elo, 10.0, 0.2, 'E_lo');
  close(b.Ehi, 10.5, 0.25, 'E_hi');
  close(b.vlo, 0.9950, 0.0002, 'v_lo/c');
  close(b.vhi, 0.9954, 0.0002, 'v_hi/c');
  assert.ok(b.Ehi > b.Elo && b.vhi > b.vlo);
  assert.equal(b.gammaLo, b.Elo);
  assert.equal(b.gammaHi, b.Ehi);
});

test('the band edges are the energies whose ranges are the iron and the iron plus 30 g/cm² of plastic', () => {
  const b = energyBand(359);
  close(rangeInIron(b.Elo), 359, 1e-6);
  close(rangeInIron(b.Ehi), 389, 1e-6);
  // No iron: the band is the muons that stop in the plastic alone.
  close(energyBand(0).Elo, 1, 0);
});

test('a 3-in layer of iron bars is 7.62 cm of iron, about 60 g/cm²: 10 layers are 2½ ft, 6 are 1½ ft', () => {
  close(ironOf(10).gcm2, 600, 0.5);
  assert.equal(ironOf(10).ft, 2.5);
  close(ironOf(6).gcm2, 360, 0.5);
  assert.equal(ironOf(6).ft, 1.5);
  assert.deepEqual(ironOf(0), { gcm2: 0, ft: 0 });
});

test("the summit rate of stopped muons: 10 layers at Mt. Washington give the paper's 563/h", () => {
  close(summitRate(ironOf(10).gcm2), 563, 1e-6);
  // A smooth spectrum: a thinner slab selects slower muons, at a similar rate per unit energy.
  const thin = summitRate(ironOf(6).gcm2);
  assert.ok(thin > 0.5 * 563 && thin < 1.5 * 563, `6 layers: ${thin}/h`);
});

// ── Sea level: the air column and decay in flight ──

test('218 g/cm² of air slows a muon about as much as 270 g/cm² of iron', async () => {
  const { descend } = await import('../../../tools/muons/engine.js');
  // A muon in the paper's summit band, followed down to Cambridge. The iron that takes away the same
  // energy is the difference of its iron ranges at the two ends. The paper says "about 270"; the PDG
  // tables give a little more at these energies, so the tolerance is ±25 g/cm².
  for (const Esummit of [9.9, 10.3]) {
    const { E } = descend(Esummit);
    close(rangeInIron(Esummit) - rangeInIron(E), 270, 25, `E_summit = ${Esummit}`);
  }
});

test('a 0.9952c muon takes about 6.4 µs to fall the 1907 m from Mt. Washington to Cambridge', async () => {
  const { DROP_M, descend } = await import('../../../tools/muons/engine.js');
  close(DROP_M, 1907, 1);
  // A summit muon at E = 10.3 (v/c = 0.9952) slows on the way down, so it takes a little longer than
  // 1907 m / 0.9952c = 6.39 µs.
  close(speedOf(10.3), 0.9952, 1e-4);
  close(descend(10.3).tUs, 6.4, 0.05);
});

test('survival is about 0.72 with time dilation (mean γ ≈ 8.4), against about 0.05 without', async () => {
  const { TAU_PLUS_US, descend } = await import('../../../tools/muons/engine.js');
  // The paper's summit band. Its muons arrive with γ ≈ 6, so the PDG tables give a time-averaged γ
  // nearer 8 than the paper's 8.4, and a survival a little under its 0.72: tolerances 0.5 and 0.04.
  const d = descend(10.1);
  close(d.tUs / d.tauUs, 8.4, 0.5, 'mean γ');
  close(d.survival, 0.72, 0.04, 'survival');
  close(Math.exp(-d.tUs / TAU_PLUS_US), 0.05, 0.01, 'at-rest clock');
});

test('a sea-level energy works back to the summit energy it started with', async () => {
  const { descend, summitEnergyFor } = await import('../../../tools/muons/engine.js');
  for (const Es of [6.5, 10, 14]) close(summitEnergyFor(descend(Es).E), Es, 1e-6, `E_summit = ${Es}`);
  // Muons stopped under 6 layers at Cambridge started in (about) the summit's 10-layer band.
  const b = energyBand(ironOf(6).gcm2);
  close(summitEnergyFor(b.Elo), 10.4, 0.3, 'E_lo');
});

test("6 layers at Cambridge give about the paper's 408/h; 4 and 9 layers give visibly different rates", async () => {
  const { countRate } = await import('../../../tools/muons/engine.js');
  // Not normalized to 408: it comes out of decay in flight. The PDG tables put the bands a little low
  // (see above), so the tolerance is ±15/h, under one standard deviation of an hour's count.
  const six = countRate('cambridge', 6);
  close(six, 408, 15, '6 layers');
  // Wrong iron: each is more than 8% (about two standard deviations of an hour's count) off.
  assert.ok(countRate('cambridge', 4) < 0.92 * six, `4 layers: ${countRate('cambridge', 4)}/h`);
  assert.ok(countRate('cambridge', 9) > 1.08 * six, `9 layers: ${countRate('cambridge', 9)}/h`);
  // The summit is unchanged: 10 layers there give 563/h.
  close(countRate('summit', 10), 563, 1e-6);
});

test('sea-level false pulses come from 19 through-going muons/s', async () => {
  const { falseRate } = await import('../../../tools/muons/exposure.js');
  // 19² /s² × 8.0 µs = 2.9e-3 /s = 10.4/h.
  close(falseRate('cambridge'), 10.4, 0.05);
});
