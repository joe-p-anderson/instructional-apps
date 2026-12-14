// Rutherford Scattering Tool: the particle and element data both engines share (pure, no DOM;
// safe to import from Node). The nature engine (nature.js, the Counting Mode) and the classical
// model (the Trajectories Mode) each read this table; neither knows the other exists.
//
//   E2_MEV_FM          e²/4πε₀ = 1.43996 MeV·fm (CODATA 2018)
//   HBAR_C_MEV_FM      ħc = 197.3269804 MeV·fm (CODATA 2018)
//   E_CHARGE_C         the elementary charge, 1.602176634e-19 C (exact)
//   AVOGADRO           6.02214076e23 /mol (exact)
//   BEAMS[id]          { name, csv, z, q, A, mass }
//       name: shown on the page, with the charge state (fully stripped: q = z); csv: the ASCII
//       name the CSV writes, one to one with name; z: nuclear charge; q: charge state, for
//       particles = charge ÷ (q·e); A: mass number; mass: nuclear rest energy, MeV.
//       Ids: 'p', 'alpha', 'C12', 'O16'.
//   ELEMENTS[id]       { name, Z, A, molarMass, density, mass }
//       Z: atomic number; A: mass number of the (dominant) isotope, the one the kinematics
//       uses; molarMass: g/mol (the element's standard atomic weight; 12 for C, taken as pure
//       ¹²C); density: g/cm³ (bulk; amorphous carbon for C); mass: that isotope's nuclear rest
//       energy, MeV. Ids: 'Au', 'Ag', 'Cu', 'Al', 'C'.
//   ATOMIC_RADIUS_FM[Z] the element's atomic radius, fm, by Z (the Thomson atom's sphere): the
//       metallic radius for Au, Ag, Cu, Al; half the diamond C–C bond for C. LARGEST_ATOMIC_RADIUS_FM
//       is the largest of them (Ag, 1.445 Å).
//   touchingRadius(beamA, targetA) -> fm   R = 1.2(A_beam^⅓ + A_target^⅓) + 2 fm: the two nuclear radii plus about
//       2 fm for the strong force's reach. The classical model draws it; the nature engine's
//       strong-absorption cutoff takes its grazing ℓ from it.
//   TOUCHING_RADIUS    { r0: 1.2, reach: 2 } fm: R's tunable parameters, R = r0(A₁^⅓ + A₂^⅓) + reach.
//       Pinned by the nature engine's benchmarks (tests/unit/rutherford/partial-waves.test.js:
//       Farwell & Wegner's onset, the quarter point, diffraction spacing); the classical model
//       draws the same R.
//
// Nuclear rest energies: the atomic mass (AME2020, M. Wang et al., Chin. Phys. C 45, 030003
// (2021)) × 931.49410242 MeV/u, less Z electron masses (0.51099895 MeV), plus the electrons'
// total binding energy 14.4381 Z^2.39 + 1.55468e-6 Z^5.35 eV (D. Lunney et al., Rev. Mod. Phys.
// 75, 1021 (2003)). For p and α these agree with CODATA 2018's m_p and m_α to 0.1 keV.
// Tested through nature.js and kinematics.js (tests/unit/rutherford/).

export const E2_MEV_FM = 1.43996448;
export const HBAR_C_MEV_FM = 197.3269804;
export const E_CHARGE_C = 1.602176634e-19;
export const AVOGADRO = 6.02214076e23;

export const BEAMS = Object.freeze({
  // proton: m_p c² = 938.27208816 MeV (CODATA 2018)
  p: Object.freeze({ name: 'p⁺', csv: 'p+', z: 1, q: 1, A: 1, mass: 938.27208816 }),
  // ⁴He nucleus: m_α c² = 3727.3794 MeV (CODATA 2018)
  alpha: Object.freeze({ name: 'α²⁺', csv: 'alpha2+', z: 2, q: 2, A: 4, mass: 3727.3794 }),
  // ¹²C nucleus (12 u exactly)
  C12: Object.freeze({ name: '¹²C⁶⁺', csv: '12C6+', z: 6, q: 6, A: 12, mass: 11174.8643 }),
  // ¹⁶O nucleus (15.99491461957 u)
  O16: Object.freeze({ name: '¹⁶O⁸⁺', csv: '16O8+', z: 8, q: 8, A: 16, mass: 14895.0827 }),
});

export const ELEMENTS = Object.freeze({
  // Gold: monoisotopic ¹⁹⁷Au (196.96656879 u); standard atomic weight 196.96657; 19.32 g/cm³
  Au: Object.freeze({ name: 'Gold', Z: 79, A: 197, molarMass: 196.96657, density: 19.32, mass: 183433.3456 }),
  // Silver: ¹⁰⁷Ag (51.8 %, 106.9050916 u); standard atomic weight 107.8682; 10.49 g/cm³
  Ag: Object.freeze({ name: 'Silver', Z: 47, A: 107, molarMass: 107.8682, density: 10.49, mass: 99557.5899 }),
  // Copper: ⁶³Cu (69.2 %, 62.92959772 u); standard atomic weight 63.546; 8.96 g/cm³
  Cu: Object.freeze({ name: 'Copper', Z: 29, A: 63, molarMass: 63.546, density: 8.96, mass: 58603.7754 }),
  // Aluminium: monoisotopic ²⁷Al (26.98153841 u); 2.70 g/cm³
  Al: Object.freeze({ name: 'Aluminium', Z: 13, A: 27, molarMass: 26.9815384, density: 2.70, mass: 25126.5076 }),
  // Carbon, taken as pure ¹²C (12 u); amorphous carbon foil, 2.0 g/cm³ (NIST PSTAR/ASTAR's
  // "Carbon, Amorphous", the stopping-power table used)
  C: Object.freeze({ name: 'Carbon', Z: 6, A: 12, molarMass: 12, density: 2.0, mass: 11174.8643 }),
});

/**
 * Atomic radii, fm, by Z, for the Thomson sphere: the metallic radius (half the nearest-neighbour
 * distance in the metal; C. Kittel, Introduction to Solid State Physics, 8th ed., table 1.4)
 * for Au, Ag, Cu and Al, and for carbon half the C–C bond in diamond (1.545 Å).
 */
export const ATOMIC_RADIUS_FM = Object.freeze({ 79: 1.442e5, 47: 1.445e5, 29: 1.278e5, 13: 1.432e5, 6: 0.772e5 });
export const LARGEST_ATOMIC_RADIUS_FM = Math.max(...Object.values(ATOMIC_RADIUS_FM));

/**
 * The touching radius R (fm) for a beam nucleus of mass number beamA on a target nucleus of
 * targetA: the two nuclear radii, 1.2 A^⅓ fm each, plus about 2 fm for the strong force's reach.
 * Closer than R, Rutherford scattering no longer applies. The classical model draws it and stops
 * a path there; the nature engine's strong-absorption cutoff takes its grazing ℓ from it.
 */
export const TOUCHING_RADIUS = Object.freeze({ r0: 1.2, reach: 2 });
export const touchingRadius = (beamA, targetA) => TOUCHING_RADIUS.r0 * (Math.cbrt(beamA) + Math.cbrt(targetA)) + TOUCHING_RADIUS.reach;
