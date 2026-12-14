// Muon Time Dilation Tool: the physics (pure, no DOM; safe to import from Node). The main test
// seam (tests/unit/muons/engine.test.js).
//
// Energies are total energies in units of m_μc² (E = γ), unless a name says MeV.
//
//   M_MU_MEV, MU_JOULES               m_μc² in MeV and in J
//   IRON_TABLE                        the PDG CSDA range of muons in iron: [[T (MeV), R (g/cm²)], ...]
//   rangeInIron(E) -> g/cm²           CSDA range, log–log interpolated in kinetic energy T
//   energyForIronRange(R) -> E        its inverse
//   speedOf(E) -> v/c                 √(1 − 1/E²)
//   gammaOf(E) -> γ                   E
//   PLASTIC_GCM2                      the scintillator's iron equivalent (g/cm²)
//   LAYER, MAX_LAYERS                 one 3-in layer of iron bars ({ inches, cm, gcm2 }); 0–16 layers
//   ironOf(layers) -> { gcm2, ft }    the pile's thickness
//   energyBand(ironGcm2) -> { Elo, Ehi, vlo, vhi, gammaLo, gammaHi }
//                                     the Energy band: the muons that get through the iron and stop
//                                     in the plastic, Elo = E(iron) and Ehi = E(iron + plastic)
//   SITES, SITE_IDS                   the two Sites: { label, altitudeFt, pressureCmHg }
//   AIR_COLUMN_GCM2                   the air between them (g/cm²)
//   readSite(v), readLayers(v)        a Setup or saved value as a Site id, or as a whole number of
//                                     layers clamped to 0–MAX_LAYERS; null when it can't be read
//   summitSpectrum(E)                 the summit dN/dE (arbitrary units), smooth, flat below a few GeV
//   PAPER_SUMMIT_RATE, summitRate(ironGcm2) -> counts/h
//                                     ∫ dN/dE over the Energy band, normalized so 10 layers give 563/h
//   THROUGH_RATE                      through-going muons/s at each Site (21 and 19)
//   AIR_TABLE                         the PDG dE/dx of muons in air: [[T (MeV), dE/dx (MeV cm²/g)], ...]
//   DROP_M                            the height from Mt. Washington down to Cambridge (1907 m)
//   descend(E) -> { E, tUs, tauUs, survival }
//                                     a summit muon followed down through the air to Cambridge: its
//                                     sea-level energy, flight and proper times, exp(−τ/2.197 µs)
//   summitEnergyFor(E) -> E           the summit energy of a muon reaching Cambridge with energy E
//   seaLevelRate(ironGcm2) -> counts/h
//                                     the summit spectrum carried down to Cambridge (decay in flight)
//   countRate(site, layers) -> /h     the true-decay count rate an Exposure uses
//   TAU_PLUS_US, TAU_MINUS_US, CAPTURE_FRACTION, PLUS_TO_MINUS   decays at rest in the plastic
//
// The Exposure generator is exposure.js (it uses countRate, THROUGH_RATE and the decay constants).

import { readsAsNumber } from '../../framework/v1/tool.js';

export const M_MU_MEV = 105.6584;
export const MU_JOULES = M_MU_MEV * 1.602176634e-13;

