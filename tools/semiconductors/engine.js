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
// Bulk statistics (one isolated slab; doping below). Energies are measured from mid-gap:
// the valence band is [−E_g/2 − BAND_WIDTH, −E_g/2] and the conduction band [E_g/2,
// E_g/2 + BAND_WIDTH]. Both tanks are rectangular (a flat density of states, one state per eV
// of band per unit), so a band's fill is the fraction of its states that hold an electron.
//   MATERIALS                     ['metal', 'filled']: a partly filled band (the lower band is
//       full and the upper band holds METAL_FILL of its states' worth of electrons, so the
//       carriers sit in the upper, delocalized band) or a filled band (the lower band's worth)
//   BAND_WIDTH                    each band's width (eV)
//   EG_MIN, EG_MAX, EG_DEFAULT    the gap range and default (eV)
//   EG_INSULATOR                  the semiconductor/insulator boundary at room temperature
//       (eV): gaps above it hold essentially no carriers at T_ROOM (E_g/kT ≳ 120)
//   T_MIN, T_MAX, T_ROOM          the temperature range and room temperature (K)
//   K_B                           Boltzmann's constant (eV/K); kT(T) -> kT (eV)
//   bandEdges(Eg) -> { Ev, Ec, valence: { bottom, top }, conduction: { bottom, top } }
//   fermi(E, EF, kT) -> f         the occupancy of a state at E: 1/(1 + e^((E−E_F)/kT)); at
//       kT = 0 a step (1 below E_F, 0 above, ½ at E_F)
//   bulkStatistics({ material, Eg, T }) -> { material, Eg, T, kT, Ec, Ev, EF, n, p, ni,
//       bands: [{ id: 'valence' | 'conduction', bottom, top, fill, empty }], f(E) }
//       (fill and empty are each band's filled and empty fractions, computed separately so a
//       nearly full band's few empty states are not lost to rounding)
//       E_F is set by charge neutrality: the electron count is fixed by the material. n is the
//       conduction band's electrons and p the valence band's empty states, each as a fraction of
//       that band's states (dimensionless, honest: they underflow to 0 when there are none);
//       ni = √(np). For an undoped filled band, E_F is mid-gap (0) and n = p = ni.
//   gapClass(Eg) -> 'semiconductor' | 'insulator'   judged against kT at room temperature
//
// Doping (a filled band only; a metal ignores it). Room temperature with every dopant ionized:
// no freeze-out, no compensation, no hot-intrinsic regime. Concentrations are, like n and p,
// fractions of a band's states.
//   DOPING_TYPES                  ['none', 'n', 'p']: donors (n-type) or acceptors (p-type)
//   N_MIN, N_MAX, N_DEFAULT       the concentration range (log) and default
//   DOPANT_DEPTH                  how far a dopant level sits inside the gap from its band (eV)
//   bulkStatistics({ ..., doping, N }) also returns { doping, N, Nd, Na, netCharge, dopantLevel }:
//       the type actually applied ('none' for a metal or an unknown type), the concentration
//       (clamped into [N_MIN, N_MAX]; 0 undoped), the ionized donor and acceptor densities (all of
//       the doping), the net charge p + N_D − n − N_A (0: neutrality sets E_F) and the dopant
//       level (eV: E_c − DOPANT_DEPTH for donors, E_v + DOPANT_DEPTH for acceptors, null undoped).
//       A doped slab is at T_ROOM whatever T asks; E_F moves toward E_c (n) or E_v (p), and
//       np = n_i² (the non-degenerate law, to under 1% at N_MAX); ni is the intrinsic density.
//
// Display scaling (drawing only; the physics above stays honest). Real carrier fractions span
// dozens of decades, so marks are drawn on a log scale:
//   displayLevel(x) -> [0, 1]     0 for x ≤ 10^LOG_FLOOR (none worth drawing), 1 at 10^LOG_CEIL
//       or more, linear in log10(x) between
//   carrierMarks(x, max) -> count the number of Textbook carrier marks (dots or circles) to
//       draw for density x (the Water view draws the film depth from displayLevel instead)
//   rippleLevel(band) -> [0, 1]   how strongly a band's surface ripples: a ripple needs both
//       carriers and headroom, so it is displayLevel(min(band.fill, band.empty)): 0 for a full
//       or an empty band
//
// Tilt (an applied field across the slab; x in [0, 1] across it, + rightward):
//   TILT_MIN, TILT_MAX            the field range (dimensionless, −1 … 1); TILT_SPAN the band-energy
//       rise (eV) across the whole slab at field 1
//   tiltSlab(stats, field) -> { ...stats, field, applied, shift(x), bands: [{ ...band, drift }],
//       drift: { electron, hole }, current: { electron, hole, total } }
//       field (clamped; junk reads 0) is the electric field, + rightward. An electron's energy
//       rises along the field, so shift(x) = TILT_SPAN · field · (x − ½): the bands slope about the
//       middle, where E_c, E_v and E_F are still quoted. Electrons roll downhill (drift −field) and
//       holes float uphill (drift +field), each in units of one shared mobility, and only in a band
//       with both carriers and headroom (0 < fill < 1): a completely full or empty band has zero
//       drift. Each band's drift is also set on it for drawing (slab-draw's drift hook). current
//       is signed (+ rightward): electron −n·drift.electron and hole p·drift.hole, so both run
//       along the field; total is their sum. applied is field ≠ 0.
//       V (volts) is the battery voltage that sets up this field: the left contact's potential
//       minus the right's, TILT_SPAN · field, equal to the electron-energy rise across the slab
//       in eV. So V > 0 puts the + terminal on the left, where the bands are lower (battery.js).
//
// Later tickets add tilt, doping and the junction profile here.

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

