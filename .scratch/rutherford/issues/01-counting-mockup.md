# 01: Mockup: Counting Mode

Spec: .scratch/rutherford/spec.md (vocabulary from GLOSSARY.md plus **Measurement**; builds on framework v1, Spec 0001; respects ADR 0002).

**What to build:** A throwaway prototype page that the instructor opens to decide how the Counting Mode looks and behaves before it is built, in the style of the Muons mockup. It shows variants where a choice is open. The physics can be rough: an analytic Rutherford rate with placeholder numbers is fine. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] **Chamber drawing:** a top view with:
  - the beam pipe (labelled with the machine);
  - the target ladder showing the selected foil;
  - the rotating detector arm with the silicon detector and its collimator;
  - the Faraday cup behind the foil;
  - the 10° stop on the arm, with the note that small-angle scattering is its own field.

  The arm visibly moves with the angle Control.
- [ ] **Controls column:** machine, beam (with charge state in the name), K (range depending on the machine and beam), foil slot (element plus µm), collimator (Wide/Medium/Narrow), arm angle (0.5° steps), preset charge, beam current, and **Take measurement**. Show at least two groupings.
- [ ] **Instruments:**
  - the integrator's charge climbing to the preset;
  - the counter;
  - the beam clock;
  - the "rate high" light;
  - the one-line silicon-detector description.

  Show at least two placements: on the drawing, or in the Controls.
- [ ] **Measurement animation:**
  - a flash per hit at the detector, thinned at high rates;
  - the playback length growing with simulated beam time, from about 2 s up to about 15 s ("just barely annoying");
  - variants of the length curve for the instructor to pick.
- [ ] **Measurement log:** the table with the spec's columns, row delete, and Download CSV and Copy CSV buttons. It sits in the Controls column and scrolls there.
- [ ] **Layout:** how it all fits the `side` Panel layout, including a narrow-screen check.
- [ ] The prototype is committed on its own branch, not merged into the Tool. The instructor's verdict is recorded under `## Answer` in this file, and the spec's Counting Mode section is updated to match. The verdict names the branch and commit, and the chosen variant for each open point.
