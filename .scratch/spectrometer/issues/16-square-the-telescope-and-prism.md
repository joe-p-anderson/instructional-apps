# 16: Square the telescope and prism

Spec: [spec.md](../spec.md)

**What to build:** A student lines up the Reflection from one prism face, turns the table, and finds the next face off. Correcting half the gap at the telescope and half at the table, they square the instrument in two or three trips around the prism, and see why correcting in one place never works. The layout follows [ticket 04's verdict](04-mockup-squaring.md), which overrides anything below that it changes.

**Blocked by:** 04 (Mockup: Squaring), 07 (Focus the collimator with the telescope)

**Status:** ready-for-agent

- [ ] Squaring joins the Focus and align Mode, between the telescope and collimator steps unless ticket 04's verdict places it elsewhere. Links and saved work from before still open the right step.
- [ ] Its Controls are the telescope tilt, the table screw of the face in front, and the face (1, 2 or 3). The page says that sideways aim and choosing the right screw are left for the bench.
- [ ] The eyepiece view shows the Reflection above or below the Cross hairs. The side view exaggerates the tilts, says so, and is a Revealable layer.
- [ ] Once squared, the Reflection lies on the Cross hairs instead of a little below them.
- [ ] The page says that small tilts barely change a measured angle.
- [ ] Starting tilts are drawn from the seed and are never already square. Their size, and the tolerance for square, follow ticket 04's verdict (the spec proposes 10′ to 30′, and 1′).
- [ ] Square means that the telescope's own tilt and all three gaps are within tolerance, not only the current face.
- [ ] Engine tests: the face tilts always add to zero; the spec's reference table is reproduced; correcting only at the table leaves the telescope's tilt unchanged; one matched face with a tilted telescope is not square.
- [ ] State publishes `face`, `telescopeTilt`, the table tilts and `square`. A share link and a reload restore them.
- [ ] Every Control works from the keyboard, and the page is readable at 1280 × 800 and 390 × 812.
- [ ] **Squaring** is added to the glossary.
- [ ] The e2e test turns to another face.
