# 12: Fill the collimator without a lens

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Condenser Mode and looks through the open slit at the collimator lens. A discharge tube moved close to the slit fills it. A flame can't get close enough, and red gaps in the collimator's wedge show what is missing. The layout follows [ticket 03's Answer](03-mockup-condenser.md); its prototype is a reference, not code to ship.

**Blocked by:** 03 (Mockup: Condenser Mode, approved), 05 (Focus the eyepiece)

**Status:** ready-for-agent

- [ ] The Condenser Mode comes last in the Tool, with its Tube and Flame steps. Each states its goal and moves only its own source, by dragging or with a slider.
- [ ] The rail shows the source, the slit and the collimator lens from above, with rulers on both sides of the slit. The lens is labelled with its width.
- [ ] The view through the open slit is always visible and shows the lit part of the collimator lens. No percentages are shown.
- [ ] The collimator's wedge and the source's wedge each have a toggle under Look, and both start on. Gaps are red.
- [ ] The rays are a Revealable layer.
- [ ] Neither source can come closer than its limit.
- [ ] Check answers in words and names what is wrong, never a position.
- [ ] The flame flickers gently, and stays still when the system asks for reduced motion.
- [ ] Every size comes from the instrument dimensions module, and assumed ones are marked on the page.
- [ ] The page says that a half-filled collimator dims the lines and blurs close ones, and that this is not simulated.
- [ ] The engine back-traces from points across the slit, for width and height separately.
- [ ] Engine tests: the tube fills 100% of the width at 10 mm, about 54% at 20 mm and 21% at 50 mm; the flame at 150 mm fills about 25%; fill never exceeds 100%.
- [ ] State publishes `step`, `tube`, `flame` and `collimatorLens`, a choice in words. A share link and a reload restore the Setup.
- [ ] Every Control works from the keyboard, and the page is readable at 1280 × 800 and 390 × 812.
- [ ] **Collimator fill** is added to the glossary.
- [ ] The e2e test loads the Mode and opens both steps.
