# 11: Counting: MEASURE / ABORT on the rack, and the rack under both Display tabs

Spec: .scratch/rutherford/spec.md

**Status:** resolved

**Blocked by:** none (touches the Counting Mode and the rack; ticket 10 touches only `chamber.js`)

**What to fix:** Take measurement sits alone in a "Measurement" section at the bottom of the Controls column, where it looks out of place. It belongs on the instrument panel with the integrator, counter and clock it starts.

**Decisions (grilling, 2026-12-14):**
- [x] **Rack under both tabs:** move the rack strip (`rack.js`) out of the Chamber pane (`.rf-chamber-pane`) to sit below the Display-tab box in `modes/counting.js`, so it shows on the Chamber tab and the Measurement log tab alike. It still shows the last Measurement's values until the next one. The log tab loses about the rack's height; check the plot and table still fit at the framework's minimum Display height.
- [x] **The button is an instrument:** the first instrument at the left of the rack's row, an instrument-style push button styled as an object (the same in every theme, like the LEDs). Its face reads **MEASURE** in green when idle and **ABORT** in red while a Measurement plays: still the two Controls `take` and `stop` (ids unchanged, so Activities keep working), showing one at a time, in the same slot so the rack doesn't shift. The accessible names become "Measure" and "Abort"; the `stop` title keeps "Abort and discard this Measurement: no log row". It keeps a visible focus ring and a touch height of at least 44 px. Locking and hiding through the Controls work as now.
- [x] MEASURE still brings the Chamber tab forward, so every Measurement plays in view.
- [x] Remove the "Measurement" section from the Controls column. Update the `counting.js` and `rack.js` header comments, the spec's Controls-column and While-it-plays lines (spec.md ~59 and ~130), and the empty-log text in `log.js` ("Press Take measurement." → "Press MEASURE.").
- [x] **Tests:** update `tests/e2e/rutherford-standalone.spec.js` (button names "Take measurement" → "Measure", "Stop (discard)" → "Abort", the test title at ~145). Add: the Measure button is visible on the log tab, and pressing it there switches to the Chamber tab and plays.

## Comments

Implemented on branch `rutherford-09-11-view-and-panel-fixes`.

- **Rack:** `createRack({ operate })` puts the passed elements first in the instrument row, in one `.rf-operate` slot. In `counting.js` the rack is now a sibling of the tab box inside `.fw-display.rf-main`, so it shows under both tabs. At 1366 × 768 the log tab (plot, table, CSV buttons) still fits without scrolling; the existing e2e check of that passes.
- **Buttons:** `take` and `stop` keep their ids. `button({ name: 'Measure', label: 'MEASURE' })` and `{ name: 'Abort', label: 'ABORT' }` set the accessible names "Measure" and "Abort". Styled `.rf-operate-btn`: a dark panel face, green (`#7ee07e`) or red (`#ff6b5e`) text, white on hover, at least 44 px tall and 8.5 em wide (so the rack doesn't shift when they swap), with an amber focus ring. Locked, the framework's disabled style (half opacity) applies.
- **Text:** the "Measurement" section is gone from the Controls column. The empty log reads "No Measurements yet. Press MEASURE.". Header comments and the spec are updated.
- **Tests (e2e):** button names updated. Locators for "Measure" need `exact: true`, because Playwright's name match is a substring and the log's "Delete Measurement n" buttons match too. The first Measurement test now checks, on the log tab, that Measure is visible, inside `.rf-rack`, at least 44 px tall and not in the Controls column, then that pressing it brings the Chamber tab back.
