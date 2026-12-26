# 12: Fill the collimator without a lens

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Condenser Mode and looks through the open slit at the collimator lens. A discharge tube moved close to the slit fills it. A flame can't get close enough, and red gaps in the collimator's wedge show what is missing. The layout follows [ticket 03's Answer](03-mockup-condenser.md); its prototype is a reference, not code to ship.

**Blocked by:** 03 (Mockup: Condenser Mode, approved), 05 (Focus the eyepiece)

**Status:** ready-for-agent

- [x] The Condenser Mode comes last in the Tool, with its Tube and Flame steps. Each states its goal and moves only its own source, by dragging or with a slider.
- [x] The rail shows the source, the slit and the collimator lens from above, with rulers on both sides of the slit. The lens is labelled with its width.
- [x] The view through the open slit is always visible and shows the lit part of the collimator lens. No percentages are shown.
- [x] The collimator's wedge and the source's wedge each have a toggle under Look, and both start on. Gaps are red.
- [x] The rays are a Revealable layer.
- [x] Neither source can come closer than its limit.
- [x] Check answers in words and names what is wrong, never a position.
- [x] The flame flickers gently, and stays still when the system asks for reduced motion.
- [x] Every size comes from the instrument dimensions module, and assumed ones are marked on the page.
- [x] The page says that a half-filled collimator dims the lines and blurs close ones, and that this is not simulated.
- [x] The engine back-traces from points across the slit, for width and height separately.
- [x] Engine tests: the tube fills 100% of the width at 10 mm, about 54% at 20 mm and 21% at 50 mm; the flame at 150 mm fills about 25%; fill never exceeds 100%.
- [x] State publishes `step`, `tube`, `flame` and `collimatorLens`, a choice in words. A share link and a reload restore the Setup.
- [x] Every Control works from the keyboard, and the page is readable at 1280 × 800 and 390 × 812.
- [x] **Collimator fill** is added to the glossary.
- [x] The e2e test loads the Mode and opens both steps.

## Comments

**2026-12-26, built.** `tools/spectrometer/condenser.js` (engine), `modes/condenser.js` and `modes/condenser-draw.js`. For later tickets:

- **To add a step,** add an entry to `STEPS` in `modes/condenser.js`; its number and button follow. A new part needs its slider in `ctl` and its place in `PARTS`.
- **A step's lock is separate from a Control's own lock and hide.** Each slider and grip has a holder that the step hides, so Standalone mode's unlock-all and a Task's locks can't open another step's part. The step buttons are a Control too (`step`), so a Task can lock a student to one step.
- **The back-trace already takes an optional lens** (`{ f, width, distance }` in the setup), and so do `litSpan`, `collimatorFill` and `litPicture`. The rail doesn't draw one yet: in `drawRail`, `first` is where the condenser goes, and the view is only from above.
- **Filled** means width and height at least 90%. Ticket 13 adds Slit cover.
- **The rays are one toggle for every step.** Ticket 14 needs them off at the start of its step, so it must keep a value for each step, as the mockup did.
- **The tube's slider stops at 75 mm** (`TUBE_RAIL`), as in the mockup, because the Tube step shows only that much of the rail, enlarged.
