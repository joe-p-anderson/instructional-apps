import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, EPS, junctionProfile, JUNCTION_N, pnJunction, T_ROOM, W_EQ } from '../../../tools/semiconductors/engine.js';

// The symmetric p–n junction at zero bias: n on the left, p on the right, x across the device,
// solved self-consistently (Poisson–Boltzmann).
const J = junctionProfile();
const xs = Array.from({ length: 2001 }, (_, i) => i / 2000);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const at = J.junctions[0].at;
// The Debye length on either side: the distance over which a neutral side screens a disturbance.
const LD = Math.sqrt((EPS * J.kT) / JUNCTION_N);
const nBulk = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'n', N: JUNCTION_N });
const pBulk = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'p', N: JUNCTION_N });
// The midpoint rule, so no sample sits on an abrupt doping step.
const integral = (fn, from, to, steps = 4000) => {
  let s = 0;
  const dx = (to - from) / steps;
  for (let i = 0; i < steps; i++) s += fn(from + (i + 0.5) * dx) * dx;
  return s;
};

test('E_F is flat across the device: every contact sits at the one water table, and each far side matches its own bulk slab', () => {
  assert.equal(J.contacts.length, 2);
  for (const c of J.contacts) assert.equal(c.EF, J.EF);
  near(J.Ec(0) - J.EF, nBulk.Ec - nBulk.EF, 1e-9, 'n side: E_c − E_F');
  near(J.Ev(1) - J.EF, pBulk.Ev - pBulk.EF, 1e-9, 'p side: E_v − E_F');
  near(J.n(0), nBulk.n, 1e-6 * nBulk.n, 'n side: majority electrons');
  near(J.p(1), pBulk.p, 1e-6 * pBulk.p, 'p side: majority holes');
  near(J.n(1), pBulk.n, 1e-6 * pBulk.n, 'p side: minority electrons');
  // Not just at the contact: a few Debye lengths short of the depletion edge it is still the slab.
  near(J.n(J.depletion.edges[0] - 6 * LD), nBulk.n, 1e-2 * nBulk.n, 'neutral n side');
});

test('the barrier height equals V_bi, the two sides\' bulk water tables apart', () => {
  near(J.Vbi, nBulk.EF - pBulk.EF, 1e-9, 'V_bi');
  assert.ok(J.Vbi > 0.3 && J.Vbi < J.Eg, `a hill smaller than the gap: ${J.Vbi}`);
  near(J.barrier, J.Vbi, 1e-12, 'barrier');
  near(J.Ec(1) - J.Ec(0), J.Vbi, 1e-9, 'E_c rises by V_bi from n to p');
  near(J.Ev(1) - J.Ev(0), J.Vbi, 1e-9, 'E_v rises with it');
  near(J.Ec(0.3) - J.Ev(0.3), J.Eg, 1e-12, 'the gap is the same everywhere');
});

test('the solve converges from the neutral-slab guess, fast, with a small Poisson residual', () => {
  assert.equal(J.solver.converged, true);
  assert.ok(J.solver.iterations > 1 && J.solver.iterations < 40, `iterations ${J.solver.iterations}`);
  assert.ok(J.solver.points >= 200, `a few hundred points: ${J.solver.points}`);
  // Check Poisson independently at the grid nodes: ψ'' against ρ/ε, with ρ rebuilt from the
  // doping and the carrier densities at each node.
  const h = 1 / (J.solver.points - 1);
  let worst = 0;
  for (let i = 2; i < J.solver.points - 2; i++) {
    const x = i * h;
    if (Math.abs(x - at) < 1.5 * h) continue; // the abrupt step itself sits between cells
    const d2 = (J.shift(x + h) - 2 * J.shift(x) + J.shift(x - h)) / h ** 2;
    const rho = J.Nd(x) - J.Na(x) + J.p(x) - J.n(x);
    near(J.rho(x), rho, 1e-12 * JUNCTION_N, `ρ includes the carriers at ${x}`);
    worst = Math.max(worst, Math.abs(d2 - rho / EPS));
  }
  assert.ok(worst < 1e-6 * (JUNCTION_N / EPS), `residual ${worst} of ${JUNCTION_N / EPS}`);
  // Fast: well under a few ms a solve in Node.
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) junctionProfile();
  const each = (performance.now() - t0) / 20;
  assert.ok(each < 5, `${each.toFixed(2)} ms a solve`);
});