// PDG muon table for iron (muE_iron_Fe.txt, D. E. Groom, N. V. Mokhov and S. I. Striganov,
// At. Data Nucl. Data Tables 78, 183 (2001)), 10 MeV to 10 GeV: kinetic energy T and CSDA range.
export const IRON_TABLE = Object.freeze([
  [10, 1.025], [12, 1.415], [14, 1.854], [17, 2.599], [20, 3.437], [25, 5.021], [30, 6.812],
  [35, 8.781], [40, 10.91], [45, 13.17], [50, 15.56], [55, 18.05], [60, 20.65], [70, 26.08],
  [80, 31.78], [90, 37.71], [100, 43.82], [120, 56.46], [140, 69.50], [170, 89.54], [200, 109.9],
  [250, 144.3], [300, 178.7], [350, 213.1], [400, 247.2], [450, 281.2], [500, 314.9], [550, 348.4],
  [600, 381.7], [700, 447.5], [800, 512.4], [900, 576.7], [1000, 640.2], [1200, 765.4],
  [1400, 888.5], [1700, 1070], [2000, 1248], [2500, 1539], [3000, 1825], [3500, 2106],
  [4000, 2383], [4500, 2657], [5000, 2928], [5500, 3196], [6000, 3462], [7000, 3989], [8000, 4509],
  [9000, 5023], [10000, 5532],
].map((row) => Object.freeze(row)));

const LOG = IRON_TABLE.map(([T, R]) => [Math.log(T), Math.log(R)]);

/** Piecewise-linear y(x) through sorted [x, y] pairs, extended along the end segments. */
function interpolate(pairs, x, xi, yi) {
  let k = 1;
  while (k < pairs.length - 1 && pairs[k][xi] < x) k += 1;
  const [a, b] = [pairs[k - 1], pairs[k]];
  return a[yi] + ((x - a[xi]) / (b[xi] - a[xi])) * (b[yi] - a[yi]);
}

export function rangeInIron(E) {
  const T = (E - 1) * M_MU_MEV;
  if (!(T > 0)) return 0;
  return Math.exp(interpolate(LOG, Math.log(T), 0, 1));
}

export function energyForIronRange(R) {
  if (!(R > 0)) return 1;
  return 1 + Math.exp(interpolate(LOG, Math.log(R), 1, 0)) / M_MU_MEV;
}

export const speedOf = (E) => Math.sqrt(Math.max(0, 1 - 1 / (E * E)));
export const gammaOf = (E) => E;

export const PLASTIC_GCM2 = 30;
const IRON_DENSITY = 7.874; // g/cm³
export const LAYER = Object.freeze({ inches: 3, cm: 7.62, gcm2: 7.62 * IRON_DENSITY });
export const MAX_LAYERS = 16;

export const ironOf = (layers) => ({ gcm2: layers * LAYER.gcm2, ft: (layers * LAYER.inches) / 12 });

export function energyBand(ironGcm2) {
  const Elo = energyForIronRange(ironGcm2);
  const Ehi = energyForIronRange(ironGcm2 + PLASTIC_GCM2);
  return { Elo, Ehi, vlo: speedOf(Elo), vhi: speedOf(Ehi), gammaLo: gammaOf(Elo), gammaHi: gammaOf(Ehi) };
}

export const SITES = Object.freeze({
  summit: Object.freeze({ label: 'Mt. Washington', altitudeFt: 6265, pressureCmHg: 60.0 }),
  cambridge: Object.freeze({ label: 'Cambridge', altitudeFt: 10, pressureCmHg: 76.0 }),
});
export const SITE_IDS = Object.freeze(Object.keys(SITES));

// The air between the Sites: 16.0 cmHg of pressure difference is 13.6 × 16.0 = 218 g/cm².
export const AIR_COLUMN_GCM2 = 218;

export const readSite = (v) => (SITE_IDS.includes(v) ? v : null);
export const readLayers = (v) => (readsAsNumber(v) ? Math.max(0, Math.min(MAX_LAYERS, Math.round(Number(v)))) : null);

// ── Rates ──
// The summit spectrum: a smooth differential spectrum dN/dE of vertical muons at mountain
// altitude, in arbitrary units, roughly flat in E below a few GeV and falling as E^−2.7 above.
// The knee is high enough that the spectrum is nearly flat across the bands the iron can select:
// then the wrong iron at Cambridge shows up as a wrong count, through the survival, instead of the
// spectrum's fall cancelling the survival's rise (with a 2.6 GeV knee, 9 layers counted as 6 did).
// SUMMIT_RATE_NORM scales it so the paper's band (10 layers at Mt. Washington) gives the paper's
// 563/h. That rate is what the counter sees from true decays: the electron-detection probability,
// μ⁻ capture, the mask and the sweep end are all folded into the normalization.

