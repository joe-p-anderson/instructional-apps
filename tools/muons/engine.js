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
export const readLayers = (v) => (v !== null && v !== '' && Number.isFinite(Number(v))
  ? Math.max(0, Math.min(MAX_LAYERS, Math.round(Number(v)))) : null);
