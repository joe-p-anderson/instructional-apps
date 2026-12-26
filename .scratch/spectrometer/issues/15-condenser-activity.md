# 15: The Condenser Activity

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Condenser Activity before the flame lab and, in about 10 minutes, fills the collimator with a tube, fails to with a flame, does it with a condenser, and works out how wide a lens must be. They download a Report. The Tasks follow the spec's approved draft. **The Activity can be assigned once this ticket is done and the real dimensions are in.**

**Blocked by:** 14 (Find the narrowest lens)

**Status:** ready-for-agent

- [ ] The Activity is its own JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 4120. It opens in the Activity editor.
- [ ] Its one Part has the spec's five Tasks with their Questions. Each Task fixes its step.
- [ ] The Lens width Task needs the narrowest lens at one distance and then at another. If one Condition can't check both, the Task is split in two.
- [ ] The question about a lens 25 mm wide at 300 mm is free text. The page doesn't answer it before then.
- [ ] The last Question offers "makes the flame brighter" as a wrong choice.
- [ ] Check is hidden, because the Tasks do the checking.
- [ ] Runner tests: finished States pass every Task; a lens too narrow for its distance fails; a blurred image that fills the collimator lens fails; each wrong choice fails with useful feedback.
- [ ] Runner tests: no feedback prints a position or a diameter that would pass.
- [ ] The e2e test loads the page and submits the first Task.
- [ ] Not blocking the build, but needed before the Activity is assigned: the instructor's measurements replace the assumed dimensions, and the spec's tables, the engine tests and the given lens in step 3 are worked out again.
