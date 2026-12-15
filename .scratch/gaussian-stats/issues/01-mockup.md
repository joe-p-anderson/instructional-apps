# 01: Mockup: Convolution, CLT and Tests Modes

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the three Modes look and behave before they are built. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Convolution: the Dice grid, the Joint plane and Flip and slide work, over the sum histogram and the σ comparison.
- [x] CLT: parent, n, sum or mean, sampling, the exact n-fold convolution with the matching Gaussian, and the width against n.
- [x] Tests: one-sample and two-sample, the three Cuts, σ known / s / t, B's offset, and Repeat ×1000.
- [x] Every open point below can be switched on the page.
- [x] The page is checked at laptop size and on a narrow screen.
- [x] The prototype is committed on its own branch, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, with the choice for each open point, and the spec is updated to match.

## Prototype

Branch `prototype/gaussian-stats-mockup`, commit `b847063`, file `tools/gaussian-stats/prototype-mockup.html`. Open it with `?mode=convolution|clt|tests`. `&w=1036` previews it beside an Activity's Tasks, `&w=420` on a narrow frame, and `&note=1` opens the list of things to judge.

| Mode | Open point | Variants | Suggestion |
|---|---|---|---|
| Convolution | Arrangement | A: stacked. B: side by side. C: stacked for Flip and slide, side by side for the other two. | **C** |
| Convolution | Product f·g | A: on the same axes, rescaled. B: its own strip. | **B**: the product's unit is ms⁻² |
| Convolution | Curve of the sum | A: whole from the start. B: only where z has been. | **B** (the Joint plane always shows it whole) |
| Convolution | σ comparison | A: numbers. B: bars. C: right triangle. | **B**: the triangle gives quadrature away |
| Convolution | Stop − start | A: "Start delay, subtracted" as a shape for Y. B: an X + Y / X − Y Control. | **A** |
| CLT | Horizontal axis | A: follows the width. B: fixed. C: follows for the sum, fixed for the mean. | **C** |
| CLT | Width against n | A: plot. B: table. | **A** |
| CLT | Steps | A: one plot. B: a row of n = 1 … 30 above it. | **A** |
| CLT | When n changes | A: start empty. B: redraw as many samples. | **B** |
| Tests | 1000 repeats | A: beside the test. B: on the same plot. C: in a tab. | **A** (a tab on narrow frames) |
| Tests | Discrepancy | A: error bars. B: a ruler marked in σ. | **B** |
| Tests | Timings | A: dots. B: table. | **A** |
| Tests | Offset of B | A: shown. B: hidden, as in the Activity. | Both, as the spec says |

## Gaps found in the spec

1. **The timing error is a difference, but the Convolution Mode only adds.** User story 22 needs stop − start. See "Stop − start" above.
2. **Degrees of freedom for the two-sample t.** The spec says n − 1, which covers one group only. The mockup uses n_A + n_B − 2.
3. **Size of the Activity's hidden offset.** With 5 timings each and σ known, a 2σ Cut catches a 1 cm offset in 1 m about 86% of the time, so about one student in seven would see the groups agree. 1.5 cm is caught about 99% of the time, 2 cm essentially always (about 6σ).
4. **√n·σ and σ/√n are readouts in the spec, but students are meant to find them.** The mockup makes them one Revealable layer, "Show √n rule".

## Answer

Verdict from the instructor, 2026-12-15 (grilling session). The spec is updated to match.

| Mode | Open point | Choice |
|---|---|---|
| Convolution | Arrangement | **C**: stacked for Flip and slide, side by side for the other two |
| Convolution | Product f·g | **B**: its own strip |
| Convolution | Curve of the sum | **B**: only where z has been |
| Convolution | σ comparison | **C**, changed: the right triangle is a Revealable layer, with the numbers before it |
| Convolution | Stop − start | **A**: "Start delay, subtracted" as a shape for Y |
| CLT | Horizontal axis | **C**: follows for the sum, fixed for the mean (and for z) |
| CLT | Width against n | **A**: plot |
| CLT | Steps | **B**, changed: each small plot fills in when the student has set that n |
| CLT | When n changes | **A**: start empty |
| Tests | 1000 repeats | **A**: beside the test (a tab on narrow frames) |
| Tests | Discrepancy | **B**: a ruler marked in σ, for both tests. The first pick was A, changed because bare error bars invite the "bars don't overlap" rule |
| Tests | Timings | **A**: dots |
| Tests | Offset of B | Shown in Standalone mode, hidden throughout the Activity |

**Added:** a third option beside Sum and Mean, z = (S − nμ)/(σ√n), which converges to N(0, 1). In the Activity it unlocks for a closing Task in Part 2.

**Gaps:**

1. Timing error: settled by "Start delay, subtracted".
2. Two-sample t: pooled s with n_A + n_B − 2 degrees of freedom. The mockup keeps each group's own s with that d.o.f., which is wrong for unequal groups: simulated with Gaussian errors at the 2σ Cut's α (4.55%), it rejects 8.9% at n = 3 and 10, against 4.8% for pooled. The σ known / s / t selector is for Standalone mode, hidden in the Activity.
3. Hidden offset: 1.5 cm.
4. √n rule: a Revealable layer.

## Comments
