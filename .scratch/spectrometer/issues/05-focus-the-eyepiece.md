# 05: Focus the eyepiece

Spec: [spec.md](../spec.md)

**What to build:** A student opens the new Spectrometer Tool from the site and sees the instrument from the side, with the manual's letters. They slide the eyepiece, L, in from nearly pulled out until the Cross hairs are sharp, and learn to stop where the eye is relaxed rather than straining. The layout follows [ticket 01's Answer](01-mockup-focus-and-align.md); its prototype is a reference, not code to ship.

**Blocked by:** 01 (Mockup: Focus and align Mode, approved)

**Status:** ready-for-agent

- [x] The Tool loads in Standalone mode with the Focus and align Mode, using the `side` Panel layout, and appears in the tool list, site index and README under PHY 4120.
- [x] One module holds every instrument dimension, each marked assumed or measured. Nothing else repeats them, and the page marks the assumed ones. It includes the two 100 mm distances ticket 01 found missing from the spec.
- [x] The cutaway runs across the top, with the close-up of the end being adjusted and the eyepiece view below it. It is an original drawing.
- [x] A short legend under the cutaway says what part each letter names. It lists only the letters drawn. (The instructor asked for a legend; this place for it was proposed with the tickets.)
- [x] The eyepiece step states its goal. L is dragged at 65 px per mm or moved with its slider, and using either highlights the other.
- [x] The eyepiece view shows the Cross hairs alone. Too far out they blur; from the relaxed setting inward they stay sharp.
- [x] The eye is drawn in the close-up, with the light reaching it converging, parallel or spreading, and is labelled relaxed or straining.
- [x] The rays are a Revealable layer with a toggle. Hiding them also hides the eye's label and leaves the instrument drawn.
- [x] Check answers in words, never with a position or direction, and clears when the part moves.
- [x] Engine tests: the light leaving the eyepiece is converging, parallel or spreading on the right side of the relaxed setting, and the Cross hairs look sharp over a range inward from it.
- [x] State publishes `step`, `eyepiece` and `eyepieceFocus`, which is a choice in words. A share link and a reload restore the Setup.
- [x] Every Control works from the keyboard, and the page is readable at 1280 × 800 and 390 × 812.
- [x] **Cross hairs** is added to the glossary.
- [x] A thin e2e test loads the Mode and checks that hiding the rays leaves the instrument drawn. The Tool joins the display-fit list.

## Comments

**2026-12-26, built.** `tools/spectrometer/`. For later tickets:

- **No step tabs yet.** With one step they would do nothing, so ticket 06 adds them (in `.sp-head`), along with the locked sliders for M and A. `STEPS` in `modes/focus.js` holds each step's words.
- **The start is fixed** (`EYEPIECE_START` in `eyepiece.js`: relaxed at 2.05 mm, starting at 5.05 mm). Ticket 06's seeded start replaces it.
- **The Cross hairs are drawn at a fixed place** in the cutaway and the close-up. Ticket 06 moves them with M and adds the focal-plane mark.
- **`dimensions.js` already holds the spec's sizes for the Condenser Mode** (tube, flame, rail, lens widths), so tickets 06 and 12 needn't both edit it. It also has the eyepiece's 6 mm travel, taken from the mockup and assumed.
- **The legend builds itself** from the letters the two drawings draw. A new letter needs only a name in `PARTS`. "Eye lens" (H) and "field lens" (F) are the usual names for a Ramsden eyepiece, not checked against the manual's wording.
- **The rays toggle is saved** and travels in a share link, but isn't in State.
