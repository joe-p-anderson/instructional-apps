# 11: Length micrometer in Interference Mode and the pre-lab

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Interference Mode the eyepiece's fringes get wider as λ goes up and narrower as it goes down, and the micrometer drum reads the crosshair's travel in mm instead of fringes. In the pre-lab, the fractional-shift Task has the student measure the fringe spacing (crosshair on two neighbouring bright fringes), then the fringe's position, and enter the shift in fringes as position ÷ spacing.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The engine gives the fringe spacing (mm) for a λ, proportional to λ at a fixed tilt chosen so a fringe is a few tenths of a mm and about 100 to 180 px on screen across 400 to 700 nm. Node tests: proportional to λ; a length ÷ the spacing gives fringes.
- [x] The eyepiece draws at a fixed px per mm; moving the λ slider visibly changes the fringe spacing.
- [x] The drum reads mm (ticks every 0.01 mm), its readout and accessible name say mm, and dragging it keeps the crosshair under the pointer.
- [x] State `reading` is in mm and describe() says so; `offset` stays in fringes.
- [x] Fizeau and M–M still work (their drums read mm; their own conversion lands in 12 and 13).
- [x] The pre-lab's fractional-shift prompt teaches the spacing-then-position method; its answer stays in fringes, and its key and tolerance agree with the engine (runner unit test).
- [x] Run the existing unit and e2e suites; no new e2e.

## Comments

- Built: engine `MIRROR_TILT` (0.8 mrad), `fringeSpacing(λ) -> mm` (λ/2α: 0.25 mm at 400 nm, 0.4375 mm at 700 nm) and `lengthFringes(mm, λ)`; the eyepiece draws at `PX_PER_MM = 400` (a fringe is 100 to 175 px), its fiducial scale ticks every 0.05 mm over ±0.4 mm; the drum reads mm (±1 mm, ticks every 0.01, labels every 0.1), its name, readout, valuetext and mark description say mm. Interference State `reading` is in mm; `offset` stays in fringes.
- Fizeau and M–M: their drums read mm and their State `reading` is labelled mm, but until 12 and 13 Record converts the mm to fringes with `lengthFringes` at the apparatus's λ, so their readings, plots and CSVs are unchanged (M–M's curve centre before any reading converts the same way).
- Pre-lab: the fractional-shift prompt teaches spacing (two neighbouring bright fringes), then position, then position ÷ spacing. The key is unchanged (offset, modulus 1). Tolerance widened from ±0.03 to ±0.05 fringe: with readings to 0.01 mm and a 0.34 mm spacing at 543.5 nm, one reading 0.01 mm off moves the ratio by up to about 0.04; the runner test checks those cases pass and 0.25 (the position in mm undivided) fails.
- e2e: the drum-drag helper is now in mm and the Home/End ends are ±1 mm; no new e2e.
- 2026-12-02 (code review): the runner test's 0.25 distractor was checked against the Setup: the right fringe sits at 0.749 fringe × 0.3397 mm (543.5 nm) = 0.254 mm, so 0.25 is that position undivided as the drum reads it (it also sits near 0.251, the left fringe with its sign dropped). The test now lists 0.254 and 0.25 and checks both against the engine's position; both fail. `lengthFringes` was removed from the engine (no caller after 12 and 13); the engine test divides by `fringeSpacing` directly.

Done on branch `aether-revisit` (merge 41ce383); code-review fixes in merge `ae-review`.
