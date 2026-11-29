# 01: Aether Tool tracer: Interference Mode with a moving mirror

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A new Tool, `aether` ("Aether"), that opens in Standalone mode on its Interference Mode tab. The student sees a Michelson interferometer with one movable mirror. Moving the mirror by Δd sends fringes past the fiducial in a round eyepiece field, so the student can count N and check N = 2Δd/λ.

This ticket lays the end-to-end path every later ticket builds on: the pure aether engine, the Tool contract with Modes, the shared eyepiece Display, State, the Standalone page and the site listing.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A pure engine module, with no DOM, gives the fringe count for a mirror displacement (N = 2Δd/λ) and the fringe intensity pattern for a given fractional offset.
- [ ] The Tool follows the framework v1 Tool contract with panel layout `side` and an `interference` Mode. The `fizeau`, `mm` and `medium` Modes arrive in later tickets. It can be mounted several times on one page.
- [ ] The eyepiece is a reusable Display: a round telescope field of vertical fringes with a crosshair and a short fiducial scale. Fizeau and M–M reuse it later.
- [ ] A Control moves the mirror. The fringes move past the fiducial as it moves, and a readout shows Δd.
- [ ] State publishes the Mode, Δd, λ and the fringe offset, with units. The visual snapshot is a PNG of the Display.
- [ ] **Model** is added to GLOSSARY.md with the definition and _Avoid_ list from the spec.
- [ ] The Standalone page exists, and the Tool is listed under PHY 2300 in the root index and the README.
- [ ] The Display never scrolls, drawn text is at least 13 px, and the Tool is added to the display-fit spec's list.
- [ ] Node tests:
  - N = 2Δd/λ at several Δd and λ;
  - the intensity pattern is periodic in the offset with period 1 fringe, and has a bright fringe at offset 0.
- [ ] No new e2e file. The Standalone e2e file is written in 09. Run the existing suite.
