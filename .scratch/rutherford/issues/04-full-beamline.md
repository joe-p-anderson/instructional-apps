# 04: Full beamline: machines, beams, foils and kinematics

Spec: .scratch/rutherford/spec.md

**What to build:** The student can choose either machine, any of the four beams and any foil slot. Every combination gives Rutherford counts with correct relativistic kinematics:
- the beam's mean energy loss in the foil is taken into account;
- a heavy beam on a light foil stops at its maximum lab angle;
- ~~recoiling target nuclei that reach the detector are counted.~~ Superseded 2026-12-13 (instructor's decision): the detector counts scattered beam particles only.

**Blocked by:** 03

**Status:** resolved

- [x] **Machine picker:** RBS tandem or Cyclotron. The K control's range follows the machine and the beam, as in the spec's table.
- [x] **Beam picker:** p⁺, α²⁺, ¹²C⁶⁺, ¹⁶O⁸⁺, each with its charge state in the name. Particles = charge ÷ (q·e).
- [x] **Target ladder:**
  - Au, Ag, Cu, Al and C, each in 2–3 thicknesses labelled only in µm;
  - C is treated as pure ¹²C;
  - the engine holds Z, A, density and molar mass for each.
- [x] **Energy loss:**
  - the cross-section is evaluated at the mean energy in the foil;
  - stopping powers come from NIST PSTAR/ASTAR for p and α, and from effective-charge scaling (or a short standard table) for ¹²C and ¹⁶O;
  - the ladder's thicknesses are chosen so p and α keep the mean shift under 2% of K across their ranges on each machine; record the chosen values in the spec.
- [x] **Kinematics (relativistic):**
  - lab↔CM angle and solid-angle conversion;
  - the maximum lab angle and the two-valued branch for a heavy beam;
  - ~~the recoil's lab angle~~ (removed 2026-12-13).

  The detector sums the beam ~~and recoil~~ contributions inside its window (recoils dropped 2026-12-13). Where there are two identical nuclei (¹²C on C), the sum here is the classical, non-interfering one until ticket 06.
- [x] **Log and CSV:** machine and beam take their real values.
- [x] **Node tests:**
  - lab↔CM conversions round-trip;
  - ¹⁶O on C gives no beam particles past about 48.6° lab;
  - ¹²C on C gives nothing past 90° lab;
  - p on Au is within 1% of the fixed-target limit;
  - well below the barrier, counts scale as Z² of the target (per atom) and z² of the beam (per particle);
  - every foil slot keeps the energy shift under 2% for p and α.

## Comments

- **Superseded 2026-12-13 (instructor: "whichever is easiest for students. This isn't a nuclear physics class."):** recoils are no longer counted, and the 10 keV/u detector threshold below, which existed only to cut slow recoils, is gone along with `recoilLab`, `recoilCm`, `recoilJacobian` and the public `recoilEnergy`. `detectedParticles` now returns the scattered beam's branches only (`{ thetaCM, energy, sigma }`, no `particle` field). The notes below describe the ticket as built.

Implemented on branch `rutherford-04-full-beamline`. Notes for later tickets:

- **New modules** (`tools/rutherford/`): `kinematics.js` (relativistic two-body elastic kinematics: `kinematics(m1, m2, K)` gives `toLab`, `toCm` (both branches), `thetaMax`, `jacobian`, `recoilLab`, `recoilCm`, `recoilJacobian`, `beamEnergy`, `recoilEnergy`, plus `pCM`, `k` (fm⁻¹) and `betaRel` for η), `stopping.js` (NIST PSTAR/ASTAR tables, effective-charge scaling for ¹²C/¹⁶O, `stoppingPower`, `energyLoss`, `meanEnergy`), `controls.js` (`steppedSlider`, moved out of the Mode, and `kControl`). Tests: `kinematics.test.js`, `stopping.test.js`, and `nature.test.js` extended.
- **Shared data** (`particles.js`, extended additively): beams `p`, `alpha`, `C12`, `O16`; elements `Au`, `Ag`, `Cu`, `Al`, `C`, each now with `mass` (nuclear rest energy, MeV); `HBAR_C_MEV_FM`; and the touching radius `touchingRadius(A1, A2)` = 1.2(A1^⅓ + A2^⅓) + 2 fm, for ticket 06's grazing ℓ and ticket 07's drawing.
- **Seam for ticket 06:** `nature.js` `cmCrossSection({ beam, foil, kin }, θcm)` is the CM cross-section (point Coulomb, relativistic: (η/2k)²/sin⁴(θcm/2)). `detectedParticles({ beam, foil, K, angle })` turns it into lab contributions (beam branches + recoil, × Jacobian, threshold applied) and `crossSection` sums them; `expectedCounts` evaluates it at `meanEnergy(setup)`. For ¹²C on C, ticket 06's symmetrised amplitude already counts both nuclei at θcm, so it must then drop the separate recoil term for identical particles (today they are summed classically).
- **Detector threshold (a modelling decision, recorded in the spec; worth the instructor's look):** particles slower than 10 keV/u (`DETECTOR_MIN_MEV_PER_U`) aren't counted. Without it, slow heavy recoils (e.g. Au from tandem α) would double or triple the counts at 45–85° for every foil. With it, light-foil recoils still count, as the spec asks for ¹⁶O/¹²C on C, but also α on Al and C (Al recoils from 6 MeV α multiply the count at 60° by about 3.6 until ticket 06's absorption; at 45° by 1.3). Cyclotron α on Au/Ag/Cu also gets some recoil counts at 20–60° under pure Coulomb; ticket 06's absorption suppresses most of those, as the recoil's θcm is then beyond grazing.
- **Ladder:** 11 slots (see spec, "Chosen ladder"); the default slot stays Au 0.05 µm. The chamber's side-view inset now shows one row per element with thickness chips, the slot in the beam filled orange.
- **K control:** one kit slider per machine × beam inside one Control `K`; switching machine or beam carries K over, clamped into the new range and onto its step (tandem α 5 MeV → cyclotron α 10 MeV). Reset values are `apparatus.js` `K_START`.
- **Thickness proportionality** is no longer exact: a thicker foil slows the beam more (about 3 % more counts per atom at 1 MeV α in Au 0.05 µm than in 0.01 µm), as the spec allows.
- Ticket 05 untouched: `FIXED` collimator and current, single solid angle, `rateHigh` false.
- **Merge with ticket 07:** `particles-interim.js` is gone; `modes/trajectories.js` reads `BEAMS` and `ELEMENTS` from `particles.js` (same ids). `touchingRadius(beamA, targetA)` is 07's, kept as is.
