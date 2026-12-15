# 07: Standardized z, the row of n, and width against n

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** Three additions to the CLT Mode:

- **z:** a third choice beside Sum and Mean, z = (S − nμ)/(σ√n), where S is the sum of the n draws. It converges to N(0, 1) for every parent.
- **Row of n:** small plots for n = 1, 2, 3, 5, 10 and 30 above the main plot. Each fills in once the student has set that n.
- **Width against n:** a plot that collects the sampled σ at each n the student has tried, so that they can find √n·σ and σ/√n.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] z has mean 0 and σ = 1 at every n, no unit, and a fixed axis. Its formula is shown with it. The draws are shared with Sum and Mean.
- [ ] A Task can hide the z choice on its own, because its formula gives σ/√n away. The framework hides whole Controls, not single choices, so the z choice gets its own Control that adds it to the switch. While hidden, neither the choice nor the formula appears. Standalone mode always shows it.
- [ ] Each small plot is an empty, numbered frame until its n has been set. Then it shows the exact convolution with its Gaussian and stays. Clicking a frame, filled or not, sets that n. Changing the parent clears the row.
- [ ] The width plot gains a point for an n once it has 100 or more samples. Points stay when n changes and clear when the parent changes. Sum and Mean each have their own points.
- [ ] The √n rule (√n·σ or σ/√n) is a Revealable layer on the width plot.
- [ ] With z chosen, the width plot shows σ = 1 at every n.
- [ ] What has been visited and the width points survive a reload.
- [ ] State's quantity gains the value z.
- [ ] The Display never scrolls, including on a narrow screen.
- [ ] Node tests: the standardized sum has mean 0 and σ = 1 for every parent and n, and equals (mean − μ)/(σ/√n).
- [ ] Playwright tests: frames fill as n is visited, points persist across n, the rule toggles, and hiding the z Control removes the choice.

## Comments
