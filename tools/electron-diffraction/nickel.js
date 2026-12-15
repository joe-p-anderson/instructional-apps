// Electron Diffraction Tool: the nickel lobe of the Davisson–Germer Mode (pure, no DOM; safe to
// import from Node). Callers import it through ./engine.js.
//
// The experiment: electrons at normal incidence on a nickel (111) face; a collector on an arm in
// one fixed plane, at φ from the incoming beam (20°–90°); the crystal turns about the beam
// (azimuth, degrees; 0 is the preset, the 54 V direction).
//
// The model (spec "Engine: the nickel lobe"):
// - Angle. Surface rows D = 0.215 nm apart give parallel momentum G = 2π/D, kept on leaving the
//   crystal, so the lobe leaves at sin φ = λ/D (vacuum λ, relativistic). It exists only once
//   λ < D (k > G), above about 32.5 V; below that the wave is evanescent.
// - Strength. The sum of waves from successive (111) layers, 0.2034 nm apart, each weaker by
//   LAYER_RATIO. Inside the crystal the electron has V + INNER_POTENTIAL, so wave number K; the
//   incoming wave goes down at K and the lobe comes up at √(K² − G²), giving each deeper layer a
//   phase lag d(K + √(K² − G²)). The fcc stacking shifts each layer sideways by a third of a row
//   spacing, adding ±⅓ cycle per layer for the six first-set lobes, alternately + and − around
//   the azimuth: three-fold, not six-fold. Strength is |Σ|² normalised to 1 when all layers are in
//   step; at the preset azimuth that is near 54 V and again near 105 V; the other three directions
//   come into step near 69 V.
// - The second set of surface rows, D/√3 = 0.124 nm apart, 30° in azimuth from the first: its
//   six lobes exist above about 98 V, and their stacking phase is zero (a whole cycle), so they
//   are six-fold. They are included; at the preset azimuth they never reach the collector.
// - Shape. Each lobe is a Gaussian in parallel momentum (LOBE_WIDTH along its row direction,
//   LOBE_SPREAD across), opened smoothly over the first few volts past its threshold and faded
//   at grazing exit; a diffuse background BACKGROUND·cos φ is added. The peak scale makes the
//   54 V lobe read about 3.9 of the meter's 5.
// - Noise (measuredCurrent): Gaussian, from an injected uniform random source, about 1 % of the
//   54 V peak there, growing as the square root of the current.
// Neither the inner potential nor the stacking shift is named on the page (instructor's decision).

import { wavelength } from './wavelength.js';

const rad = (d) => (d * Math.PI) / 180;

/** Fixed numbers of the nickel crystal and the collector, for the Mode to show and draw. */
export const NICKEL = Object.freeze({
  D: 0.215, // nm, the surface row spacing given on the page
  layerSpacing: 0.2034, // nm, between (111) layers
  presetAzimuth: 0, // degrees, the 54 V direction
  phiMin: 20, // degrees, the arm's range
  phiMax: 90,
  vMin: 20, // V, the accelerating voltage's range
  vMax: 110,
  meterFull: 5, // the dial's full scale, arbitrary units
});

const INNER_POTENTIAL = 13; // V
const LAYER_RATIO = 0.5; // each layer's wave against the one above
const LOBE_WIDTH = 2.4; // 1/nm, Gaussian σ of a lobe in parallel momentum along its rows' normal
const LOBE_SPREAD = 5; // 1/nm, the same across it
const OPENING = 4; // V, how far past threshold a lobe takes to open
const GRAZING = 0.18; // cos φ at which a lobe fades out toward grazing exit
const BACKGROUND = 0.5; // the diffuse current at φ → 0
const PEAK = 3.6; // the lobe's scale on the dial
const NOISE = 0.02; // σ = NOISE·√(i + 0.05): 0.04 (1 %) at the 54 V peak

const G1 = (2 * Math.PI) / NICKEL.D; // 1/nm, the first set of rows
const G2 = Math.sqrt(3) * G1; // 1/nm, the second set, D/√3 apart

/** Wave number for an electron of V volts, in 1/nm. */
const waveNumber = (V) => (2 * Math.PI) / wavelength(V);

/**
 * How far each layer's wave lags the one above, in cycles, for a lobe from rows of parallel
 * momentum G with a stacking phase of `shift` cycles per layer.
 */
