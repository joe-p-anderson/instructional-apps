# 02: Convolution Mode tracer: the Dice grid

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** A new Tool, `gaussian-stats` ("Gaussian Statistics"), that opens in Standalone mode with a Convolution Mode tab showing the Dice grid Picture.

- The student sees the 6 × 6 grid of outcomes of two dice and picks a sum s. Its anti-diagonal lights up, and the count of cells fills the bar for s in the sum histogram beside the grid. A bar appears only once its sum has been picked.
- Draw 1, Draw 100, Draw 10 000 and Clear add seeded samples of X + Y to the same histogram.
- The σ readouts let the student compare σ_X + σ_Y and √(σ_X² + σ_Y²) with the sampled σ.

This ticket lays the path every later ticket builds on: the pure statistics engine, the Tool contract with Modes, the Displays, State, the Standalone page and the site listing.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A pure engine module, with no DOM, gives the die's exact mean and σ, enumerates two dice, convolves two grid densities and draws seeded samples.
- [x] The Tool follows the framework v1 Tool contract with a `convolution` Mode, the `side` layout, and support for being mounted several times on one page. The `clt` and `tests` Modes arrive in 06 and 08.
- [x] Picture is a Control, so a Task can set or lock it. It has one value for now; 03 and 04 add the others.
- [x] The sum s is a registered Control that a Setup can place, and it can also be picked on the grid and on the histogram, by mouse and by keyboard.
- [x] The grid and the sum histogram sit side by side. The sampled bars are scaled so that they can be compared with the counted ones.
- [x] Readouts: σ_X, σ_Y, the sampled and exact σ of X + Y, σ_X + σ_Y and √(σ_X² + σ_Y²), using the shared number formatting. No other measure of spread is shown.
- [x] The seed is part of State. A Setup can fix it; otherwise each new Run gets its own, and it survives a reload, so the same draws come back.
- [x] State publishes single values only, each with a label and unit: picture, the chosen sum and its count, the σ values above, the number of samples and the seed. Samples are not a Log.
- [x] The Standalone page exists, its work is autosaved, and the Tool is listed under PHY 4120 in the root index and the README.
- [x] The Display never scrolls, and the Tool is added to the display-fit spec's list.
- [x] **Picture (Gaussian Statistics)** is added to GLOSSARY.md.
- [x] Node tests: two dice give 1, 2, …, 6, …, 1 out of 36; the convolution's mean and variance are the sums of the parts'; the same seed gives the same draws.
- [x] Playwright tests: the page loads, picking a sum fills its bar, each Draw button adds samples, and Clear empties the histogram.

## Comments

- Implemented on branch `gs-02-convolution-tracer`. The shared number formatting (`framework/v1/format.js`, with its unit test and README row) was not on this line yet, so it is copied verbatim from 5dcb135 (electron-diffraction line); the later merge should be clean. Default sum is 7, so its bar shows from the start. Samples are kept as a seed plus a position (`drawn`, `n`) and replayed on restore.
