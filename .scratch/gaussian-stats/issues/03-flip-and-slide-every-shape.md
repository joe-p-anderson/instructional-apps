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

**Status:** resolved

- [x] The engine has the start delay, stop delay, timing error (stop − start), stopwatch resolution, uniform, triangular, exponential, bimodal and Gaussian shapes, each with a grid density, exact mean and σ, a sampler, and rescaling to a chosen σ. The tuned delay parameters are noted in the engine.
- [x] The shape Controls group the Error sources apart from the abstract shapes. *Start delay, subtracted* is offered for Y only. There is no X − Y Control. In the Dice grid, X and Y stay dice.
- [x] The engine gives the product f(x)·g(z − x) and its area at z; the Display draws only what the engine gives it.
- [x] z is a draggable handle (focusable, arrow keys) and a registered Control that a Setup can place.
- [x] The Picture is stacked above the sum histogram. The product strip has its own axis, in ms⁻².
- [x] h(z) is drawn only over the z already visited. Changing a shape or a σ clears the trace and the samples.
- [x] The Draw buttons, the histogram and the σ readouts work for every pair of shapes.
- [x] State adds the shape of X and Y, z and h(z).
- [x] **Error source** is added to GLOSSARY.md.
- [x] Node tests: each density integrates to 1 with the closed-form mean and σ; rescaling gives the chosen σ; for every pair of shapes the variance of the convolution is σ_X² + σ_Y²; the convolution agrees with a large seeded sample; the Flip and slide area at z equals the convolution at z; the timing error is symmetric with mean 0.
- [x] Playwright tests: the Picture Control switches views, dragging z and using arrow keys move the slide and extend the h(z) trace, and each shape Control changes the Display.

## Comments

Built on branch `gs-03-flip-and-slide`. Shapes, Flip and slide and h(z) live in `engine.js` (appended section); the continuous X and Y (shape Controls, σ's, z, trace, samples, binned histogram) in `shape-pair.js`, which the Joint plane (04) can share; the Picture in `flip-slide.js`; the histogram in `binned-histogram.js`. Defaults: X = Stop delay, Y = Start delay, subtracted, z starting at the left end of the sum's range. Choosing a shape sets its σ to that shape's default (Error sources: 36 ms, timing error 51 ms, resolution 2.89 ms; abstract: 20 ms). Notes for 04, 06 and 08 in `gaussian-stats-notes/03-shapes-and-slide.md`.
