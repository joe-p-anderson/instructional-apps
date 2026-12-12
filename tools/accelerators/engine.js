// Particle Accelerators Tool: the engine, the Tool's only source of physics (pure, no DOM; the
// main test seam, tests/unit/accelerators/). One interface over a small family of pure modules,
// one per machine as the Modes are built:
//
//   kinematics.js   the particles (CODATA charge and mass) and K ↔ v ↔ p ↔ γ under either
//                   kinematics, with the v > c flag of the Newtonian model
//
// Units: SI throughout (C, kg, m/s, kg·m/s), except energies, which are in eV.

export * from './kinematics.js';
export * from './linac.js';
export * from './quadrupole-optics.js';
export * from './cyclotron.js';
export * from './synchrotron.js';