test('∫ρ dx = 0: the exposed donor charge balances the exposed acceptor charge, carriers included', () => {
  const q = integral(J.rho, 0, 1);
  const plus = integral((x) => Math.max(0, J.rho(x)), 0, 1);
  assert.ok(plus > 0, 'there is exposed charge');
  near(q, 0, 2e-3 * plus, '∫ρ dx');
  // Positive (donors) on the n side, negative (acceptors) on the p side, ≈ 0 well outside.
  const [a, b] = J.depletion.edges;
  assert.ok(J.rho((a + at) / 2) > 0);
  assert.ok(J.rho((b + at) / 2) < 0);
  assert.ok(Math.abs(J.rho(a - 4 * LD)) < 0.02 * JUNCTION_N, 'neutral outside (n side)');
  assert.ok(Math.abs(J.rho(b + 4 * LD)) < 0.02 * JUNCTION_N, 'neutral outside (p side)');
});

test('ρ has soft shoulders: no step at the depletion edges, ±qN in the middle of each half', () => {
  const [a, b] = J.depletion.edges;
  for (const e of [a, b]) {
    near(J.rho(e - 1e-6), J.rho(e + 1e-6), 1e-3 * JUNCTION_N, `continuous at ${e}`);
    // The edge is where the majority falls to half the doping, so half the ions are exposed there.
    near(Math.abs(J.rho(e)), JUNCTION_N / 2, 0.02 * JUNCTION_N, `half exposed at ${e}`);
  }
  near(J.rho((a + at) / 2), JUNCTION_N, 0.1 * JUNCTION_N, '+qN mid n half');
  near(J.rho((b + at) / 2), -JUNCTION_N, 0.1 * JUNCTION_N, '−qN mid p half');
  // A shoulder, not a box: ρ climbs over a few Debye lengths around each edge.
  assert.ok(J.rho(a + LD) > 0.6 * JUNCTION_N && J.rho(a + LD) < 0.98 * JUNCTION_N, `shoulder at a + L_D: ${J.rho(a + LD)}`);
});

test('the depletion region sits around the junction, symmetric for symmetric doping, about W_EQ wide', () => {
  const { edges, width } = J.depletion;
  assert.equal(at, 0.5);
  assert.ok(edges[0] < at && at < edges[1]);
  near(width, edges[1] - edges[0], 1e-12, 'width');
  near(at - edges[0], edges[1] - at, 1e-6, 'symmetric');
  near(width, W_EQ, 0.005, 'width at V = 0');
  // Each half is about √(qV_bi/kT) Debye lengths.
  near((at - edges[0]) / LD, Math.sqrt(J.Vbi / J.kT), 1, 'half width in Debye lengths');
  // The edge's definition: the majority carrier density is half the local net doping there.
  near(J.n(edges[0]), JUNCTION_N / 2, 1e-6 * JUNCTION_N, 'n at the n-side edge');
  near(J.p(edges[1]), JUNCTION_N / 2, 1e-6 * JUNCTION_N, 'p at the p-side edge');
  assert.equal(J.depleted(at), true);
  assert.equal(J.depleted(edges[0] - 0.01), false);
  assert.equal(J.depleted(edges[1] + 0.01), false);
});

test('E(x) is ≈ 0 a few Debye lengths outside the depletion edges and peaks at the junction', () => {
  const { edges } = J.depletion;
  const Emax = J.E(at);
  near(J.junctions[0].Emax, Emax, 1e-3 * Emax, 'Emax');
  for (const x of xs) assert.ok(J.E(x) >= -1e-9 * Emax, `E points n → p at ${x}`);
  for (const x of [edges[0] - 4 * LD, edges[1] + 4 * LD, 0.05, 0.95]) assert.ok(J.E(x) < 0.01 * Emax, `E ≈ 0 at ${x}: ${J.E(x)}`);
  const peak = xs.reduce((best, x) => (J.E(x) > J.E(best) ? x : best), 0);
  near(peak, at, 2e-3, 'the peak');
  assert.ok(Emax > 0);
});

test('the bend is consistent with E(x): E is the slope of E_c, and ∫E dx is the shift', () => {
  const h = 1e-6;
  const Emax = J.E(at);
  for (const x of xs.filter((_, i) => i % 50 === 25)) {
    near((J.Ec(x + h) - J.Ec(x - h)) / (2 * h), J.E(x), 1e-4 * Emax, `dE_c/dx at ${x}`);
  }
  for (const x of [0.4, 0.5, 0.6, 1]) near(integral(J.E, 0, x), J.shift(x) - J.shift(0), 1e-4 * J.Vbi, `∫E to ${x}`);
});

test('the climber and roller flows are equal at equilibrium, so the net flow is 0', () => {
  const { climber, roller, net } = J.flows;
  assert.ok(climber > 0, 'a real flow both ways');
  near(climber, roller, 1e-12 * climber, 'climber vs roller');
  assert.equal(net, 0);
});

