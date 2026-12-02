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
//   MIRROR_TILT, fringeSpacing(lambda) -> mm   the fringe spacing in the eyepiece's focal plane
//       for wavelength lambda (m), in mm (the micrometer's unit, the one non-SI result here):
//       λ/(2·MIRROR_TILT), so it is proportional to λ; 0.25 mm at 400 nm, 0.4375 mm at 700 nm
//   lengthFringes(mm, lambda) -> fringes  a micrometer length (mm) in fringes: mm ÷ the spacing
//   whiteLightIntensity(x, offset, lambda0) -> 0..1   the white-light pattern: the mean of the
//       monochrome patterns of WHITE_LIGHT's wavelengths (400 to 700 nm), with x and offset in
//       fringes of the reference wavelength lambda0 (m, default 550 nm). Every colour is bright
//       at x = offset (zero path difference), so that is the one full-contrast central
//       maximum; away from it the colours drift out of step and the contrast washes out
//       within a few fringes
//
//   MODELS, model(id)                     the Model table: per Model its label, note, Fizeau drag
//       coefficient drag(n) and normalized M–M factor mm
//   labSpeed(m, n, v, earth?) -> m/s      light's lab speed in water moving at v under Model m
//   aetherDrift(m, n, v, earth?) -> { along, across } | null   the aether's lab-frame drift (m/s)
//       in water moving at v under Model m, along and across the light; null for Lorentz/Einstein.
//       earth (optional) is Earth's velocity E through the aether, the aether wind's source
//   earthVelocity(speed, psi) -> { along, across }  E at speed (m/s), psi degrees from the light
//   FIZEAU                                the historical Fizeau setup { L, n, lambda, vMax }
//   fizeauShift(m, { v, n, L, lambda })   Fizeau's reversal shift ΔN_rev (fringes), exact in v
//   fizeauLine(f, setup) -> fringes/(m/s) the plotted line's slope for a drag coefficient f,
//       8Ln²f/(λc); dragOfLine(slope, setup) is its inverse; fizeauLengthLine(f, setup) -> mm/(m/s)
//       is that slope × fringeSpacing(λ), the line in the drum's mm
//   MM                                    the historical Michelson–Morley setup { L, v, lambda, phi }
//   mmShift(m, theta, { L, v, lambda, phi }) the M–M fringe shift ΔN(θ) (fringes), exact in v
//   mmPeakToPeak(k, setup) -> fringes     the curve's peak-to-peak for a normalized M–M
//       prediction k, k·2Lv²/(λc²); mmFactor(pp, setup) is its inverse
//   noisyReading(nature, sigma, random) a reading: nature + Gaussian noise of sd sigma, from an
//       injectable uniform source (default Math.random)
//   csvText(title, parts, cols, rows)     Copy CSV's text: a '# ' header line, column names, rows;
//       fizeauCsv(readings, { L, lambda, n }) is the Fizeau one (v (m/s), shift on reversal (mm))
//       and mmCsv(readings, { L, lambda, v }) the M–M one (mark, θ (degrees), reading (mm))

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

/**
 * The fixed mirror tilt (rad) that sets the fringe spacing in the eyepiece. Chosen so a fringe is
 * a few tenths of a mm and, at the eyepiece's PX_PER_MM, about 100 to 175 px across 400 to 700 nm.
 */
export const MIRROR_TILT = 0.8e-3;

/** The fringe spacing (mm) in the eyepiece at wavelength lambda (m): λ/(2·MIRROR_TILT). */
export function fringeSpacing(lambda) {
  return (lambda / (2 * MIRROR_TILT)) * 1e3;
}

