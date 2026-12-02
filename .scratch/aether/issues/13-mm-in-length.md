# 13: Michelson–Morley in length

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Michelson–Morley Mode readings are lengths. Record stores the drum's reading in mm, the readings table and Copy CSV are in mm, and the plot's reading axis is in mm, with the Model curves and the student's cos 2θ curves scaled by the true fringe spacing. The in-lab M–M measurement prompt opens with "measure and note the fringe spacing", and the export prompt says to convert to fringes on paper.

**Blocked by:** 11

**Status:** resolved

- [x] Readings, the table and the plot's y-axis are in mm; the plot's scale still fits the largest Model curve and a few σ.
- [x] Model and prediction curves are the fringe-unit curves × the spacing at the apparatus's λ.
- [x] σ stays a Setup value in fringes, converted with the spacing.
- [x] Copy CSV's columns are mark, θ (degrees) and reading (mm); the header is unchanged and carries no spacing. Engine test updated.
- [x] In Standalone, changing L rescales the curves; changing λ clears the readings as now and changes the eyepiece's fringes (at the fixed tilt the shift in mm does not depend on λ).
- [x] The in-lab M–M measurement and export prompts are updated; the prediction keys are unchanged (runner unit test still passes).
- [x] Run the existing suites.

## Comments

- Built: M–M Record stores the drum's mm (ticket 11's temporary `lengthFringes` conversion is gone from M–M; the engine function stays for Fizeau until 12). The table column is "Reading (mm)", `mmCsv`'s column is `reading (mm)` (header unchanged), and the plot's axis is "Reading (mm)", centred in 0.05-mm steps with a scale that still fits the k = 1 curve plus 3σ (+0.05 fringe), converted with the spacing (minimum half-height 0.1 mm; ticks 0.05 or 0.1 mm).
- `mmCurvePoints(k, setup, centre, scale = 1)` gained an optional scale (mm per fringe); M–M passes `fringeSpacing(λ)`, so the Model and student curves are the fringe curves × spacing. σ stays a Setup value in fringes.
- In-lab prompts: the measurement Task opens with measuring and noting the fringe spacing (two neighbouring bright fringes) and says readings and the plot are in mm; the export Task says to convert to fringes on paper by dividing by that spacing. Keys and Conditions untouched.
- Tests: CSV unit test now expects `reading (mm)`; a unit test for the scaled curve (0.137690 mm peak-to-peak at 550 nm); a Standalone e2e that Record stores the drum's mm reading in the table and CSV.
- 2026-12-02 (code review): the Standalone criterion said changing λ rescales the curves. In mm it does not: the peak-to-peak 2Lv²/(λc²) fringes × the spacing (∝ λ) is independent of λ, so only L rescales them; λ clears the readings and changes the eyepiece. The Standalone e2e test this ticket added (Record stores the drum's mm in the table and CSV) was removed to keep to the spec's e2e budget; the CSV column is pinned by the `mmCsv` unit test.

Done on branch `aether-revisit` (merge 060a712); code-review fixes in merge `ae-review`.
