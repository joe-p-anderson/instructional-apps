import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, joinProfile, junctionProfile, JUNCTION_N, T_ROOM } from '../../../tools/semiconductors/engine.js';

// The join timeline: the n slab and the p slab, just joined at τ = 0, relaxing to the V = 0
// equilibrium junction at τ = 1.
const EQ = junctionProfile();
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const nBulk = bulkStatistics({ material: 'filled', Eg: EQ.Eg, T: T_ROOM, doping: 'n', N: JUNCTION_N });
const pBulk = bulkStatistics({ material: 'filled', Eg: EQ.Eg, T: T_ROOM, doping: 'p', N: JUNCTION_N });
const xs = Array.from({ length: 401 }, (_, i) => i / 400);
const TAUS = Array.from({ length: 21 }, (_, i) => i / 20);

test('τ = 1 is the V = 0 equilibrium junction from ticket 06', () => {
  const J = joinProfile({ tau: 1 });
  assert.equal(J.joined, true);
  assert.equal(J.tau, 1);
  near(J.barrier, EQ.barrier, 1e-12, 'barrier');
  near(J.depletion.width, EQ.depletion.width, 1e-12, 'depletion width');
  for (const x of xs) {
    near(J.shift(x), EQ.shift(x), 1e-12, `shift at ${x}`);
    near(J.n(x), EQ.n(x), 1e-9 * JUNCTION_N, `n at ${x}`);
    near(J.rho(x), EQ.rho(x), 1e-9 * JUNCTION_N, `ρ at ${x}`);
  }
  assert.equal(J.flows.net, 0);
  near(J.water.n, EQ.EF, 1e-12, 'n-side water table');
  near(J.water.p, EQ.EF, 1e-12, 'p-side water table');
});

test('τ = 0, just joined: flat bands, E_c and E_v aligned, each side its own bulk slab with its own water table', () => {
  const J = joinProfile({ tau: 0 });
  for (const x of xs) {
    near(J.shift(x), J.shift(0), 1e-9, `flat at ${x}`);
    near(J.E(x), 0, 1e-9, `no field at ${x}`);
    if (x !== 0.5) near(J.rho(x), 0, 1e-6 * JUNCTION_N, `neutral at ${x}`); // the doping steps exactly at 0.5
  }
  near(J.barrier, 0, 1e-12, 'no hill');
  // The water tables sit V_bi apart, each where its own bulk slab puts it under the shared E_c.
  near(J.water.n - J.water.p, EQ.Vbi, 1e-9, 'water tables V_bi apart');
  near(J.Ec(0) - J.water.n, nBulk.Ec - nBulk.EF, 1e-9, 'n side: E_c − E_F');
  near(J.Ec(1) - J.water.p, pBulk.Ec - pBulk.EF, 1e-9, 'p side: E_c − E_F');
  near(J.n(0.4), nBulk.n, 1e-6 * nBulk.n, 'n side: majority electrons up to the junction');
  near(J.p(0.6), pBulk.p, 1e-6 * pBulk.p, 'p side: majority holes up to the junction');
  assert.ok(J.flows.net > 0, 'a net flow n → p');
});

test('along the timeline the transferred charge, the exposed ions and the bend grow, and the net flow falls to 0', () => {
  const run = TAUS.map((tau) => joinProfile({ tau }));
  for (let i = 1; i < run.length; i++) {
    const [a, b] = [run[i - 1], run[i]];
    const at = `τ ${a.tau} → ${b.tau}`;
    assert.ok(b.transferred > a.transferred, `transferred charge grows, ${at}: ${a.transferred} → ${b.transferred}`);
    assert.ok(b.exposed > a.exposed, `exposed ions grow, ${at}: ${a.exposed} → ${b.exposed}`);
    assert.ok(b.barrier > a.barrier, `the bend grows, ${at}`);
    assert.ok(b.depletion.width >= a.depletion.width, `the depletion region widens, ${at}`);
    assert.ok(b.junctions[0].Emax > a.junctions[0].Emax, `the peak field grows, ${at}`);
    assert.ok(b.flows.net < a.flows.net, `the net flow falls, ${at}: ${a.flows.net} → ${b.flows.net}`);
    assert.ok(b.flows.net >= 0, `never backwards, ${at}`);
    assert.ok(b.water.n - b.water.p < a.water.n - a.water.p, `the water tables close in, ${at}`);
  }
  assert.equal(run.at(-1).flows.net, 0);
  near(run[0].transferred, 0, 1e-12, 'nothing transferred at τ = 0');
  // At τ = 1 the transferred charge is the equilibrium junction's: ∫ρ over the n side.
  const Q = run.at(-1).transferred;
  assert.ok(Q > 0.2 * JUNCTION_N * EQ.depletion.width, `a depletion's worth of charge: ${Q}`);
  for (const J of run) assert.equal(J.solver.converged, true, `converged at τ ${J.tau}`);
});

test('τ is clamped into [0, 1] and junk reads 0', () => {
  assert.equal(joinProfile({ tau: 2 }).tau, 1);
  assert.equal(joinProfile({ tau: -1 }).tau, 0);
  assert.equal(joinProfile({ tau: 'x' }).tau, 0);
});

test('apart: the slabs are not joined, so nothing moves between them', () => {
  const J = joinProfile({ joined: false, tau: 0.7 });
  assert.equal(J.joined, false);
  assert.equal(J.tau, 0);
  assert.deepEqual(J.flows, { climber: 0, roller: 0, net: 0 });
  assert.equal(J.depletion.width, 0);
  assert.equal(J.barrier, 0);
  near(J.water.n - J.water.p, EQ.Vbi, 1e-9, 'water tables V_bi apart');
  near(J.n(0.45), nBulk.n, 1e-6 * nBulk.n, 'n slab');
  near(J.p(0.55), pBulk.p, 1e-6 * pBulk.p, 'p slab');
});