const SPECTRUM_KNEE = 50; // m_μc² (about 5.3 GeV)
export const summitSpectrum = (E) => 1 / (1 + (E / SPECTRUM_KNEE) ** 2.7);

/** ∫ f over [a, b], composite Simpson's rule. */
function integrate(f, a, b, n = 64) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i += 1) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

const bandIntegral = (ironGcm2) => { const { Elo, Ehi } = energyBand(ironGcm2); return integrate(summitSpectrum, Elo, Ehi); };
export const PAPER_SUMMIT_RATE = 563; // counts/h, 10 layers at Mt. Washington (Table I)
const SUMMIT_RATE_NORM = PAPER_SUMMIT_RATE / bandIntegral(ironOf(10).gcm2);

/** Counts/h from muons stopped in the plastic under ironGcm2 of iron at the summit. */
export const summitRate = (ironGcm2) => SUMMIT_RATE_NORM * bandIntegral(ironGcm2);

// Through-going muons per second crossing the scintillator (Sec. IV-G): each one sweeps the scope.
export const THROUGH_RATE = Object.freeze({ summit: 21, cambridge: 19 });

// ── The air between the Sites, and decay in flight ──
// PDG muon table for dry air at 1 atm (muE_air_dry_1_atm.txt, same source as IRON_TABLE),
// 10 MeV to 10 GeV: kinetic energy T and the total stopping power dE/dx (MeV cm²/g).
export const AIR_TABLE = Object.freeze([
  [10, 7.039], [12, 6.145], [14, 5.495], [17, 4.793], [20, 4.294], [25, 3.72], [30, 3.333],
  [35, 3.056], [40, 2.847], [45, 2.686], [50, 2.558], [55, 2.454], [60, 2.368], [70, 2.236],
  [80, 2.14], [90, 2.068], [100, 2.014], [120, 1.937], [140, 1.889], [170, 1.848], [200, 1.827],
  [250, 1.816], [300, 1.819], [350, 1.83], [400, 1.844], [450, 1.86], [500, 1.876], [550, 1.892],
  [600, 1.908], [700, 1.939], [800, 1.968], [900, 1.995], [1000, 2.021], [1200, 2.066],
  [1400, 2.106], [1700, 2.159], [2000, 2.203], [2500, 2.266], [3000, 2.318], [3500, 2.362],
  [4000, 2.401], [4500, 2.435], [5000, 2.465], [5500, 2.493], [6000, 2.517], [7000, 2.556],
  [8000, 2.588], [9000, 2.617], [10000, 2.642],
].map((row) => Object.freeze(row)));

const AIR_LOG = AIR_TABLE.map(([T, S]) => [Math.log(T), Math.log(S)]);

/** dE/dx in air, in m_μc² per g/cm², at total energy E (log–log interpolated in T). */
const airStopping = (E) => Math.exp(interpolate(AIR_LOG, Math.log(Math.max(1e-6, (E - 1) * M_MU_MEV)), 0, 1)) / M_MU_MEV;

const FT_M = 0.3048;
const C_M_PER_US = 299.792458;
export const DROP_M = (SITES.summit.altitudeFt - SITES.cambridge.altitudeFt) * FT_M; // 1907 m

// The atmosphere: the shape of the standard (ISA troposphere) pressure p(z) ∝ (1 − Lz/T₀)^5.256,
// scaled so the two Sites sit at 60.0 and 76.0 cmHg, i.e. 218 g/cm² of air between them.
const isa = (zM) => (1 - (0.0065 * zM) / 288.15) ** 5.25588;
const Z_SUMMIT = SITES.summit.altitudeFt * FT_M;
const Z_SEA = SITES.cambridge.altitudeFt * FT_M;
/** Air crossed (g/cm²) by a vertical muon from the summit down to altitude z (m). */
const airBelowSummit = (zM) => (AIR_COLUMN_GCM2 * (isa(zM) - isa(Z_SUMMIT))) / (isa(Z_SEA) - isa(Z_SUMMIT));

