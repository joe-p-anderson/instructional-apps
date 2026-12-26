# 13: Put the flame's image on the slit

Spec: [spec.md](../spec.md)

**What to build:** A student slides a given condenser between the flame and the slit until a sharp, upside-down image of the flame covers the slit. They then look through the slit to see whether the collimator lens is filled. The layout follows [ticket 03's Answer](03-mockup-condenser.md).

**Blocked by:** 12 (Fill the collimator without a lens)

**Status:** ready-for-agent

- [x] The Condenser step states its goal and moves only the lens, a 50 / 25 with the flame fixed at 225 mm. The rail is seen from the side.
- [x] The slit's jaws show the flame's image, upside down, sharpening and blurring as the lens moves.
- [x] Both wedges work with the condenser, and the second is now labelled the condenser's.
- [x] With the rays shown, both foci are marked F. Three rays from the flame's tip use them and meet at the image, and rays from its middle show the cone that fills the collimator lens.
- [x] Check treats the sharp image as the method and the filled collimator lens as the test. It says so when a blurred image fills the lens, and when a sharp image is too short.
- [x] Nothing on the page suggests that a lens makes the flame brighter. The view through the slit must not read that way as it fills.
- [x] Sharp means each point of the flame spreads over no more than 1.5 mm on the jaws. Covering the slit means an image at least 6 mm tall. Filled means at least 90% of the width, the height and the Slit cover, where Slit cover is the average fill in height over the slit's 6 mm, divided by its value at the best-lit point.
- [x] Engine tests: at 75 mm from the slit the image is sharp but 5 mm tall, too short; the setup passes from 147 to 152 mm.
- [x] State publishes `lens` and `image`, a choice in words. A share link and a reload restore them.
- [x] **Slit cover** is added to the glossary.
- [x] The e2e test opens the step.

## Comments

**2026-12-26, built.** For later tickets:

- **For ticket 14:** a step with a `lens` in its setup gets the side view, the jaws and the lens rays by itself. `heightShown` in `STEPS` is the vertical scale: 17 mm here, 32 mm in the mockup's step 4, where the lens can be 50 mm wide. The lens's label shows its own width. Still to add: a rays value for each step (off at the start of step 4), hiding Check, and a flame that follows the lens (`parts.source` moves by itself; only parts in `moves` get a grip).
- **State:** `lens` is the lens to slit distance in this step only. `image` is "no image" in the steps without a lens, a fourth choice that the spec doesn't list. `flame` stays the Flame step's own distance; here the flame is fixed at `CONDENSER_FLAME`.
- **The wedge sentence starts "With a sharp image covering the slit"** in this step, unlike the mockup. Out of focus, the purple wedge can be the wider one while the collimator lens is partly dark (below 90 mm and from 171 mm).
- **Slit cover never decides "filled" by itself.** As defined, it is always at least the fill in height, so only the width or the height can fail. It is computed and included as specified.
- **The key "dim: light from only part of the slit"** now also shows under the picture when there is no room beside it. The view goes from dim to full as the image covers the slit, which could otherwise be read as the flame getting brighter.
- **The jaws show size and sharpness only.** A fully lit part is drawn the same in every setup, though a real image is dimmer the more it is enlarged.
