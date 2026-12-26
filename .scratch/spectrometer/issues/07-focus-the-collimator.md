# 07: Focus the collimator with the telescope

Spec: [spec.md](../spec.md)

**What to build:** A student uses the telescope they have just set to focus the slit, A, moving only its draw tube. If the telescope was off, they can remove all the parallax and still not have a parallel beam, so they see why the order matters. The layout follows [ticket 01's Answer](01-mockup-focus-and-align.md).

**Blocked by:** 06 (Focus the telescope by auto-collimation)

**Status:** ready-for-agent

- [x] The collimator step states its goal and moves only A, by dragging at 130 px per mm or with a slider. The other parts are locked.
- [x] The close-up is split: the slit, and its image near the Cross hairs. The eyepiece view shows the slit image in place of the Reflection, labelled.
- [x] Blur, parallax, the eye and the rocking eye work as in the telescope step, judged through the telescope as it is currently set.
- [x] With the telescope off, the slit's parallax can be removed and the beam still isn't parallel. Check then says only that the beam isn't parallel.
- [x] A beam counts as parallel within 1.5 times the parallax limit, so a telescope and a collimator that each just pass also pass together.
- [x] With the rays shown, the page says how far away the beam seems to come from.
- [x] New start also draws a new misfocus for the collimator.
- [x] Engine tests: with the telescope off, removing the collimator's parallax leaves its beam not parallel; with both in focus, the beam is parallel.
- [x] State publishes `collimator` and `collimatorFocus`, a choice in words. A share link and a reload restore them.
- [x] The e2e test opens the collimator step.

## Comments

**2026-12-26, built.** `tools/spectrometer/`. For later tickets:

- **State names:** `step` = "collimator", `collimator` (mm) and `collimatorFocus` ("blurred", "sharp, but with parallax", "in focus"). The Control ids are `step` and `collimator`.
- **`collimatorFocus` is what the student sees** through the telescope as it is set. It can be "in focus" with the telescope off, so ticket 08's collimator Task needs a Condition on `telescopeFocus` as well. The two together always mean a parallel beam. State has no value for the beam itself.
- **With the rays shown, the line under the pictures gives the beam away** ("the beam is parallel", or how far away it seems to come from). Hiding the rays hides it.
- **Check with the telescope off** says "The slit doesn't slide, but the beam isn't parallel", as in the mockup, and doesn't blame the telescope.
- **New start goes back to the eyepiece step** and moves all three parts.
- **Starts:** the slit begins 0.9 to 2.3 mm off (the mockup had 1.2 to 2.3), on either side. The size is drawn again until the slit looks blurred, both at the start and once the eyepiece or the telescope is set, because their errors could cancel the slit's. Saved seeds keep their eyepiece and telescope starts.
- **The slit's 8 mm travel** comes from the mockup and is marked assumed.
- **Half the close-up is too small for the letters H, G and F,** so this step leaves them out on most screens, as in the mockup. The legend follows.
