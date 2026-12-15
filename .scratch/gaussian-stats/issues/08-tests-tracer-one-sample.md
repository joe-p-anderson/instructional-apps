# 08: Tests Mode tracer: the one-sample test

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** A Tests Mode tab. The student times 10 swings of a 1.000 m pendulum n times and gets g ± σ_g. They see how many σ it lies from the accepted 9.80 m/s², read the two-tailed p as shaded tails, and apply a Cut. New experiment repeats it with fresh timings.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The engine has the pendulum model: the error of each timed period is the timing error plus stopwatch resolution, divided by 10; g = 4π²L/T̄²; σ_g = 2g·σ_T̄/T̄, with the known timing σ.
- [ ] n runs from 2 to 20, starting at 5. New experiment advances the seed, so every experiment can be reproduced.
- [ ] The timings are drawn as dots, with their mean and its error bar.
- [ ] g is drawn on a number line with a ±1σ error bar, the accepted value, and a ruler marked in units of σ_g between them. σ_g is shown with the formula that gives it.
- [ ] The main readout states the disagreement in σ, with the two-tailed p beside it. The standard Gaussian shows z, both shaded tails and the Cut.
- [ ] The Cut Control offers 2σ, 3σ and 5σ, each with its α, and gives the decision: reject H₀, or don't reject H₀. All tests are two-tailed.
- [ ] State publishes test type, Cut, α, n_A, g_A, σ_A, z, p, the decision and the seed.
- [ ] **Cut** is added to GLOSSARY.md.
- [ ] Node tests: p = 0.05 at z = 1.96; α is 0.0455, 0.0027 and 5.7 × 10⁻⁷ for the three Cuts; g and σ_g follow their formulas; the same seed gives the same experiment.
- [ ] Playwright tests: the Mode tab loads, New experiment changes g, and changing the Cut changes the decision line.

## Comments
