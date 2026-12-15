import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAPHITE, flakeSpots, reflection, wavelength } from '../../../tools/electron-diffraction/engine.js';

// The Electron Diffraction Tool's graphite (Transmission Mode), through the engine's one entry.
// A Flake is one very thin graphite crystal lying flat across the beam, turned by `rotation`
// degrees about it. Its honeycomb has a = 0.246 nm, so its plane spacings are
//   (10) d = a√3/2 = 0.213 nm,  (11) d = a/2 = 0.123 nm,  (20) d = a√3/4 = 0.107 nm.
// Each reflection sends six spots, perpendicular to its planes, at 2θ from the beam, with
// 2d sin θ = λ, landing on a flat detector L away at R = L tan 2θ. Angles in degrees, measured
// counterclockwise on the detector; R in units of L; voltages in V.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const mod = (x, m) => ((x % m) + m) % m;
const of = (spots, reflection) => spots.filter((s) => s.reflection === reflection);

test('a Flake sends six spots for each of (10), (11) and (20), 60° apart', () => {
  const spots = flakeSpots(3000, 0);
  assert.deepEqual(GRAPHITE.reflections, ['10', '11', '20']);
  for (const r of GRAPHITE.reflections) {
    const six = of(spots, r);
    assert.equal(six.length, 6, `(${r})`);
    assert.deepEqual(six.map((s) => s.k), [0, 1, 2, 3, 4, 5]);
    six.forEach((s, k) => close(mod(s.angle - six[0].angle, 360), 60 * k, 1e-9, `(${r}) spot ${k}`));
  }
});

test('the (11) spots are turned 30° from the (10) spots, and the (20) spots point the same way as the (10)', () => {
  const spots = flakeSpots(3000, 0);
  const [s10, s11, s20] = GRAPHITE.reflections.map((r) => of(spots, r)[0]);
  close(mod(s11.angle - s10.angle, 60), 30, 1e-9, '(11) from (10)');
  close(mod(s20.angle - s10.angle, 60), 0, 1e-9, '(20) along (10)');
});

test('graphite\'s plane spacings are 0.213, 0.123 and 0.107 nm', () => {
  for (const [r, d] of [['10', 0.213], ['11', 0.123], ['20', 0.107]]) close(reflection(r).d, d, 0.0005, `d(${r}), nm`);
});

test('spot positions follow 2d sin θ = λ and R = L tan 2θ: 2θ runs from 7.4° to 4.7° for (10) over 2–5 kV', () => {
  // Expected 2θ (spec "Engine: graphite"), at 2 kV and 5 kV.
  const expected = { 10: [7.4, 4.7], 11: [12.8, 8.1], 20: [14.8, 9.3] };
  for (const [i, V] of [2000, 5000].entries()) {
    for (const s of flakeSpots(V, 0)) {
      close(s.twoTheta, expected[s.reflection][i], 0.05, `2θ(${s.reflection}) at ${V} V`);
      close(2 * reflection(s.reflection).d * Math.sin((s.twoTheta / 2) * Math.PI / 180), wavelength(V), 1e-12, '2d sin θ = λ');
      close(s.R, Math.tan(s.twoTheta * Math.PI / 180), 1e-12, 'R = L tan 2θ');
    }
  }
});

test('the voltage range is 2–5 kV, and the detector holds every spot across it', () => {
  assert.deepEqual(GRAPHITE.volts, { min: 2000, max: 5000 });
  const widest = Math.max(...flakeSpots(GRAPHITE.volts.min, 0).map((s) => s.twoTheta));
  assert.ok(widest < GRAPHITE.detectorHalfAngle, `(20) at ${widest}° inside ${GRAPHITE.detectorHalfAngle}°`);
  assert.ok(GRAPHITE.detectorHalfAngle >= 15, 'the detector holds 15°');
});

test('rotating a Flake turns each of its spots by the same angle and leaves its radius alone', () => {
  const before = flakeSpots(3500, 10);
  for (const turn of [17, 45, 200, -30]) {
    const after = flakeSpots(3500, 10 + turn);
    after.forEach((s, i) => {
      assert.equal(s.reflection, before[i].reflection);
      close(mod(s.angle - before[i].angle - turn + 180, 360) - 180, 0, 1e-9, `(${s.reflection}) spot ${s.k} turned by ${turn}°`);
      assert.equal(s.R, before[i].R);
    });
  }
});

test('the pattern shrinks as V rises: every reflection\'s radius falls from 2 kV to 5 kV', () => {
  for (const r of GRAPHITE.reflections) {
    const R = [2000, 2500, 3000, 4000, 5000].map((V) => of(flakeSpots(V, 0), r)[0].R);
    R.slice(1).forEach((x, i) => assert.ok(x < R[i], `(${r}) at step ${i + 1}: ${x} < ${R[i]}`));
  }
});

// ── Spot strengths ── kinematic, from one honeycomb layer (two atoms per cell): the structure
// factor gives (11) four times the (10) and (20) weight, and carbon's electron scattering
// factor, falling with 1/d, takes most of it back: about 1 : 0.89 : 0.14 (Peng et al. 1996).

test('spot strengths come from graphite\'s structure: (10) and (11) alike, (20) clearly weaker', () => {
  const at = (r) => of(flakeSpots(3000, 0), r)[0].strength;
  close(at('10'), 1, 1e-12, '(10) is the unit');
  close(at('11'), 0.89, 0.04, '(11)');
  close(at('20'), 0.14, 0.03, '(20)');
  assert.ok(at('20') < 0.25 * Math.min(at('10'), at('11')), '(20) clearly weaker');
  for (const r of GRAPHITE.reflections) assert.equal(new Set(of(flakeSpots(3000, 0), r).map((s) => s.strength)).size, 1, `(${r}): its six spots alike`);
});