// ── Bulk statistics ──

export const MATERIALS = Object.freeze(['metal', 'filled']);
export const BAND_WIDTH = 2;
export const METAL_FILL = 0.5;
export const EG_MIN = 0.2;
export const EG_MAX = 6;
export const EG_DEFAULT = 1.1;
export const EG_INSULATOR = 3;
export const T_MIN = 0;
export const T_MAX = 900;
export const T_ROOM = 300;
export const K_B = 8.617e-5;

export const kT = (T) => K_B * Math.max(0, Number(T) || 0);

export function bandEdges(Eg) {
  const g = clamp(Number.isFinite(Eg) ? Eg : EG_DEFAULT, EG_MIN, EG_MAX);
  const Ev = -g / 2; const Ec = g / 2;
  return { Ev, Ec, valence: { bottom: Ev - BAND_WIDTH, top: Ev }, conduction: { bottom: Ec, top: Ec + BAND_WIDTH } };
}

export function fermi(E, EF, kt) {
  if (!(kt > 0)) return E < EF ? 1 : E > EF ? 0 : 0.5;
  return 1 / (1 + Math.exp((E - EF) / kt));
}

// ln(1 + e^x), without overflow.
const softplus = (x) => (x > 0 ? x + Math.log1p(Math.exp(-x)) : Math.log1p(Math.exp(x)));
// ln(softplus(x1) − softplus(x2)) for x1 > x2, kept finite deep in the Boltzmann tail.
function logSoftplusDiff(x1, x2) {
  if (x1 < -30) return x1 + Math.log1p(-Math.exp(x2 - x1));
  return Math.log(softplus(x1) - softplus(x2));
}
// ln of the electrons in [a, b] (∫ f dE) and of the empty states in [a, b] (∫ (1 − f) dE).
const logElectrons = (a, b, mu, kt) => Math.log(kt) + logSoftplusDiff((mu - a) / kt, (mu - b) / kt);
const logEmpty = (a, b, mu, kt) => Math.log(kt) + logSoftplusDiff((b - mu) / kt, (a - mu) / kt);
// Electrons in [a, b] at kT = 0.
const stepElectrons = (a, b, mu) => (mu >= b ? b - a : mu <= a ? 0 : mu - a);

