# 09: Read the circle to 1′

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Divided circle Mode, reads the half-degree circle and its vernier, types degrees and minutes, and presses Check. A miss shows them how the reading breaks down, and a slip of exactly 30′ is named. Next gives another. The layout follows [ticket 02's verdict](02-mockup-divided-circle.md), which overrides anything below that it changes.

**Blocked by:** 02 (Mockup: Divided circle Mode, waiting for the instructor's verdict), 05 (Focus the eyepiece)

**Status:** wontfix

- [ ] The Divided circle Mode comes after Focus and align, with the Reading exercise.
- [ ] The circle is marked in half degrees and the vernier 0′ to 30′ in 1′ steps, 30 divisions covering 29. The few extra lines past each end can't be mistaken for the numbered ones.
- [ ] A small picture from above shows the telescope, the circle and the two verniers.
- [ ] The magnifier and scale curvature follow ticket 02's verdict. The scales can be read to 1′ at 1280 × 800 and 390 × 812.
- [ ] Degrees and minutes are typed separately. ±1′ is correct, wrapped at 360°. Badly formed entries, such as 75 minutes, are refused with a message and not counted as tries.
- [ ] A 30′ slip points to the half-degree mark.
- [ ] After a miss or Show answer, the breakdown appears with the half-degree mark and the matching lines highlighted. Show answer ends the problem without counting it.
- [ ] Problems come from a seed and a draw counter. The Vernier Caliper Tool is the model, but its code is neither shared nor changed.
- [ ] Each checked answer is an entry in the Mode's Log (ADR 0006), with its exercise, what was typed and the outcome. A reload restores the Log and the current problem, and a share link leaves the Log out.
- [ ] State publishes `exercise`, `seed`, `draw`, and the counts of correct readings and of tries. It never holds the current answer.
- [ ] Engine tests: the manual's two examples; every minute of a degree breaks down to one numbered line, with 0′ and 30′ treated as the same match; the same seed and draw give the same problem; ±1′ passes, 2′ fails, and 30′ off gets its own message.
- [ ] What the drawing assumes (the direction of the numbers, how often degrees are numbered, and that the telescope carries the verniers) is marked as assumed until checked on the instrument.
- [ ] **Circle reading** is added to the glossary.
- [ ] The e2e test checks that a correct reading is accepted and a wrong one rejected, and that a reload keeps the problem and the Log.

## Comments

**2026-12-26:** `wontfix`. The instructor decided that the divided circle will not be included as a Mode. See the scope change at the top of the spec.
