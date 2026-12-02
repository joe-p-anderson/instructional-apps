# 13: Michelson–Morley in length

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Michelson–Morley Mode readings are lengths. Record stores the drum's reading in mm, the readings table and Copy CSV are in mm, and the plot's reading axis is in mm, with the Model curves and the student's cos 2θ curves scaled by the true fringe spacing. The in-lab M–M measurement prompt opens with "measure and note the fringe spacing", and the export prompt says to convert to fringes on paper.

**Blocked by:** 11

**Status:** ready-for-agent

- [ ] Readings, the table and the plot's y-axis are in mm; the plot's scale still fits the largest Model curve and a few σ.
- [ ] Model and prediction curves are the fringe-unit curves × the spacing at the apparatus's λ.
- [ ] σ stays a Setup value in fringes, converted with the spacing.
- [ ] Copy CSV's columns are mark, θ (degrees) and reading (mm); the header is unchanged and carries no spacing. Engine test updated.
- [ ] In Standalone, changing L or λ rescales the curves and clears the readings as now.
- [ ] The in-lab M–M measurement and export prompts are updated; the prediction keys are unchanged (runner unit test still passes).
- [ ] Run the existing suites.
