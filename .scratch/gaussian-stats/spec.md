# Spec: the Gaussian Statistics Tool (convolution, the CLT and hypothesis tests)

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new terms **Error source**, **Picture** and **Cut** defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects [ADR 0001](../../docs/adr/0001-json-report-with-report-viewer.md), [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes), [ADR 0004](../../docs/adr/0004-activities-stored-as-json.md) and [ADR 0005](../../docs/adr/0005-state-expression-answer-keys.md). Follows the [Fourier spec](../fourier/spec.md) for structure and test seams.

## Problem Statement

Students in PHY 4120 (Experimental Physics) use three rules in every lab without knowing why they hold:

- **Uncertainties add in quadrature.** Students apply σ = √(σ₁² + σ₂²) as a recipe. They don't know it holds because the distribution of a sum is the *convolution* of the two distributions, and the variance is the one measure of spread that adds exactly under convolution, whatever the shapes. They met convolution once in differential equations and don't remember what the operation does.
- **Everything is treated as Gaussian.** Their error sources are not Gaussian. Reaction times are skewed and a stopwatch's last digit is uniform. Students don't see that repeated convolution (the central limit theorem) wipes out every feature of the shape except μ and σ. That is why the Gaussian, and so σ, is what's left. They also don't see that the standard error σ/√n of a mean comes straight from quadrature.
- **"Do these agree?" is a judgement call.** Students compare a measured g with 9.80 m/s², or two groups' values, by eye ("close enough"). They don't turn the comparison into a number of σ, a p-value and a decision rule. They don't know what fraction of honest experiments a 2σ cut will reject, or that using the sample s at small n makes a z test too eager.

## Solution

A new Tool, **Gaussian Statistics** (`gaussian-stats`), with three Modes, and an Activity for one ~50-minute PHY 4120 class. Every Mode draws random samples, histograms them and lays the exact curve over the histogram, so students see the theory and a simulated experiment agree. The running story is **hand-timing a pendulum to measure g**: the shapes being convolved are the timing's error sources, and the tests compare the resulting g with 9.80 m/s² and with a second lab group.

The Tool uses the standard `side` Panel layout and is listed under PHY 4120 on the site index, with its Activity.

### New terms

- **Error source:** one named, independent contribution to the error in a timed period, with its own parent shape. The built-in ones are the *start reaction delay* and the *stop reaction delay* (each right-skewed, an exponentially modified Gaussian), and *stopwatch resolution* (uniform, ±0.005 s for a display reading to 0.01 s). The *timing error* is stop delay − start delay, which comes out nearly symmetric with mean ≈ 0. An abstract shape menu (uniform, triangular, exponential, bimodal, Gaussian, a die) sits beside the Error sources.
- **Picture** (Gaussian Statistics): which of the three views of convolution the Convolution Mode shows: Dice grid, Joint plane or Flip and slide. It is a Control, so Setups and Tasks can set or lock it.
- **Cut:** the threshold in σ (2σ, 3σ or 5σ) beyond which a test rejects H₀, shown with its two-tailed α.

### Convolution Mode: why σ is the key

Students add two independent quantities, X and Y, and see the distribution of X + Y built by convolution, in three Pictures:

- **Dice grid:** the 6 × 6 grid of outcomes of two dice. Choosing a sum s highlights its anti-diagonal, and the count of cells on it fills the bar for s in the sum histogram. This is convolution as "add up every way to get s", with no calculus.
- **Joint plane:** a scatter of sampled (x, y) pairs drawn from X's and Y's shapes, with a draggable band x + y = z. The number of points in the band becomes the height of the sum histogram at z. This links counting to continuous shapes and to sampling. It is built for Standalone mode and later Activities; this Activity doesn't use it.
- **Flip and slide:** f(x) drawn with g(z − x) over it, flipped and moved by a draggable z. Their product is drawn in its own strip below them (its unit is ms⁻²), with its area shaded and plotted as h(z). The sum's curve appears only where z has been, so it traces out as the student drags. This is the ∫ f(x) g(z − x) dx from differential equations, made visible.

