import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classicalModel, nucleusRadius } from '../../../tools/rutherford/classical.js';
import { ATOMIC_RADIUS_FM, ELEMENTS } from '../../../tools/rutherford/particles.js';

// The classical model behind the Trajectories Mode: Newtonian Coulomb scattering, two-body.
// For a point nucleus, in the CM frame:
//   K_CM = K·M/(m + M), d = zZe²/K_CM (the distance of closest approach head on),
//   e² = 1.43996 MeV·fm, θ_CM(b) = 2·arctan(d/2b),  r_min = (d/2)(1 + 1/sin(θ_CM/2)).
// The lab angle: tan θ_lab = sin θ_CM / (cos θ_CM + m/M).

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const deg = (rad) => (rad * 180) / Math.PI;
const ALPHA = { z: 2, A: 4 };
const GOLD = { Z: 79, A: 197 };
const alphaOnGold = (K) => classicalModel({ beam: ALPHA, target: GOLD, K });

test('5 MeV alphas on gold come no closer than d = 46.43 fm head on (K_CM = 4.900 MeV)', () => {
  // 2 · 79 · 1.43996 MeV·fm / (5 MeV · 197/201) = 46.427 fm
  close(alphaOnGold(5).d, 46.427, 1e-3, 'd, fm');
});

test('an alpha aimed at b = d/2 turns through 90° in the CM frame and comes within (d/2)(1 + √2) = 56.04 fm', () => {
  const m = alphaOnGold(5);
  const s = m.shot(m.d / 2);
  close(deg(s.thetaCM), 90, 1e-3, 'θ_CM, °');
  close(s.rmin, 56.042, 1e-3, 'r_min, fm');
});

test('at b = d/(2√3) the alpha turns through 120° in the CM frame and comes within (d/2)(1 + 2/√3) = 50.02 fm', () => {
  const m = alphaOnGold(5);
  const s = m.shot(m.d / (2 * Math.sqrt(3)));
  close(deg(s.thetaCM), 120, 1e-3, 'θ_CM, °');
  close(s.rmin, 50.018, 1e-3, 'r_min, fm');
});

test('a head-on shot (b = 0) comes straight back, θ = 180° in both frames, and stops at r_min = d', () => {
  const m = alphaOnGold(2);
  const s = m.shot(0);
  close(deg(s.thetaCM), 180, 1e-9, 'θ_CM, °');
  close(deg(s.theta), 180, 1e-9, 'θ_lab, °');
  close(s.rmin, m.d, 1e-9, 'r_min, fm');
});

test('alphas on gold touch the nucleus inside R = 1.2(4^⅓ + 197^⅓) + 2 = 10.89 fm', () => {
  close(alphaOnGold(5).R, 10.887, 1e-3, 'R, fm');
});

