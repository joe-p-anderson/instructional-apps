# 02: Micrometer drum, fractional shifts and time difference

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** The student reads a fractional fringe shift the way the in-lab Activity will. They drag a micrometer drum below the eyepiece to move the crosshair onto a fringe and read the micrometer value. In the same Mode, the student converts a time difference into a fringe shift with ΔN = cΔt/λ. In Standalone mode, a white-light toggle shows the white-light pattern.

**Blocked by:** 01

**Status:** resolved

- [x] The micrometer drum is one shared Control, reused by Fizeau and M–M:
  - dragging it moves the crosshair at a fixed gain of about 160 px per fringe;
  - there is no magnifier and no fine nudge;
  - its scale is marked every 0.01 fringe and labelled every 0.5;
  - a large readout shows the reading, which is the crosshair's offset from the fiducial in fringe units;
  - it is keyboard-operable, and it locks and hides like any Control.
- [x] The Interference Mode can present a fractional fringe shift for the student to read with the drum.
- [x] The Interference Mode shows a Δt and its fringe shift. The engine gives ΔN = cΔt/λ.
- [x] The engine gives a white-light pattern that sums several wavelengths. The white-light toggle appears in Standalone mode only, and an Activity never shows it.
- [x] State publishes the micrometer reading, the presented shift and Δt.
- [x] Node tests:
  - ΔN = cΔt/λ;
  - the white-light pattern has its central maximum at zero path difference and loses contrast away from it.
- [x] No new e2e file. Run the existing suite.

## Comments

Done on branch `aether` (merge de54871); code-review fixes in merge `aether-review`.
