# 15: The Condenser Activity

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Condenser Activity before the flame lab and, in about 10 minutes, fills the collimator with a tube, fails to with a flame, does it with a condenser, and works out how wide a lens must be. They download a Report. The Tasks follow the spec's approved draft. **The Activity can be assigned once this ticket is done and the real dimensions are in.**

**Blocked by:** 14 (Find the narrowest lens)

**Status:** resolved

- [x] The Activity is its own JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 4120. It opens in the Activity editor.
- [x] Its one Part has the spec's five Tasks with their Questions. Each Task fixes its step.
- [x] The Lens width Task needs the narrowest lens at one distance and then at another. If one Condition can't check both, the Task is split in two.
- [x] The question about a lens 25 mm wide at 300 mm is free text. The page doesn't answer it before then.
- [x] The last Question offers "makes the flame brighter" as a wrong choice.
- [x] Check is hidden, because the Tasks do the checking.
- [x] Runner tests: finished States pass every Task; a lens too narrow for its distance fails; a blurred image that fills the collimator lens fails; each wrong choice fails with useful feedback.
- [x] Runner tests: no feedback prints a position or a diameter that would pass.
- [x] The e2e test loads the page and submits the first Task.
- [x] ~~Needed before the Activity is assigned: the instructor's measurements replace the assumed dimensions, and the spec's tables, the engine tests and the given lens in step 3 are worked out again.~~ Dropped by the instructor, 2026-12-30: the process matters, not exact lengths. The sizes stay as examples, and the page says so in one line.

## Comments

**2026-12-26, built.** `tools/spectrometer/activities/condenser.json` and its page: one Part, six Tasks, 9 points.

- **Lens width is two Tasks,** at 160 mm (23 or 24 mm passes) and 240 mm (34 mm), each ± 2 mm. One State holds one lens position. Neither is the 300 mm of the last Question, and at neither is 25 mm the answer.
- **Each Task fixes its step** by naming it in the prompt, checking it in the Condition and locking every other step's part. The step buttons themselves are open in Tasks 2 to 4, since a Task can't set a Control.
- **The last Task locks the lens,** so students answer from their rule and not by trying 25 mm at 300 mm.
- **A wrong choice gets "Not quite" and the Task's Hint at once.** The framework has no feedback for each choice, so the Hint carries it.
- **Changed in the Mode:** while a Task hides Check, the two lines kept for its answer go too. Without that, the Condenser step's words ran past the Display at 1366 × 768 and 1280 × 800.
- **The page's own note says a lens makes the flame look bigger, not brighter** in steps 3 and 4 (approved with the mockup), so a careful reader has seen the last Question's answer.
- **If the sizes are ever changed,** check the two distances, the numbers in the prompts (50, 25, 180 mm) and the 25 mm at 300 mm Question again.