const FLIGHT_STEPS = 400;
// In flight both charges decay with the free lifetime (no capture in air).
const TAU_FLIGHT_US = 2.197;

/**
 * Follow a vertical muon through the air between the Sites, from its energy at one end to the
 * other: down (from the summit energy) or up (back from a sea-level energy). Each altitude step
 * loses (or, going up, gains back) dE/dx × the air in it, and adds dt = dz/v and dτ = dt/γ
 * (midpoint rule).
 */
function fly(E0, dir) {
  const zs = Array.from({ length: FLIGHT_STEPS + 1 }, (_, i) => Z_SUMMIT + ((Z_SEA - Z_SUMMIT) * i) / FLIGHT_STEPS);
  if (dir < 0) zs.reverse();
  let E = E0; let t = 0; let tau = 0;
  for (let i = 0; i < FLIGHT_STEPS; i += 1) {
    const dX = airBelowSummit(zs[i + 1]) - airBelowSummit(zs[i]); // > 0 going down, < 0 going up
    const Emid = Math.max(1, E - airStopping(E) * dX / 2);
    const dt = Math.abs(zs[i + 1] - zs[i]) / (speedOf(Emid) * C_M_PER_US);
    t += dt;
    tau += dt / gammaOf(Emid);
    E = Math.max(1, E - airStopping(Emid) * dX);
  }
  return { E, tUs: t, tauUs: tau, survival: Math.exp(-tau / TAU_FLIGHT_US) };
}

/**
 * A muon at the summit with total energy E, followed down to Cambridge: its sea-level energy E,
 * flight time tUs and proper time tauUs (µs), and its chance of surviving, exp(−τ/2.197 µs).
 * A muon that stops in the air has E = 1.
 */
export const descend = (Esummit) => fly(Esummit, +1);

/** The summit energy of a muon that reaches Cambridge with total energy Esea. */
export const summitEnergyFor = (Esea) => fly(Esea, -1).E;

/**
 * Counts/h from muons stopped in the plastic under ironGcm2 of iron at Cambridge: the summit
 * spectrum at each sea-level energy's summit energy, × the Jacobian dE_summit/dE_sea (for a fixed
 * air column, the ratio of the air's dE/dx at the two energies), × the survival. Same normalization
 * as the summit rate; not normalized to the paper's 408.
 */
export function seaLevelRate(ironGcm2) {
  const { Elo, Ehi } = energyBand(ironGcm2);
  const f = (E) => {
    const up = fly(E, -1);
    return summitSpectrum(up.E) * (airStopping(up.E) / airStopping(E)) * up.survival;
  };
  return SUMMIT_RATE_NORM * integrate(f, Elo, Ehi, 16);
}

/** Counts/h from true decays for an Exposure at `site` under `layers` of iron. */
export const countRate = (site, layers) => (site === 'cambridge' ? seaLevelRate : summitRate)(ironOf(layers).gcm2);

// ── Decays at rest in the plastic ──
// μ⁺ decay with the free lifetime. A μ⁻ can also be captured by a carbon nucleus, which gives no
// decay electron; capture shortens its effective lifetime to τ⁺(1 − capture fraction), so the
// paper's 2.03 µs means a capture fraction of 1 − 2.03/2.197, about 8%.
export const TAU_PLUS_US = 2.197;
export const TAU_MINUS_US = 2.03;
export const CAPTURE_FRACTION = 1 - TAU_MINUS_US / TAU_PLUS_US;
export const PLUS_TO_MINUS = 1.25; // μ⁺/μ⁻ at these energies
