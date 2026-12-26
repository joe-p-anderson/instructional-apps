// Spectrometer Tool: the engine, the Tool's only source of optics (pure, no DOM; the main test
// seam, tests/unit/spectrometer/). Modes and tests import from here only; it may be split behind
// this file, one module per subject:
//
//   dimensions.js   the instrument's sizes, each assumed or measured
//   eyepiece.js     the eyepiece and the eye: the light leaving it, what the eye makes of the
//                   Cross hairs, the focus in words, Check, and the rays of the close-up
//   condenser.js    the Condenser Mode: how much of the collimator lens a light source fills
//   blur.js         how a blurred line looks
//
// Thin lenses and small angles throughout. Lengths in mm unless a name says otherwise.

export * from './dimensions.js';
export * from './eyepiece.js';
export * from './blur.js';
export * from './condenser.js';