Shared by all three Pictures:

- **Arrangement:** the Picture is stacked above the sum histogram in Flip and slide, and beside it in the Dice grid and the Joint plane.
- **Shape Controls** for X and Y: an Error source or an abstract shape, each with a width (σ) Control. Y also offers *Start delay, subtracted*, so stop − start is built by adding a mirrored shape, with no X − Y Control. In the Dice grid, X and Y are both a die.
- **Sum Display:** a histogram of sampled X + Y (Draw 1, Draw 100, Draw 10 000, Clear) with the exact convolution laid over it.
- **σ readouts:** σ_X, σ_Y, the sampled and exact σ of X + Y, and side by side σ_X + σ_Y and √(σ_X² + σ_Y²). Only σ is read out (no FWHM or mean absolute deviation): students find that the sum's σ matches the quadrature sum, not the linear sum, for every pair of shapes.
- **σ triangle** (a Revealable layer): a right triangle with legs σ_X and σ_Y and hypotenuse √(σ_X² + σ_Y²), with the sampled σ laid along the hypotenuse. Until it is revealed, students see only the numbers above. The Activity reveals it after they have judged the two rules.

### CLT Mode: why Gaussian

- **Parent:** a die (the default and the starting point), an Error source (the timing error is the main case) or an abstract shape.
- **n Control:** the number of draws added together, from 1 to about 50. The exact n-fold convolution is laid over the sampled histogram, together with the Gaussian that has the same μ and σ, so students watch the shape go from flat to triangle to bell (for dice) and lose its skew (for the reaction delay).
- **Sum / Mean / z switch:** the histogram shows the sum S of the n draws, their mean, or the standardized z = (S − nμ)/(σ√n), which has mean 0 and σ = 1 at every n and converges to N(0, 1) for every parent. It is the same number as (mean − μ)/(σ/√n), the z of the Tests Mode. The horizontal axis follows the width for the sum and is fixed for the mean and z.
- **Row of n:** a row of small plots, n = 1, 2, 3, 5, 10 and 30, sits above the main plot. Each is an empty numbered frame until the student has set that n, then shows the exact convolution with its Gaussian and stays. Clicking a frame sets that n. Changing the parent clears the row.
- **Changing n** empties the histogram; the student draws again.
- **Width against n:** a plot that gains a point for each n with 100 or more samples and keeps it when n changes. The √n rule (√n·σ or σ/√n) is a Revealable layer on it. The plot lets students find that the sum's width grows as √n·σ and the mean's shrinks as σ/√n: the standard error, straight from quadrature.

### Tests Mode: turning comparisons into tests

The lab story: a student times 10 swings of a pendulum of known length, n times. The period's error is the timing error plus stopwatch resolution, divided by 10. The mean period T̄ gives g = 4π²L/T̄². Errors stay additive on T. σ_g = 2g·σ_T̄/T̄ is computed and shown with its formula, not derived (error propagation is not part of this Tool).

