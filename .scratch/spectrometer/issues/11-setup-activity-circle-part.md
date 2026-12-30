# 11: The setup Activity: Divided circle Part

Spec: [spec.md](../spec.md)

**What to build:** A student goes on from the Focus Part to read the divided circle, average two verniers and subtract angles, in about 10 minutes. Their Report covers both Parts and shows what they typed for each Circle reading. **The setup Activity can be assigned once this ticket and the parallax check in ticket 08 are done.**

**Blocked by:** 08 (The setup Activity: Focus Part), 10 (Average two verniers, and subtract angles)

**Status:** wontfix

- [ ] The Divided circle Part has the spec's three Tasks: three correct readings, one correct average, and two correct angles with at least one passing 360°.
- [ ] Each Task fixes its exercise, and Show answer is hidden.
- [ ] Conditions check the Mode's counts. The Mode itself gives the messages about each typed answer.
- [ ] The Average Task asks why averaging opposite verniers cancels the error. If ticket 02's verdict finds that the off-centre picture gives this away, the picture is hidden until the Question is answered.
- [ ] The Setup names no seed, so each Run gets its own problems.
- [ ] The Report includes the Log of checked answers.
- [ ] Runner tests: finished States pass for several seeds; two correct angles that don't pass 360° fail with useful feedback; no feedback prints the current answer; saving and restoring a Run keeps its seed and its Log.
- [ ] The e2e test reaches the Part and checks one reading.

## Comments

**2026-12-26:** `wontfix`. The instructor decided that the divided circle will not be included as a Mode. See the scope change at the top of the spec.
