import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, junctionProfile, JUNCTION_N, pnJunction, T_ROOM } from '../../../tools/semiconductors/engine.js';

// The symmetric p–n junction at zero bias: n on the left, p on the right, x across the device.
const J = junctionProfile();
const xs = Array.from({ length: 2001 }, (_, i) => i / 2000);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('E_F is flat across the device: every contact sits at the one water table, and each far side matches its own bulk slab', () => {
  assert.equal(J.contacts.length, 2);
  for (const c of J.contacts) assert.equal(c.EF, J.EF);
  const n = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'n', N: JUNCTION_N });
  const p = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'p', N: JUNCTION_N });
  // Far from the junction each side is its bulk slab: the same gap below E_F (or above it).
  near(J.Ec(0) - J.EF, n.Ec - n.EF, 1e-9, 'n side: E_c − E_F');
  near(J.Ev(1) - J.EF, p.Ev - p.EF, 1e-9, 'p side: E_v − E_F');
  near(J.n(0), n.n, 1e-6 * n.n, 'n side: majority electrons');
  near(J.p(1), p.p, 1e-6 * p.p, 'p side: majority holes');
  near(J.n(1), p.n, 1e-6 * p.n, 'p side: minority electrons');
});

test('the barrier height equals V_bi, the gap between the two sides\' water tables apart', () => {
  const n = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'n', N: JUNCTION_N });
  const p = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'p', N: JUNCTION_N });
  near(J.Vbi, n.EF - p.EF, 1e-9, 'V_bi');
  assert.ok(J.Vbi > 0.3 && J.Vbi < J.Eg, `a hill smaller than the gap: ${J.Vbi}`);
  near(J.barrier, J.Vbi, 1e-12, 'barrier');
  near(J.Ec(1) - J.Ec(0), J.Vbi, 1e-9, 'E_c rises by V_bi from n to p');
  near(J.Ev(1) - J.Ev(0), J.Vbi, 1e-9, 'E_v rises with it');
  near(J.Ec(0.3) - J.Ev(0.3), J.Eg, 1e-12, 'the gap is the same everywhere');
});

test('∫ρ dx = 0: the exposed donor charge balances the exposed acceptor charge', () => {
  let q = 0; let plus = 0;
  for (let i = 1; i < xs.length; i++) {
    const r = (J.rho(xs[i - 1]) + J.rho(xs[i])) / 2 * (xs[i] - xs[i - 1]);
    q += r;
    if (r > 0) plus += r;
  }
  assert.ok(plus > 0, 'there is exposed charge');
  near(q, 0, 2e-3 * plus, '∫ρ dx');
  // Positive (donors) on the n side, negative (acceptors) on the p side, zero outside.
  const { edges } = J.depletion;
  assert.ok(J.rho((edges[0] + J.junctions[0].at) / 2) > 0);
  assert.ok(J.rho((edges[1] + J.junctions[0].at) / 2) < 0);
  assert.equal(J.rho(edges[0] - 0.01), 0);
  assert.equal(J.rho(edges[1] + 0.01), 0);
});

test('the depletion region sits around the junction, symmetric for symmetric doping, with a sensible width', () => {
  const { edges, width } = J.depletion;
  const at = J.junctions[0].at;
  assert.equal(at, 0.5);
  assert.ok(edges[0] < at && at < edges[1]);
  near(width, edges[1] - edges[0], 1e-12, 'width');
  near(at - edges[0], edges[1] - at, 1e-12, 'symmetric');
  assert.ok(width > 0.1 && width < 0.6, `width ${width}`);
  assert.equal(J.depleted(at), true);
  assert.equal(J.depleted(edges[0] - 0.01), false);
  assert.equal(J.depleted(edges[1] + 0.01), false);
});

test('E(x) is zero outside the depletion edges and peaks at the junction', () => {
  const { edges } = J.depletion;
  for (const x of xs) {
    if (x < edges[0] || x > edges[1]) assert.equal(J.E(x), 0, `E at ${x}`);
    else assert.ok(J.E(x) >= 0, `E points n → p at ${x}`);
  }
  const peak = xs.reduce((best, x) => (J.E(x) > J.E(best) ? x : best), 0);
  near(peak, J.junctions[0].at, 1e-3, 'the peak');
  assert.ok(J.E(peak) > 0);
});