- **One-sample test:** our g ± σ_g against the accepted 9.80 m/s². The main readout is the discrepancy in σ ("disagrees by 2.7σ"), drawn as a ruler marked in σ under the ±1σ error bars on a g number line. The ruler's unit is σ_g here and √(σ_A² + σ_B²) in the two-sample test. The timings are drawn as dots. The two-tailed p is shown beside it as a shaded area under both tails of the standard Gaussian. A Cut selector (2σ / 3σ / 5σ, with α) gives the decision.
- **Two-sample test:** a second lab group B measures g with its own n. z = (g_A − g_B) / √(σ_A² + σ_B²), the quadrature of the Convolution Mode again. Group B can carry a **hidden length offset** (a mis-measured pendulum), which a Setup sets without showing it, so "do they agree?" can honestly come out "no". In Standalone mode a "true offset" Control sets it openly.
- **Repeat ×1000 under H₀:** runs the whole experiment 1000 times with H₀ true (any offset is set aside) and reports the fraction rejected at the chosen Cut, with a histogram of the 1000 z values over the standard Gaussian, beside the student's own test (in a tab on narrow frames). At 2σ that comes out near 5%.
- **σ known / s from the sample / t:** a selector for how the test gets its σ. *σ known* uses the engine's true timing σ (the z test). *s from the sample* puts the sample standard deviation into a z test. *t* uses s with Student's t distribution: n − 1 degrees of freedom for one sample, and for two samples the **pooled** s (both groups share one timing σ) with n_A + n_B − 2. With t selected, each group's error bar uses the pooled s, so the two still combine in quadrature, and the Cut keeps the same α. Repeat ×1000 at small n (e.g. n = 3) shows z-with-s rejecting well above α and t restoring it. This is in the Tool for Standalone mode and later Activities; this Activity hides the selector and uses σ known.
- All tests are two-tailed.

### The Activity, "Gaussian Statistics: Why σ, Why Gaussian" (PHY 4120)

Three Parts, for one ~50-minute class:

1. **Convolution** (Convolution Mode): the Dice grid (count the ways to make each sum, so P(7) = 6/36); then Flip and slide (drag z and read h(z) as an overlap area); then quadrature, where students set two Error sources, measure σ of the sum, and judge σ_X + σ_Y against √(σ_X² + σ_Y²).
2. **CLT** (CLT Mode): dice at n = 1, 2, 3, … to see the bell appear; then the skewed reaction delay at growing n; then the mean, measuring its width at two values of n to find σ/√n; then a short closing Task on z, where dice and the reaction delay at large n land on the same N(0, 1). The z option stays hidden until that Task, because its formula gives σ/√n away.
3. **Tests** (Tests Mode): a one-sample test of our g against 9.80 at a chosen Cut; Repeat ×1000 to find that a 2σ Cut rejects about 5% of honest experiments; then a two-sample test against group B, whose Setup carries a hidden length offset, so the groups disagree.

Numeric answers are graded with State expressions, so keys follow the student's own seeded draws. Each Part ends with a recorded free-text Question tying it to σ ("why σ", "why Gaussian", "what does 2.7σ mean").

## User Stories

### Instructor

1. As an instructor, I want a single Tool that covers convolution, the CLT and hypothesis tests as Modes, so that one page holds the whole argument for Gaussian statistics.
2. As an instructor, I want a 50-minute Activity on that Tool, so that I can run it in one PHY 4120 class.
3. As an instructor, I want the Activity to use the pendulum-timing story from start to finish, so that the statistics stay tied to a measurement students actually make.
4. As an instructor, I want Setups to choose the Picture, the shapes, n, the Cut and group B's hidden offset, so that each Task starts where I want it.
5. As an instructor, I want to lock the Picture in a Task, so that students look at the view the Task is about.
6. As an instructor, I want numeric answers keyed by State expressions, so that grading follows each student's own random draws.
7. As an instructor, I want each Run's sampling to be seeded and reproducible, so that a Report's numbers can be checked against the Tool.
8. As an instructor, I want the Joint plane and the t test in the Tool even though this Activity skips them, so that a later Activity or homework can use them.
9. As an instructor, I want the Tool and the Activity listed under PHY 4120 on the site index, so that students can find them.
10. As an instructor, I want to open the Activity in the Activity editor, so that I can adjust Tasks without code.
11. As an instructor, I want the Report to hold the answers and snapshots of the histograms, so that I can score the Activity in the Report Viewer.

### Student: Convolution Mode

