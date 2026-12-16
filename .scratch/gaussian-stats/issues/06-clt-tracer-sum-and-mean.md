# 06: CLT Mode tracer: sum and mean

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** A CLT Mode tab. The student picks a parent (one die to start), sets n from 1 to 50, and draws samples of the sum or the mean of n draws. The exact n-fold convolution and the Gaussian with the same μ and σ lie over the histogram, so they watch dice go from flat to triangle to bell, and the reaction delay lose its skew.

**Blocked by:** 03

**Status:** resolved

- [x] The `clt` Mode keeps its own State. Its parents are the die, every Error source and every abstract shape.
- [x] The engine gives the exact n-fold convolution for every parent up to n = 50, fast enough that moving the n slider feels immediate.
- [x] A Sum / Mean switch changes the quantity shown. The same draws serve both, so switching does not empty the histogram.
- [x] The horizontal axis follows the width for the sum and stays fixed at the parent's range for the mean.
- [x] Changing n or the parent empties the histogram; the student draws again.
- [x] A small plot shows the parent. After Draw 1, it marks the n values that were drawn.
- [x] State publishes parent, n, sum or mean, the parent σ, the exact and sampled σ of the result, σ·√n, σ/√n, the number of samples and the seed. σ·√n and σ/√n are not shown as readouts: students are meant to find them (07 adds the Revealable rule).
- [x] Node tests: the n-fold σ is √n·σ for the sum and σ/√n for the mean, and the skewness falls as 1/√n.
- [x] Playwright tests: the Mode tab loads, every Control changes the Display, and changing n empties the histogram.

## Comments

- 2026-12-15 (gs-review-fixes): code review. The "σ of the sum/mean, exact" readout is σ·√n or σ/√n, so it gave the rule away; it now shows only while the √n rule layer (ticket 07) is ticked and not hidden. State still publishes sigmaExact. `tools/gaussian-stats/modes/clt.js`, `tests/e2e/gaussian-stats-clt.spec.js`, `tests/e2e/gaussian-stats-clt-z.spec.js`.
