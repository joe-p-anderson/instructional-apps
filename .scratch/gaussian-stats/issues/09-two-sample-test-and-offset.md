# 09: The two-sample test and group B's offset

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The student compares their g with that of a second lab group, using z = (g_A − g_B)/√(σ_A² + σ_B²), the quadrature of the Convolution Mode again. Group B's pendulum can be longer than B thinks, so the two groups can honestly disagree. In Standalone mode the student sets that offset; an Activity sets it without showing it.

**Blocked by:** 08

**Status:** ready-for-agent

- [ ] A test-type Control switches between 9.80 m/s² and group B. B has its own n. Controls that don't apply are not shown.
- [ ] Timings, error bars and g values show both groups. The ruler between the two g values is marked in units of √(σ_A² + σ_B²), and that combined σ is shown.
- [ ] The offset Control runs from 0 to 3 cm and starts at 0. B still computes g with 1.000 m.
- [ ] A Setup can set the offset while the Control is hidden. Then no label, readout, plot title, tooltip or accessible name reveals it or hints that one exists.
- [ ] Changing the offset keeps the same random errors, so the student sees only its effect.
- [ ] State adds n_B, g_B, σ_B and the offset.
- [ ] Node tests: z uses the quadrature σ; an offset shifts g_B by the expected amount; with 1.5 cm, 5 timings each and σ known, about 99% of seeds reject at 2σ (the mockup's engine gave 99.6% of 4000, typically 4.7σ).
- [ ] Playwright tests: switching the test type shows group B; with the offset set by a Setup and its Control hidden, the page's text doesn't mention it.

## Comments
