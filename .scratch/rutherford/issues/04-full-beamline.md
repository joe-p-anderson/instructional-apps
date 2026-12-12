# 04: Full beamline: machines, beams, foils and kinematics

Spec: .scratch/rutherford/spec.md

**What to build:** The student can choose either machine, any of the four beams and any foil slot. Every combination gives Rutherford counts with correct relativistic kinematics:
- the beam's mean energy loss in the foil is taken into account;
- a heavy beam on a light foil stops at its maximum lab angle;
- recoiling target nuclei that reach the detector are counted.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] **Machine picker:** RBS tandem or Cyclotron. The K control's range follows the machine and the beam, as in the spec's table.
- [ ] **Beam picker:** p⁺, α²⁺, ¹²C⁶⁺, ¹⁶O⁸⁺, each with its charge state in the name. Particles = charge ÷ (q·e).
- [ ] **Target ladder:**
  - Au, Ag, Cu, Al and C, each in 2–3 thicknesses labelled only in µm;
  - C is treated as pure ¹²C;
  - the engine holds Z, A, density and molar mass for each.
- [ ] **Energy loss:**
  - the cross-section is evaluated at the mean energy in the foil;
  - stopping powers come from NIST PSTAR/ASTAR for p and α, and from effective-charge scaling (or a short standard table) for ¹²C and ¹⁶O;
  - the ladder's thicknesses are chosen so p and α keep the mean shift under 2% of K across their ranges on each machine; record the chosen values in the spec.
- [ ] **Kinematics (relativistic):**
  - lab↔CM angle and solid-angle conversion;
  - the maximum lab angle and the two-valued branch for a heavy beam;
  - the recoil's lab angle.

  The detector sums the beam and recoil contributions inside its window. Where there are two identical nuclei (¹²C on C), the sum here is the classical, non-interfering one until ticket 06.
- [ ] **Log and CSV:** machine and beam take their real values.
- [ ] **Node tests:**
  - lab↔CM conversions round-trip;
  - ¹⁶O on C gives no beam particles past about 48.6° lab;
  - ¹²C on C gives nothing past 90° lab;
  - p on Au is within 1% of the fixed-target limit;
  - well below the barrier, counts scale as Z² of the target (per atom) and z² of the beam (per particle);
  - every foil slot keeps the energy shift under 2% for p and α.
