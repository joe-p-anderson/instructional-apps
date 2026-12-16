# 06: Scan over an atomic step

Spec: [spec.md](../spec.md)

**What to build:** A student scans from an upper terrace, over the edge of a single-atom step, to the lower one. With feedback on, the tip's path gives the step height. With feedback off, the current drops by a factor of 100 or more, which they predict from their own decay length. One graph shows tip height and current together. The layout follows [ticket 02's verdict](02-mockup-stm.md).

**Blocked by:** 05 (The energy diagram, feedback and Tip readings)

**Status:** ready-for-agent

- [ ] The STM Mode offers Measure and Scan for the same sample.
- [ ] The scan runs down the step, so the tip never meets the surface. It can be run and stopped anywhere without dragging.
- [ ] One graph shows tip height above current on a shared position axis. The current is on a log scale, and its axis doesn't move while a scan runs.
- [ ] The latest feedback-on scan (solid) and feedback-off scan (dashed) are kept together. Changing the sample clears both.
- [ ] Over the atoms, the gap holds steady with feedback on and the tip stays level with it off, for every metal and the unknown.
- [ ] A scan can start from the lower terrace, with feedback on or off, without crashing the tip.
- [ ] With feedback on, the current dips at the step while the loop catches up. The page doesn't explain it, since a Question asks.
- [ ] With feedback off and starting from 10 nA, students can read a steady current on each terrace, clear of the floor for all four metals.
- [ ] The step height is never printed on the page.
- [ ] The step heights are checked against a reference for the faces in the spec, and the source is noted under Comments. They were worked out from remembered lattice constants. If one changes, update the spec's table.
- [ ] Engine tests: with feedback on the tip drops by the step height, and with it off the current ratio matches the spec's table, for each metal.
- [ ] State publishes `view`, `scanX` and `stepHeight`. The scan graph is not saved.
- [ ] The e2e test switches to Scan and runs it with feedback on and off.