test('the bend is consistent with E(x): the slope of E_c is the field (electron energy rises along E)', () => {
  const h = 1e-5;
  for (const x of xs.filter((_, i) => i % 50 === 25)) {
    const slope = (J.Ec(x + h) - J.Ec(x - h)) / (2 * h);
    near(slope, J.E(x), 1e-4 * Math.max(1, J.E(J.junctions[0].at)), `dE_c/dx at ${x}`);
  }
});

test('the climber and roller flows are equal at equilibrium, so the net flow is 0', () => {
  const { climber, roller, net } = J.flows;
  assert.ok(climber > 0, 'a real flow both ways');
  near(climber, roller, 1e-12 * climber, 'climber vs roller');
  assert.equal(net, 0);
});

test('in the depletion region carriers are scarce next to the ions: the drawn densities are 0 there and honest outside', () => {
  const at = J.junctions[0].at;
  assert.ok(J.n(at) < 1e-3 * JUNCTION_N && J.p(at) < 1e-3 * JUNCTION_N, 'physics: scarce, not zero');
  assert.ok(J.n(at) > 0);
  assert.deepEqual(J.drawn(at), { n: 0, p: 0 });
  assert.deepEqual(J.drawn(0.05), { n: J.n(0.05), p: J.p(0.05) });
  // The real-space row's sample: ions everywhere in their region, wash only outside depletion.
  assert.deepEqual(J.sample(at - 0.01), { Nd: JUNCTION_N, Na: 0, n: 0, p: 0 });
  assert.deepEqual(J.sample(0.95), { Nd: 0, Na: JUNCTION_N, n: J.n(0.95), p: J.p(0.95) });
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
  near(mirrored.flows.climber, mirrored.flows.roller, 1e-12 * mirrored.flows.climber, 'mirrored flows');
});

test('an n–p–n description gives two junctions, each depleted, with the p base raised between them (BJT readiness)', () => {
  const npn = junctionProfile({ regions: [{ type: 'n', from: 0, to: 0.35, N: JUNCTION_N }, { type: 'p', from: 0.35, to: 0.65, N: JUNCTION_N },
    { type: 'n', from: 0.65, to: 1, N: JUNCTION_N }], contacts: [{ id: 'emitter', at: 0 }, { id: 'base', at: 0.5 }, { id: 'collector', at: 1 }] });
  assert.equal(npn.junctions.length, 2);
  near(npn.Ec(0.5) - npn.Ec(0), J.Vbi, 1e-6, 'base hill');
  near(npn.Ec(1), npn.Ec(0), 1e-9, 'collector back down');
  for (const c of npn.contacts) assert.equal(c.EF, npn.EF);
  assert.ok(npn.depleted(0.35) && npn.depleted(0.65) && !npn.depleted(0.5));
});

test('the drawn segments tile the device: neutral regions with their bulk densities, a depleted middle with none', () => {
  const segs = J.segments;
  assert.deepEqual(segs.map((s) => s.kind), ['neutral', 'depleted', 'neutral']);
  assert.equal(segs[0].from, 0);
  assert.equal(segs.at(-1).to, 1);
  for (let i = 1; i < segs.length; i++) assert.equal(segs[i].from, segs[i - 1].to);
  assert.deepEqual([segs[1].from, segs[1].to], J.depletion.edges);
  assert.deepEqual([segs[1].n, segs[1].p], [0, 0]);
  const n = bulkStatistics({ material: 'filled', Eg: J.Eg, T: T_ROOM, doping: 'n', N: JUNCTION_N });
  near(segs[0].n, n.n, 1e-6 * n.n, 'n side film');
  near(segs[0].p, n.p, 1e-6 * n.p, 'n side minority');
  near(segs[2].p, n.n, 1e-6 * n.n, 'p side missing layer (symmetric)');
});
