# 17: Aether wind toggle

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** A Moving medium toggle, Aether wind, off by default, with a note that Fizeau's loop cancels Earth's motion through the aether. Turned on, a lab-wide wind W (on its own exaggeration, along the light) changes each aether panel's drift: Stationary −W, Fresnel fv − (1 − f)W, Total drag unchanged at v; Lorentz/Einstein is unchanged. The arrow sums include the wind. The in-lab Moving medium Part ends with an ungraded follow-up: which Models have a wind through the lab, and what would an experiment that turns with Earth see?

**Blocked by:** 16

**Status:** ready-for-agent

- [ ] The engine's aether drift takes an optional wind. Node tests for each Model with the wind, including Total drag unchanged.
- [ ] The toggle is a Control (State `wind`, boolean) an Activity can show, and serialize()/restore() carry it.
- [ ] With the wind on, aether arrows appear in the Stationary panel, Fresnel's shift toward the wind, and the arrow sums and wavefront speeds follow.
- [ ] Still no numbers in the Mode.
- [ ] The in-lab Activity's Moving medium Part has the follow-up prompt (recorded only, ungraded); the runner test still passes.
- [ ] Run the existing suites.
