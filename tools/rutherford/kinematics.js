// Rutherford Scattering Tool: relativistic two-body elastic kinematics for the nature engine
// (pure, no DOM; safe to import from Node). A beam of rest energy m1 and lab kinetic energy K
// (MeV) hits a target nucleus of rest energy m2 at rest. Angles are in degrees; the beam's CM
// angle θcm names the event (the recoil leaves at 180° − θcm in the CM frame).
// Tested in tests/unit/rutherford/kinematics.test.js.
//
//   kinematics(m1, m2, K) -> {
//     p, pCM        the beam's lab momentum and the CM momentum, MeV/c
//     k             the CM wave number pCM/ħc, fm⁻¹
//     betaRel       the beam's speed in the target's rest frame (v/c), for η = zZe²/(ħv)
//     gamma         the CM frame's Lorentz factor
//     thetaMax      the beam's largest lab angle: 180 when m1 < m2, 90 for equal masses, and
//                   below 90 for a heavier beam (≈ asin(m2/m1) at low energy)
//     toLab(θcm)    the beam's lab angle
//     toCm(θlab)    every beam CM angle that lands at θlab: [] past thetaMax, one for a lighter
//                   beam, two (the fast and the slow branch) for a heavier beam below thetaMax
//     jacobian(θcm) dΩcm/dΩlab for the beam, so σlab = σcm × jacobian
//     beamEnergy(θcm)  the scattered beam's lab kinetic energy, MeV
//     recoilLab(θcm)   the recoiling target's lab angle (forward of 90°)
//     recoilCm(θlab)   the beam's CM angle whose recoil lands at θlab; null from 90° on
//     recoilJacobian(θcm)  dΩcm/dΩlab for the recoil at recoilLab(θcm)
//     recoilEnergy(θcm)    the recoil's lab kinetic energy, MeV: −t/2m2 = pCM²(1 − cos θcm)/m2
//   }
//
// In the CM frame a particle of CM speed β* moving at angle φ appears in the lab at
//   tan θ = sin φ / (γ (cos φ + g)),   g = βcm / β*
// and dΩcm/dΩlab = (γ²(g + cos φ)² + sin²φ)^{3/2} / (γ |1 + g cos φ|). For the beam g = βcm/β1*,
// which is above 1 exactly when the beam is the heavier; for the recoil g = 1 (in the CM frame
// the target moves at βcm). See e.g. E. Byckling and K. Kajantie, Particle Kinematics (Wiley,
// 1973), ch. III.

import { HBAR_C_MEV_FM } from './particles.js';

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const EQUAL = 1e-9; // |g − 1| below this: equal masses

export function kinematics(m1, m2, K) {
  const E1 = K + m1;
  const p = Math.sqrt(K * (K + 2 * m1));
  const W = Math.sqrt(m1 * m1 + m2 * m2 + 2 * m2 * E1);
  const beta = p / (E1 + m2);
  const gamma = (E1 + m2) / W;
  const pCM = (p * m2) / W;
  const E1cm = (W * W + m1 * m1 - m2 * m2) / (2 * W);
  const E2cm = (W * W + m2 * m2 - m1 * m1) / (2 * W);
  const g1 = (beta * E1cm) / pCM;
  const g2 = (beta * E2cm) / pCM;
  const G = gamma * gamma;

  const labAt = (g, phi) => deg(Math.atan2(Math.sin(rad(phi)), gamma * (Math.cos(rad(phi)) + g)));
  const jacobianAt = (g, phi) => {
    const c = Math.cos(rad(phi)); const s = Math.sin(rad(phi));
    return (G * (g + c) ** 2 + s * s) ** 1.5 / (gamma * Math.abs(1 + g * c));
  };
  /** Every CM angle φ (degrees) at which a particle with this g lands at lab angle `lab`. */
  function cmAt(g, lab) {
    if (Math.abs(g - 1) < EQUAL && lab >= 90) return [];
    const C = Math.cos(rad(lab)) ** 2; const S = Math.sin(rad(lab)) ** 2;
    const disc = C * (C + G * S * (1 - g * g));
    if (disc < 0) return [];
    const r = Math.sqrt(disc); const den = C + G * S;
    const found = [];
    for (const c of [(-G * S * g + r) / den, (-G * S * g - r) / den]) {
      if (c < -1 - 1e-12 || c > 1 + 1e-12) continue;
      const phi = deg(Math.acos(Math.min(1, Math.max(-1, c))));
      if (Math.abs(labAt(g, phi) - lab) < 1e-6 && !found.some((f) => Math.abs(f - phi) < 1e-9)) found.push(phi);
    }
    return found;
  }

  const thetaMax = Math.abs(g1 - 1) < EQUAL ? 90 : g1 < 1 ? 180 : deg(Math.atan(1 / (gamma * Math.sqrt(g1 * g1 - 1))));
  const recoilEnergy = (cm) => (pCM * pCM * (1 - Math.cos(rad(cm)))) / m2;

  return Object.freeze({
    p, pCM, k: pCM / HBAR_C_MEV_FM, betaRel: p / E1, gamma, thetaMax,
    toLab: (cm) => labAt(g1, cm),
    toCm: (lab) => cmAt(g1, lab),
    jacobian: (cm) => jacobianAt(g1, cm),
    beamEnergy: (cm) => K - recoilEnergy(cm),
    recoilLab: (cm) => labAt(g2, 180 - cm),
    recoilCm(lab) {
      if (!(lab > 0 && lab < 90)) return null;
      const [phi] = cmAt(g2, lab);
      return phi === undefined ? null : 180 - phi;
    },
    recoilJacobian: (cm) => jacobianAt(g2, 180 - cm),
    recoilEnergy,
  });
}
