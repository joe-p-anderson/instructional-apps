// Aether Tool: the engine, the pure physics every Mode and Activity reads. No DOM: safe to
// import from Node (tests/unit/aether/engine.test.js pins it down).
//
// Units: SI throughout (metres, seconds). Fringe quantities are in fringes (one fringe is one
// wavelength of optical path difference). A Mode converts to its display units (µm, nm).
//
//   mirrorFringes(dd, lambda) -> N        fringes sent past the fiducial when one mirror of a
//       Michelson interferometer moves by dd: N = 2Δd/λ (the light crosses the gap twice)
//   fringeIntensity(x, offset) -> 0..1    the monochromatic fringe pattern at x fringes from the
//       fiducial when the pattern has slid `offset` fringes: cos²(π(x − offset)), so a bright
//       fringe sits at x = offset and the pattern repeats every fringe
//
// Extension points (later tickets): the time-difference shift ΔN = cΔt/λ and the white-light
// pattern (Interference Mode), the Model table, Fizeau's reversal shift, the M–M shift, noisy
// readings with an injectable random source, normalization and CSV text.

/** Fringes past the fiducial for a mirror displacement dd (m) at wavelength lambda (m). */
export function mirrorFringes(dd, lambda) {
  return (2 * dd) / lambda;
}

/** Relative intensity (0 to 1) at x fringes from the fiducial, the pattern slid by offset fringes. */
export function fringeIntensity(x, offset = 0) {
  return Math.cos(Math.PI * (x - offset)) ** 2;
}
