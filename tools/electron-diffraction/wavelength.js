// Electron Diffraction Tool: the electron's de Broglie wavelength (pure, no DOM; safe to import
// from Node). Callers import it through ./engine.js.
//
//   wavelengthNewtonian(V)  λ = h / √(2 m e V), in nm, for an electron accelerated through V volts
//   wavelength(V)           λ = h / √(2 m e V (1 + eV / 2mc²)), in nm: the one every pattern uses

// CODATA 2018 (exact SI values for h and e).
const H = 6.62607015e-34; // J s
const M_E = 9.1093837015e-31; // kg
const E = 1.602176634e-19; // C
const C = 299792458; // m/s

/** 2mc²/e, in volts (≈ 1 021 998 V). */
const TWO_MC2_V = (2 * M_E * C * C) / E;

export function wavelengthNewtonian(V) {
  return (H / Math.sqrt(2 * M_E * E * V)) * 1e9;
}

export function wavelength(V) {
  return wavelengthNewtonian(V) / Math.sqrt(1 + V / TWO_MC2_V);
}