12. As a student, I want to see the 6 × 6 grid of two dice with the cells for one sum highlighted, so that I understand "the probability of a sum" as counting every way to get it.
13. As a student, I want to pick a sum and watch its count become a bar of the sum histogram, so that I see how the whole distribution of the sum is built.
14. As a student, I want to drag z in Flip and slide and watch g(z − x) slide across f(x), so that I see what the convolution integral does.
15. As a student, I want the overlap of f(x) and g(z − x) shaded and its area plotted as h(z), so that I connect the area of a product to the height of the sum's curve.
16. As a student, I want the Joint plane, with a band x + y = z through sampled points, so that I see continuous convolution as counting points in a strip.
17. As a student, I want to choose X and Y from Error sources or abstract shapes, so that I can try ugly, skewed and lumpy shapes, not just Gaussians.
18. As a student, I want to set each shape's σ, so that I can test the addition rule over many widths.
19. As a student, I want to draw 1, 100 or 10 000 samples of X + Y into a histogram, with the exact convolution laid over it, so that I see sampling and theory agree.
20. As a student, I want σ_X + σ_Y and √(σ_X² + σ_Y²) shown next to the σ of the sum, so that I can find out which one is right.
21. As a student, I want the quadrature rule to hold for every pair of shapes I try, so that I believe σ is special, not the Gaussian.
22. As a student, I want to see that the start and stop reaction delays are each skewed but their difference is nearly symmetric, so that I understand why hand timing has little bias.

### Student: CLT Mode

23. As a student, I want to add n dice and watch the distribution go from flat to triangle to bell, so that I see the CLT on something familiar.
24. As a student, I want the Gaussian with the same μ and σ drawn over the n-fold sum, so that I can judge how close to Gaussian it has become.
25. As a student, I want to repeat this with a skewed reaction delay, so that I see the skew wash out too, only more slowly.
26. As a student, I want to switch between the sum, the mean and the standardized z of n draws, so that I can study the quantity I actually report in lab and see every parent converge to N(0, 1).
27. As a student, I want a plot of the width against n, so that I can find the √n growth of the sum and the σ/√n shrinkage of the mean.
28. As a student, I want to understand σ/√n as quadrature applied n times, so that the standard error stops being a formula to memorize.

### Student: Tests Mode

29. As a student, I want to take n timings of 10 swings and get g with σ_g, so that the test uses a measurement like mine.
30. As a student, I want σ_g shown with the formula that gives it, so that I know where it came from without deriving propagation here.
31. As a student, I want my disagreement with 9.80 m/s² stated in σ, so that I talk about it the way physicists do.
32. As a student, I want the two-tailed p shown as shaded tails under the standard Gaussian, so that I connect "2.7σ" to a probability.
33. As a student, I want to pick a 2σ, 3σ or 5σ Cut with its α, so that I see that the decision rule is a choice made before looking.
34. As a student, I want to compare my group's g with group B's using the quadrature of their σ's, so that "do two results agree?" becomes a calculation.
35. As a student, I want group B sometimes to have a hidden systematic error, so that a test can honestly tell me two results disagree.
36. As a student, I want to repeat the whole experiment 1000 times with H₀ true and see what fraction is rejected, so that I understand what α means.
37. As a student, I want the 1000 z values histogrammed over the standard Gaussian, so that I see that the test statistic really is Gaussian.
38. As a student, I want to swap σ known for the sample s at small n and see the rejection rate climb, and then see t fix it, so that I know when to use t.
39. As a student, I want every test to be two-tailed, so that the question is always "do these agree?".

### Student: Activity shell and Standalone mode

40. As a student, I want the Activity's three Parts as tabs, so that I move through convolution, the CLT and tests in order.
41. As a student, I want my work in Standalone mode autosaved, so that I can come back to the Tool later.
42. As a student, I want to download a Report at the end, so that I can turn it in on Brightspace.
43. As a student on a narrow screen, I want the Controls in the Controls bar, so that I can use the Tool on a laptop or tablet.

## Implementation Decisions

### The statistics engine

A pure module with no DOM, used by all three Modes:

- **Parent shapes:** each Error source and abstract shape is a density on a grid, with its exact mean and σ, and a sampler. The shapes are: die (discrete, 1–6), uniform, triangular, exponential, bimodal, Gaussian, exponentially modified Gaussian (reaction delay), and timing error (stop − start delay, built by convolving the reaction delay with its mirror image). Each continuous shape can be rescaled to a chosen σ.
- **Convolution:** discrete convolution of two grid densities (the exact curve for the Convolution Mode and the n-fold convolution for the CLT Mode), and exact enumeration for dice. The Flip and slide product f(x)·g(z − x) and its area at a given z are also engine functions, so the Display draws only what the engine gives it.
- **Seeded sampling:** a seeded random generator, so a Run's draws are reproducible. The seed is part of State, as in the Least Squares Tool.
- **Tests:** the one-sample and two-sample z, the t statistic, the standard Gaussian CDF and Student's t CDF (two-tailed p), α for each Cut, and the pendulum model: n timings of 10 swings → T̄, σ_T̄ (known σ or sample s), g, σ_g, with an optional length offset for group B.
- **Repeat:** run the experiment N times with H₀ true and return the rejection fraction and the z (or t) values.

### Tool and Modes

- Three Modes: `convolution`, `clt` and `tests`. Each keeps its own State, as framework v1 requires.
- **Picture** is a select Control in the Convolution Mode with the values `dice`, `joint` and `slide`. The sum histogram and the σ readouts stay below it whatever the Picture.
- In Flip and slide and Joint plane, z is a draggable handle (focusable, arrow keys) and is also a registered Control, so Setups can place it.
- Draw buttons append to the Mode's sample set. The sample set and its histogram are State-derived summaries (counts and σ), not a Log: no sample is a student's measurement. The Tests Mode's experiments are regenerated from the seed.
- The Tests Mode's test type (one-sample / two-sample), σ source (known / sample s / t), Cut, n for each group and group B's offset are Controls. The offset Control appears in Standalone mode; an Activity sets it through the Setup and hides it throughout, with no reveal. The hidden offset must not show in any label or readout the student sees.
- The standard `side` Panel layout. Controls go into the Controls bar on narrow screens, as in every v1 Tool.
- Readouts use the shared number formatting (sig, tick, sign), so they look typeset.

### State

Each Mode publishes single values only, each with a label and unit:

- **Convolution:** picture, shape and σ of X and Y, z, the exact and sampled σ of X + Y, σ_X + σ_Y, √(σ_X² + σ_Y²), h(z), the dice sum chosen and its count, the number of samples drawn.
- **CLT:** parent, n, sum, mean or z, the exact and sampled σ of the result, the parent σ, σ·√n and σ/√n.
- **Tests:** test type, σ source, Cut, α, n_A, n_B, g_A, σ_A, g_B, σ_B, the hidden offset, z (or t), p, the decision, and after Repeat the rejection fraction and the number of repeats.
- **All:** seed.

### Activity

- An Activity JSON on the `gaussian-stats` Tool with the three Parts described above, for about 50 minutes.
- Numeric Questions are keyed by State expressions (for example the count for a sum, √(σ_X² + σ_Y²) against the sampled σ, the ratio of widths at two n, z and the rejection fraction with a tolerance that fits 1000 repeats).
- Part 3's Setup gives group B a 1.5 cm length offset on the 1.000 m pendulum, with 5 timings per group and σ known. The groups typically differ by about 4.6σ, and about 99% of seeds reject at 2σ, so the decision's key must be a State expression, not a fixed "disagree".
- The Joint plane, the σ source selector and t are not used by the Activity.

### Site

- The Tool and its Activity are listed under PHY 4120 on the site index.

## Testing Decisions

Good tests check behaviour through a public seam, not internals. The three seams below match the Fourier spec's. No new framework seams are needed.

