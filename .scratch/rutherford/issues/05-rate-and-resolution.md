# 05: Rate and resolution: collimators, beam current and dead time

Spec: .scratch/rutherford/spec.md

**What to build:** The student faces Geiger and Marsden's problem in modern form:
- a Wide, Medium or Narrow collimator trades count rate against angular resolution;
- a beam-current Control sets the rate;
- a counter with real dead time silently loses counts when the rate is too high, and only a "rate high" light warns them;
- each Measurement's simulated beam time shows on a clock, and the animation takes longer for slow Measurements.

**Blocked by:** 04

**Status:** resolved

- [x] **Collimator Control:** Wide (±2.5°), Medium (±1°), Narrow (±0.25°), each with an internal circular-aperture solid angle that is never shown. Expected counts average the lab cross-section over the aperture.
- [x] **Beam current Control:** log steps from about 1 pA to 100 nA. Beam time = charge ÷ current, shown on the beam clock.
- [x] **Dead time:** the generator applies a non-paralysable dead time (around 10 µs) to give the recorded counts. The Tool never shows how many counts were lost.
- [x] **"Rate high" light:** lit when the recorded rate passes the threshold (about 5 kHz), during and after the Measurement. The rate-high flag is stored with the Measurement.
- [x] **Playback length:** a function maps beam time to animation length: about 2 s minimum, rising with log beam time to about 15 s, on the curve ticket 01 chose.
- [x] **Log and CSV:** the collimator, current, beam time and rate-high columns take real values.
- [x] **State:** Setup keys gain `collimator` and `current`.
- [x] **Node tests:**
  - collimator averaging approaches the point value as the window narrows;
  - a wider window gives proportionally more counts on a flat cross-section;
  - dead-time losses follow the non-paralysable formula;
  - the rate-high flag sets above the threshold and not below;
  - beam time = charge ÷ current;
  - playback length rises monotonically between its limits.

## Comments

Implemented on branch `rutherford-05-rate-and-resolution`. Notes for later tickets:

- **Seam for ticket 06:** `nature.js` `windowCrossSection({ beam, foil, K, angle, collimator })` averages `crossSection` (the point lab value: `detectedParticles` → `cmCrossSection`) over the collimator's circular aperture; `expectedCounts` multiplies it by `solidAngle(collimator)` = 2π(1 − cos ρ₀). Ticket 06 only replaces `cmCrossSection` (and the identical-particle recoil term); the averaging picks it up unchanged.
- **Quadrature:** 6-point Gauss–Legendre in cos ρ × 12 azimuths (trapezium), so 72 `crossSection` calls per `expectedCounts`, each building its own `kinematics`. Fine for point Coulomb; if ticket 06's partial-wave sum is costly, compute the partial-wave amplitudes once per Setup (they don't depend on angle) rather than per call, and check that 6 radial points still resolve a fringe at Narrow/Medium (a fringe period of a few degrees at Wide is meant to wash out). The averaging bias scales as ρ₀² (tested: Wide/Medium ≈ 6.25, Medium/Narrow ≈ 16 at 20°); 06's "Wide lowers fringe contrast" test can use `windowCrossSection` directly.
- **Heavy beams past θmax:** the window simply averages whatever lies inside it, so near ¹⁶O-on-C's 48.6° the Wide window gives some counts a few degrees past the edge, as a real collimator would.
- **Dead time:** `recordedCounts(n, T) = round(n / (1 + nτ/T))`, τ = 10 µs, applied to the Poisson draw (deterministic, not a separate random thinning). `rateHigh` = recorded rate > 5 kHz (losses ≈ 5 % there). Default (α 5 MeV, Au 0.05 µm, Wide, 1 nA) lights it at about 22° and below.
- **Currents:** `apparatus.js` `CURRENTS`, 1-2-5 steps 0.001–100 nA (16 values); `readCurrent` snaps to the nearest step in log. The Control (`controls.js` `currentControl`, id `current`) is a range over the step index (one arrow key = one step), with `aria-valuetext` like '500 pA'. `format.js` `currentName` gives '20 pA' / '1 nA' for the log. CSV keeps nA.
- **Collimator Control:** `controls.js` `segmented` (Wide / Medium / Narrow buttons, aria-pressed), id `collimator`; the chamber's jaw gap follows it (9 / 5 / 2 grid units, not to scale).
- `apparatus.js` `FIXED` is gone; Setup keys now include `collimator` and `current` (defaults `'wide'`, 1 nA).
- **Lamp timing** unchanged from ticket 03: on after 3 % of the playback for a rate-high Measurement, stays on after.
- Playback length and the beam clock were already in place from ticket 03 (spec's S-curve); this ticket only feeds them real currents.
