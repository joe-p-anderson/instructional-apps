// Semiconductors Tool: the band engine, the Tool's only source of physics. Pure, no DOM, so it
// runs in Node. It works in qualitative, dimensionless units tuned for the picture rather than
// for silicon data: energies in eV-like units (the vacuum level at 0), spacings in Å-like units.
//
// Atoms (level splitting):
//   ATOMIC_LEVELS                 the single-atom levels, lowest first: [{ id, E, t }], where E is
//       the level (eV) and t its coupling to a neighbour at the crystal spacing (eV)
//   A_CRYSTAL, A_MIN, A_MAX       the real crystal spacing and the spacing range (Å); the gap stays
//       open across the whole range
//   MANY                          the atom count for "many" (Infinity): the levels merge into bands
//   coupling(level, a) -> t       the neighbour coupling at spacing a (eV); it grows as a shrinks
//   splitLevels(N, a) -> { N, spacing, many, bands: [{ atomic, levels, bottom, top, width }], gap }
//       N atoms in a row at spacing a (clamped into [A_MIN, A_MAX]; N < 1 counts as 1). Each
//       atomic level splits into N levels (a nearest-neighbour chain: E0 − 2t cos(kπ/(N+1)),
//       k = 1 … N), lowest first, spreading as a shrinks. At MANY, levels is [] and bottom/top
//       are the band extents, E0 ± 2t. gap is the space between the top of the lowest group of
//       levels (or band) and the bottom of the next (eV, ≥ 0).
//   wellPotential(x, centres) -> V   the row's potential energy at x (eV, ≤ 0): a well at each
//       centre (Å), overlapping as they close in, so the barriers between atoms drop
//
// Later tickets add Bulk statistics, tilt and the junction profile here.

export const ATOMIC_LEVELS = Object.freeze([
  Object.freeze({ id: 'lower', E: -8, t: 0.65 }),
  Object.freeze({ id: 'upper', E: -4, t: 0.8 }),
]);

export const A_CRYSTAL = 2.35;
export const A_MIN = 2.15;
export const A_MAX = 6;
export const MANY = Infinity;

const DECAY = 0.8; // Å: the coupling falls by e over this much extra spacing
const WELL_DEPTH = 12; // eV
const WELL_WIDTH = 0.6; // Å

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clampSpacing = (a) => clamp(Number.isFinite(a) ? a : A_CRYSTAL, A_MIN, A_MAX);

export function coupling(level, a) {
  return level.t * Math.exp(-(clampSpacing(a) - A_CRYSTAL) / DECAY);
}

export function splitLevels(N, a) {
  const spacing = clampSpacing(a);
  const n = N === MANY ? MANY : Math.max(1, Math.round(Number(N) || 1));
  const many = n === MANY;
  const bands = ATOMIC_LEVELS.map((atomic) => {
    const t = coupling(atomic, spacing);
    if (many) return { atomic, levels: [], bottom: atomic.E - 2 * t, top: atomic.E + 2 * t, width: 4 * t };
    const levels = n === 1 ? [atomic.E]
      : Array.from({ length: n }, (_, i) => atomic.E - 2 * t * Math.cos(((i + 1) * Math.PI) / (n + 1)));
    const bottom = levels[0];
    const top = levels[levels.length - 1];
    return { atomic, levels, bottom, top, width: top - bottom };
  });
  const gap = Math.max(0, bands[1].bottom - bands[0].top);
  return { N: n, spacing, many, bands, gap };
}

export function wellPotential(x, centres) {
  let V = 0;
  for (const c of centres) V -= WELL_DEPTH / (1 + ((x - c) / WELL_WIDTH) ** 2);
  return V;
}