function bisect(g, lo, hi) {
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (g(mid) > 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

export function bulkStatistics({ material = 'filled', Eg = EG_DEFAULT, T = T_ROOM, doping = 'none', N = N_DEFAULT } = {}) {
  const mat = MATERIALS.includes(material) ? material : 'filled';
  const edges = bandEdges(Number(Eg));
  const dope = dopingOf(mat, doping, N);
  const temp = dope.type !== 'none' ? T_ROOM : clamp(Number.isFinite(Number(T)) ? Number(T) : T_ROOM, T_MIN, T_MAX);
  const kt = kT(temp);
  const { valence: v, conduction: c } = edges;
  const W = BAND_WIDTH;
  const lo = v.bottom - 1; const hi = c.top + 1;

  let EF;
  if (mat === 'metal') {
    const target = (1 + METAL_FILL) * W;
    if (kt > 0) {
      const total = (mu) => Math.exp(logElectrons(v.bottom, v.top, mu, kt)) + Math.exp(logElectrons(c.bottom, c.top, mu, kt));
      EF = bisect((mu) => total(mu) - target, lo, hi);
    } else EF = c.bottom + METAL_FILL * W;
  } else if (dope.type !== 'none') {
    EF = dopedFermiLevel(c, v, dope.Nd - dope.Na, kt, lo, hi);
  } else if (kt > 0) {
    // Neutrality: the conduction band's electrons equal the valence band's empty states.
    EF = bisect((mu) => logElectrons(c.bottom, c.top, mu, kt) - logEmpty(v.bottom, v.top, mu, kt), lo, hi);
  } else EF = (edges.Ev + edges.Ec) / 2;

  // Each band's filled and empty fractions, each computed directly so neither is lost to
  // rounding as 1 − (the other).
  const band = (id, b) => {
    const w = b.top - b.bottom;
    const fill = kt > 0 ? Math.exp(logElectrons(b.bottom, b.top, EF, kt)) / w : stepElectrons(b.bottom, b.top, EF) / w;
    const empty = kt > 0 ? Math.exp(logEmpty(b.bottom, b.top, EF, kt)) / w : (w - stepElectrons(b.bottom, b.top, EF)) / w;
    return { id, bottom: b.bottom, top: b.top, fill: clamp(fill, 0, 1), empty: clamp(empty, 0, 1) };
  };
  const bands = [band('valence', v), band('conduction', c)];
  const n = bands[1].fill;
  const p = bands[0].empty;
  const ni = dope.type === 'none' ? Math.sqrt(n * p) : bulkStatistics({ material: mat, Eg, T: temp }).ni;
  return {
    material: mat, Eg: edges.Ec - edges.Ev, T: temp, kT: kt, Ec: edges.Ec, Ev: edges.Ev, EF, n, p, ni,
    bands,
    f: (E) => fermi(E, EF, kt),
    ...dopingResult(dope, edges, { n, p }, mat),
  };
}

// ── Doping (filled band only, room temperature, every dopant ionized) ──

export const DOPING_TYPES = Object.freeze(['none', 'n', 'p']);
export const N_MIN = 1e-10;
export const N_MAX = 1e-4;
export const N_DEFAULT = 1e-7;
export const DOPANT_DEPTH = 0.05;

function dopingOf(material, doping, N) {
  const type = material === 'filled' && DOPING_TYPES.includes(doping) ? doping : 'none';
  if (type === 'none') return { type, N: 0, Nd: 0, Na: 0 };
  const conc = clamp(Number(N) > 0 ? Number(N) : N_MIN, N_MIN, N_MAX);
  return { type, N: conc, Nd: type === 'n' ? conc : 0, Na: type === 'p' ? conc : 0 };
}

// Neutrality with ionized dopants, n + N_A = p + N_D: n − p rises with E_F, so bisect.
function dopedFermiLevel(c, v, net, kt, lo, hi) {
  const W = c.top - c.bottom;
  const n = (mu) => Math.exp(logElectrons(c.bottom, c.top, mu, kt)) / W;
  const p = (mu) => Math.exp(logEmpty(v.bottom, v.top, mu, kt)) / (v.top - v.bottom);
  return bisect((mu) => n(mu) - p(mu) - net, lo, hi);
}

function dopingResult(dope, edges, { n, p }, material) {
  // A metal's electrons balance its ion cores by construction (n and p there are not a
  // filled band's carriers), so only a filled band's balance is computed.
  const residual = material === 'metal' ? 0 : p + dope.Nd - n - dope.Na;
  // E_F is solved to rounding, so what is left is rounding, not charge.
  const scale = Math.max(n, p, dope.Nd, dope.Na);
  const netCharge = Math.abs(residual) <= 1e-9 * scale ? 0 : residual;
  const dopantLevel = dope.type === 'n' ? edges.Ec - DOPANT_DEPTH : dope.type === 'p' ? edges.Ev + DOPANT_DEPTH : null;
  return { doping: dope.type, N: dope.N, Nd: dope.Nd, Na: dope.Na, netCharge, dopantLevel };
}

export const gapClass = (Eg) => (Eg < EG_INSULATOR ? 'semiconductor' : 'insulator');

// ── Display scaling ──

export const LOG_FLOOR = -20;
export const LOG_CEIL = -2;

export function displayLevel(x) {
  if (!(x > 0)) return 0;
  return clamp((Math.log10(x) - LOG_FLOOR) / (LOG_CEIL - LOG_FLOOR), 0, 1);
}

export const carrierMarks = (x, max) => Math.round(displayLevel(x) * max);

export const rippleLevel = (band) => displayLevel(Math.min(band.fill, band.empty));

// ── Tilt ──

export const TILT_MIN = -1;
export const TILT_MAX = 1;
export const TILT_SPAN = 1.6;

export function tiltSlab(stats, field) {
  const F = clamp(Number.isFinite(Number(field)) ? Number(field) : 0, TILT_MIN, TILT_MAX);
  // A band carries drift only with carriers and headroom; + 0 turns −0 into 0.
  const moves = (b) => b.fill > 0 && b.empty > 0;
  const driftOf = (b) => (moves(b) ? (b.id === 'conduction' ? -F : F) + 0 : 0);
  const bands = stats.bands.map((b) => ({ ...b, drift: driftOf(b) }));
  const drift = { electron: bands.find((b) => b.id === 'conduction').drift, hole: bands.find((b) => b.id === 'valence').drift };
  const electron = -stats.n * drift.electron + 0;
  const hole = stats.p * drift.hole + 0;
  return {
    ...stats, field: F, applied: F !== 0, bands, drift,
    current: { electron, hole, total: electron + hole },
    shift: (x) => TILT_SPAN * F * (x - 0.5) + 0,
    V: TILT_SPAN * F + 0,
  };
}
