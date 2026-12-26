# 06: Focus the telescope by auto-collimation

Spec: [spec.md](../spec.md)

**What to build:** A student turns the ring, M, until the Reflection from a prism face is sharp, then finds that sharp isn't enough: when they move their eye, the Reflection still slides against the Cross hairs. They remove that parallax, then practise from as many new starts as they like. The layout follows [ticket 01's Answer](01-mockup-focus-and-align.md).

**Blocked by:** 05 (Focus the eyepiece)

**Status:** ready-for-agent

- [ ] The telescope step states its goal and moves only M, by dragging at 80 px per mm or with a slider. The other parts are locked. All steps are open from the start.
- [ ] The eyepiece view shows the Reflection as a paler, labelled version of the Cross hairs, a little below them when aligned. Each blurs with its own misfocus.
- [ ] The card blocks the light to the prism face: the Reflection vanishes and the Cross hairs stay.
- [ ] The eye moves by dragging or with a slider. The rocking eye is an option, off at first (1.6 mm each way every 2.6 s), and taking hold of the eye stops it. It doesn't start by itself when the system asks for reduced motion.
- [ ] The image moves with the eye when it is farther away than the Cross hairs, against it when nearer, and not at all in focus. The page doesn't quote the manual's rule.
- [ ] Parallax is drawn × 40, and the page says that it is exaggerated.
- [ ] The image looks sharp within ±0.50 mm of the Cross hairs and shows no parallax within ±0.12 mm.
- [ ] The rays layer adds the light, the image position, the focal-plane mark and the lines of sight.
- [ ] New start draws a new misfocus that is always blurred, with starts spread evenly on both sides of focus. In the mockup, small starting errors always had the telescope too far out.
- [ ] The Mode picks a random seed when its Setup has none. A reload and a share link keep the start.
- [ ] Engine tests: the gap is 2δ within 1% and zero in focus; the image moves the right way on each side; some settings look sharp but show parallax; the same seed and start give the same misfocus.
- [ ] State publishes `telescope`, `eye`, `card`, `start`, `seed` and `telescopeFocus`, a choice in words such as "sharp, but with parallax".
- [ ] **Reflection** and **Auto-collimation** are added to the glossary.
- [ ] The e2e test presses New start, reloads, and finds the same start.