function layerLag(V, G, shift) {
  const K = waveNumber(V + INNER_POTENTIAL);
  return (NICKEL.layerSpacing * (K + Math.sqrt(Math.max(0, K * K - G * G)))) / (2 * Math.PI) + shift;
}

/** |Σ rⁿ e^{2πi n lag}|², normalised to 1 when every layer is in step. */
function inStep(lag) {
  const r = LAYER_RATIO;
  return (1 - r) ** 2 / (1 + r * r - 2 * r * Math.cos(2 * Math.PI * lag));
}

/** The six lobes of each set of rows: azimuth of each (degrees) and its stacking phase. */
const LOBES = [
  ...Array.from({ length: 6 }, (_, j) => ({ G: G1, at: 60 * j, shift: j % 2 ? 1 / 3 : -1 / 3 })),
  ...Array.from({ length: 6 }, (_, j) => ({ G: G2, at: 30 + 60 * j, shift: 0 })),
];

/** 0 below the rows' threshold (k ≤ G), opening smoothly to 1 a few volts above it. */
function opening(V, G) {
  const threshold = (G / (2 * Math.PI)) ** 2 * wavelength(1) ** 2; // volts, near enough (non-relativistic)
  return V > threshold ? 1 - Math.exp(-(((V - threshold) / OPENING) ** 2)) : 0;
}

/** The noise-free collector current, in the dial's arbitrary units. */
export function collectorCurrent(V, phi, azimuth) {
  const k = waveNumber(V);
  const p = k * Math.sin(rad(phi)); // parallel momentum toward the collector
  const cos = Math.cos(rad(phi));
  let lobes = 0;
  for (const lobe of LOBES) {
    const open = opening(V, lobe.G);
    if (!open) continue;
    const a = rad(azimuth - lobe.at);
    const along = p * Math.cos(a) - lobe.G;
    const across = p * Math.sin(a);
    lobes += open * inStep(layerLag(V, lobe.G, lobe.shift))
      * Math.exp(-(along ** 2) / (2 * LOBE_WIDTH ** 2) - across ** 2 / (2 * LOBE_SPREAD ** 2));
  }
  return BACKGROUND * cos + PEAK * lobes * (1 - Math.exp(-((cos / GRAZING) ** 2)));
}

const wrap = (x) => x - Math.round(x); // cycles, into [-½, ½]

/**
 * The layer waves of the first-set lobe nearest the collector's plane, for the Display's window:
 * how the waves from the top `count` (111) layers add as they leave along the lobe. The engine's
 * own layer sum: its strength is the one that sets the lobe in collectorCurrent. Null below the
 * lobe's threshold (no lobe leaves the crystal).
 *   { lag            cycles each layer lags the one above, wrapped into [-½, ½]
 *     layers         [{ amplitude, lag }] from the top layer down: amplitude rⁿ (the top layer 1),
 *                    lag n·lag cycles
 *     total          { amplitude, lag } the sum of every layer (all of them, not only `count`)
 *     maxAmplitude   the sum's amplitude when every layer is in step
 *     strength       (total.amplitude / maxAmplitude)², 1 in step
 *     offPlane       degrees the lobe points to the side of the collector's plane (0–30) }
 */
export function layerWaves(V, azimuth, count = 4) {
  if (!opening(V, G1)) return null;
  const j = ((Math.round(azimuth / 60) % 6) + 6) % 6;
  const lobe = LOBES[j];
  const lag = wrap(layerLag(V, lobe.G, lobe.shift));
  const r = LAYER_RATIO;
  const a = 2 * Math.PI * lag;
  const re = 1 - r * Math.cos(a);
  const im = r * Math.sin(a);
  return {
    lag,
    layers: Array.from({ length: count }, (_, n) => ({ amplitude: r ** n, lag: n * lag })),
    total: { amplitude: 1 / Math.hypot(re, im), lag: Math.atan2(im, re) / (2 * Math.PI) },
    maxAmplitude: 1 / (1 - r),
    strength: inStep(lag),
    offPlane: Math.abs(azimuth - 60 * Math.round(azimuth / 60)),
  };
}

/**
 * The current as the needle would see it: collectorCurrent plus Gaussian noise (Box–Muller)
 * drawn from random(), a uniform source in [0, 1), never below zero.
 */
export function measuredCurrent(V, phi, azimuth, random) {
  const i = collectorCurrent(V, phi, azimuth);
  const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return Math.max(0, i + z * NOISE * Math.sqrt(i + 0.05));
}