test('the touching flag sets exactly when r_min < R: for 30 MeV alphas on gold, for b below √(R(R − d)) = 5.86 fm', () => {
  const m = alphaOnGold(30);
  // d = 7.738 fm; r_min = R where b² = R(R − d) = 10.887 × 3.149
  close(m.bTouch, 5.856, 1e-3, 'b at which r_min = R, fm');
  for (const b of [0, 1, 3, 5.85]) assert.equal(m.shot(b).touching, true, `b = ${b} fm touches`);
  for (const b of [5.87, 8, 20, 1000]) assert.equal(m.shot(b).touching, false, `b = ${b} fm misses`);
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

test('integrated relative paths leave at the analytic θ_CM(b), within 0.1°, from near-head-on to glancing', () => {
  const m = alphaOnGold(5);
  for (const b of [0, 0.1 * m.d, m.d / 2, m.d, 3 * m.d, 10 * m.d]) {
    const s = m.shot(b, { reach: 2000 * m.d });
    close(exitAngle(s.path), deg(s.thetaCM), 0.1, `exit angle at b = ${b.toFixed(1)} fm`);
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
  for (const b of [0, 3, 5.85]) {
    const s = m.shot(b, { reach: 1000 });
    const r = s.path.map((p) => Math.hypot(p.x, p.y));
    close(r.at(-1), m.R, 1e-9, `last point at b = ${b} fm`);
    assert.ok(Math.min(...r) >= m.R - 1e-9, 'no point inside R');
  }
});

test('the sampled θ_CM(b) curve runs evenly from b = 0 (180°) to the requested b, through 90° at d/2', () => {
  const m = alphaOnGold(5);
  const curve = m.thetaCurve(2 * m.d, 4, 'cm');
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
    const m = classicalModel({ beam, target, K: 50 });
    close(nucleusRadius(beam.A) + nucleusRadius(target.A), m.R, 1e-9, `A = ${beam.A} on ${target.A}`);
  }
});

// ── Two-body kinematics: lab and CM ──

const OXYGEN16 = { z: 8, A: 16 };
const CARBON = { Z: 6, A: 12 };

test('¹⁶O on carbon never scatters past the maximum lab angle arcsin(12/16) = 48.59°, from glancing to head on', () => {
  const m = classicalModel({ beam: OXYGEN16, target: CARBON, K: 20 });
  close(deg(m.thetaMaxLab), 48.590, 1e-3, 'maximum lab angle, °');
  let largest = 0;
  for (let i = 0; i <= 2000; i++) {
    const b = m.d * 10 ** (-3 + (5 * i) / 2000); // 0.001 d to 100 d
    largest = Math.max(largest, deg(m.scatter(b).theta));
  }
  assert.ok(largest <= 48.5904, `largest lab θ ${largest}°`);
  assert.ok(largest > 48.5, `it comes close to the maximum: ${largest}°`);
});

test('equal masses (¹²C on carbon) never pass 90° in the lab, and a lighter beam can reach 180°', () => {
  const cc = classicalModel({ beam: { z: 6, A: 12 }, target: CARBON, K: 20 });
  close(deg(cc.thetaMaxLab), 90, 1e-9, 'maximum lab angle for equal masses, °');
  for (const b of [0.01, 0.1, 1, 10]) assert.ok(deg(cc.scatter(b).theta) < 90, `b = ${b} fm`);
  close(deg(alphaOnGold(5).thetaMaxLab), 180, 1e-9, 'α on gold: no limit');
});

test('lab and CM angles agree as the target mass grows without limit', () => {
  const gaps = [197, 1e4, 1e7].map((A) => {
    const m = classicalModel({ beam: ALPHA, target: { Z: 79, A }, K: 5 });
    return Math.max(...[0.2, 0.5, 1, 3].map((f) => Math.abs(m.scatter(f * m.d).theta - m.scatter(f * m.d).thetaCM)));
  });
  assert.ok(gaps[0] > gaps[1] && gaps[1] > gaps[2], `the gap shrinks: ${gaps}`);
  assert.ok(deg(gaps[2]) < 1e-4, `at A = 10⁷ they agree to 10⁻⁴°: ${deg(gaps[2])}°`);
});

test('the θ(b) curve follows the frame: the lab curve of ¹⁶O on carbon tops out at the maximum lab angle, the CM curve at 180°', () => {
  const m = classicalModel({ beam: OXYGEN16, target: CARBON, K: 20 });
  const lab = m.thetaCurve(10 * m.d, 400, 'lab');
  const cm = m.thetaCurve(10 * m.d, 400, 'cm');
  close(deg(cm[0].theta), 180, 1e-9, 'CM θ at b = 0');
  assert.ok(Math.max(...lab.map((p) => deg(p.theta))) <= 48.5904, "lab never passes 48.59°");
  cm.forEach((p, i) => close(lab[i].theta, Math.atan2(Math.sin(p.theta), Math.cos(p.theta) + 16 / 12), 1e-12, `sample ${i}`));
});

/** Velocities along a body's path, by finite differences over t. */
const velocities = (pts) => pts.slice(1).map((q, i) => [(q.x - pts[i].x) / (q.t - pts[i].t), (q.y - pts[i].y) / (q.t - pts[i].t)]);

test('momentum is conserved along a two-body path: ¹⁶O on carbon in the lab keeps the beam\'s starting momentum, and energy too', () => {
  const m = classicalModel({ beam: OXYGEN16, target: CARBON, K: 20 });
  const s = m.shot(1.5, { reach: 400, frame: 'lab' });
  const mass = { p: 16, t: 12 };
  const vp = velocities(s.projectile); const vt = velocities(s.target);
  // the beam starts at unit speed along +x, the target at rest at the origin
  [[s.projectile[0].x, -400], [s.projectile[0].y, 1.5], [s.target[0].x, 0], [s.target[0].y, 0]]
    .forEach(([got, want], i) => close(got, want, 1e-9, `starting coordinate ${i}`));
  vp.forEach((v, i) => {
    close(mass.p * v[0] + mass.t * vt[i][0], 16, 1e-9, `p_x at step ${i}`);
    close(mass.p * v[1] + mass.t * vt[i][1], 0, 1e-9, `p_y at step ${i}`);
  });
  const ke = (i) => mass.p * Math.hypot(...vp[i]) ** 2 + mass.t * Math.hypot(...vt[i]) ** 2;
  close(ke(vp.length - 1), ke(0), 1e-3 * ke(0), 'kinetic energy after the collision');
  // and the target recoils forward
  assert.ok(s.target.at(-1).x > 0, 'the target moves off forward');
});

test('the projectile leaves at θ_lab in the lab frame and at θ_CM in the CM frame', () => {
  const m = classicalModel({ beam: OXYGEN16, target: CARBON, K: 20 });
  const b = 0.4 * m.d;
  const lab = m.shot(b, { reach: 5000, frame: 'lab' });
  const cm = m.shot(b, { reach: 5000, frame: 'cm' });
  close(exitAngle(lab.projectile), deg(lab.theta), 0.1, 'lab exit angle');
  close(exitAngle(cm.projectile), deg(cm.thetaCM), 0.1, 'CM exit angle');
  assert.ok(deg(lab.theta) < deg(lab.thetaCM), 'a heavy beam turns less in the lab');
});

test('in the CM frame the projectile comes in at height b and the target along the axis, the centre of mass standing still', () => {
  const m = classicalModel({ beam: OXYGEN16, target: CARBON, K: 20 });
  const s = m.shot(2, { reach: 300, frame: 'cm' });
  close(s.projectile[0].y, 2, 1e-12, 'projectile starts at height b');
  close(s.target[0].y, 0, 1e-12, 'target starts on the axis');
  s.projectile.forEach((p, i) => {
    const q = s.target[i];
    close((16 * p.x + 12 * q.x) / 28, 0, 1e-9, `CM x at step ${i}`);
    close((16 * p.y + 12 * q.y) / 28, (16 * 2) / 28, 1e-9, `CM y at step ${i}`);
  });
});

// ── The sheet ──

test('a sheet of 5 across ±100 fm fires at b = −80, −40, 0, 40 and 80 fm, each its own two-body path', () => {
  const m = alphaOnGold(5);
  const sheet = m.sheet(100, 5, { reach: 2000 });
  assert.deepEqual(sheet.map((s) => s.b), [-80, -40, 0, 40, 80]);
  for (const s of sheet) {
    close(s.projectile[0].y, s.b, 1e-12, `the path at b = ${s.b} fm comes in at its own height`);
    close(s.target[0].x, 0, 1e-9, `each target starts at the origin (b = ${s.b} fm)`);
  }
  assert.equal(deg(sheet[3].thetaCM).toFixed(6), deg(sheet[1].thetaCM).toFixed(6), 'b and −b turn through the same angle');
});

test('a sheet of 41 spreads its b values evenly, a full spacing apart, half a spacing in from each edge', () => {
  const sheet = alphaOnGold(5).sheet(300, 41, { reach: 3000 });
  assert.equal(sheet.length, 41);
  const gap = 600 / 41;
  sheet.forEach((s, i) => close(s.b, -300 + (i + 0.5) * gap, 1e-9, `b of path ${i}`));
});

// ── The Thomson atom: the charge Ze spread evenly through a sphere of the atomic radius ──

const thomson = (K, target = GOLD) => classicalModel({ beam: ALPHA, target, K, model: 'thomson' });

test('a gold Thomson atom is a sphere of the metallic radius, 1.442 Å = 144 200 fm, and never touches', () => {
  const m = thomson(5);
  close(m.atomRadius, 1.442e5, 1, 'atomic radius, fm');
  assert.equal(m.bTouch, 0);
  for (const b of [0, 5, 1e3, 1e5]) assert.equal(m.scatter(b).touching, false, `b = ${b} fm`);
});

test('the shared element table holds each target\'s atomic radius (Kittel\'s metallic radii; half the diamond C–C bond), and the Thomson sphere takes it', () => {
  const expected = { Au: 1.442e5, Ag: 1.445e5, Cu: 1.278e5, Al: 1.432e5, C: 0.772e5 };
  for (const [id, el] of Object.entries(ELEMENTS)) {
    assert.equal(ATOMIC_RADIUS_FM[el.Z], expected[id], `${id}, fm`);
    assert.equal(thomson(5, el).atomRadius, expected[id], `${id}: the Thomson sphere, fm`);
  }
});

test('no alpha of a few MeV turns more than a tiny fraction of a degree off a gold Thomson atom, over all b', () => {
  for (const K of [2, 5, 8]) {
    const m = thomson(K);
    let largest = 0;
    for (let i = 0; i <= 60; i++) largest = Math.max(largest, deg(m.scatter((3 * m.atomRadius * i) / 60).thetaCM));
    assert.ok(largest < 0.1, `K = ${K} MeV: largest θ ${largest}°`); // about d/Ra: 0.047° at 2 MeV
    assert.ok(largest > 0.001, `K = ${K} MeV: but it does turn, ${largest}°`);
  }
});

test('outside the sphere the Thomson atom is a point charge: at b = 2 atomic radii θ matches 2·arctan(d/2b) within 2 %', () => {
  const m = thomson(5);
  const b = 2 * m.atomRadius;
  const point = 2 * Math.atan(m.d / (2 * b));
  close(m.scatter(b).thetaCM, point, 0.02 * point, 'θ_CM, rad');
});

test('a head-on alpha passes straight through the Thomson atom, and a path at b comes within b of the centre', () => {
  const m = thomson(5);
  close(m.scatter(0).thetaCM, 0, 1e-12, 'θ at b = 0');
  for (const b of [30, 3000, 1e5]) close(m.scatter(b).rmin, b, 1e-3 * b, `r_min at b = ${b} fm`);
  const s = m.shot(1e4, { reach: 100, frame: 'lab' });
  close(s.path[0].x, -3 * m.atomRadius, 1e-9, 'a path starts at least 3 atomic radii out, whatever reach is asked for');
  assert.ok(s.path.at(-1).x > 3 * m.atomRadius, 'and runs out past it');
});

test('the Thomson θ(b) curve stays near zero in either frame', () => {
  const m = thomson(5);
  for (const frame of ['lab', 'cm']) {
    const curve = m.thetaCurve(1e5, 20, frame);
    assert.equal(curve.length, 21);
    assert.ok(Math.max(...curve.map((p) => deg(p.theta))) < 0.1, frame);
  }
});
