// Rutherford Scattering Tool: the particle and element data both engines share (pure, no DOM;
// safe to import from Node). The nature engine (nature.js, the Counting Mode) and the classical
// model (the Trajectories Mode) each read this table; neither knows the other exists.
//
//   E2_MEV_FM          e²/4πε₀ = 1.43996 MeV·fm (CODATA 2018)
//   E_CHARGE_C         the elementary charge, 1.602176634e-19 C (exact)
//   AVOGADRO           6.02214076e23 /mol (exact)
//   BEAMS[id]          { name, csv, z, q, A, mass }
//       name: shown on the page, with the charge state (fully stripped: q = z); csv: the ASCII
//       name the CSV writes, one to one with name; z: nuclear charge; q: charge state, for
//       particles = charge ÷ (q·e); A: mass number; mass: nuclear rest energy, MeV.
//   ELEMENTS[id]       { name, Z, A, molarMass, density }
//       Z: atomic number; A: mass number of the (dominant) isotope; molarMass: g/mol;
//       density: g/cm³ (bulk).
//   touchingRadius(beamA, targetA) -> R = 1.2(A_beam^⅓ + A_target^⅓) + 2 fm
//
// Ticket 03 (the first Measurement) has only α and Au; ticket 04 adds p, ¹²C, ¹⁶O and Ag, Cu,
// Al, C (as pure ¹²C).
// Tested through nature.js (tests/unit/rutherford/nature.test.js).

export const E2_MEV_FM = 1.43996448;
export const E_CHARGE_C = 1.602176634e-19;
export const AVOGADRO = 6.02214076e23;

export const BEAMS = Object.freeze({
  // ⁴He nucleus: m_α c² = 3727.3794 MeV (CODATA 2018)
  alpha: Object.freeze({ name: 'α²⁺', csv: 'alpha2+', z: 2, q: 2, A: 4, mass: 3727.3794 }),
});

export const ELEMENTS = Object.freeze({
  // Gold: monoisotopic ¹⁹⁷Au; standard atomic weight 196.96657; bulk density 19.32 g/cm³
  Au: Object.freeze({ name: 'Gold', Z: 79, A: 197, molarMass: 196.96657, density: 19.32 }),
});

/**
 * The touching radius R (fm) for a beam nucleus of mass number beamA on a target nucleus of
 * targetA: the two nuclear radii, 1.2 A^⅓ fm each, plus about 2 fm for the strong force's reach.
 * Closer than R, Rutherford scattering no longer applies. The classical model draws it and stops
 * a path there; the nature engine's strong-absorption cutoff takes its grazing ℓ from it.
 */
export const touchingRadius = (beamA, targetA) => 1.2 * (Math.cbrt(beamA) + Math.cbrt(targetA)) + 2;
