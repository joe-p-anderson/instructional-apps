# 05: Rate and resolution: collimators, beam current and dead time

Spec: .scratch/rutherford/spec.md

**What to build:** The student faces Geiger and Marsden's problem in modern form:
- a Wide, Medium or Narrow collimator trades count rate against angular resolution;
- a beam-current Control sets the rate;
- a counter with real dead time silently loses counts when the rate is too high, and only a "rate high" light warns them;
- each Measurement's simulated beam time shows on a clock, and the animation takes longer for slow Measurements.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] **Collimator Control:** Wide (±2.5°), Medium (±1°), Narrow (±0.25°), each with an internal circular-aperture solid angle that is never shown. Expected counts average the lab cross-section over the aperture.
- [ ] **Beam current Control:** log steps from about 1 pA to 100 nA. Beam time = charge ÷ current, shown on the beam clock.
- [ ] **Dead time:** the generator applies a non-paralysable dead time (around 10 µs) to give the recorded counts. The Tool never shows how many counts were lost.
- [ ] **"Rate high" light:** lit when the recorded rate passes the threshold (about 5 kHz), during and after the Measurement. The rate-high flag is stored with the Measurement.
- [ ] **Playback length:** a function maps beam time to animation length: about 2 s minimum, rising with log beam time to about 15 s, on the curve ticket 01 chose.
- [ ] **Log and CSV:** the collimator, current, beam time and rate-high columns take real values.
- [ ] **State:** Setup keys gain `collimator` and `current`.
- [ ] **Node tests:**
  - collimator averaging approaches the point value as the window narrows;
  - a wider window gives proportionally more counts on a flat cross-section;
  - dead-time losses follow the non-paralysable formula;
  - the rate-high flag sets above the threshold and not below;
  - beam time = charge ÷ current;
  - playback length rises monotonically between its limits.
