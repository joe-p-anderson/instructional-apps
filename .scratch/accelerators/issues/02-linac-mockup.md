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

**Status:** ready-for-human

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Linac Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [ ] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [ ] After approval, the prototype moves to the throwaway branch `prototype/accelerators-linac` and is deleted from `accelerators`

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
