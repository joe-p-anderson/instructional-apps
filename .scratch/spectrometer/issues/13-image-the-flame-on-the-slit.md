# 13: Put the flame's image on the slit

Spec: [spec.md](../spec.md)

**What to build:** A student slides a given condenser between the flame and the slit until a sharp, upside-down image of the flame covers the slit. They then look through the slit to see whether the collimator lens is filled. The layout follows [ticket 03's Answer](03-mockup-condenser.md).

**Blocked by:** 12 (Fill the collimator without a lens)

**Status:** ready-for-agent

- [ ] The Condenser step states its goal and moves only the lens, a 50 / 25 with the flame fixed at 225 mm. The rail is seen from the side.
- [ ] The slit's jaws show the flame's image, upside down, sharpening and blurring as the lens moves.
- [ ] Both wedges work with the condenser, and the second is now labelled the condenser's.
- [ ] With the rays shown, both foci are marked F. Three rays from the flame's tip use them and meet at the image, and rays from its middle show the cone that fills the collimator lens.
- [ ] Check treats the sharp image as the method and the filled collimator lens as the test. It says so when a blurred image fills the lens, and when a sharp image is too short.
- [ ] Nothing on the page suggests that a lens makes the flame brighter. The view through the slit must not read that way as it fills.
- [ ] Sharp means each point of the flame spreads over no more than 1.5 mm on the jaws. Covering the slit means an image at least 6 mm tall. Filled means at least 90% of the width, the height and the Slit cover, where Slit cover is the average fill in height over the slit's 6 mm, divided by its value at the best-lit point.
- [ ] Engine tests: at 75 mm from the slit the image is sharp but 5 mm tall, too short; the setup passes from 147 to 152 mm.
- [ ] State publishes `lens` and `image`, a choice in words. A share link and a reload restore them.
- [ ] **Slit cover** is added to the glossary.
- [ ] The e2e test opens the step.
