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
