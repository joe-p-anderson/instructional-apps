import { test } from 'node:test';
import assert from 'node:assert/strict';
import { E_CHARGE, quadCloud, quadField, quadFocalLength, quadForce, quadMoments, quadTimeline, quadTransport, quadrupole } from '../../../tools/accelerators/engine.js';

const close = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ''} ${a} vs ${b}`);

// A beam of rigidity Bρ = p/q = 1 T·m has p = 0.299792458 GeV/c for a singly charged particle.
const P_1TM = (0.299792458e9 * E_CHARGE) / 299792458; // kg·m/s

test('f = p/(qgℓ): a 1 T·m beam in a 5 T/m, 0.2 m quad has f = 1 m', () => {
  close(quadFocalLength(P_1TM, E_CHARGE, 5, 0.2), 1, 1e-12);
  close(quadFocalLength(P_1TM, 2 * E_CHARGE, 5, 0.2), 0.5, 1e-12, 'twice the charge halves f');
  close(quadFocalLength(P_1TM, -E_CHARGE, -5, 0.2), 1, 1e-12, 'f is a length whatever the signs');
});

test('the default Quadrupole (50 MeV Newtonian proton, 5 T/m, 0.2 m) has f ≈ 1.02 m', () => {
  const m = quadrupole({ particle: 'proton', relativistic: false, K: 50e6, g: 5, l: 0.2, pair: true, d: 0.5 });
  close(m.f, 1.02175, 1e-4);
  close(m.p, Math.sqrt(2 * 938.27208816e6 * 50e6) * E_CHARGE / 299792458, 1e-12, 'p = √(2mK) without relativity');
});

const DEFAULT = { particle: 'proton', relativistic: false, K: 50e6, g: 5, l: 0.2, pair: true, d: 0.5 };
const single = (over = {}) => quadrupole({ ...DEFAULT, pair: false, ...over });

test('B = g(y, x): at (x, y) = (2, 3) mm in a 5 T/m quad, B = (15, 10) mT', () => {
  const B = quadField(5, 0.002, 0.003);
  close(B.Bx, 0.015, 1e-12);
  close(B.By, 0.010, 1e-12);
});

test('the force on a positive particle in g > 0 pushes x in and y out: F = qvg(−x, y)', () => {
  const F = quadForce(E_CHARGE, 1e7, 5, 0.002, 0.003);
  close(F.Fx, -E_CHARGE * 1e7 * 5 * 0.002, 1e-12);
  close(F.Fy, E_CHARGE * 1e7 * 5 * 0.003, 1e-12);
});

test('an F quad focuses x and defocuses y; a D quad the reverse', () => {
  const F = single({ g: 5 });
  assert.equal(F.lattice, 'F');
  const [q] = F.quads;
  // A parallel ray leaves the quad converging in x and diverging in y, at slope ∓1/f.
  close(F.transfer(q.z).x[1][0], -1 / F.f, 1e-12, 'x');
  close(F.transfer(q.z).y[1][0], 1 / F.f, 1e-12, 'y');
  const D = single({ g: -5 });
  assert.equal(D.lattice, 'D');
  close(D.transfer(q.z).x[1][0], 1 / D.f, 1e-12, 'x');
  close(D.transfer(q.z).y[1][0], -1 / D.f, 1e-12, 'y');
});

test('quad 1 sits at z = 0.5 m and a pair puts quad 2 d further on, of the opposite type', () => {
  const m = quadrupole({ ...DEFAULT, d: 0.7 });
  assert.deepEqual(m.quads.map((q) => [q.n, q.type]), [[1, 'F'], [2, 'D']]);
  close(m.quads[0].z, 0.5, 1e-12);
  close(m.quads[1].z, 1.2, 1e-12);
  assert.equal(m.lattice, 'FD');
  assert.equal(quadrupole({ ...DEFAULT, g: -5 }).lattice, 'DF');
});

test('an equal-|f| pair, FD or DF, has 1/f_total = d/f² in both planes', () => {
  for (const g of [5, -5]) {
    const m = quadrupole({ ...DEFAULT, g, d: 0.4 });
    const T = m.transfer(m.quads[1].z);
    const expected = 0.4 / m.f ** 2;
    close(-T.x[1][0], expected, 1e-12, `${m.lattice} x`);
    close(-T.y[1][0], expected, 1e-12, `${m.lattice} y`);
    close(m.fTotal, m.f ** 2 / 0.4, 1e-12, `${m.lattice} f_total`);
    close(m.focalPoint, m.f ** 2 / 0.4, 1e-12, `${m.lattice} focal point past quad 2`);
  }
});

test('the default pair: f²/d ≈ 2.08 m, and the x and y foci at f²/d ∓ f past quad 2', () => {
  const m = quadrupole(DEFAULT);
  close(m.fTotal, 1.02175 ** 2 / 0.5, 1e-4);
  close(m.foci.x, m.f ** 2 / 0.5 - m.f, 1e-12, 'x focus');
  close(m.foci.y, m.f ** 2 / 0.5 + m.f, 1e-12, 'y focus');
  // DF swaps them.
  const df = quadrupole({ ...DEFAULT, g: -5 });
  close(df.foci.y, df.f ** 2 / 0.5 - df.f, 1e-12, 'DF y focus');
  close(df.foci.x, df.f ** 2 / 0.5 + df.f, 1e-12, 'DF x focus');
});

test('at f²/d past quad 2 the beam is round, d/f of its entrance size (about, with its angle spread)', () => {
  const m = quadrupole(DEFAULT);
  const z = m.quads[1].z + m.focalPoint;
  const parallel = m.sigma(z, { sigma: 0.004, sigmaP: 0 });
  close(parallel.x, (0.5 / m.f) * 0.004, 1e-9, 'σx of a parallel beam');
  close(parallel.y, (0.5 / m.f) * 0.004, 1e-9, 'σy of a parallel beam');
  const s = m.sigma(z); // the default cloud: 4 mm, 0.25 mrad
  close(s.x, s.y, 0.1, 'round within 10 %');
  close(s.x, (0.5 / m.f) * 0.004, 0.15, 'about d/f of 4 mm');
  const at0 = m.sigma(0);
  close(at0.x, 0.004, 1e-12, 'entrance σx');
});

test('the cloud is seeded: the same seed gives the same particles, with about the asked-for rms', () => {
  const a = quadCloud({ n: 4000, seed: 7 });
  assert.deepEqual(quadCloud({ n: 4000, seed: 7 }), a);
  assert.notDeepEqual(quadCloud({ n: 4000, seed: 8 }), a);
  const m = quadMoments(a);
  close(Math.sqrt(m.x[0][0]), 0.004, 0.05, 'σx');
  close(Math.sqrt(m.y[1][1]), 0.00025, 0.05, 'σy′');
});

test("the cloud's second moments transform by the thin-lens matrices", () => {
  const cloud = quadCloud({ n: 500, seed: 3 });
  const before = quadMoments(cloud);
  // A drift L: <x²> → <x²> + 2L<xx′> + L²<x′²>; <xx′> → <xx′> + L<x′²>; <x′²> unchanged.
  const L = 2;
  const drifted = quadMoments(quadTransport(cloud, { x: [[1, L], [0, 1]], y: [[1, L], [0, 1]] }));
  const [[xx, xxp], [, xpxp]] = before.x;
  close(drifted.x[0][0], xx + 2 * L * xxp + L * L * xpxp, 1e-9, '<x²>');
  close(drifted.x[0][1], xxp + L * xpxp, 1e-9, '<xx′>');
  close(drifted.x[1][1], xpxp, 1e-9, '<x′²>');
  // A thin lens 1/f: <x′x′> → <x′²> − 2<xx′>/f + <x²>/f²; <x²> unchanged.
  const k = 1 / 1.5;
  const lensed = quadMoments(quadTransport(cloud, { x: [[1, 0], [-k, 1]], y: [[1, 0], [k, 1]] }));
  const [[yy, yyp], [, ypyp]] = before.y;
  close(lensed.x[0][0], xx, 1e-12, '<x²> through a lens');
  close(lensed.x[1][1], xpxp - 2 * k * xxp + k * k * xx, 1e-9, '<x′²> through an F lens');
  close(lensed.y[1][1], ypyp + 2 * k * yyp + k * k * yy, 1e-9, '<y′²> through a D lens');
  // Through the whole lattice, the sizes are the model's (whose σ is the entrance cloud's).
  const m = quadrupole(DEFAULT);
  const z = 3;
  const moved = quadMoments(quadTransport(cloud, m.transfer(z)));
  const s = m.sigma(z, { sigma: Math.sqrt(xx), sigmaP: Math.sqrt(xpxp) });
  close(Math.sqrt(moved.x[0][0]), s.x, 0.05, 'σx at 3 m, against the uncorrelated model');
});

test('switching a positive particle for a negative one keeps the sign of g and swaps the focusing plane', () => {
  const p = quadrupole(DEFAULT);
  const e = quadrupole({ ...DEFAULT, particle: 'electron', relativistic: true, K: 300e6 });
  assert.equal(p.polarity, 1);
  assert.equal(e.polarity, 1, 'the magnet is the same');
  assert.equal(p.lattice, 'FD');
  assert.equal(e.lattice, 'DF', 'the beam sees DF');
  assert.ok(e.transfer(e.quads[0].z).y[1][0] < 0, 'quad 1 now focuses y');
  assert.equal(e.foci.x > e.foci.y, true, 'the y focus comes first');
});

test('with d ≥ f the pair has no x focus past quad 2, and is flagged', () => {
  const near = quadrupole(DEFAULT);
  assert.equal(near.focusesBoth, true);
  const m = quadrupole({ ...DEFAULT, d: 1.5 }); // f ≈ 1.02 m
  assert.equal(m.foci.x, null);
  assert.ok(m.foci.y > 0);
  assert.equal(m.focusesBoth, false);
  close(m.fTotal, m.f ** 2 / 1.5, 1e-12, 'f_total is still f²/d');
});

test('a single quad has no overall focal length, and focuses one plane at f past quad 1', () => {
  const m = single();
  assert.equal(m.fTotal, null);
  assert.equal(m.focalPoint, null);
  assert.equal(m.focusesBoth, null);
  close(m.foci.x, m.f, 1e-12, 'x focus at f');
  assert.equal(m.foci.y, null);
  const d = single({ g: -5 });
  assert.equal(d.foci.x, null);
  close(d.foci.y, d.f, 1e-12, 'y focus at f');
});

const names = (m) => m.stops.map((s) => s.name);

test('the side view spans 1.2× the farthest focus past quad 2, between 1.5 m and 12 m past it', () => {
  const m = quadrupole(DEFAULT); // y focus ≈ 3.11 m past quad 2 at z = 1 m
  close(m.zEnd, 1 + 1.2 * m.foci.y, 1e-12);
  const tight = quadrupole({ ...DEFAULT, K: 1e6 }); // f ≈ 0.14 m
  close(tight.zEnd, 1 + 1.5, 1e-12, 'at least 1.5 m');
  const stiff = quadrupole({ ...DEFAULT, K: 1e9, relativistic: true });
  close(stiff.zEnd, 1 + 12, 1e-12, 'at most 12 m');
  assert.ok(stiff.quads[1].z + stiff.foci.y > stiff.zEnd, 'whose y focus is past the view');
});

test('the stops of a pair: Entrance, Quad 1, Quad 2, x focus, Strong focus (f²/d), y focus', () => {
  const m = quadrupole(DEFAULT);
  assert.deepEqual(names(m), ['Entrance', 'Quad 1', 'Quad 2', 'x focus', 'Strong focus (f²/d)', 'y focus']);
  const z2 = m.quads[1].z;
  assert.deepEqual(m.stops.map((s) => s.z), [0, 0.5, 1, z2 + m.foci.x, z2 + m.fTotal, z2 + m.foci.y]);
  assert.equal(m.stops.find((s) => s.strong).name, 'Strong focus (f²/d)');
});

test('a focus past the view has no stop, and d ≥ f drops the x focus and the strong focus', () => {
  const stiff = quadrupole({ ...DEFAULT, K: 1e9, relativistic: true });
  assert.ok(!names(stiff).includes('y focus'));
  const wide = quadrupole({ ...DEFAULT, d: 1.5 });
  assert.deepEqual(names(wide), ['Entrance', 'Quad 1', 'Quad 2', 'y focus']);
});

test('the stops of a single quad: Entrance, Quad 1, its focus, Exit (the end of the view)', () => {
  const m = single();
  assert.deepEqual(names(m), ['Entrance', 'Quad 1', 'x focus', 'Exit']);
  assert.equal(m.stops.at(-1).z, m.zEnd);
  assert.deepEqual(names(single({ g: -5 })), ['Entrance', 'Quad 1', 'y focus', 'Exit']);
});

test('the cloud crosses the view in 5 s at 1×, for every particle and energy, slowing inside each quad', () => {
  for (const over of [{}, { particle: 'electron', K: 1e3 }, { K: 1e10, relativistic: true }, { pair: false }]) {
    const m = quadrupole({ ...DEFAULT, ...over });
    const t = quadTimeline(m);
    assert.equal(t.duration, 5);
    assert.equal(t.zAt(0), 0);
    close(t.zAt(5), m.zEnd, 1e-12, 'ends at the edge');
    assert.equal(t.zAt(99), m.zEnd, 'and stays there');
    close(t.tAt(t.zAt(1.7)), 1.7, 1e-9, 'tAt undoes zAt');
  }
  const m = quadrupole(DEFAULT);
  const t = quadTimeline(m);
  const speed = (z) => { const t0 = t.tAt(z); return (t.zAt(t0 + 1e-4) - t.zAt(t0 - 1e-4)) / 2e-4; };
  close(speed(m.quads[0].z) / speed(0.2), 0.15, 1e-6, 'inside quad 1 against the drift before it');
});
