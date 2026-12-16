# 12: Activity Parts 1 and 2: Convolution and the CLT

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** A student opens "Gaussian Statistics: Why σ, Why Gaussian" (PHY 4120), passes the Name gate and works through the first two of three Parts. The whole Activity is for one 50-minute class, so these two take about 30 minutes together.

- **Part 1, Convolution:** count the ways to make each sum on the Dice grid, so that P(7) = 6/36. Then drag z in Flip and slide and read h(z) as an area. Then set two Error sources, measure the σ of the sum, and judge σ_X + σ_Y against √(σ_X² + σ_Y²). The σ triangle appears after that answer. A closing free-text Question asks why σ.
- **Part 2, the CLT:** dice at n = 1, 2, 3 and up; the skewed reaction delay at growing n; the width of the mean at two values of n, to find σ/√n. Then the z choice appears for a short closing Task: dice and the reaction delay at large n land on the same N(0, 1). A closing free-text Question asks why Gaussian.

**Blocked by:** 05, 07

**Status:** resolved

- [x] The Activity is pure data that names the `gaussian-stats` Tool, with course "PHY 4120", and opens in the Activity editor. It has an Activity page and is listed under PHY 4120 in the root index and the README.
- [x] Each Task's Setup fixes the Picture, shapes, σ's, parent and n it needs, and locks the Picture where the Task is about one view.
- [x] The σ triangle, the √n rule and the z choice are hidden until the Task after the one they would give away.
- [x] Numeric Questions are keyed by State expressions, so each student is judged on their own seeded draws, with tolerances that fit the number of samples asked for.
- [x] Free-text answers are recorded in the Report and not graded. Hints never state the passing value, and Conditions and Hints that would give answers away are encoded.
- [x] The pendulum-timing story runs through the Task text, with no mention of the Joint plane or the t test.
- [x] Runner-core unit test with stubTool: the Parts use the intended Modes and Setups; correct answers pass and wrong ones fail; the keys agree with the engine; each hidden layer appears only after its Task.
- [x] Playwright tests: the Name gate blocks Part 1; a correct numeric Task Submits; the locked Picture can't be changed; the triangle appears after its Task; the Report downloads with the answers and snapshots of the histograms.

## Comments

- 2026-12-15 (gs-12-activity-parts-1-2): `tools/gaussian-stats/activities/why-sigma-why-gaussian.{json,html}`, `tests/unit/gaussian-stats/activity.test.js`, `tests/e2e/gaussian-stats-activity.spec.js`. The runner has Setups per Part, not per Task, so the Part Setup fixes the Picture, shapes, σ's, parent and n, and a Task that moves to a new view opens the Control with a Condition on the new value, and the next Task locks it there (the Picture: Dice grid → Flip and slide; the parent: die → reaction delay). Part 3 is left to ticket 13 (append to `parts`, update the Activity notes and the index/README descriptions).

- 2026-12-15 (gs-review-fixes): code review, so the keys follow the student's own draws (spec). sigmaMeasured, width4, width16 and sigmaZ are keyed on `sigmaSampled` with relTol 0.02 (reading the 3-figure readout), not on exact values. A State expression reads only the State at Submit, which holds the sampled σ of the n on show, so the width of the mean is now two Tasks: `mean-width-4` (Condition: Mean, n = 4, 10 000 drawn; width4) and `mean-width-16` (Mean, n = 16, 10 000 drawn; width16 and the "half" choice). Part 2 now has 6 Tasks (2.1 … 2.6). The notes no longer state any key.
