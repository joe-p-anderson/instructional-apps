import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmCrossSection, coulombPhaseShift, crossSection, detectedParticles, windowCrossSection, expectedCounts, rutherford } from '../../../tools/rutherford/nature.js';
import { BEAMS, ELEMENTS, E2_MEV_FM, HBAR_C_MEV_FM, touchingRadius } from '../../../tools/rutherford/particles.js';
import { kinematics } from '../../../tools/rutherford/kinematics.js';
import { K_RANGE, LADDER } from '../../../tools/rutherford/apparatus.js';

// The nature engine's elastic amplitude (ticket 06): point Coulomb with Coulomb phase shifts
// σ_ℓ = arg Γ(ℓ + 1 + iη), plus a partial-wave sum for the nuclear part, in which a smooth
// strong-absorption cutoff removes the partial waves whose classical orbits reach the touching
// radius R. Benchmarks: the Rutherford limit, Farwell & Wegner's breakdown, the quarter-point
// recipe, Fraunhofer diffraction and Mott scattering. Tolerances are stated in each test.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} vs ${b}`);
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

const sameAngle = (a, b, tol, msg) => {
  const d = a - b;
  assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= tol, `${msg}: ${a} vs ${b} (mod 2π)`);
};

test('Coulomb phase shifts: σ₀ = arg Γ(1 + i) = −0.30164032, and for large η Stirling\'s σ₀ ≈ η ln η − η + π/4 − 1/12η − 1/360η³', () => {
  // arg Γ(1 + i) = −0.301640320467533 (e.g. Abramowitz & Stegun table 6.7, or Γ's Weierstrass product)
  sameAngle(coulombPhaseShift(0, 1), -0.301640320467533, 1e-12, 'σ₀(η = 1)');
  for (const eta of [30, 100, 300]) {
    sameAngle(coulombPhaseShift(0, eta), eta * Math.log(eta) - eta + Math.PI / 4 - 1 / (12 * eta) - 1 / (360 * eta ** 3), 1e-9, `σ₀(η = ${eta})`);
  }
});

test('Coulomb phase shifts grow by atan(η/ℓ) from one ℓ to the next: σ_ℓ = σ_ℓ₋₁ + arg(ℓ + iη)', () => {
  for (const eta of [0.5, 3, 30, 200]) {
    for (const l of [1, 10, 100]) {
      sameAngle(coulombPhaseShift(l, eta), coulombPhaseShift(l - 1, eta) + Math.atan(eta / l), 1e-9, `η ${eta}, ℓ ${l}`);
    }
  }
});

// The point-Coulomb CM cross-section, written independently of the engine: (η/2k)² / sin⁴(θ/2),
// with k = p_CM/ħc and η = zZe²/(ħc β) from the relativistic kinematics.
function system(beam, foil, K) {
  const kin = kinematics(BEAMS[beam].mass, ELEMENTS[foil].mass, K);
  const eta = (BEAMS[beam].z * ELEMENTS[foil].Z * E2_MEV_FM) / (HBAR_C_MEV_FM * kin.betaRel);
  return { beam, foil, kin, eta, coulomb: (cm) => (eta / (2 * kin.k)) ** 2 / Math.sin(rad(cm) / 2) ** 4 };
}
/** σ/σ_R at a CM angle. */
const ratioCm = (s, cm) => cmCrossSection(s, cm) / s.coulomb(cm);
/** σ/σ_R for the scattered beam at a lab angle (one CM angle: a beam lighter than the target). */
const ratioLab = (beam, foil, K, lab) => { const s = system(beam, foil, K); return ratioCm(s, s.kin.toCm(lab)[0]); };

test('Rutherford limit: 2 MeV alphas on gold match the analytic formula within 1 % from 10° to 170° lab', () => {
  for (let angle = 10; angle <= 170; angle += 5) {
    close(crossSection({ beam: 'alpha', foil: 'Au', K: 2, angle }), rutherford(2, 79, 2, angle), 0.01, `${angle}°`);
  }
});

test('breakdown: alphas on gold at 60° lab follow Rutherford at low K, then fall well below it, with onset within 3 MeV of Farwell & Wegner\'s 25–30 MeV', () => {
  // Onset: the lowest cyclotron K (1 MeV steps) at which σ/σ_R drops below 0.9.
  for (let K = 10; K <= 20; K += 1) close(ratioLab('alpha', 'Au', K, 60), 1, 0.02, `${K} MeV`);
  let onset = null;
  for (let K = 10; K <= 100 && onset === null; K += 1) if (ratioLab('alpha', 'Au', K, 60) < 0.9) onset = K;
  assert.ok(onset >= 22 && onset <= 33, `onset ${onset} MeV`);
  assert.ok(ratioLab('alpha', 'Au', 40, 60) < 0.2, 'well below Rutherford at 40 MeV');
  assert.ok(ratioLab('alpha', 'Au', 100, 60) < 0.01, 'and far below at 100 MeV');
});

