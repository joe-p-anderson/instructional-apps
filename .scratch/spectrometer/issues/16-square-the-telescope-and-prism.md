# 16: Square the telescope and prism

Spec: [spec.md](../spec.md)

**What to build:** A student lines up the Reflection from one prism face, turns the table, and finds the next face off. Correcting half the gap at the telescope and half at the table, they square the instrument in two or three trips around the prism, and see why correcting in one place never works. The layout follows [ticket 04's verdict](04-mockup-squaring.md), which overrides anything below that it changes.

**Blocked by:** 04 (Mockup: Squaring), 07 (Focus the collimator with the telescope)

**Status:** resolved

- [x] Squaring joins the Focus and align Mode, between the telescope and collimator steps unless ticket 04's verdict places it elsewhere. Links and saved work from before still open the right step.
- [x] Its Controls are telescope screw P, table screw O of the face in front, and the face (1, 2 or 3). Raising P lowers the Reflection, and raising O raises it. The page says that sideways aim and choosing the right screw are left for the bench.
- [x] The eyepiece view shows the Reflection above or below the Cross hairs. The exaggerated tilts say so, start hidden, and are a Revealable layer.
- [x] The view from above shows all three table screws, with the one in use highlighted, and the page says that turning one also tilts the other two faces.
- [x] Once squared, the Reflection lies on the Cross hairs instead of a little below them.
- [x] The page says that small tilts barely change a measured angle.
- [x] Starting tilts are drawn from the seed and are never already square. They are 10′ to 20′ each for the telescope and the table, and square is within 2′, as in ticket 04's verdict.
- [x] Square means that the telescope's own tilt and all three gaps are within tolerance, not only the current face.
- [x] Engine tests: the face tilts always add to zero; the spec's reference table is reproduced; correcting only at the table leaves the telescope's tilt unchanged; one matched face with a tilted telescope is not square.
- [x] State publishes `face`, `telescopeTilt`, the table tilts and `square`. A share link and a reload restore them.
- [x] Every Control works from the keyboard, and the page is readable at 1280 × 800 and 390 × 812.
- [x] **Squaring** is added to the glossary.
- [x] The e2e test turns to another face.

## Comments

**2026-12-26, built.** `tools/spectrometer/squaring.js` (engine), `modes/squaring.js` (Controls) and `modes/squaring-draw.js`. For ticket 17:

- **Setup:** `{ "step": "squaring", "focused": true }`, with no seed. `focused` is a Setup option: every start of that instance has the eyepiece and the telescope in focus.
- **The Focus Part leaves the step out** with the Setup option `squaringStep: false`, so its prompts can still say "3 Collimator". Without it the collimator is step 4. The saved value `collimator` is unchanged.
- **State:** `face` (1 to 3), `telescopeTilt` and `tableTilt1` to `tableTilt3` (arcminutes), `reflection` ("on the cross hairs", "above the cross hairs", "below the cross hairs", "out of view", for the face in front) and `square` (true or false). Conditions on `face`, `reflection` and `square` print no tilt. `reflection` was added for the first Task. It says nothing about a face that is no longer in front.
- **Control ids:** `face`, `telescopeScrew`, `tableScrew` and `tilts`, with `step`, `new-start` and `check`. Hiding `tilts` hides the exaggerated tilts and the light.
- **Starts:** the Reflection is more than 15′ off at face 1, and more than 12′ off at face 2 once face 1 is matched, whichever screw matched it. Within 2′ counts as on the Cross hairs.
- **New start in this step keeps the step and the focus** and draws new tilts. From the other steps it still goes back to the eyepiece.
- **`square` ignores the focus.** With the telescope blurred, the Reflection is drawn blurred, and Check asks for the focus first.
- **The telescope step still draws the Reflection a little low,** not at its real place, until the instrument is square. The page says so.

**2026-12-30, confirmed from the instructor's photos of the instrument:** the telescope's hinge is at the front, with P toward the eyepiece, so `TELESCOPE_HINGE` stays `'front'` and the page's note no longer calls it assumed. The collimator's mount looks the same. The table has three screws, up through the ends of a three-armed bracket with their knobs below it, and the side view is redrawn that way. The photos show no prism, so one screw under each face still rests on the manual (p. 11). The instructor cares more about the process than about exact lengths here, so the tilt for each turn stays a typical value, and the pages no longer list sizes as assumed.
