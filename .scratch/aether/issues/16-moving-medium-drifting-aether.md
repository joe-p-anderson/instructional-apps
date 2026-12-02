# 16: Moving medium as a drifting aether

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** The Moving medium panels show what drag has to do with light's speed. The aether is a continuum drawn as scattered arrows that point along its drift and move with it, with length proportional to drift speed: none for Stationary, at v for Total drag, and at fv = (1 − 1/n²)v for Fresnel. The water's flow is shown as drifting arrows in a different colour. Under each aether panel, stacked arrows show "light relative to the aether" (c/n) + "the aether's drift" = "light in the lab", matching the Lorentz/Einstein panel's layout. The in-lab Moving medium prompts ask how fast the aether drifts compared with the water.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The engine gives each Model's aether drift for n and v (no wind yet). Node tests: Stationary 0, Total drag v, Fresnel (1 − 1/n²)v, none for Lorentz/Einstein, and Fresnel equal to Stationary at n = 1.
- [ ] No dots remain. The aether arrows and the water arrows are distinct colours, both drift at their drawn speeds, and a short key in each panel names them, placed where it is read before the picture.
- [ ] The aether arrows' length follows the drift; as n → 1, Fresnel's shrink to nothing.
- [ ] Each aether panel's arrow sum ends where the lab-speed arrow ended before.
- [ ] Still no numbers, f or formula anywhere in the Mode.
- [ ] The in-lab Moving medium prompts are reworded; the Activity runner test still passes.
- [ ] Run the existing suites; no e2e for the panels.
