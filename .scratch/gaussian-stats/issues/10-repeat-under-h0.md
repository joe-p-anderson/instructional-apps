# 10: Repeat ×1000 under H₀

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The student runs the whole experiment 1000 times with H₀ true and sees what fraction the Cut rejects: about 4.6% at 2σ. The 1000 z values are histogrammed over the standard Gaussian beside their own test, so they see what α means.

**Blocked by:** 09

**Status:** ready-for-agent

- [ ] Repeat works for the one-sample and the two-sample test. Any offset is set aside for it. If the offset is visible, the plot says so; if it is hidden, nothing does.
- [ ] The histogram sits beside the student's own test on a matching axis. On narrow frames the two become tabs, and Repeat brings its tab forward.
- [ ] The rejected count and fraction are shown, and the rejected z values are coloured. Values off the axis are counted, not dropped.
- [ ] Changing the Cut recounts the same 1000 values. Changing the test type or either n clears them.
- [ ] Repeats are seeded, and the same result comes back after a reload.
- [ ] The page stays responsive while Repeat runs.
- [ ] State adds the number of repeats and the rejection fraction.
- [ ] Node tests: the rejection fraction at 2σ lies within binomial bounds of 4.55% for both test types; the same seed gives the same fraction; an offset does not change it.
- [ ] Playwright tests: Repeat reports a fraction, and changing the Cut changes it without a new run.

## Comments
