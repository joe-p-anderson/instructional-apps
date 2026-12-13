# 02: UI mockup of the Linac Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Linac Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** how the drift-tube diagram shows a long machine (zoom, a compressed scale, or a scrolling window that follows the particle); where the K and φ vs gap plots and the tube table sit; how the Build step and the separate running V and f sliders read (design versus running); and how gap polarity and the particle's arrival at a wrong-polarity gap are shown.

**Decisions needed from the instructor:**

- **Variant:** A (whole machine + zoom), B (follow window + overview, tabbed plots and table) or C (compressed scale, Design/Run steps).
- **Tube indexing:** the spec says v_n is the speed after gap n, but also that L₁ → 0 as K_inj → 0, and both can't hold. The mockup makes tube 1 carry the injection speed (gap n at the exit of tube n). Which does the spec mean?
- **Tube table:** it pages (‹ ›) instead of scrolling. Is that acceptable?
- **Readouts:** they sit in a strip at the top of the Display area, not in the Controls column. Keep that?

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Linac Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [x] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [x] After approval, the prototype moves to the throwaway branch `prototype/accelerators-linac` and is deleted from `accelerators`

## Answer

**Approved (2026-12-11)** after the second look, with the mockup as it stands. Its later additions (Inject particles, and the tube table in a tab behind K vs gap) are kept. The decisions below, from a follow-up grilling, are written into the spec (Linac Mode, the engine, State and tests) but not into the mockup:

- **Changing any parameter resets time** to injection and empties the plots, as in the Cyclotron: V, f, the particle and relativity. Speed is not a parameter. (The mockup reruns in place and keeps the time.)
- **Running f slider:** ±10 % of f₀ in 0.1 % steps (the mockup has ±20 %). The running V slider keeps 0–2 V₀ in 1 % steps.
- **Build resets the running V and f** to V₀ and f₀, so a new machine's first run is on crest.
- **Speed** is capped at 4 gaps/s (2 RF cycles/s) rather than hiding anything at fast play. The mockup goes to 10.
- **OS reduce motion:** the tube tints, the gap arrows and the Gap voltage cursor are hidden while it plays, and shown when paused or stepping.
- **K ≤ 0:** the run stops at that gap with the "Stopped at gap n" badge, as in the mockup. The particle does not turn back.
- **K vs gap** draws the design line K_inj + n·qV₀, not an on-crest line at the running V.
- **φ is shown from −180° to +180° everywhere, in both the Linac and the Cyclotron:** the φ plots, the Gap voltage x-axis, the tables and the State. This also changes the approved Cyclotron mockup's 0–360° axes.
- **The gap axes** of K vs gap and φ vs gap run from 1 to N from Build, instead of growing as gaps are reached.

**First review (2026-12-10): not yet approved.** The instructor settled the points below and asked for the mockup to be revised to show them, for a second look before approval.

- **Variant A**, whole machine + zoom. The readouts stay in the strip at the top of the Display area.
- **Step ▶ and ◀ Back** join the time Controls. Step runs on to the next gap crossing and pauses there, Back returns to the previous crossing, and Play, Run to end and Reset are unchanged.
- **Tube indexing:** tube 1 carries the injection speed. L_n = v_n/(2f₀), where v_n is the speed inside tube n (the speed after gap n − 1, with v₁ = v_inj), so L₁ → 0 as K_inj → 0. The spec is corrected to match.
- **Tube table:**
  - v is given in **m/µs**, with a **β = v/c** toggle. With f in MHz, L_n = v_n/(2f) then comes out directly in metres.
  - The table keeps paging (‹ ›) instead of scrolling.
  - It can be hidden, so students can compute it by hand first. Hiding it also hides the total-length readout, while the to-scale drift-tube diagram and its scale bar stay.
  - In the free Tool, a "Show tube table" switch is on by default. An Activity Task can start the table hidden and lock it until the student submits their own table.
- **Gap-voltage Display** (new). It shares a tabbed cell with φ vs gap, and the gap-voltage tab shows first.
  - The x-axis is one RF period (0–360°, with ns underneath), and a cursor sweeps across it as time runs.
  - It plots V_gap(t) for the odd and even gaps as two curves in two new colours, kept apart from the +/− tube tints. Each gap on the drift-tube diagram is outlined in its colour.
  - Each arrival leaves a dot on its gap's curve: on the crest when tuned, drifting when detuned. This is what φ vs gap sums up.
  - The half of the cycle that accelerates the chosen particle is shaded (it flips for an electron), and the crest is marked.
  - The reason: φ vs gap alone won't be clear to students unless they see the gap field oscillate and where the particle meets it relative to the peak.

## Comments

**Mockup ready for the instructor's review** (branch `prototype/accelerators-linac`, file `tools/accelerators/linac.prototype.html`, not linked from any listing). Open it with `node scripts/static-server.js 4173`, then http://localhost:4173/tools/accelerators/linac.prototype.html. Switch variants with `?variant=A|B|C`, the header switcher, or ← → (when no field has focus). `?tasks=1` (or the header checkbox) adds a stand-in 330 px Tasks column, to see the fit an Activity in the `side` layout would leave.

