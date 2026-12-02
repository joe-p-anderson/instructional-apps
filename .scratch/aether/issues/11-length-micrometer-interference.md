# 11: Length micrometer in Interference Mode and the pre-lab

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Interference Mode the eyepiece's fringes get wider as λ goes up and narrower as it goes down, and the micrometer drum reads the crosshair's travel in mm instead of fringes. In the pre-lab, the fractional-shift Task has the student measure the fringe spacing (crosshair on two neighbouring bright fringes), then the fringe's position, and enter the shift in fringes as position ÷ spacing.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The engine gives the fringe spacing (mm) for a λ, proportional to λ at a fixed tilt chosen so a fringe is a few tenths of a mm and about 100 to 180 px on screen across 400 to 700 nm. Node tests: proportional to λ; a length ÷ the spacing gives fringes.
- [ ] The eyepiece draws at a fixed px per mm; moving the λ slider visibly changes the fringe spacing.
- [ ] The drum reads mm (ticks every 0.01 mm), its readout and accessible name say mm, and dragging it keeps the crosshair under the pointer.
- [ ] State `reading` is in mm and describe() says so; `offset` stays in fringes.
- [ ] Fizeau and M–M still work (their drums read mm; their own conversion lands in 12 and 13).
- [ ] The pre-lab's fractional-shift prompt teaches the spacing-then-position method; its answer stays in fringes, and its key and tolerance agree with the engine (runner unit test).
- [ ] Run the existing unit and e2e suites; no new e2e.
