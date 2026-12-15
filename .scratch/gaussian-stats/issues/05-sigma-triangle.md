# 05: The σ triangle as a Revealable layer

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The student can show a right triangle with legs σ_X and σ_Y and hypotenuse √(σ_X² + σ_Y²), with the sampled σ laid along the hypotenuse. It explains quadrature after they have judged the two rules from the numbers. A Task can hold it back until then.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The triangle is a Revealable layer: a Control that Task hide and show lists act on. Hiding it removes its drawing, while State keeps publishing its values.
- [ ] With the triangle off or hidden, the number readouts from 02 stay as they are.
- [ ] The legs are drawn to one scale and labelled with their values. The sampled σ is drawn along the hypotenuse once there are samples to measure it.
- [ ] In Standalone mode it starts off and can be turned on at any time.
- [ ] It works in every Picture that exists when this ticket is built, and takes σ_X and σ_Y from the Mode, not from the dice, so that 03's shapes work with it.
- [ ] The Display still never scrolls with the triangle shown, including on a narrow screen.
- [ ] Playwright tests: toggling shows and hides the triangle, and a hidden Control leaves no trace of it in the Display.

## Comments
