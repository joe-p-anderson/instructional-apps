// Electron Diffraction Tool: the resolution of a real objective lens, for the TEM Mode's
// resolution panel (pure, no DOM; safe to import from Node). Callers import it through ./engine.js.
//
// A lens whose aperture admits beams out to the half-angle α blurs a point by three amounts,
// added as a root-sum-square (spec "Engine: resolution"):
//   diffraction            0.61 λ / α, λ relativistic
//   spherical aberration   ¼ C_s α³, C_s = 1 mm; zero with the aberration corrector. The ¼ is the
//                          disc of least confusion; with the full C_s α³ the best value at 200 kV
//                          would be 0.32 nm, which disagrees with real instruments.
//   chromatic blur         5 nm × α at 200 kV, scaled as 1/V at other voltages (the energy spread
//                          is about the same at every V, so ΔE/E falls as V rises; a rough model)
// At 200 kV the best is about 0.23 nm near 8 mrad, and about 0.12 nm near 17 mrad corrected,
// as for the 1998 corrector (0.24 nm to about 0.13 nm). The TEM image never uses this: it keeps
// an ideal lens.
//
//   RESOLUTION                       fixed numbers: C_s (nm), the panel's voltage range (kV) and
//                                    aperture angles (mrad), and its markers at graphite's (10)
//                                    and (11) spacings
//   resolution(alpha, kV, { corrector })  { diffraction, spherical, chromatic, total } in nm, for
//                                    an aperture half-angle alpha in mrad
//   bestResolution(kV, { corrector })     { alpha, total }: the smallest total over the panel's
//                                    aperture angles, and the angle where it falls

import { wavelength } from './wavelength.js';
import { reflection } from './graphite.js';

const CHROMATIC_200KV = 5; // nm per rad, at 200 kV

export const RESOLUTION = Object.freeze({
  Cs: 1e6, // nm (1 mm)
  kV: Object.freeze({ min: 1, max: 300 }),
  alpha: Object.freeze({ min: 1, max: 50 }),
  markers: Object.freeze(['10', '11'].map((order) => Object.freeze({ order, d: reflection(order).d }))),
});

export function resolution(alpha, kV, { corrector = false } = {}) {
  const a = alpha / 1000;
  const diffraction = (0.61 * wavelength(kV * 1000)) / a;
  const spherical = corrector ? 0 : 0.25 * RESOLUTION.Cs * a ** 3;
  const chromatic = CHROMATIC_200KV * a * (200 / kV);
  return { diffraction, spherical, chromatic, total: Math.hypot(diffraction, spherical, chromatic) };
}

export function bestResolution(kV, { corrector = false } = {}) {
  const { min, max } = RESOLUTION.alpha;
  const N = 2000;
  let best = { alpha: min, total: Infinity };
  for (let i = 0; i <= N; i++) {
    const alpha = min * (max / min) ** (i / N);
    const { total } = resolution(alpha, kV, { corrector });
    if (total < best.total) best = { alpha, total };
  }
  return best;
}
