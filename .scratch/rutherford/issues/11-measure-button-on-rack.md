# 11: Counting: MEASURE / ABORT on the rack, and the rack under both Display tabs

Spec: .scratch/rutherford/spec.md

**Status:** ready-for-agent

**Blocked by:** none (touches the Counting Mode and the rack; ticket 10 touches only `chamber.js`)

**What to fix:** Take measurement sits alone in a "Measurement" section at the bottom of the Controls column, where it looks out of place. It belongs on the instrument panel with the integrator, counter and clock it starts.

**Decisions (grilling, 2026-12-14):**
- [ ] **Rack under both tabs:** move the rack strip (`rack.js`) out of the Chamber pane (`.rf-chamber-pane`) to sit below the Display-tab box in `modes/counting.js`, so it shows on the Chamber tab and the Measurement log tab alike. It still shows the last Measurement's values until the next one. The log tab loses about the rack's height; check the plot and table still fit at the framework's minimum Display height.
- [ ] **The button is an instrument:** the first instrument at the left of the rack's row, an instrument-style push button styled as an object (the same in every theme, like the LEDs). Its face reads **MEASURE** in green when idle and **ABORT** in red while a Measurement plays: still the two Controls `take` and `stop` (ids unchanged, so Activities keep working), showing one at a time, in the same slot so the rack doesn't shift. The accessible names become "Measure" and "Abort"; the `stop` title keeps "Abort and discard this Measurement: no log row". It keeps a visible focus ring and a touch height of at least 44 px. Locking and hiding through the Controls work as now.
- [ ] MEASURE still brings the Chamber tab forward, so every Measurement plays in view.
- [ ] Remove the "Measurement" section from the Controls column. Update the `counting.js` and `rack.js` header comments, the spec's Controls-column and While-it-plays lines (spec.md ~59 and ~130), and the empty-log text in `log.js` ("Press Take measurement." → "Press MEASURE.").
- [ ] **Tests:** update `tests/e2e/rutherford-standalone.spec.js` (button names "Take measurement" → "Measure", "Stop (discard)" → "Abort", the test title at ~145). Add: the Measure button is visible on the log tab, and pressing it there switches to the Chamber tab and plays.

## Comments
