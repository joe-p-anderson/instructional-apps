# 07: Focus the collimator with the telescope

Spec: [spec.md](../spec.md)

**What to build:** A student uses the telescope they have just set to focus the slit, A, moving only its draw tube. If the telescope was off, they can remove all the parallax and still not have a parallel beam, so they see why the order matters. The layout follows [ticket 01's Answer](01-mockup-focus-and-align.md).

**Blocked by:** 06 (Focus the telescope by auto-collimation)

**Status:** ready-for-agent

- [ ] The collimator step states its goal and moves only A, by dragging at 130 px per mm or with a slider. The other parts are locked.
- [ ] The close-up is split: the slit, and its image near the Cross hairs. The eyepiece view shows the slit image in place of the Reflection, labelled.
- [ ] Blur, parallax, the eye and the rocking eye work as in the telescope step, judged through the telescope as it is currently set.
- [ ] With the telescope off, the slit's parallax can be removed and the beam still isn't parallel. Check then says only that the beam isn't parallel.
- [ ] A beam counts as parallel within 1.5 times the parallax limit, so a telescope and a collimator that each just pass also pass together.
- [ ] With the rays shown, the page says how far away the beam seems to come from.
- [ ] New start also draws a new misfocus for the collimator.
- [ ] Engine tests: with the telescope off, removing the collimator's parallax leaves its beam not parallel; with both in focus, the beam is parallel.
- [ ] State publishes `collimator` and `collimatorFocus`, a choice in words. A share link and a reload restore them.
- [ ] The e2e test opens the collimator step.