1. **The statistics engine, with node:test** (prior art: the Fourier, Muons and Least Squares engine unit tests).
   - Each parent shape's grid density integrates to 1, and its exact mean and σ match the closed forms (uniform, triangular, exponential, Gaussian, die, exponentially modified Gaussian).
   - Rescaling a shape to a chosen σ gives that σ.
   - Key test: for every pair of shapes, the grid convolution's variance equals σ_X² + σ_Y² within tolerance, and its mean equals μ_X + μ_Y.
   - The grid convolution agrees with a large seeded sample's histogram of X + Y.
   - Dice enumeration gives 1, 2, …, 6, …, 1 out of 36 for two dice.
   - The Flip and slide area at z equals the convolution at z.
   - The timing error (stop − start) has mean 0 and is symmetric.
   - The n-fold convolution's σ is √n·σ for the sum and σ/√n for the mean, and its skewness falls as 1/√n.
   - The Gaussian and t CDFs match tabled values. The two-tailed p at z = 1.96 is 0.05, and α is 0.0455, 0.0027 and 5.7 × 10⁻⁷ for 2σ, 3σ and 5σ.
   - The two-sample z uses √(σ_A² + σ_B²).
   - The standardized z of the n-fold sum has mean 0 and σ = 1 at every n.
   - The two-sample t uses the pooled s and n_A + n_B − 2 degrees of freedom, and its Repeat stays within bounds for unequal groups (e.g. n = 3 and 10).
   - The same seed gives the same draws and the same Repeat result.
   - Repeat at a 2σ Cut with σ known rejects within binomial bounds of 4.55%. With the sample s at n = 3 it rejects clearly more, and with t it comes back within bounds.
   - The pendulum model gives g = 4π²L/T̄² and σ_g = 2g·σ_T̄/T̄, and a length offset shifts g_B by the expected amount.
2. **The Activity, through the runner core with `stubTool`** (prior art: the Fourier and oscilloscope Activity unit tests).
   - The Activity names the `gaussian-stats` Tool, and its Parts use the intended Modes, Pictures and Setups.
   - Correct answers pass and wrong ones fail, and the State-expression keys agree with the engine's numbers.
   - Part 3's Setup offset makes the two-sample test fail at 2σ for about 99% of seeds, and the key follows the student's own result when it doesn't.
3. **Playwright end-to-end tests** (prior art: the Fourier and Least Squares standalone specs and the Fourier activity spec).
   - The Standalone page loads all three Mode tabs, and every Control changes what the Displays show.
   - The Picture Control switches between the Dice grid, the Joint plane and Flip and slide, and dragging z moves the slide and the h(z) trace.
   - Draw buttons fill the histogram, and Repeat ×1000 reports a rejection fraction.
   - The Activity page covers the Name gate, Submitting a numeric Task, a locked Picture, and downloading the Report.
   - Add the Tool to the display-fit spec's list.

## Out of Scope

- Power and miss rates (H₁ true, with power curves). The hidden offset gives a disagreement but no power analysis.
- One-tailed tests.
- χ² and goodness of fit (the Least Squares Tool's territory).
- Deriving error propagation through a nonlinear formula. σ_g is computed and shown, not derived.
- Spread measures other than σ (FWHM, mean absolute deviation, range).
- Correlated errors and covariance.
- Poisson counting statistics.
- Using the Joint plane or the t test in this Activity (they are in the Tool).
- A second Activity (for example a t-test homework). It can be built later on the same Tool.

## Further Notes

- The look of the three Modes was settled on 2026-12-15 from a mockup; see [ticket 01](issues/01-mockup.md).
- The design came from a grilling session on 2026-12-14. Its order is convolution → CLT → tests: σ is what adds, only μ and σ survive repeated addition, and the σ of a difference turns a comparison into a z.
- Students have seen convolution in differential equations but don't remember it, which is why the Convolution Mode teaches the operation in three Pictures, from counting to the integral, before using it.
- The reaction-delay parameters (exponentially modified Gaussian) should give a hand-timing σ of a few hundredths of a second for one start-stop pair. The exact values are for the implementer to tune and should be noted in the engine.
- Add **Error source**, **Picture (Gaussian Statistics)** and **Cut** to GLOSSARY.md when the Tool is built.
