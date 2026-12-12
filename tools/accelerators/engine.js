// Particle Accelerators Tool: the engine, the Tool's only source of physics (pure, no DOM; the
// main test seam, tests/unit/accelerators/). One interface over a small family of pure modules,
// one per machine:
//
//   kinematics.js          the particles (CODATA charge and mass) and K ↔ v ↔ p ↔ γ under either
//                          kinematics, with the v > c flag of the Newtonian model
//   linac.js               the drift-tube linac: buildLinac (tube lengths from the design),
//                          runLinac (the run at the running V and f) and linacAt (a moment of it)
//   cyclotron.js           runCyclotron (crossing by crossing), cyclotronFc, cyclotronKmax
//   synchrotron.js         runSynchrotron (B and f_RF ramps, radiation loss, B_max),
//                          synchrotronAt, radiationLoss, the ring's geometry
//   quadrupole-optics.js   thin-lens quadrupoles in magnet units: focal lengths, transport,
//                          the seeded beam cloud and its timeline
//
// Units: SI throughout (C, kg, m/s, kg·m/s), except energies, which are in eV.

export * from './kinematics.js';
export * from './linac.js';
export * from './quadrupole-optics.js';
export * from './cyclotron.js';
export * from './synchrotron.js';
