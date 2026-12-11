# 07: UI mockup of the Synchrotron Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Synchrotron Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** how much to exaggerate the beam pipe width and the orbit offset in the ring view; how the B(t), f(t) and K(t) ramp plots show the needed value beside the ramped one; how the loss vs gain per turn plot shows the B_max line; and how a 10⁷-turn run is sampled for the animation.

**Decisions needed from the instructor:**

- **Variant:** A (auto exaggeration, 2×2 plots, log speed up to 10⁶ turns/s), B (true scale plus a pipe strip, tabbed plots, real turns only up to 100 turns/s) or C (exaggeration menu, combined normalised ramps, turn scrubber).
- **Pipe half-width:** fixed at ±30 mm in the mockup, because the spec has no Control for it. Keep it fixed, or add a Control?
- **Loss vs gain plot:** a dashed B_max line (A), faint curves for the other particles (B), or the region past B_max shaded (C)?

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Synchrotron Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [x] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [x] After approval, the prototype moves to the throwaway branch `prototype/accelerators-synchrotron` and is deleted from `accelerators`

## Answer

**Approved (2026-12-11)** in a grilling after the review, with the decisions below. They are written back into the spec (Synchrotron Mode, Tool and Modes, the engine tests) and into tickets 08 and 09. The mockup was not revised again: the build follows the spec where it differs from variant B.

