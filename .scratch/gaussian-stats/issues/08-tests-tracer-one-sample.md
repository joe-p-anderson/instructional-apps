# 08: Tests Mode tracer: the one-sample test

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** A Tests Mode tab. The student times 10 swings of a 1.000 m pendulum n times and gets g ± σ_g. They see how many σ it lies from the accepted 9.80 m/s², read the two-tailed p as shaded tails, and apply a Cut. New experiment repeats it with fresh timings.

**Blocked by:** 03

**Status:** resolved

- [x] The engine has the pendulum model: the error of each timed period is the timing error plus stopwatch resolution, divided by 10; g = 4π²L/T̄²; σ_g = 2g·σ_T̄/T̄, with the known timing σ.
- [x] n runs from 2 to 20, starting at 5. New experiment advances the seed, so every experiment can be reproduced.
- [x] The timings are drawn as dots, with their mean and its error bar.
- [x] g is drawn on a number line with a ±1σ error bar, the accepted value, and a ruler marked in units of σ_g between them. σ_g is shown with the formula that gives it.
- [x] The main readout states the disagreement in σ, with the two-tailed p beside it. The standard Gaussian shows z, both shaded tails and the Cut.
- [x] The Cut Control offers 2σ, 3σ and 5σ, each with its α, and gives the decision: reject H₀, or don't reject H₀. All tests are two-tailed.
- [x] State publishes test type, Cut, α, n_A, g_A, σ_A, z, p, the decision and the seed.
- [x] **Cut** is added to GLOSSARY.md.
- [x] Node tests: p = 0.05 at z = 1.96; α is 0.0455, 0.0027 and 5.7 × 10⁻⁷ for the three Cuts; g and σ_g follow their formulas; the same seed gives the same experiment.
- [x] Playwright tests: the Mode tab loads, New experiment changes g, and changing the Cut changes the decision line.

## Comments

Built on branch `gs-08-tests-tracer`. The statistics are in `tools/gaussian-stats/hypothesis-tests.js` (beside `engine.js`); the Mode is `modes/tests.js`. The decision is published as `reject` (1 or 0) so State expressions can key it. Notes for 09–11: `gaussian-stats-notes/08-tests.md`.
