# 06: Focus the telescope by auto-collimation

Spec: [spec.md](../spec.md)

**What to build:** A student turns the ring, M, until the Reflection from a prism face is sharp, then finds that sharp isn't enough: when they move their eye, the Reflection still slides against the Cross hairs. They remove that parallax, then practise from as many new starts as they like. The layout follows [ticket 01's Answer](01-mockup-focus-and-align.md).

**Blocked by:** 05 (Focus the eyepiece)

**Status:** ready-for-agent

- [x] The telescope step states its goal and moves only M, by dragging at 80 px per mm or with a slider. The other parts are locked. All steps are open from the start.
- [x] The eyepiece view shows the Reflection as a paler, labelled version of the Cross hairs, a little below them when aligned. Each blurs with its own misfocus.
- [x] The card blocks the light to the prism face: the Reflection vanishes and the Cross hairs stay.
- [x] The eye moves by dragging or with a slider. The rocking eye is an option, off at first (1.6 mm each way every 2.6 s), and taking hold of the eye stops it. It doesn't start by itself when the system asks for reduced motion.
- [x] The image moves with the eye when it is farther away than the Cross hairs, against it when nearer, and not at all in focus. The page doesn't quote the manual's rule.
- [x] Parallax is drawn × 40, and the page says that it is exaggerated.
- [x] The image looks sharp within ±0.50 mm of the Cross hairs and shows no parallax within ±0.12 mm.
- [x] The rays layer adds the light, the image position, the focal-plane mark and the lines of sight.
- [x] New start draws a new misfocus that is always blurred, with starts spread evenly on both sides of focus. In the mockup, small starting errors always had the telescope too far out.
- [x] The Mode picks a random seed when its Setup has none. A reload and a share link keep the start.
- [x] Engine tests: the gap is 2δ within 1% and zero in focus; the image moves the right way on each side; some settings look sharp but show parallax; the same seed and start give the same misfocus.
- [x] State publishes `telescope`, `eye`, `card`, `start`, `seed` and `telescopeFocus`, a choice in words such as "sharp, but with parallax".
- [x] **Reflection** and **Auto-collimation** are added to the glossary.
- [x] The e2e test presses New start, reloads, and finds the same start.

## Comments

**2026-12-26, built.** `tools/spectrometer/`. For later tickets:

- **A step** is an entry in `STEPS` (`modes/focus.js`), a `partSlider` for its part, and a grip. The step buttons, the "step moves only its part" lock, the goal, the notes and Check follow from those. The image is the Reflection in every step but the first, so ticket 07 has to choose the slit's image in `scene()`.
- **Step locks** are in `part-slider.js`: a part out of its step stays locked whatever Standalone mode or a Task unlocks, and a Task's own lock still holds in the part's step.
- **An Activity can lock or set the step** through the Control `step`. Hiding or locking `new-start` keeps students on one start. New start goes back to the eyepiece step, as in the mockup.
- **Starts** are in `starts.js`. Draw a new part's numbers after the others, so that saved seeds keep their starts. The telescope starts 1.9 to 3.5 mm off, on either side at random. Below 1.9 mm an eyepiece still pulled out could make a Reflection that is too near look sharp.
- **`eye` in State doesn't follow the rocking eye.** It is where the student last left the eye. The rocking eye is saved, but doesn't start from a save under reduced motion.
- **Lines of sight are left out far from focus,** where the Reflection's would miss the drawn eyepiece. The mockup drew it outside the instrument.
- **The view still slides slightly inside the ±0.12 mm that counts as no parallax,** about 5 px on a laptop with the eye at its farthest, as in the mockup.
- **The focusing ring's 8 mm travel** comes from the mockup and is marked assumed.
