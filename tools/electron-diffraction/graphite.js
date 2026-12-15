// Electron Diffraction Tool: graphite's spots in the Transmission Mode (pure, no DOM; safe to
// import from Node). Callers import it through ./engine.js.
//
// A Flake is one very thin graphite crystal lying flat across the beam, turned by `rotation`
// degrees about it. One layer's honeycomb has a = 0.246 nm, with its a-axis along x on the
// detector at rotation 0.
//
// The model (spec "Engine: graphite"):
// - Spots. Each reflection (hk) sends six spots, along the normals to its planes: (10) and (20)
//   at 30° + 60°k, (11) at 0° + 60°k, all turned with the Flake. A Flake shows all its spots at
//   once (being only a few layers thick and slightly tilted; the page says "very thin").
// - Position. 2d sin θ = λ (relativistic λ) and R = L tan 2θ on a flat detector, R in units of L.
// - Strength. Kinematic, |F|² for one honeycomb layer: two carbon atoms at 0 and (⅓, ⅔), so
//   F = f_C(s) (1 + e^{2πi(h + 2k)/3}), giving |F|² = f² for (10) and (20) and 4f² for (11),
//   with f_C(s) carbon's electron scattering factor at s = 1/(2d) (Peng et al., Acta Cryst. A52,
//   257 (1996), five Gaussians). Normalised to 1 for (10); about 1 : 0.89 : 0.14. No Debye–Waller
//   factor, no diffuse background, the same at every V.
//
//   GRAPHITE                     fixed numbers: a, the reflections' ids, the Mode's voltage range
//                                (volts: 2–5 kV, the bench tube's), the detector's half-angle
//   reflection(id)               { id, d, first, strength } for '10', '11' or '20'
//   flakeSpots(V, rotation)      every spot of one Flake: [{ reflection, k, angle, twoTheta, R,
//                                strength }], angle and twoTheta in degrees, R in units of L
//   FILM                         the numbers of Flakes a film may hold: 1, 3, 10, 100, 1000
//   flakeRotations(n, rotation)  the n Flakes' rotations: the selected Flake's first, at
//                                `rotation`; the others at random rotations from a fixed seed, the
//                                same on every call (so a share link gives the same pattern)
//   filmSpots(V, n, rotation)    every spot of the film: flakeSpots of each Flake, with `flake`
//                                its index (0 the selected Flake)
//
// A film of many Flakes is the same Flake's spots at each Flake's rotation: every spot of a
// reflection lies on one circle, its Debye ring.

import { wavelength } from './wavelength.js';

const A = 0.246; // nm
const deg = (r) => (r * 180) / Math.PI;

// Carbon's electron scattering factor (Peng et al. 1996): f(s) = Σ a e^{−b s²}, s = sin θ / λ in 1/Å.
const CARBON = { a: [0.0893, 0.2563, 0.757, 1.0487, 0.3575], b: [0.2465, 1.71, 6.4094, 18.6113, 50.2523] };
const carbon = (s) => CARBON.a.reduce((f, a, i) => f + a * Math.exp(-CARBON.b[i] * s * s), 0);

/** |F|² of one honeycomb layer for (hk): atoms at 0 and (⅓, ⅔) in the cell. */
function layerIntensity(h, k, d) {
  const phase = (2 * Math.PI * (h + 2 * k)) / 3;
  const geometry = (1 + Math.cos(phase)) ** 2 + Math.sin(phase) ** 2; // |1 + e^{iφ}|²
  return geometry * carbon(1 / (2 * d * 10)) ** 2; // d in nm → Å
}

const PLANES = [
  { id: '10', h: 1, k: 0, d: (A * Math.sqrt(3)) / 2, first: 30 },
  { id: '11', h: 1, k: 1, d: A / 2, first: 0 },
  { id: '20', h: 2, k: 0, d: (A * Math.sqrt(3)) / 4, first: 30 },
];
const UNIT = layerIntensity(1, 0, PLANES[0].d);
const REFLECTIONS = Object.freeze(Object.fromEntries(PLANES.map(({ id, h, k, d, first }) =>
  [id, Object.freeze({ id, d, first, strength: layerIntensity(h, k, d) / UNIT })])));

/** Fixed numbers of graphite and the Transmission Mode's beam and detector. */
export const GRAPHITE = Object.freeze({
  a: A,
  reflections: Object.freeze(['10', '11', '20']),
  volts: Object.freeze({ min: 2000, max: 5000 }), // the bench tube's range (instructor, 2026-12-15)
  detectorHalfAngle: 15.5, // degrees of 2θ from the beam to the detector's edge: holds (20) at 2 kV
});

export function reflection(id) {
  const r = REFLECTIONS[id];
  if (!r) throw new Error(`graphite: no reflection (${id})`);
  return r;
}

export function flakeSpots(V, rotation = 0) {
  const spots = [];
  for (const id of GRAPHITE.reflections) {
    const { d, first, strength } = REFLECTIONS[id];
    const twoTheta = 2 * Math.asin(wavelength(V) / (2 * d));
    const R = Math.tan(twoTheta);
    for (let k = 0; k < 6; k++) spots.push({ reflection: id, k, angle: first + 60 * k + rotation, twoTheta: deg(twoTheta), R, strength });
  }
  return spots;
}

/** The numbers of Flakes a film may hold. */
export const FILM = Object.freeze({ counts: Object.freeze([1, 3, 10, 100, 1000]) });

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEED = 397; // its first few Flakes are well spread (ticket 01's mockup)
const OTHERS = (() => { const rnd = mulberry32(SEED); return Object.freeze(Array.from({ length: 999 }, () => rnd() * 360)); })();

export function flakeRotations(n, rotation = 0) {
  return [rotation, ...OTHERS.slice(0, Math.max(0, n - 1))];
}

export function filmSpots(V, n, rotation = 0) {
  return flakeRotations(n, rotation).flatMap((turn, flake) => flakeSpots(V, turn).map((s) => ({ ...s, flake })));
}
