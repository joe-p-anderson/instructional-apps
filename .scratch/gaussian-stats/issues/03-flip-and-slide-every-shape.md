# 03: Flip and slide, with every shape

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The Convolution Mode gains the Flip and slide Picture and continuous shapes.

- The student chooses X and Y from the Error sources or the abstract shapes and sets each one's σ.
- They drag z. g(z − x) slides, flipped, across f(x); the product f·g is shaded in its own strip below; its area is plotted as h(z). The curve of the sum appears only where z has been.
- With Y set to *Start delay, subtracted*, they see two skewed delays combine into a nearly symmetric timing error with mean about 0.

The mockup's tuned values, to start from (the spec leaves the final tuning to the implementer):

- Each reaction delay: mean 200 ms, σ = 36 ms, an exponentially modified Gaussian whose Gaussian part is 0.5547σ and whose exponential tail is 0.83205σ.
- Stopwatch resolution: uniform, ±5 ms.
- Abstract shapes: σ = 20 ms by default. σ Controls run from 2 to 60 ms.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The engine has the start delay, stop delay, timing error (stop − start), stopwatch resolution, uniform, triangular, exponential, bimodal and Gaussian shapes, each with a grid density, exact mean and σ, a sampler, and rescaling to a chosen σ. The tuned delay parameters are noted in the engine.
- [ ] The shape Controls group the Error sources apart from the abstract shapes. *Start delay, subtracted* is offered for Y only. There is no X − Y Control. In the Dice grid, X and Y stay dice.
- [ ] The engine gives the product f(x)·g(z − x) and its area at z; the Display draws only what the engine gives it.
- [ ] z is a draggable handle (focusable, arrow keys) and a registered Control that a Setup can place.
- [ ] The Picture is stacked above the sum histogram. The product strip has its own axis, in ms⁻².
- [ ] h(z) is drawn only over the z already visited. Changing a shape or a σ clears the trace and the samples.
- [ ] The Draw buttons, the histogram and the σ readouts work for every pair of shapes.
- [ ] State adds the shape of X and Y, z and h(z).
- [ ] **Error source** is added to GLOSSARY.md.
- [ ] Node tests: each density integrates to 1 with the closed-form mean and σ; rescaling gives the chosen σ; for every pair of shapes the variance of the convolution is σ_X² + σ_Y²; the convolution agrees with a large seeded sample; the Flip and slide area at z equals the convolution at z; the timing error is symmetric with mean 0.
- [ ] Playwright tests: the Picture Control switches views, dragging z and using arrow keys move the slide and extend the h(z) trace, and each shape Control changes the Display.

## Comments