test('quarter point: the angle where σ/σ_R = ¼ gives back the touching radius through the classical r_min(θ) = R: within 5 % for α on gold near the onset, 3 % for ¹⁶O', () => {
  // Classically r_min(θ) = a (1 + 1/sin(θ/2)) in the CM, a = η/k half the head-on distance. Reading
  // R off the quarter-point angle this way is how the breakdown measures nuclear size. The recipe
  // is a Fresnel (large-η) result: the smooth edge puts the quarter point a little inside the
  // grazing wave, so the radius comes out a few per cent small, less so as η grows (η ≈ 9 for α
  // on gold at 28–35 MeV, 20–33 for ¹⁶O on gold at 150–400 MeV).
  const quarterRadius = (beam, K) => {
    const s = system(beam, 'Au', K);
    let quarter = null;
    for (let cm = 3; cm < 180 && quarter === null; cm += 0.02) if (ratioCm(s, cm) < 0.25) quarter = cm;
    return (s.eta / s.kin.k) * (1 + 1 / Math.sin(rad(quarter) / 2));
  };
  for (const K of [28, 30, 35]) close(quarterRadius('alpha', K), touchingRadius(4, 197), 0.05, `α at ${K} MeV`);
  for (const K of [150, 250, 400]) close(quarterRadius('O16', K), touchingRadius(16, 197), 0.03, `¹⁶O at ${K} MeV`);
});

test('light targets: α on carbon and aluminium break down inside the tandem\'s 1–6 MeV, while α on gold stays Rutherford', () => {
  // Barriers (touching radius): about 3.9 MeV lab for α on C, 5.7 MeV for α on Al, 27 MeV for Au.
  for (const foil of ['C', 'Al']) {
    for (let angle = 10; angle <= 170; angle += 20) close(ratioLab('alpha', foil, 1, angle), 1, 0.01, `${foil} at 1 MeV, ${angle}°`);
    assert.ok(ratioLab('alpha', foil, 6, 150) < 0.5, `${foil} at 6 MeV, 150°: ${ratioLab('alpha', foil, 6, 150)}`);
  }
  for (const K of [1, 3, 6]) {
    for (let angle = 10; angle <= 170; angle += 20) close(ratioLab('alpha', 'Au', K, angle), 1, 0.01, `Au at ${K} MeV, ${angle}°`);
  }
});

/** The CM angles (0.05° steps) of σ/σ_R's local maxima from the grazing angle to 40° past it. */
function fringes(beam, foil, K) {
  const s = system(beam, foil, K);
  const a = s.eta / s.kin.k;
  const R = touchingRadius(BEAMS[beam].A, ELEMENTS[foil].A);
  const grazing = deg(2 * Math.asin(a / (R - a))); // r_min(θ) = R
  const peaks = [];
  let [p0, p1] = [ratioCm(s, grazing - 0.1), ratioCm(s, grazing - 0.05)];
  for (let cm = grazing; cm <= grazing + 40; cm += 0.05) {
    const p2 = ratioCm(s, cm);
    if (p1 > p0 && p1 > p2) peaks.push(cm - 0.05);
    [p0, p1] = [p1, p2];
  }
  return { peaks, spacing: (peaks.at(-1) - peaks[0]) / (peaks.length - 1), expected: deg(Math.PI / (s.kin.k * R)) };
}

test('diffraction: past the grazing angle, α on copper near 40 MeV oscillates with spacing within 20 % of π/kR, closer at higher K', () => {
  // Fraunhofer diffraction off a black disk of radius R: maxima π/kR apart (about 8° here).
  const at40 = fringes('alpha', 'Cu', 40);
  assert.ok(at40.peaks.length >= 4, `maxima at ${at40.peaks}`);
  close(at40.spacing, at40.expected, 0.2, 'mean spacing at 40 MeV, degrees');
  const at60 = fringes('alpha', 'Cu', 60);
  close(at60.spacing, at60.expected, 0.2, 'mean spacing at 60 MeV, degrees');
  assert.ok(at60.spacing < at40.spacing, `${at60.spacing}° at 60 MeV vs ${at40.spacing}° at 40 MeV`);
});

// Mott's formula for identical spin-0 nuclei (N. F. Mott, Proc. R. Soc. A 126, 259 (1930)), non-
// relativistic, with s = sin(θ/2), c = cos(θ/2):
//   dσ/dΩ = (zZe²/4E)² [1/s⁴ + 1/c⁴ + 2 cos(η ln(s²/c²)) / (s²c²)],  E the CM energy, η = z²e²/ħv.
function mott(K, cm) {
  const m = BEAMS.C12.mass;
  const E = K / 2;
  const eta = (36 * E2_MEV_FM) / (HBAR_C_MEV_FM * Math.sqrt((2 * K) / m));
  const s2 = Math.sin(rad(cm) / 2) ** 2; const c2 = 1 - s2;
  return (36 * E2_MEV_FM / (4 * E)) ** 2 * (1 / s2 ** 2 + 1 / c2 ** 2 + (2 * Math.cos(eta * Math.log(s2 / c2))) / (s2 * c2));
}

test('Mott: ¹²C on ¹²C at 5 MeV, below the barrier, matches Mott\'s formula within 1 % from 20° to 160° CM', () => {
  const s = system('C12', 'C', 5);
  for (let cm = 20; cm <= 160; cm += 2.5) close(cmCrossSection(s, cm), mott(5, cm), 0.01, `${cm}° CM`);
});

