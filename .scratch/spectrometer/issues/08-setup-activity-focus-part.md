# 08: The setup Activity: Focus Part

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Spectrometer setup Activity, focuses the eyepiece, the telescope (first with the rays, then without) and the collimator in about 12 minutes, and downloads a Report. The Tasks follow the spec's draft; the instructor edits the wording later in the Activity editor.

**Blocked by:** 07 (Focus the collimator with the telescope)

**Status:** ready-for-agent

- [ ] The Activity is a JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 4120. It opens in the Activity editor.
- [ ] The Focus Part has the spec's four Tasks with their Questions.
- [ ] The rays are shown in the first telescope Task and hidden in the second.
- [ ] The second telescope Task needs a second start and the telescope in focus.
- [ ] The collimator Task checks the telescope as well as the collimator.
- [ ] Check is hidden throughout, because the Tasks do the checking.
- [ ] The Setup names no seed, so each Run gets its own starts.
- [ ] Runner tests: finished States pass every Task for several seeds; a telescope that is sharp but shows parallax fails with feedback in words; the second telescope Task fails without a second start; each wrong choice fails.
- [ ] Runner tests: no feedback prints a ring position, and saving and restoring a Run keeps its seed.
- [ ] The e2e test loads the page and submits the first Task.
- [ ] Not blocking the build, but needed before the Activity is assigned: the instructor checks at the bench which way the image slides when the eye moves. The result is noted under Comments. If it disagrees with the engine, stop and say so before changing the spec.