- **Variant B** is the base: the ring on the left with the pipe strip under it, and one plot area on the right with tabs **Ramps** (B, f, K stacked) | **Loss vs gain**. A and C are dropped.
- **Ring exaggeration, borrowed from A:** the ring is not at true scale. One automatic radial factor, labelled on the ring (e.g. "radial ×30"), widens both the pipe band and the beam offset, so the band's edge is the wall. The pipe strip under the ring stays at true scale (−30 … +30 mm, the beam dot and its recent trail) and shows the beam position x. No scale menu.
- **Pipe half-width:** fixed at ±30 mm, with no Control. "Hit wall" is measured against it.
- **Ramp plots** as in B: B(t) and f(t) show the needed value as a pale band with a "% vs needed" callout at the play head; K(t) shows K_inj + n·qV as a dotted "no losses" line with no callout.
- **Loss vs gain:** log-log, with B_max as a dashed vertical line and the radiation-ceiling dot labelled. The faint loss curves of the other particles stay, always shown.
- **Revealable layers** (a Control id so a Task's hide and show lists act on them, but no switch in the Controls column; all shown by default): the B_max line, the needed-B band and its callout, the needed-f band and its callout, the "no losses" line, and the ceiling dot. The faint other-particle curves are not revealable.
- **No turn scrubber.** The time Controls are Play / Pause / Reset, Run to end and "Plays in".
- **Playback, ρ as bending radius, beam position x, and the ring drawing** were settled earlier in the review (see the comment below) and are already in the spec.

## Comments

**Mockup built (awaiting review).** File `tools/accelerators/synchrotron.prototype.html` on branch `prototype/accelerators-synchrotron`. It uses only the v1 theme CSS, is marked PROTOTYPE in the header and is not linked from any listing. Open it with `node scripts/static-server.js 4173`, then <http://localhost:4173/tools/accelerators/synchrotron.prototype.html?variant=A> (or `B`, `C`). Switch variants with the dark switcher in the header or with ← →.

All variants share the `side` layout: particle picker, Relativity (off), ρ, K_inj, cavity V, B_max, Ramp B, Ramp f_RF, then Play / Pause, Reset, Run to end and a speed slider. A readout line above the Displays shows turn, K (eV and K/mc²), v/c (red past c), γ (relativity on), B and f_RF beside the needed values, φ, gain and U per turn, the outcome, and the "v > c: Newtonian model invalid" badge. The stand-in physics is rough but has all four outcomes: B max reached (extracted), hit the outer wall (Ramp B off), lost phase (Ramp f_RF off), and the radiation ceiling (relativistic electron). Long runs take coarse steps of many turns and keep about 2 500 samples, so an LHC-like run (ρ ≈ 2.8 km, 450 GeV → 7 TeV, 0.5 MV) finishes 1.3 × 10⁷ turns in about 0.3 s. The pipe half-width is fixed at ±30 mm. Colours: K blue, B red, f_RF orange, U green, in every Display.

What each variant tries, for the four open questions:

- **A: Ring + 2×2 plots, auto exaggeration.** The ring is on the left, with B(t), f(t), K(t) and the loss/gain plot in a 2×2 grid.
  - Ring: one automatic radial exaggeration (labelled, for example "radial ×30") for both the pipe and the offset, so the wall is the band's edge.
  - Ramps: the needed value is dashed and the gap is shaded.
  - Loss/gain: log-log, with B_max as a dashed vertical line and the ceiling dot labelled.
  - Sampling: a log speed slider from 1 to 10⁶ turns/s. Above 20 turns/s the dot is strobed with a smear, and a note gives the run's turns, samples and duration.
- **B: Ring + tabbed plots, true scale.** The ring is on the left; the right side holds one plot area with tabs: "Ramps" (B, f, K stacked) and "Loss vs gain".
  - Ring: drawn at true scale (pipe and offset invisible on a 10 m ring). Below it, a true-scale strip of the pipe (−30 … +30 mm) shows the beam and its recent trail.
  - Ramps: the needed value is a wide pale band, and the gap at the play head is called out in % ("−47% vs needed").
  - Loss/gain: as A, plus faint loss curves of the other particles (e⁻ vs p shows the ~10⁵ ratio).
  - Sampling: real turns only, up to 100 turns/s. The note says how long the run would take, and Run to end does long runs.
- **C: Ring + combined ramps, scrubber.** The ring is on the left; on the right, one combined ramp plot sits over the loss/gain plot.
  - Ring: a radial-scale menu in the Display (auto, ×1, ×10, ×100, ×1000).
  - Ramps: B, f and K on one plot, each divided by its needed value at the end, with the needed values dashed.
  - Loss/gain: the region past B_max is shaded.
  - Sampling: a log speed slider as in A, plus a log-scale turn scrubber under the ring to revisit any sampled turn.

Checked with Playwright at 1366×768 (a throwaway script, not committed). In every variant, at default, frozen-B, frozen-f, Newtonian-electron, relativistic-electron and playing states (and B's loss tab), no Display or cell scrolls, all Display text (DOM and canvas) is ≥ 13 px, there are no console errors, and ← → cycles the variants.

**Review in progress (2026-12-11).** The instructor leans to variant B. One change already made to B: on the K(t) plot, the reference K_inj + n·qV (every turn on crest, no radiation) is an upper bound, not a value the beam needs, so it is now a dotted line labelled "no losses" instead of the pale "needed" band, with no % gap callout. B(t) and f(t) keep their "needed" bands and their "% vs needed" callouts.

Ring view redrawn in every variant, at the instructor's request: 8 bending-magnet arcs joined by field-free straights, with the RF cavity in the right-hand straight and the beam going counterclockwise (no undulator, wiggler or beam lines). The magnets are filled red by B/B_max, and the cavity is filled orange by cavity V (log scale over the slider's 100 V – 10 MV range), with a dashed red outline on a decelerating phase. A key in the bottom-left corner gives B (and % of B_max) and V. The drawing is schematic: the stand-in physics still treats the ring as a circle of radius ρ.

Settled after the redraw (written into the spec):

- **ρ is the bending radius.** The stand-in physics now uses C = 2πρ + 8 × 0.7ρ for the revolution frequency (f = v/C) and keeps B = p/qρ. The slider reads "Bending radius ρ", and the ring's note gives ρ and C.
- **r − ρ is shown as "beam position x"**, measured from the pipe's centreline (centre of the ring and the pipe strip's title).
- **Playback, in every variant:** the play head moves through the run's real time so the run plays in a set time ("Plays in", 3–120 s, default 20 s). The dot laps at β laps per second, so its speed is proportional to v and tops out near c with relativity on (a Newtonian run past c laps faster, matching the v > c badge). One animated lap is a fixed number of real turns for the run, never fewer than one. The old turns-per-second sliders, A's strobe and B's real-turns-only rule are gone.

