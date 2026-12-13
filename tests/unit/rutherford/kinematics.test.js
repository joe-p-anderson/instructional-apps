import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kinematics } from '../../../tools/rutherford/kinematics.js';

// Relativistic two-body elastic kinematics for a beam of rest energy m1 (MeV) and kinetic energy
// K (MeV, lab) on a target of rest energy m2 at rest. Angles in degrees.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const M = { p: 938.2721, alpha: 3727.3794, C12: 11174.8643, O16: 14895.0827, Au: 183433.3456 };

test('lab and CM angles round-trip for light, equal and heavy beams, both branches included', () => {
  for (const [m1, m2, K] of [[M.p, M.Au, 2], [M.alpha, M.C12, 5], [M.C12, M.C12, 10], [M.O16, M.C12, 300]]) {
    const kin = kinematics(m1, m2, K);
    for (let cm = 5; cm < 180; cm += 5) {
      const lab = kin.toLab(cm);
      const back = kin.toCm(lab);
      assert.ok(back.some((c) => Math.abs(c - cm) < 1e-6), `${m1} on ${m2}: θcm ${cm} → θlab ${lab} → ${back}`);
      for (const c of back) close(kin.toLab(c), lab, 1e-6, 'every CM angle found maps back to the lab angle');
    }
  }
});

test('a light beam on a heavy target has one CM angle for every lab angle, a little larger than the lab angle', () => {
  const kin = kinematics(M.p, M.Au, 2);
  assert.equal(kin.thetaMax, 180);
  for (const lab of [10, 90, 170]) {
    const cm = kin.toCm(lab);
    assert.equal(cm.length, 1);
    // non-relativistic θcm = θ + asin((m1/m2) sin θ)
    close(cm[0], lab + Math.asin((M.p / M.Au) * Math.sin((lab * Math.PI) / 180)) * 180 / Math.PI, 1e-3, `θcm at ${lab}°`);
  }
});

test('16O on 12C has a maximum lab angle of about 48.6°, two CM angles below it and none above', () => {
  const kin = kinematics(M.O16, M.C12, 10);
  close(kin.thetaMax, Math.asin(M.C12 / M.O16) * 180 / Math.PI, 0.01, 'θmax ≈ asin(m2/m1)');
  close(kin.thetaMax, 48.6, 0.05, 'θmax');
  assert.equal(kin.toCm(30).length, 2);
  assert.deepEqual(kin.toCm(49), []);
  assert.deepEqual(kin.toCm(120), []);
});

test('equal masses: the beam never passes 90° in the lab, θlab = θcm / 2 at low energy, and the recoil leaves at 90° − θlab', () => {
  const kin = kinematics(M.C12, M.C12, 5);
  assert.equal(kin.thetaMax, 90);
  for (const cm of [20, 90, 160]) {
    close(kin.toLab(cm), cm / 2, 0.01, `θlab at θcm ${cm}°`);
    close(kin.recoilLab(cm), 90 - cm / 2, 0.01, `recoil θlab at θcm ${cm}°`);
  }
  assert.deepEqual(kin.toCm(95), []);
  assert.equal(kin.recoilCm(95), null);
});

test('the recoil goes forward of 90° in the lab: θ2 = (180° − θcm)/2 for any masses at low energy', () => {
  const kin = kinematics(M.alpha, M.Au, 5);
  for (const cm of [30, 120, 170]) close(kin.recoilLab(cm), (180 - cm) / 2, 0.01, `θ2 at θcm ${cm}°`);
  close(kin.recoilCm(kin.recoilLab(70)), 70, 1e-9, 'recoilCm inverts recoilLab');
});

test('the solid-angle ratio dΩcm/dΩlab is the non-relativistic Jacobian at low energy', () => {
  const kin = kinematics(M.alpha, M.C12, 2);
  const g = M.alpha / M.C12;
  for (const cm of [30, 90, 150]) {
    const c = Math.cos((cm * Math.PI) / 180);
    close(kin.jacobian(cm), (1 + g * g + 2 * g * c) ** 1.5 / Math.abs(1 + g * c), 2e-3, `J at θcm ${cm}°`);
  }
});

test('the solid-angle ratios are sin θcm dθcm / sin θlab dθlab, for the beam and the recoil, at relativistic energies too', () => {
  const rad = (d) => (d * Math.PI) / 180;
  const h = 1e-4;
  for (const [m1, m2, K] of [[M.p, M.Au, 60], [M.O16, M.C12, 400], [M.C12, M.C12, 300]]) {
    const kin = kinematics(m1, m2, K);
    for (const cm of [20, 70, 130]) {
      const ratio = (f) => (Math.sin(rad(cm)) * 2 * h) / Math.abs(Math.sin(rad(f(cm))) * (f(cm + h) - f(cm - h)));
      close(kin.jacobian(cm) / ratio(kin.toLab), 1, 1e-5, `beam J, ${m1} on ${m2} at θcm ${cm}°`);
      close(kin.recoilJacobian(cm) / ratio(kin.recoilLab), 1, 1e-5, `recoil J, ${m1} on ${m2} at θcm ${cm}°`);
    }
  }
});

test('the lab energy of the scattered beam and of the recoil add up to the beam energy', () => {
  const kin = kinematics(M.O16, M.C12, 100);
  for (const cm of [10, 60, 120, 175]) close(kin.beamEnergy(cm) + kin.recoilEnergy(cm), 100, 1e-9, `energy at θcm ${cm}°`);
  close(kin.beamEnergy(0), 100, 1e-9, 'unscattered');
  close(kin.recoilEnergy(0), 0, 1e-9, 'no recoil at θcm 0');
});
