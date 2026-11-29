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
//   MODELS, model(id)                     the Model table: per Model its label, note, Fizeau drag
//       coefficient drag(n) and normalized M–M factor mm
//   labSpeed(m, n, v) -> m/s              light's lab speed in water moving at v under Model m
//   FIZEAU                                the historical Fizeau setup { L, n, lambda, vMax }
//   fizeauShift(m, { v, n, L, lambda })   Fizeau's reversal shift ΔN_rev (fringes), exact in v
//   fizeauLine(f, setup) -> fringes/(m/s) the plotted line's slope for a drag coefficient f,
//       8Ln²f/(λc); dragOfLine(slope, setup) is its inverse
//
// Extension points (later tickets): the M–M shift, noisy readings with an injectable random
// source, M–M normalization and CSV text.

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

// ── Models ──

const fresnelDrag = (n) => 1 - 1 / (n * n);

/**
 * The four Models, in display order. Each: { id, label, short, strawman, note, drag(n), mm }.
 *   label     the Model's name in the Tool, with "(strawman)" on the two strawmen
 *   short     a compact name for a plot legend
 *   note      a sentence or two shown with the Model ('' when it has none)
 *   drag(n)   Fizeau's drag coefficient f at refractive index n
 *   mm        the normalized Michelson–Morley shift: peak-to-peak over 2Lv²/(λc²), 1 or 0
 */
export const MODELS = Object.freeze([
  {
    id: 'stationary', label: 'Stationary aether, no drag (strawman)', short: 'Stationary (strawman)',
    strawman: true, note: '', drag: () => 0, mm: 1,
  },
  {
    id: 'total', label: 'Total drag by all matter (strawman)', short: 'Total drag (strawman)',
    strawman: true,
    note: 'Not historical Stokes. Stokes’s dragged aether (1845) was given Fresnel’s coefficient inside '
      + 'moving bodies, so it survives both experiments here. It fell to stellar aberration (Lorentz, '
      + '1886) and later to rotating-frame experiments.',
    drag: () => 1, mm: 0,
  },
  {
    id: 'fresnel', label: 'Fresnel partial drag', short: 'Fresnel',
    strawman: false, note: '', drag: fresnelDrag, mm: 1,
  },
  {
    id: 'lorentz', label: 'Lorentz (contraction + Fresnel drag) / Einstein', short: 'Lorentz / Einstein',
    strawman: false,
    note: 'Lorentz and Einstein agree on every experiment here; they differ in what they explain.',
    drag: fresnelDrag, mm: 0,
  },
].map((m) => Object.freeze(m)));

/** The Model with this id, or undefined. */
export const model = (id) => MODELS.find((m) => m.id === id);

// ── Light in moving water, and Fizeau's experiment ──

const modelOf = (m) => (typeof m === 'string' ? model(m) : m);

/**
 * The lab speed (m/s) of light in a medium of index n moving at v (m/s, signed: + along the
 * light) under Model m (a Model or its id): Stationary c/n, Total drag c/n + v, Fresnel
 * c/n + fv, Lorentz/Einstein the exact relativistic sum (c/n + v)/(1 + v/(nc)).
 */
export function labSpeed(m, n, v) {
  return C / n + drift(m, n, v);
}

// labSpeed − c/n, worked out so it keeps full precision at small v (Fizeau's shift is the
// difference of two such drifts; subtracting two lab speeds near c/n would lose ~8 digits).
// Lorentz/Einstein: (c/n + v)/(1 + v/(nc)) − c/n = v(1 − 1/n²)/(1 + v/(nc)).
function drift(m, n, v) {
  switch (modelOf(m)?.id) {
    case 'stationary': return 0;
    case 'total': return v;
    case 'fresnel': return fresnelDrag(n) * v;
    case 'lorentz': return (fresnelDrag(n) * v) / (1 + v / (n * C));
    default: throw new Error(`aether: unknown Model '${m}'`);
  }
}

/** The historical Fizeau setup: tube length L (m, each of two), water's n, λ (m), top speed (m/s). */
export const FIZEAU = Object.freeze({ L: 1.487, n: 1.333, lambda: 526e-9, vMax: 7.06 });

/**
 * Fizeau's reversal shift ΔN_rev (fringes) for Model m at water speed v: the fringe shift when
 * the flow is reversed. One beam runs with the flow through both tubes (2L), the other against
 * it; their travel-time difference Δt gives cΔt/λ fringes, and reversing the flow swaps the
 * beams, so ΔN_rev = 2cΔt/λ. Exact in v; to first order 8Ln²fv/(λc).
 * setup: { v (m/s), n, L (m), lambda (m) }.
 */
export function fizeauShift(m, { v, n, L, lambda }) {
  const up = labSpeed(m, n, v); const down = labSpeed(m, n, -v);
  const dt = (2 * L * (drift(m, n, v) - drift(m, n, -v))) / (up * down); // against − with
  return (2 * C * dt) / lambda;
}

// ── Normalization: a dimensionless prediction to the fringe line the plot draws ──

/** The slope (fringes per m/s) of the ΔN_rev-vs-v line for drag coefficient f: 8Ln²f/(λc). */
export function fizeauLine(f, { n, L, lambda }) {
  return (8 * L * n * n * f) / (lambda * C);
}

/** The drag coefficient f whose line has this slope (fringes per m/s): fizeauLine's inverse. */
export function dragOfLine(slope, { n, L, lambda }) {
  return (slope * lambda * C) / (8 * L * n * n);
}
