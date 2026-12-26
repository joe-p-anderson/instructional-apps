# 18: Code review fixes

Spec: [spec.md](../spec.md)

**What to build:** Fixes for the findings of the 2026-12-26 code review of the `spectrometer` branch (`main...5909d6c`). Verify each before fixing it. Paths are under `tools/spectrometer/`. Branch and worktree `spectrometer-review-fixes` were created for this.

**Blocked by:** None

**Status:** ready-for-agent

Behaviour

- [x] **Main defect: the eyepiece view can contradict State, Check and Task feedback.** `seenImage` (`telescope.js:35`) adds the eyepiece's leftover error to the image's gap; `imageFocus` ignores it. Seed 5, eyepiece 0.45 mm out ("in focus"): ring at -0.40 mm shows "looks sharp" while Check says "blurred"; ring at +0.05 mm shows "looks blurred" while Check says it is set. Suggested rule: within its own sharp range the eyepiece adds nothing to the image's blur; outside it only the excess counts. Test over a grid of settings, for the Reflection, the slit image and squaring. Recheck `starts.js` and the comment at `modes/focus.js:30`.
- [x] Setup Activity Tasks 1.2 and 1.4 can pass with blurred Cross hairs. Give them Task 1.3's eyepiece Condition, without trapping a student.
- [x] The 6 mm field radius (`squaring.js:41`) and the screws' 20′ a turn (`squaring.js:39`) belong in `dimensions.js`, marked assumed there and on the page.

Standards

- [x] Unencoded Activity `notes` give answers away: `activities/condenser.json:7` (Question `why`) and `activities/spectrometer-setup.json:167` (Question `proof`). Check the other notes too.
- [x] Declare non-State Setup values in `setupOptions`: Condenser `collimatorWedge`, `sentWedge`, `rays`; Focus `tilts`, `arrived`, `arrivals`, `turned`.
- [x] `modes/condenser-draw.js:252`: module-level mutable `patch` should belong to the mounted instance.
- [x] Add an e2e check that `.sp-focus` and the Condenser's inner grid don't scroll at 1366 × 768 in any step or Part. Phones may scroll.
- [x] Read the text floor from `--fw-plot-font-size` (`draw.js:39`, `modes/squaring-draw.js:155`).
- [x] "Setup" is a glossary term: rename the engine's `{ source, distance, lens }` (`condenser.js:9`) and `setupNow()`.
- [x] Remove the unused `DIMENSIONS.objectiveWidth`. Keep `angleError` and the flippable hinge.
- [x] Share the two Modes' Check, goal and font/resize wiring and the reduced-motion query; use `play.js` for animation loops if it fits. No wider restructuring.

## Comments

All the findings were right. What differs from the suggestions, and what else turned up:

- **Main defect.** The eyepiece doesn't quite add nothing within its sharp range: its leftover error fades out as the image nears the 0.50 mm limit, so it can never take an image across. Adding nothing would have drawn a crisp Reflection on slightly blurred Cross hairs, though both lie in one place. The check runs over a grid of eyepiece, ring and slit settings (`telescope.test.js`), and in the page for all three steps.
- **Also contradictory:** with the eye moved, the view's description said that the image was to one side of the Cross hairs while State and Check said that it doesn't slide. Fixed.
- **Starts** still always look blurred, on both sides. About one seed in six now draws another start for the slit and other tilts. Saved work and share links keep their positions.
- **The scrolling check found one case:** the telescope step in the setup Activity, in focus with the eye moved, scrolled by 2 px at 1366 × 768. The close-up may now be 10 px shorter.
- **The setup Activity's Hints** for Tasks 1.2 and 1.4 now mention going back to step 1. Their step buttons and the eyepiece were already open.
- The engine's `{ source, distance, lens }` is now a "bench" (`condenserBench`, `lensWidthBench`, `benchNow()`).
