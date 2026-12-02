# 12: Fizeau in length

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Fizeau Mode every reading is a length. The shift on reversal is recorded in mm, the readings table and Copy CSV are in mm, and the plot's y-axis is in mm, with the Model lines and the student's prediction lines scaled by the true fringe spacing. The in-lab Fizeau measurement prompt opens with "measure the fringe spacing with the drum and note it", since students convert to fringes on paper.

**Blocked by:** 11

**Status:** resolved

- [x] Record stores (reading on flow +) − (reading on flow −) in mm; the dashed first-placement crosshair and drum mark still work.
- [x] The plot's y-axis is labelled in mm; Model and prediction lines are the fringe-unit lines × the spacing at the apparatus's λ.
- [x] The reading noise σ stays a Setup value in fringes, converted with the spacing.
- [x] Copy CSV's columns are v (m/s) and shift on reversal (mm); the header has L, λ and n and no spacing. Engine test updated.
- [x] In Standalone, changing L or n rescales the lines; changing λ clears the readings as now and changes the eyepiece's fringes (at the fixed tilt the shift in mm does not depend on λ).
- [x] The in-lab Fizeau measurement prompt asks for the spacing first (ungraded); the prediction keys are unchanged (runner unit test still passes).
- [x] Run the existing suites; the Standalone e2e's Fizeau reading still adds a point.

## Comments

- Record now stores the drum's (reading on flow +) − (reading on flow −) in mm (`{ v, shift }`); ticket 11's temporary mm→fringes conversion is gone from Fizeau (`lengthFringes` stays in the engine for M–M).
- New engine export `fizeauLengthLine(f, setup)` = `fizeauLine × fringeSpacing(λ)` (mm per m/s); the Model and prediction lines both go through it, and the y-axis ("Shift on reversal (mm)") picks a 1/2/5 tick step. `fizeauLinePoints` in predictions.js is no longer used by the Mode but was left in place (shared module, still unit-tested).
- Physics note: with the fixed mirror tilt the spacing is ∝ λ and the fringe line ∝ 1/λ, so in mm the lines do **not** depend on λ. Changing λ in Standalone still clears the readings and changes the eyepiece's fringes, but the plotted lines stay put (L and n still rescale them). The unit test pins this.
- CSV columns: `v (m/s),shift on reversal (mm)` (4 decimals); header unchanged (L, λ, n, no spacing).
- In-lab measurement prompt now opens "First, measure the fringe spacing with the drum and note it …" (ungraded, points 0); the export prompt says to divide each shift by that spacing. Prediction keys unchanged.
- 2026-12-02 (code review): the λ criterion above said changing λ rescales the lines; reworded to match the physics note (L and n rescale; λ clears the readings and changes the eyepiece). The Mode now draws its Model and prediction lines through `fizeauLinePoints(f, apparatus, xMax, scale)` (predictions.js) with scale = the fringe spacing, as M–M does with `mmCurvePoints`; `fizeauLengthLine` and the engine's unused `lengthFringes` were removed, and the λ-independence test now goes through `fizeauLinePoints`.

Done on branch `aether-revisit` (merge b879b62); code-review fixes in merge `ae-review`.
