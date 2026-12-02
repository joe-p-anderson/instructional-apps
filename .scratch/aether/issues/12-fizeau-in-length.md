# 12: Fizeau in length

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Fizeau Mode every reading is a length. The shift on reversal is recorded in mm, the readings table and Copy CSV are in mm, and the plot's y-axis is in mm, with the Model lines and the student's prediction lines scaled by the true fringe spacing. The in-lab Fizeau measurement prompt opens with "measure the fringe spacing with the drum and note it", since students convert to fringes on paper.

**Blocked by:** 11

**Status:** ready-for-agent

- [ ] Record stores (reading on flow +) − (reading on flow −) in mm; the dashed first-placement crosshair and drum mark still work.
- [ ] The plot's y-axis is labelled in mm; Model and prediction lines are the fringe-unit lines × the spacing at the apparatus's λ.
- [ ] The reading noise σ stays a Setup value in fringes, converted with the spacing.
- [ ] Copy CSV's columns are v (m/s) and shift on reversal (mm); the header has L, λ and n and no spacing. Engine test updated.
- [ ] In Standalone, changing λ rescales the lines and clears the readings as now.
- [ ] The in-lab Fizeau measurement prompt asks for the spacing first (ungraded); the prediction keys are unchanged (runner unit test still passes).
- [ ] Run the existing suites; the Standalone e2e's Fizeau reading still adds a point.