test('Mott: at 90° CM identical nuclei count twice the classical sum of the two nuclei', () => {
  for (const K of [2, 5, 8]) { // the barrier is near 14 MeV lab
    const s = system('C12', 'C', K);
    close(cmCrossSection(s, 90), 2 * (s.coulomb(90) + s.coulomb(90)), 0.01, `${K} MeV`);
  }
});

test('Mott: the symmetrised amplitude already counts both carbon nuclei, so the detector sees one entry, θcm = 2θlab', () => {
  const at45 = detectedParticles({ beam: 'C12', foil: 'C', K: 5, angle: 45 });
  assert.equal(at45.length, 1);
  close(at45[0].thetaCM, 90, 1e-3, 'θcm');
  const kin = kinematics(BEAMS.C12.mass, ELEMENTS.C.mass, 5);
  close(crossSection({ beam: 'C12', foil: 'C', K: 5, angle: 45 }), mott(5, 90) * kin.jacobian(90), 0.01, 'lab σ at 45°');
});

test('collimator: a Wide window lowers a diffraction fringe\'s contrast, compared with Narrow, at the same angles', () => {
  // α on copper at 40 MeV: the fringes are about 9° apart, so Wide's ±2.5° aperture spans more
  // than half a period. Contrast: σ/σ_R at a maximum over σ/σ_R at the next minimum (lab angles).
  const s = { beam: 'alpha', foil: 'Cu', K: 40 };
  const ratio = (angle, collimator) => windowCrossSection({ ...s, angle, collimator }) / rutherford(2, 29, 40, angle);
  const narrow = [];
  for (let angle = 30; angle <= 60; angle += 0.25) narrow.push([angle, ratio(angle, 'narrow')]);
  const peak = narrow.findIndex(([, r], i) => i > 0 && i < narrow.length - 1 && r > narrow[i - 1][1] && r > narrow[i + 1][1]);
  assert.ok(peak > 0, 'a fringe maximum between 30° and 60°');
  let trough = peak + 1;
  while (narrow[trough + 1][1] < narrow[trough][1]) trough += 1;
  const [up, down] = [narrow[peak][0], narrow[trough][0]];
  const contrast = (collimator) => ratio(up, collimator) / ratio(down, collimator);
  assert.ok(contrast('narrow') > 1.2, `Narrow contrast ${contrast('narrow')} between ${up}° and ${down}°`);
  // A clear drop: at least 0.1 off the max/min ratio (it is about 2.1 Narrow, 1.9 Wide).
  assert.ok(contrast('wide') < contrast('narrow') - 0.1, `Wide ${contrast('wide')} vs Narrow ${contrast('narrow')}`);
});

test('collimator averaging resolves heavy-ion fringes: Medium and Narrow match a dense 40 × 96 average of the aperture within 0.1 %', () => {
  // ¹⁶O on copper at 400 MeV: fringes about 1° apart in the lab, the finest the Tool can make.
  const halfWidth = { medium: 1, narrow: 0.25 };
  const dense = (s) => {
    const c0 = Math.cos(rad(halfWidth[s.collimator]));
    let sum = 0;
    for (let i = 0; i < 40; i += 1) {
      const cosRho = 1 - ((1 - c0) * (i + 0.5)) / 40; const sinRho = Math.sqrt(1 - cosRho * cosRho);
      for (let j = 0; j < 96; j += 1) {
        const cosT = Math.cos(rad(s.angle)) * cosRho + Math.sin(rad(s.angle)) * sinRho * Math.cos((2 * Math.PI * (j + 0.5)) / 96);
        sum += crossSection({ ...s, angle: deg(Math.acos(Math.min(1, cosT))) });
      }
    }
    return sum / (40 * 96);
  };
  for (const collimator of ['medium', 'narrow']) {
    for (let angle = 11; angle <= 17; angle += 0.5) {
      const s = { beam: 'O16', foil: 'Cu', K: 400, angle, collimator };
      close(windowCrossSection(s), dense(s), 1e-3, `${collimator} at ${angle}°`);
    }
  }
});

test('performance: expected counts for any Setup take well under the 50 ms a Measurement may pause, even for the cyclotron\'s heaviest ions', () => {
  // Heaviest case: ¹⁶O on gold at 400 MeV, a few hundred partial waves, 72 points in the window.
  // Typically about 1 ms; the bound leaves room for a slow machine.
  let worst = 0;
  for (const machine of ['tandem', 'cyclotron']) {
    for (const beam of ['p', 'alpha', 'C12', 'O16']) {
      for (const K of K_RANGE[machine][beam]) {
        for (const { foil, thickness } of LADDER) {
          const start = performance.now();
          expectedCounts({ machine, beam, K, foil, thickness, angle: 10, collimator: 'wide', charge: 1, current: 1 });
          worst = Math.max(worst, performance.now() - start);
        }
      }
    }
  }
  assert.ok(worst < 50, `worst ${worst.toFixed(1)} ms`);
});