/** A micrometer length (mm) in fringes at wavelength lambda (m): the length ÷ the spacing. */
export function lengthFringes(mm, lambda) {
  return mm / fringeSpacing(lambda);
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
 * c/n + fv, Lorentz/Einstein the exact relativistic sum (c/n + v)/(1 + v/(nc)). With Earth's
 * velocity `earth` through the aether (optional, { along, across } m/s), an aether Model's light
 * also runs with the aether wind's part along the light (aetherDrift); Lorentz/Einstein ignores it.
 */
export function labSpeed(m, n, v, earth) {
  return C / n + drift(m, n, v) - windShare(m, n) * (earth?.along ?? 0);
}

// The share of the aether wind −E that blows through the water under Model m: Stationary all
// of it, Fresnel 1 − f (the aether the water does not drag), Total drag none (Earth drags its
// aether), Lorentz/Einstein none (no aether).
function windShare(m, n) {
  switch (modelOf(m)?.id) {
    case 'stationary': return 1;
    case 'fresnel': return 1 - fresnelDrag(n);
    default: return 0;
  }
}

/**
 * Earth's velocity E through the aether, as { along, across } the light (m/s): `speed` at `psi`
 * degrees from the light's direction, in the plane of the picture (90° is across, to the
 * light's left with y up).
 */
export function earthVelocity(speed, psi) {
  const a = (psi * Math.PI) / 180;
  return { along: speed * Math.cos(a), across: speed * Math.sin(a) };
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

/**
 * The aether's lab-frame drift (m/s) in a medium of index n moving at v (m/s, + along the light)
 * under Model m (a Model or its id), as a vector { along, across } the light: Stationary none,
 * Total drag v, Fresnel fv = (1 − 1/n²)v. Lorentz/Einstein has no aether: null. With Earth's
 * velocity `earth` through the aether (optional, { along, across } m/s; earthVelocity) a wind
 * −E adds: Stationary drifts at −E, Fresnel at fv − (1 − f)E, Total drag still at v (Earth
 * drags its aether). An aether Model's light runs at c/n + along (labSpeed).
 */
export function aetherDrift(m, n, v, earth) {
  const id = modelOf(m)?.id;
  if (id === 'lorentz') return null;
  const k = windShare(id, n);
  // + 0 turns −0 (no drift, v < 0, or no wind) into 0
  return { along: drift(id, n, v) - k * (earth?.along ?? 0) + 0, across: -k * (earth?.across ?? 0) + 0 };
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

/**
 * The same line as the eyepiece shows it (mm per m/s): fizeauLine × the fringe spacing at λ. The
 * spacing grows with λ as the fringe count falls, so the length does not depend on λ.
 */
export function fizeauLengthLine(f, setup) {
  return fizeauLine(f, setup) * fringeSpacing(setup.lambda);
}

/** The drag coefficient f whose line has this slope (fringes per m/s): fizeauLine's inverse. */
export function dragOfLine(slope, { n, L, lambda }) {
  return (slope * lambda * C) / (8 * L * n * n);
}

// ── Michelson–Morley ──

/**
 * The historical Michelson–Morley setup (1887): each arm's light path L (m, folded by repeated
 * reflections), the aether wind v (m/s, Earth's orbital speed only), λ (m), and the wind's fixed
 * azimuth phi (rad) in the lab: the slab angle θ at which arm 1 points along the wind.
 */
export const MM = Object.freeze({ L: 11, v: 30e3, lambda: 550e-9, phi: 0 });

/**
 * The M–M fringe shift ΔN(θ) (fringes) for Model m with the slab turned to θ (rad): c(t₁ − t₂)/λ,
 * from the exact round-trip times of arm 1 (at θ) and arm 2 (at θ + 90°), each of length L, in an
 * in-plane aether wind v at azimuth phi. An arm at angle α to the wind takes
 * (2L/c)·√(1 − β² sin²α)/(1 − β²), β = v/c, so ΔN = (2L/λ)·β² cos 2α/((1 − β²)(√a + √b)) with
 * a, b = 1 − β² sin²α, 1 − β² cos²α (the difference of roots worked out, so it keeps its digits).
 * To second order (Lv²/λc²)·cos 2(θ − φ), period 180°. Scaled by the Model's mm factor, so Total
 * drag and Lorentz/Einstein give 0 (Fresnel's drag is nil in air, so it matches Stationary).
 * setup: { L (m), v (m/s), lambda (m), phi (rad, default 0) }.
 */
export function mmShift(m, theta, { L, v, lambda, phi = 0 }) {
  const factor = modelOf(m)?.mm;
  if (factor === undefined) throw new Error(`aether: unknown Model '${m}'`);
  if (!factor) return 0;
  const b2 = (v / C) ** 2;
  const a = theta - phi;
  const roots = Math.sqrt(1 - b2 * Math.sin(a) ** 2) + Math.sqrt(1 - b2 * Math.cos(a) ** 2);
  return (factor * 2 * L * b2 * Math.cos(2 * a)) / (lambda * (1 - b2) * roots);
}

// ── Normalization: a normalized M–M prediction to the cos 2θ curve the plot draws ──

/** The peak-to-peak M–M shift (fringes) for a normalized prediction k: k·2Lv²/(λc²). */
export function mmPeakToPeak(k, { L, v, lambda }) {
  return (k * 2 * L * v * v) / (lambda * C * C);
}

/** The normalized M–M prediction whose peak-to-peak shift is pp (fringes): mmPeakToPeak's inverse. */
export function mmFactor(pp, { L, v, lambda }) {
  return (pp * lambda * C * C) / (2 * L * v * v);
}

// ── Noisy readings ──

/**
 * A reading of a quantity whose nature value is `nature`, with Gaussian noise of standard
 * deviation sigma (same units). random is the uniform source on [0, 1) (default Math.random;
 * inject a seeded one for deterministic tests). Each call is a fresh draw: a Mode calls it once
 * per presented configuration (each Fizeau flow reversal, each M–M mark), never seeded per Run.
 */
export function noisyReading(nature, sigma, random = Math.random) {
  if (!sigma) return nature;
  // Box–Muller; 1 − u keeps the logarithm's argument in (0, 1].
  const u1 = 1 - random();
  const u2 = random();
  return nature + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ── CSV text, for Copy CSV ──

const tidyNumber = (x, digits) => String(Number(Number(x).toFixed(digits)));

/**
 * CSV text: one '# ' header line (`title: part, part, ...`) the student can keep, a column-name
 * line, then one line per row. rows are arrays of numbers, cols [{ name, digits }] (digits: the
 * decimals each value keeps, trailing zeros trimmed). Shared by the Fizeau and M–M CSVs.
 */
export function csvText(title, parts, cols, rows) {
  return [`# ${title}: ${parts.join(', ')}`, cols.map((c) => c.name).join(','),
    ...rows.map((r) => r.map((x, i) => tidyNumber(x, cols[i].digits)).join(','))].join('\n');
}

/**
 * The Fizeau readings ([{ v (m/s), shift (mm, the drum's shift on reversal) }]) as CSV, headed by
 * setup { L (m), lambda (m), n }. No fringe spacing: students measure it and convert on paper.
 */
export function fizeauCsv(readings, { L, lambda, n }) {
  return csvText('Fizeau readings', [`L = ${L} m (each arm)`, `λ = ${tidyNumber(lambda * 1e9, 3)} nm`, `n = ${n}`],
    [{ name: 'v (m/s)', digits: 2 }, { name: 'shift on reversal (mm)', digits: 4 }],
    readings.map((r) => [r.v, r.shift]));
}

/**
 * The M–M readings ([{ mark, theta (degrees), reading (mm) }], one per mark) as CSV in mark
 * order, headed by setup { L (m), lambda (m), v (m/s) }; the light is in air, n = 1.
 */
export function mmCsv(readings, { L, lambda, v }) {
  return csvText('Michelson–Morley readings',
    [`L = ${L} m (each arm)`, `λ = ${tidyNumber(lambda * 1e9, 3)} nm`, `v = ${tidyNumber(v / 1000, 3)} km/s (aether wind)`, 'n = 1 (air)'],
    [{ name: 'mark', digits: 0 }, { name: 'θ (degrees)', digits: 1 }, { name: 'reading (mm)', digits: 3 }],
    [...readings].sort((a, b) => a.mark - b.mark).map((r) => [r.mark, r.theta, r.reading]));
}