test('depleted is about charge, not zero carriers: n(x) and p(x) are smooth, scarce mid-junction but not zero', () => {
  assert.ok(J.n(at) < 1e-3 * JUNCTION_N && J.p(at) < 1e-3 * JUNCTION_N, 'scarce next to the ions');
  assert.ok(J.n(at) > 0 && J.p(at) > 0, 'but not zero');
  // At V = 0 the electrons thin monotonically up the hill (n → p) and the holes down it.
  for (let i = 1; i < xs.length; i++) {
    assert.ok(J.n(xs[i]) <= J.n(xs[i - 1]) * (1 + 1e-12), `n falls at ${xs[i]}`);
    assert.ok(J.p(xs[i]) >= J.p(xs[i - 1]) * (1 - 1e-12), `p rises at ${xs[i]}`);
  }
  for (const e of J.depletion.edges) {
    near(Math.log(J.n(e - 1e-6)), Math.log(J.n(e + 1e-6)), 1e-3, `n continuous at ${e}`);
    near(Math.log(J.p(e - 1e-6)), Math.log(J.p(e + 1e-6)), 1e-3, `p continuous at ${e}`);
  }
});

test('the sample for the real-space row is the ions of each region plus the honest carrier densities', () => {
  assert.deepEqual(J.sample(at - 0.01), { Nd: JUNCTION_N, Na: 0, n: J.n(at - 0.01), p: J.p(at - 0.01) });
  assert.deepEqual(J.sample(0.95), { Nd: 0, Na: JUNCTION_N, n: J.n(0.95), p: J.p(0.95) });
  assert.equal(J.drawn, undefined, 'no separate display rule in the engine');
  assert.equal(J.segments, undefined);
});

test('the junction is built from a list of regions and contacts: pnJunction() is one such list', () => {
  const desc = pnJunction();
  assert.deepEqual(desc.regions.map((r) => [r.type, r.from, r.to]), [['n', 0, 0.5], ['p', 0.5, 1]]);
  assert.deepEqual(desc.contacts.map((c) => c.at), [0, 1]);
  // The same shape from an explicit description, mirrored (p on the left), bends the other way.
  const mirrored = junctionProfile({ regions: [{ type: 'p', from: 0, to: 0.5, N: JUNCTION_N }, { type: 'n', from: 0.5, to: 1, N: JUNCTION_N }],
    contacts: [{ id: 'p', at: 0 }, { id: 'n', at: 1 }] });
  near(mirrored.Ec(0) - mirrored.Ec(1), J.Vbi, 1e-9, 'mirrored hill');
  assert.ok(mirrored.E(0.5) < 0, 'the field points p ← n');
  near(mirrored.depletion.width, J.depletion.width, 1e-6, 'the same width');
  near(mirrored.flows.climber, mirrored.flows.roller, 1e-12 * mirrored.flows.climber, 'mirrored flows');
});

test('an n–p–n description gives two junctions, each depleted, with the p base raised between them (BJT readiness)', () => {
  const npnOf = (a, b) => junctionProfile({ regions: [{ type: 'n', from: 0, to: a, N: JUNCTION_N }, { type: 'p', from: a, to: b, N: JUNCTION_N },
    { type: 'n', from: b, to: 1, N: JUNCTION_N }], contacts: [{ id: 'emitter', at: 0 }, { id: 'base', at: 0.5 }, { id: 'collector', at: 1 }] });
  // A base wide enough (0.4) to keep a neutral middle beside two depletion regions of ~0.24.
  const npn = npnOf(0.3, 0.7);
  assert.equal(npn.solver.converged, true);
  assert.equal(npn.junctions.length, 2);
  near(npn.Ec(0.5) - npn.Ec(0), J.Vbi, 0.1 * J.kT, 'base hill');
  near(npn.Ec(1), npn.Ec(0), 1e-9, 'collector back down');
  for (const c of npn.contacts) assert.equal(c.EF, npn.EF);
  assert.ok(npn.depleted(0.3) && npn.depleted(0.7) && !npn.depleted(0.5));
  const [j1, j2] = npn.junctions;
  near(j1.width, J.depletion.width, 0.01, 'emitter junction as wide as the p–n');
  near(j2.width, j1.width, 1e-6, 'the two mirror each other');
  assert.ok(npn.E(0.3) > 0 && npn.E(0.7) < 0, 'opposite fields');
  assert.ok(Math.abs(npn.E(0.5)) < 0.01 * j1.Emax, 'a neutral base between them');
  near(integral(npn.rho, 0, 1), 0, 2e-3 * integral((x) => Math.max(0, npn.rho(x)), 0, 1), '∫ρ dx');
  // A thinner base (0.3) is partly depleted through its middle: the two tails overlap, so its
  // hill falls short of V_bi.
  const thin = npnOf(0.35, 0.65);
  assert.equal(thin.solver.converged, true);
  assert.ok(thin.Ec(0.5) - thin.Ec(0) < J.Vbi - 0.2 * J.kT, 'the thin base sags');
  assert.ok(thin.p(0.5) < 0.9 * JUNCTION_N, 'fewer holes in its middle');
});
