# 03: A wave meets a step

Spec: [spec.md](../spec.md)

**What to build:** A student opens the new Tunnelling Tool from the site and sees an electron wave meet a potential step. They slide E down through V₀ and watch the sine past the step stretch, then become a decaying exponential. They can split the wave into incident and reflected parts, and read T and R. The layout follows [ticket 01's verdict](01-mockup-step-and-barrier.md).

**Blocked by:** 01 (Mockup: Step and barrier Mode)

**Status:** ready-for-agent

- [ ] The Tool loads in Standalone mode with the Step and barrier Mode, using the `side` Panel layout, and appears in the tool list, site index and README under PHY 2300.
- [ ] ψ is animated on the E line over a shaded V(x), at 2.5 s per cycle at 3 eV and in proportion to E. It can be paused, and starts paused when the system asks for reduced motion.
- [ ] E and V₀ have Controls, in eV, and E moves smoothly through V₀.
- [ ] The graph never rescales, resizes or jumps while the wave plays or a Control moves. Its axes are fixed, and text near it keeps its space: in the mockup, a value line that wrapped as E − V changed sign resized the graph and made it flicker.
- [ ] The total is drawn on the E line. The incident, reflected and transmitted waves are always shown in rows below it, each with its flux box.
- [ ] T and R are bars that add to 1, with both also as numbers. With the flux boxes and the words "no travelling wave", they are one Revealable layer.
- [ ] The page gives κ = √(2m(V₀ − E))/ħ with its value, beside E − V and the wavelengths, and has no explanation text.
- [ ] The page shows E − V with its sign, and never says "negative kinetic energy".
- [ ] Engine tests: ψ and its slope are continuous at the edge for E below, at and above V₀; T + R = 1 in every case; R = 1 for E below V₀.
- [ ] Engine tests: at E = 3 eV and V₀ = 5 eV, the wavelength is 0.708 nm and 1/κ is 0.138 nm.
- [ ] State publishes `shape`, `E`, `V0`, `T`, `R` and `kappa`. A share link and a reload restore the Setup.
- [ ] **Decay length** is added to the glossary.
- [ ] A thin e2e test loads the Mode and checks that hiding the T and R layer hides its bars, its numbers and the flux boxes. The Tool joins the display-fit list.
