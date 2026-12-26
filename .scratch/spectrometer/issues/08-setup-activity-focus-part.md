# 08: The setup Activity: Focus Part

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Spectrometer setup Activity, focuses the eyepiece, the telescope (first with the rays, then without) and the collimator in about 12 minutes, and downloads a Report. The Tasks follow the spec's draft; the instructor edits the wording later in the Activity editor.

**Blocked by:** 07 (Focus the collimator with the telescope)

**Status:** ready-for-agent

- [x] The Activity is a JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 4120. It opens in the Activity editor.
- [x] The Focus Part has the spec's four Tasks with their Questions.
- [x] The rays are shown in the first telescope Task and hidden in the second.
- [x] The second telescope Task needs a second start and the telescope in focus.
- [x] The collimator Task checks the telescope as well as the collimator.
- [x] Check is hidden throughout, because the Tasks do the checking.
- [x] The Setup names no seed, so each Run gets its own starts.
- [x] Runner tests: finished States pass every Task for several seeds; a telescope that is sharp but shows parallax fails with feedback in words; the second telescope Task fails without a second start; each wrong choice fails.
- [x] Runner tests: no feedback prints a ring position, and saving and restoring a Run keeps its seed.
- [x] The e2e test loads the page and submits the first Task.
- [ ] Not blocking the build, but needed before the Activity is assigned: the instructor checks at the bench which way the image slides when the eye moves. The result is noted under Comments. If it disagrees with the engine, stop and say so before changing the spec.

## Comments

**2026-12-26, built.** `tools/spectrometer/activities/spectrometer-setup.json` and its page: one Part, four Tasks, 7 points.

- **Waiting on the bench check.** The Question "which is nearer to you?" and its Hint follow the engine's optics: a reflection that slides the same way as the eye is farther than the cross hairs, so the cross hairs are nearer. If the bench disagrees, that key is wrong. Nothing in the Activity quotes the manual's rule, and the README says not to assign it yet.
- **Steps:** locked only in the first Task, which opens in its step. Later prompts name the step to press.
- **New start** is open only in the third Task. Earlier, a second start would count there with nothing refocused. Later, it would undo the work.
- **The third Task also needs the eyepiece in focus,** which the spec doesn't ask for. New start moves it, and a telescope can't be judged against blurred cross hairs.
- **The ring stays free in the collimator Task.** A student who spoils the telescope is told so and can go back to step 2.
- **The rays stay hidden in the collimator Task** (the spec doesn't say), because their text states whether the beam is parallel.
- **A wrong choice gets "Not quite" and the Task's Hint at once,** as in ticket 15.
- **Changed in the Mode:** while a Task hides Check, the line kept for its answer goes too, and the "Look" heading goes when nothing is left under it.
- **For ticket 17:** the 12 minutes are given in the first Task's prompt, the Activity's `notes`, `README.md` and `index.html`.
