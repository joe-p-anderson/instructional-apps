// Spectrometer Tool: the engine, the Tool's only source of optics (pure, no DOM; the main test
// seam, tests/unit/spectrometer/). Modes and tests import from here only; it may be split behind
// this file, one module per subject:
//
//   dimensions.js   the instrument's sizes, each assumed or measured
//   eyepiece.js     the eyepiece and the eye: the light leaving it, what the eye makes of the
//                   Cross hairs, the focus in words, Check, and the rays of the close-up
//   telescope.js    auto-collimation: where the Reflection lies, how it looks and slides, the focus
//                   in words, and Check
//   collimator.js   the slit seen through the telescope, the collimator's beam, the focus in words,
//                   and Check
//   squaring.js     the tilts of the telescope and the prism faces, the screws that change them, where
//                   they put the Reflection, and Check
//   starts.js       where the parts stand at each start, drawn from a seed
//   condenser.js    the Condenser Mode: how much of the collimator lens a light source fills
//   blur.js         how a blurred line looks
//
// Thin lenses and small angles throughout. Lengths in mm unless a name says otherwise.

export * from './dimensions.js';
export * from './eyepiece.js';
export * from './telescope.js';
export * from './collimator.js';
export * from './squaring.js';
export * from './starts.js';
export * from './blur.js';
export * from './condenser.js';
