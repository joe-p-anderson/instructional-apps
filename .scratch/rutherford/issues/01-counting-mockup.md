# 01: Mockup: Counting Mode

Spec: .scratch/rutherford/spec.md (vocabulary from GLOSSARY.md plus **Measurement**; builds on framework v1, Spec 0001; respects ADR 0002).

**What to build:** A throwaway prototype page that the instructor opens to decide how the Counting Mode looks and behaves before it is built, in the style of the Muons mockup. It shows variants where a choice is open. The physics can be rough: an analytic Rutherford rate with placeholder numbers is fine. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] **Chamber drawing:** a top view with:
  - the beam pipe (labelled with the machine);
  - the target ladder showing the selected foil;
  - the rotating detector arm with the silicon detector and its collimator;
  - the Faraday cup behind the foil;
  - the 10° stop on the arm, with the note that small-angle scattering is its own field.

  The arm visibly moves with the angle Control.
- [x] **Controls column:** machine, beam (with charge state in the name), K (range depending on the machine and beam), foil slot (element plus µm), collimator (Wide/Medium/Narrow), arm angle (0.5° steps), preset charge, beam current, and **Take measurement**. Show at least two groupings.
- [x] **Instruments:**
  - the integrator's charge climbing to the preset;
  - the counter;
  - the beam clock;
  - the "rate high" light;
  - the one-line silicon-detector description.

  Show at least two placements: on the drawing, or in the Controls.
- [x] **Measurement animation:**
  - a flash per hit at the detector, thinned at high rates;
  - the playback length growing with simulated beam time, from about 2 s up to about 15 s ("just barely annoying");
  - variants of the length curve for the instructor to pick.
- [x] **Measurement log:** the table with the spec's columns, row delete, and Download CSV and Copy CSV buttons. It sits in the Controls column and scrolls there.
- [x] **Layout:** how it all fits the `side` Panel layout, including a narrow-screen check.
- [x] The prototype is committed on its own branch, not merged into the Tool. The instructor's verdict is recorded under `## Answer` in this file, and the spec's Counting Mode section is updated to match. The verdict names the branch and commit, and the chosen variant for each open point.

## Answer

Instructor's verdict, 2026-12-13. Prototype: branch `prototype/rutherford-counting-mockup`, commit `0e99904` (`tools/rutherford/prototype-counting-mockup.html`, not merged). The picks are its defaults, and the spec's Counting Mode section now matches.

| Open point | Choice |
|---|---|
| Chamber drawing | **C**: line drawing with the side-view ladder inset. The angle scale is labelled every 30° (not C's original 10°). |
| Stop note | Only when the arm is at the 10° stop. |
| Controls grouping | **A**: by apparatus (Accelerator, Target ladder, Detector, Beam charge), Take at the bottom. |
| Foil | One select, element plus µm. |
| During a Measurement | Controls locked. Take becomes **Stop (discard)**, which logs no row. |
| K steps | 0.05 MeV on the tandem, 1 MeV on the cyclotron. |
| Instruments | **C**: rack strip under the chamber. They keep the last Measurement's values until the next Take. |
| Instrument readouts | Fixed width while a Measurement plays. The integrator counts in the preset's unit with fixed digits, and the clock pads its hours to the final beam time. Found in review: the auto-ranging integrator text made the rack jitter. |
| Playback length | **C**: S-curve in log beam time, 2 s up to 1 min, 15 s from 3 h. |
| Flash thinning | 25 flashes per second of playback. |
| Measurement log | **C**: grouped under a header row per setup. With Layout D it shows all 13 columns. |
| Row order | Newest at the bottom, as in the CSV. |
| CSV beam names | `p+`, `alpha2+`, `12C6+`, `16O8+`. |
| Layout | **D**: the log is a Display tab behind Chamber, full width, opening with a plot of counts ÷ beam charge against θ (±√N, log/linear, one colour per setup, no model curve). The spec's "no plot" is amended to match. |
| Narrow screens | Out of this spec. Stacking the Tool grid on narrow frames is a framework change: `.scratch/framework-v1/issues/13-tool-grid-stacks-when-narrow.md`. Story 53 moved there. |
