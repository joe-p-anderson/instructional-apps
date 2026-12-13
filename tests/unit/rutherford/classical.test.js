import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nucleusRadius, pointNucleus } from '../../../tools/rutherford/classical.js';

// The classical model behind the Trajectories Mode: Newtonian Coulomb scattering off a point
// nucleus held fixed (no recoil yet, so the lab and CM frames coincide):
//   d = zZe²/K (the distance of closest approach head on), e² = 1.43996 MeV·fm,
//   θ(b) = 2·arctan(d/2b),  r_min = (d/2)(1 + 1/sin(θ/2)).

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const deg = (rad) => (rad * 180) / Math.PI;
const ALPHA = { z: 2, A: 4 };
const GOLD = { Z: 79, A: 197 };
const alphaOnGold = (K) => pointNucleus({ beam: ALPHA, target: GOLD, K });

test('5 MeV alphas on gold come no closer than d = 45.50 fm head on', () => {
  // 2 · 79 · 1.43996 MeV·fm / 5 MeV = 45.503 fm
  close(alphaOnGold(5).d, 45.503, 1e-3, 'd, fm');
});

test('an alpha aimed at b = d/2 turns through 90° and comes within (d/2)(1 + √2) = 54.93 fm', () => {
  const m = alphaOnGold(5);
  const s = m.shot(m.d / 2);
  close(deg(s.theta), 90, 1e-3, 'θ, °');
  close(s.rmin, 54.927, 1e-3, 'r_min, fm');
});

test('at b = d/(2√3) the alpha turns through 120° and comes within (d/2)(1 + 2/√3) = 49.02 fm', () => {
  const m = alphaOnGold(5);
  const s = m.shot(m.d / (2 * Math.sqrt(3)));
  close(deg(s.theta), 120, 1e-3, 'θ, °');
  close(s.rmin, 49.022, 1e-3, 'r_min, fm');
});

test('a head-on shot (b = 0) comes straight back, θ = 180°, and stops at r_min = d', () => {
  const m = alphaOnGold(2);
  const s = m.shot(0);
  close(deg(s.theta), 180, 1e-9, 'θ, °');
  close(s.rmin, m.d, 1e-9, 'r_min, fm');
});

test('alphas on gold touch the nucleus inside R = 1.2(4^⅓ + 197^⅓) + 2 = 10.89 fm', () => {
  close(alphaOnGold(5).R, 10.887, 1e-3, 'R, fm');
});

test('the touching flag sets exactly when r_min < R: for 30 MeV alphas on gold, for b below √(R(R − d)) = 6.00 fm', () => {
  const m = alphaOnGold(30);
  // d = 7.584 fm; r_min = R where b² = R(R − d) = 10.887 × 3.303
  close(m.bTouch, 5.997, 1e-3, 'b at which r_min = R, fm');
  for (const b of [0, 1, 3, 5.99]) assert.equal(m.shot(b).touching, true, `b = ${b} fm touches`);
  for (const b of [6.01, 8, 20, 1000]) assert.equal(m.shot(b).touching, false, `b = ${b} fm misses`);
  for (const b of [0, 2, 5.9, 6.1, 50]) assert.equal(m.shot(b).touching, m.shot(b).rmin < m.R, `flag agrees with r_min < R at b = ${b} fm`);
});

test('below the barrier (5 MeV alphas on gold, d > R) no shot touches, even head on', () => {
  const m = alphaOnGold(5);
  assert.equal(m.bTouch, 0);
  assert.equal(m.shot(0).touching, false);
});

/** The direction the path leaves in, from its last two points: the scattering angle, °. */
function exitAngle(path) {
  const [p, q] = path.slice(-2);
  return deg(Math.atan2(Math.abs(q.y - p.y), q.x - p.x));
}

test('integrated paths leave at the analytic θ(b), within 0.1°, from near-head-on to glancing', () => {
  const m = alphaOnGold(5);
  for (const b of [0, 0.1 * m.d, m.d / 2, m.d, 3 * m.d, 10 * m.d]) {
    const s = m.shot(b, { reach: 2000 * m.d });
    close(exitAngle(s.path), deg(s.theta), 0.1, `exit angle at b = ${b.toFixed(1)} fm`);
  }
});

test('an integrated path starts at the reach, aimed parallel to the axis at height b, and comes no closer than r_min', () => {
  const m = alphaOnGold(5);
  const s = m.shot(30, { reach: 1e4 });
  assert.deepEqual([s.path[0].x, s.path[0].y], [-1e4, 30]);
  const closest = Math.min(...s.path.map((p) => Math.hypot(p.x, p.y)));
  close(closest, s.rmin, 0.01 * s.rmin, 'closest point of the path, fm');
  const last = s.path.at(-1);
  assert.ok(Math.hypot(last.x, last.y) >= 1e4, 'it runs back out past the reach');
});

test('a touching path ends on the touching circle r = R', () => {
  const m = alphaOnGold(30);
  for (const b of [0, 3, 5.99]) {
    const s = m.shot(b, { reach: 1000 });
    const r = s.path.map((p) => Math.hypot(p.x, p.y));
    close(r.at(-1), m.R, 1e-9, `last point at b = ${b} fm`);
    assert.ok(Math.min(...r) >= m.R - 1e-9, 'no point inside R');
  }
});

test('the sampled θ(b) curve runs evenly from b = 0 (180°) to the requested b, through 90° at d/2', () => {
  const m = alphaOnGold(5);
  const curve = m.thetaCurve(2 * m.d, 4);
  assert.equal(curve.length, 5);
  const expected = [180, 90, 53.130, 36.870, 28.072]; // 2·arctan(1/0, 1, 1/2, 1/3, 1/4)
  curve.forEach((p, i) => {
    close(p.b, (i * m.d) / 2, 1e-9, `b of sample ${i}`);
    close(deg(p.theta), expected[i], 1e-3, `θ of sample ${i}`);
  });
});

test('each nucleus is drawn with radius 1.2 A^⅓ + 1 fm, so a touching projectile disk meets the target disk at R', () => {
  close(nucleusRadius(197), 7.982, 1e-3, 'gold, fm');
  for (const [beam, target] of [[ALPHA, GOLD], [{ z: 1, A: 1 }, { Z: 6, A: 12 }], [{ z: 8, A: 16 }, { Z: 29, A: 63 }]]) {
    const m = pointNucleus({ beam, target, K: 50 });
    close(nucleusRadius(beam.A) + nucleusRadius(target.A), m.R, 1e-9, `A = ${beam.A} on ${target.A}`);
  }
});