All three share the Controls column (particle picker, Relativity off by default, Design V₀ / f₀ / N / K_inj with **Build**, then running V and f with a ▲ design mark and a "design / +3.0 %" detune label, then Play / Pause, Reset, Run to end and speed), a readout strip (K, K/mc², v/c, total K/q vs V₀, length, and the red "v > c: Newtonian model invalid" badge), and the polarity scheme: tubes tinted + / − and flipping at f, an arrow over each gap for the force on the particle now (green forward, red backward), a ring flash on each arrival, and a mark left under each gap (green dot on crest, orange off crest, red ✕ for a wrong-polarity, decelerating arrival), plus a caption for the last arrival and ✕ rows in the tube table. Changing a design Control (or the particle or relativity) leaves the tubes in place and lights **Build ●**, so a student can run the old tubes with the new setting.

- **A: Whole machine + zoom.** The drift tubes to scale across the full width, with Fit / ×4 / ×16 buttons (zoomed views follow the particle) and a scale bar. K vs gap, φ vs gap and the tube table sit in one row underneath.
- **B: Follow window + overview.** A true-scale window (5× the fit) that follows the particle, under an overview strip of the whole machine with the window outlined. K and φ share a tabbed area with the tube table, which gets the full width (up to 3 column blocks, so 40 tubes fit on one page).
- **C: Compressed scale, steps.** One equal slot per tube (L_n written in the slot when it fits) with a thin to-scale strip under it; the table under the diagram, K over φ on the right. The Controls split into **① Design** and **② Run** steps: Build moves to ② Run, which shows a summary of what was built above the running sliders and the time Controls.

Points for the review beyond the variant choice:

- **Tube indexing.** The spec has v_n "after gap n" but also "as K_inj → 0, L₁ → 0". The mockup makes tube 1 hold the injection speed (gap n at the exit of tube n), so L₁ → 0 with K_inj; the spec should settle the indexing.
- **The tube table never scrolls**: it pages (‹ ›) and follows the current tube while playing.
- **The φ axis grows** with the gaps shown, so it gives nothing away before Play.
- The readouts sit in a strip at the top of the Display area rather than in the Controls column.

Checked with Playwright at 1366×768, every variant, with and without the Tasks column (a Display area of 1116 and 786 px), playing, detuned to the end, and a 40-gap electron run: no Display scrolls and no drawn text is under 13 px. The mockup gets no tests (spec, Testing Decisions).

**Mockup revised after the first review (2026-12-10)**, same file, for the second look. It is now variant A only: the B and C variants and the switcher are gone. Additions:
- **◀ Back** and **Step ▶** in the time Controls.
- A **Gap voltage** tab, shown first, sharing the middle cell with φ vs gap.
- **Teal and purple gap colours**: teal for odd gaps and purple for even, on the drift-tube diagram and on the φ dots.
- A **m/µs | β** switch on the tube table.
- A **Show** switch for the table. Hiding it also hides the length readout and the length in the Build note.
- In the stand-in Tasks column (header checkbox or `?tasks=1`), Task 1 hides and locks the table (🔒) until its stand-in Submit is pressed.

Checked in the browser at 1366×768, with and without the Tasks column: default, stepped forward and back, detuned +3 % and +10 % (wrong-polarity arrivals ringed red in the unshaded half), an electron (the shading flips below the axis), and hiding / locking / submitting the table. No Display or the Controls column scrolls, no drawn text is under 13 px, and there are no console errors. A crash when a detuned rerun stopped before the gap being flashed is fixed.

**Added after the second round of feedback (2026-12-10): an "Inject particles" toggle** at the top of the Time Controls, on by default.
- **Off:** there is no particle, and only the RF runs. The tubes flip polarity, black arrows show the E field in each gap (from the + tube to the − tube) growing and reversing, and the Gap voltage cursor sweeps.
  - Play loops for ever, and the speed reads in RF cycles/s.
  - Step, Back and Run to end are disabled, and Reset goes back to phase 0.
  - The readout strip shows f, the period and the gap V in place of K.
- **On:** returns to injection, with one particle per run as before.

Checked at 1366×768: the Controls column fits without scrolling, the loop wraps, turning injection back on resets and Step works, and there are no console errors.

**Layout change (2026-12-10):** the tube table now sits in a tab behind **K vs gap** (left cell, K vs gap shown first), so the bottom row has two cells: K vs gap | Tube table on the left, and Gap voltage | φ vs gap on the right. The m/µs | β switch and the Show switch appear in the tab bar when the table tab is open. While a Task locks the table, its tab shows 🔒. At 1366×768 the table has room for all 12 rows on one page, and no Display scrolls.
