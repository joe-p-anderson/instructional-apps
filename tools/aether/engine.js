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
//   timeFringes(dt, lambda) -> ΔN         the fringe shift for a time difference dt between the
//       two arms: ΔN = cΔt/λ (C is the speed of light, m/s)
//   whiteLightIntensity(x, offset, lambda0) -> 0..1   the white-light pattern: the mean of the
//       monochrome patterns of WHITE_LIGHT's wavelengths (400 to 700 nm), with x and offset in
//       fringes of the reference wavelength lambda0 (m, default 550 nm). Every colour is bright
//       at x = offset (zero path difference), so that is the one full-contrast central
//       maximum; away from it the colours drift out of step and the contrast washes out
//       within a few fringes
//
// Extension points (later tickets): the Model table, Fizeau's reversal shift, the M–M shift, noisy
// readings with an injectable random source, normalization and CSV text.

/** Fringes past the fiducial for a mirror displacement dd (m) at wavelength lambda (m). */
export function mirrorFringes(dd, lambda) {
  return (2 * dd) / lambda;
}

/** Relative intensity (0 to 1) at x fringes from the fiducial, the pattern slid by offset fringes. */
export function fringeIntensity(x, offset = 0) {
  return Math.cos(Math.PI * (x - offset)) ** 2;
}

/** The speed of light in vacuum (m/s), exact. */
export const C = 299792458;

/** Fringe shift for a time difference dt (s) between the arms at wavelength lambda (m): cΔt/λ. */
export function timeFringes(dt, lambda) {
  return (C * dt) / lambda;
}

/** The wavelengths (m) white light sums, every 25 nm across the visible, equally weighted. */
export const WHITE_LIGHT = Array.from({ length: 13 }, (_, i) => (400 + 25 * i) * 1e-9);

/** The white-light pattern at x fringes (of lambda0) from the fiducial, slid by offset. */
export function whiteLightIntensity(x, offset = 0, lambda0 = 550e-9) {
  const path = (x - offset) * lambda0; // optical path difference, m
  let sum = 0;
  for (const lambda of WHITE_LIGHT) sum += Math.cos((Math.PI * path) / lambda) ** 2;
  return sum / WHITE_LIGHT.length;
}
