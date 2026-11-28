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
// Junction profile (ticket 06: equilibrium, V = 0). A device is a row of doped regions with
// contacts, x in [0, 1] across it; a p–n junction is two regions, an n–p–n BJT three, so the BJT
// is a longer list, not a new model. The bend is solved self-consistently, once for the whole
// device (no depletion approximation, no per-junction boxes): the 1D Poisson–Boltzmann equation
//     ε ψ''(x) = ρ(x) = N_D(x) − N_A(x) + p(ψ, F_p) − n(ψ, F_n)
// where ψ(x) is the bend (the electron energy added to every band at x, so ψ = −qφ) and n and p
// are Bulk's own band statistics over the bent bands (so a neutral side is a Bulk slab exactly).
// Units are the engine's qualitative ones (q = 1, densities as fractions of a band's states, x in
// device widths). The solve is Newton's method on a uniform grid of GRID_POINTS nodes (the doping
// is each node's cell average, so a region boundary may fall anywhere), each step a tridiagonal
// (Thomas) solve damped to kT·ln(1 + |δ|/kT), started from the neutral-slab guess (each node at
// its region's neutral bend); it converges to 1e-13 eV in about 13 steps, ≈ 1–2 ms in Node.
// Boundary conditions: the device's two ends are ohmic contacts, each held at its region's
// neutral bend for its contact's water level (charge neutrality there). An interior contact (a
// BJT's base) does not pin ψ; it sets its region's majority quasi-Fermi level. The profile's
// functions of x interpolate the solved grid (a cubic Hermite through the nodes' ψ and slopes,
// so E(x) is exactly the slope of shift(x)); n, p and ρ are evaluated from the interpolated ψ.
//   JUNCTION_N                    the fixed, symmetric doping on both sides (Junction Mode)
//   W_EQ, EPS                     the default junction's depletion width at V = 0, and the
//       permittivity that gives it (calibrated at load: every length in the solution scales as
//       √ε, so the Debye length L_D = √(ε kT / N) ≈ 0.024 and each half of the depletion region
//       is about √(qV_bi/kT) ≈ 5 L_D)
//   GRID_POINTS                   the solver's grid (401 nodes: ≈ 10 per Debye length)
//   pnJunction({ N, at }) -> { regions, contacts }   the symmetric p–n description: n on
//       [0, at], p on [at, 1] (at 0.5), contacts 'n' at 0 and 'p' at 1
//   junctionProfile({ regions, contacts, Eg, T } = pnJunction()) -> profile
//       regions: [{ type: 'n' | 'p', from, to, N }], contiguous, left to right; contacts:
//       [{ id, at }]. Each region far from a junction is its own bulk slab (bulkStatistics, room
//       temperature, every dopant ionized). Energies are from the first region's mid-gap, which
//       is unbent at its contact (shift(0) = 0). Returns:
//         { Eg, T, kT, EF, Vbi, barrier, regions: [{ ...region, EF (its bulk level), offset (its
//           neutral bend) }], contacts: [{ id, at, region, EF }], junctions: [{ at, left, right,
//           drop, Vbi, xl, xr, edges: [a, b], width, Emax }], depletion: { edges, width } (the
//           first junction's), shift(x), Ec(x), Ev(x), n(x), p(x), Nd(x), Na(x), rho(x), E(x),
//           depleted(x), sample(x), flows: { climber, roller, net },
//           solver: { points, iterations, converged, residual } }
//       E(x) = dψ/dx (+ rightward: an electron's energy rises along the field); it peaks at the
//       junction and dies off over a few L_D outside the depletion edges. E_F is flat at V = 0:
//       every contact's water level is EF. Vbi (= barrier at V = 0) is the first junction's hill,
//       its two sides' bulk E_F apart (the drop between their neutral bends). rho(x) is the whole
//       charge, ions and carriers, so it has soft shoulders: ±qN in the middle of each half,
//       ±qN/2 at each edge, → 0 outside; ∫ρ dx = 0. n(x) and p(x) are honest and smooth: at V = 0
//       n falls monotonically up the hill and carries on past it as the minority density, and p
//       mirrors it. They are what the drawings draw, per x (the band diagram's film and missing
//       layer, the Textbook marks, the real-space row's wash), each on its display scale.
//       Depletion edges: for each junction, the edge on each side is where that side's majority
//       carrier density falls to half its net doping |N_D − N_A| (walking out from the junction;
//       a side too thin to reach it is depleted to its far end). xl and xr are the two halves,
//       width = xl + xr, Emax = |E| at the junction. depleted(x) is x inside any junction's edges.
//       sample(x) -> { Nd, Na, n, p } feeds the real-space row (each region's ions and the honest
//       densities). flows: at the first junction, electrons that can cross the hill, counted as
//       those above its top (the higher side's neutral E_c) in a band-wide window: climbers from
//       the n side (n → p) and rollers from the p side (p → n), in one shared velocity unit;
//       net = climber − roller (+ n → p). They are the same count at V = 0, so they balance.
//       solver: the grid size, the Newton steps taken (all passes), the passes, whether it
//       converged and the largest Poisson residual |ε ψ'' − ρ| as a fraction of the largest doping.
//   Bias (ticket 08): junctionProfile({ ...desc, bias }) with bias in units of V_bi (clamped into
//       [BIAS_MIN, BIAS_MAX] = [−2, 0.9]; junk reads 0), + forward. qV = bias · V_bi (eV). The
//       first region's type keeps the water table EF (so shift(0) = 0 still); regions of the other
//       type have theirs moved so the n side's level sits qV above the p side's, which moves the
//       Dirichlet ends' neutral bends: forward bias drops the hill by qV, reverse raises it. Each
//       contact's EF is its region's level, so the two contacts are qV apart (the water-level
//       ticks; the quasi-Fermi levels are never drawn). Inside, the quasi-Fermi levels take the
//       standard assumption (quasiFermi below): flat across each depletion region (F_n the n
//       side's level, F_p the p side's), and past each edge the minority level relaxes back to its
//       region's own over DIFFUSION_LENGTH (the short-diode sinh form, at equilibrium again at the
//       contact), so the minority densities decay over L to their equilibrium values; that decay
//       is in F_n and F_p only. The edges and the quasi-Fermi levels depend on each other, so the
//       solve is repeated (warm-started) until the edges settle: 3–5 passes, ≈ 3–6 ms; at zero bias
//       one pass, as before. W narrows forward (never to 0 in the range: the middle's carriers stay
//       under N/2 until ≈ 0.95 V_bi) and widens in reverse; the exposed ions stay.
//       The profile adds { bias, qV, recombination(x), photonEnergy, diffusionLength,
//       carrierMotion(x) }, and each junction { barrier } (the hill now; Vbi stays the equilibrium
//       one; drop is the signed hill):
//         flows: the climber from the n side's level (grows as e^(qV/kT)), the roller from the p
//           side's (independent of the bias); barrier = V_bi − qV.
//         recombination(x): the net rate (np − n_i²)/(n + p) (lifetime 1) in the neutral regions,
//           0 inside a depletion region (the little there is ignored) and exactly 0 at V = 0; in
//           forward bias it peaks just past each edge and fades over DIFFUSION_LENGTH; negative in
//           reverse (generation). photonEnergy = E_g + kT/2, the band-to-band photon.
//         carrierMotion(x) -> { electron, hole }: signed weights (+ rightward, in [−1, 1]) for
//           drawing travelling ripples. 0 at V = 0. Forward: electrons run n → p from the n side
//           over the hill, fading past the p-side edge as they recombine (the decay weight); holes
//           mirror them. Reverse: only the p side's minority electrons draining down the hill and
//           the n side's minority holes floating up it, strongest at each edge.
//       Film exaggeration stays in the drawing (displayLevel), never in n(x) or p(x).
//
// Join timeline (ticket 07): the n and p slabs apart, then just joined, relaxing to the profile
// above.
//   JOIN_RATE, joinFraction(τ) -> s   the relaxation fraction, an exponential approach:
//       s = (1 − e^(−JOIN_RATE·τ)) / (1 − e^(−JOIN_RATE)), 0 at τ = 0 and 1 at τ = 1, so the
//       early moments move fast (big flow, small hill) and the late ones settle
//   joinProfile({ tau, joined = true }, device = pnJunction()) -> profile   the junction profile
//       (the same fields as junctionProfile) at normalised time τ (clamped into [0, 1]; junk
//       reads 0), solved self-consistently with the n region's water level V_bi·(1 − s)/2 above
//       the equilibrium EF and the p region's as far below it, each side's carriers filling from
//       its own level (so the water table steps at the junction until τ = 1). Adds { tau,
//       joined, fraction (s), water: { n, p } (the two sides' water levels, eV), transferred (the
//       charge moved n → p, ∫ρ over the n side), exposed (the ions no majority carrier stands
//       behind, ∫ over the device) }; EF is the n side's level and Vbi stays the equilibrium one,
//       while barrier is the hill so far (s·V_bi). τ = 0: flat bands at V_bi/2, E_c and E_v
//       aligned, each side its own Bulk slab, the water tables V_bi apart. τ = 1: junctionProfile()
//       exactly. Along τ the transferred charge, exposed ions, W, the peak field and the barrier
//       grow and the net flow falls to 0: the climbers face a growing hill from a falling water
//       table, the rollers a fixed drop. joined false: the slabs apart, τ 0, no flows, no
//       depletion (width 0, edges at the junction), ρ and E zero, and nothing transferred.
//   Extension points:
//     - Join timeline (07, built: joinProfile below): a relaxation fraction s(τ) from 0 (just
//       joined: flat bands, water tables V_bi apart) to 1 (this profile). The same solve at every
//       τ, with the regions' water levels (1 − s)·V_bi apart (solveDevice's `water`): each side's
//       carriers fill from its own side's level (not the bias path's flat quasi-Fermi levels,
//       which at s = 0 would flood the p side with the n side's electrons, so the slabs would not
//       start as two Bulk slabs). τ = 1 is this profile exactly.
//     - BJT: more regions and contacts; each junction's own drop comes from its contacts' levels
//       (two biases), the base contact setting the base's majority quasi-Fermi level. Today one
//       bias moves every region of the other type (Fmaj in solveDevice); two biases would set
//       Fmaj per contact instead, and quasiFermi already handles any row of regions.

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

// ── Junction profile ──

export const JUNCTION_N = 1e-5;
export const W_EQ = 0.24;
export const GRID_POINTS = 401;
// Bias (ticket 08), in units of V_bi: reverse down to BIAS_MIN, forward up to BIAS_MAX (past
// ≈ 0.95 V_bi the middle floods with carriers, high injection, out of scope). DIFFUSION_LENGTH is
// how far injected minority carriers get past each depletion edge before recombining (device
// widths).
export const BIAS_MIN = -2;
export const BIAS_MAX = 0.9;
export const DIFFUSION_LENGTH = 0.12;

export function pnJunction({ N = JUNCTION_N, at = 0.5 } = {}) {
  return {
    regions: [{ type: 'n', from: 0, to: at, N }, { type: 'p', from: at, to: 1, N }],
    contacts: [{ id: 'n', at: 0 }, { id: 'p', at: 1 }],
  };
}

const regionStats = (r, Eg, T) => bulkStatistics({ material: 'filled', Eg, T, doping: r.type, N: r.N });

const NEWTON_MAX = 100;
const NEWTON_TOL = 1e-13; // eV: the largest Newton step left at convergence
const PASSES_MAX = 12; // under bias: solves of the edges ↔ quasi-Fermi levels loop
const EDGE_TOL = 1e-7; // device widths: the depletion edges have settled

// The band statistics over bent bands: n and p (as Bulk computes them) for bands lifted by ψ and
// a (quasi-)Fermi level F, and their exact slopes in ψ (the band-edge occupancies).
function carrierModel(gap, kt) {
  const { conduction: c, valence: v } = bandEdges(gap);
  const Wc = c.top - c.bottom; const Wv = v.top - v.bottom;
  return {
    n: (psi, F) => Math.exp(logElectrons(c.bottom + psi, c.top + psi, F, kt)) / Wc,
    p: (psi, F) => Math.exp(logEmpty(v.bottom + psi, v.top + psi, F, kt)) / Wv,
    dn: (psi, F) => (fermi(c.top + psi, F, kt) - fermi(c.bottom + psi, F, kt)) / Wc,
    dp: (psi, F) => (fermi(v.bottom + psi, F, kt) - fermi(v.top + psi, F, kt)) / Wv,
  };
}

// The net doping N_D − N_A averaged over node x's cell, so a region boundary between nodes (or on
// one) is shared fairly between them.
function cellDoping(regs, x, h) {
  const lo = Math.max(0, x - h / 2); const hi = Math.min(1, x + h / 2);
  let s = 0;
  for (const r of regs) {
    const o = Math.min(hi, r.to) - Math.max(lo, r.from);
    if (o > 0) s += (r.type === 'n' ? r.N : -r.N) * o;
  }
  return s / (hi - lo);
}

// Newton's method on ε ψ'' = ρ(ψ) on a uniform grid of M nodes over [0, 1]: net[i] the doping,
// Fn[i] and Fp[i] the quasi-Fermi levels the carriers fill from, fixed[i] marks the Dirichlet
// nodes (held at guess[i]). Each step solves the tridiagonal Jacobian (Thomas) and is damped as
// kT·ln(1 + |δ|/kT), so a far-off guess takes kT-sized steps and the end game stays quadratic.
function solvePoisson({ M, h, net, Fn, Fp, fixed, guess, eps, car, kt }) {
  const psi = Float64Array.from(guess);
  const lower = new Float64Array(M); const diag = new Float64Array(M); const upper = new Float64Array(M);
  const rhs = new Float64Array(M);
  const ih2 = 1 / (h * h);
  let iterations = 0; let converged = false;
  while (iterations < NEWTON_MAX && !converged) {
    iterations++;
    for (let i = 0; i < M; i++) {
      if (fixed[i]) { lower[i] = 0; diag[i] = 1; upper[i] = 0; rhs[i] = 0; continue; }
      const rho = net[i] + car.p(psi[i], Fp[i]) - car.n(psi[i], Fn[i]);
      const drho = car.dp(psi[i], Fp[i]) - car.dn(psi[i], Fn[i]);
      lower[i] = ih2; upper[i] = ih2; diag[i] = -2 * ih2 - drho / eps;
      rhs[i] = -((psi[i - 1] - 2 * psi[i] + psi[i + 1]) * ih2 - rho / eps);
    }
    // Thomas: forward sweep, then back substitution (rhs becomes the step).
    for (let i = 1; i < M; i++) {
      const m = lower[i] / diag[i - 1];
      diag[i] -= m * upper[i - 1]; rhs[i] -= m * rhs[i - 1];
    }
    rhs[M - 1] /= diag[M - 1];
    for (let i = M - 2; i >= 0; i--) rhs[i] = (rhs[i] - upper[i] * rhs[i + 1]) / diag[i];
    let step = 0;
    for (let i = 0; i < M; i++) {
      const d = rhs[i];
      step = Math.max(step, Math.abs(d));
      psi[i] += Math.sign(d) * kt * Math.log1p(Math.abs(d) / kt);
    }
    converged = step < NEWTON_TOL;
  }
  let residual = 0; let scale = 0;
  for (let i = 1; i < M - 1; i++) {
    scale = Math.max(scale, Math.abs(net[i]));
    if (fixed[i]) continue;
    const rho = net[i] + car.p(psi[i], Fp[i]) - car.n(psi[i], Fn[i]);
    residual = Math.max(residual, Math.abs(eps * (psi[i - 1] - 2 * psi[i] + psi[i + 1]) * ih2 - rho));
  }
  return { psi, iterations, converged, residual: scale > 0 ? residual / scale : residual };
}

// A cubic Hermite interpolant through the nodes' values and slopes (central differences), so
// the value and its derivative are continuous and the derivative is exactly the value's slope.
function hermite(y, h) {
  const M = y.length;
  const s = new Float64Array(M);
  for (let i = 1; i < M - 1; i++) s[i] = (y[i + 1] - y[i - 1]) / (2 * h);
  s[0] = (-3 * y[0] + 4 * y[1] - y[2]) / (2 * h);
  s[M - 1] = (3 * y[M - 1] - 4 * y[M - 2] + y[M - 3]) / (2 * h);
  const locate = (x) => {
    const u = clamp(Number(x), 0, 1) / h;
    const i = Math.min(M - 2, Math.floor(u));
    return [i, u - i];
  };
  return {
    value: (x) => {
      const [i, t] = locate(x);
      const t2 = t * t; const t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * s[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * s[i + 1];
    },
    slope: (x) => {
      if (x < 0 || x > 1) return 0;
      const [i, t] = locate(x);
      const t2 = t * t;
      return ((6 * t2 - 6 * t) * y[i] + (3 * t2 - 4 * t + 1) * h * s[i] + (-6 * t2 + 6 * t) * y[i + 1] + (3 * t2 - 2 * t) * h * s[i + 1]) / h;
    },
  };
}

function normaliseRegions(regions) {
  const out = (Array.isArray(regions) ? regions : []).filter((r) => r && (r.type === 'n' || r.type === 'p'))
    .map((r) => ({ type: r.type, from: Number(r.from), to: Number(r.to),
      N: clamp(Number(r.N) > 0 ? Number(r.N) : JUNCTION_N, N_MIN, N_MAX) }))
    .sort((a, b) => a.from - b.from);
  if (!out.length) throw new Error('junctionProfile: no regions');
  return out;
}

// Walk from x = from toward x = to on the grid until maj(x) reaches target, then bisect inside
// that step; to itself if it never does (a region too thin to hold a neutral part).
function crossing(maj, target, from, to, h) {
  const dir = Math.sign(to - from);
  let prev = from;
  for (let k = 1; ; k++) {
    let x = from + dir * k * h;
    if (dir * (x - to) >= 0) x = to;
    if (maj(x) >= target) {
      let lo = prev; let hi = x;
      for (let j = 0; j < 60; j++) {
        const mid = (lo + hi) / 2;
        if (maj(mid) >= target) hi = mid; else lo = mid;
      }
      return (lo + hi) / 2;
    }
    if (x === to) return to;
    prev = x;
  }
}

// ── Bias: the quasi-Fermi levels (ticket 08) ──
//
// Each region's majority carriers fill from its own water level, Fmaj (its contact's level).
// Across a depletion region both quasi-Fermi levels are flat: F_n is the n side's level and F_p
// the p side's. In a neutral region the minority level relaxes from the neighbour's level at a
// junction-facing end back to the region's own over DIFFUSION_LENGTH (the short-diode sinh form,
// so it is back to equilibrium at a contact): the minority density is its equilibrium value times
// w(x) = 1 + u(x), u the excess as a fraction of it, e^(ΔF/kT) − 1 at the edge. The two ends'
// weights are kept apart (wLo, wHi), so w is summed from positive terms only and stays exact deep
// in reverse bias (w → 0).
function quasiFermi({ regs, Fmaj, junctions, kt, L = DIFFUSION_LENGTH }) {
  const regionAt = (x) => regs.findIndex((r, i) => x < r.to || i === regs.length - 1);
  // Each region's neutral segment [lo, hi] and the minority's edge factor at each end: e^(ΔF/kT)
  // facing a junction (ΔF the neighbour's level against its own, signed for the minority
  // carrier), 1 at a contact.
  const segs = regs.map((r, i) => {
    const left = junctions.find((j) => j.right === i); const right = junctions.find((j) => j.left === i);
    const lo = left ? left.edges[1] : r.from; const hi = right ? right.edges[0] : r.to;
    const factor = (q) => Math.exp((r.type === 'p' ? Fmaj[q] - Fmaj[i] : Fmaj[i] - Fmaj[q]) / kt);
    return { lo, hi, eLo: left ? factor(left.left) : 1, eHi: right ? factor(right.right) : 1 };
  });
  const inside = (x) => junctions.find((j) => x >= j.edges[0] && x <= j.edges[1]);
  // The decay weights at x in region i's neutral segment, from its low end and from its high end.
  const weights = (i, x) => {
    const { lo, hi } = segs[i];
    const span = (hi - lo) / L;
    const S = Math.sinh(span);
    if (!(span > 0) || !(S > 0)) return { wLo: 0, wHi: 0 };
    return { wLo: Math.sinh(clamp((hi - x) / L, 0, span)) / S, wHi: Math.sinh(clamp((x - lo) / L, 0, span)) / S };
  };
  const wOf = (i, x) => {
    const { eLo, eHi } = segs[i]; const { wLo, wHi } = weights(i, x);
    return Math.max(0, 1 - wLo - wHi) + eLo * wLo + eHi * wHi;
  };
  const levels = (x) => {
    const j = inside(x);
    if (j) {
      const nSide = regs[j.left].type === 'n' ? j.left : j.right; const pSide = nSide === j.left ? j.right : j.left;
      return { Fn: Fmaj[nSide], Fp: Fmaj[pSide] };
    }
    const i = regionAt(x);
    const minority = kt * Math.log(wOf(i, x));
    return regs[i].type === 'n' ? { Fn: Fmaj[i], Fp: Fmaj[i] - minority } : { Fn: Fmaj[i] + minority, Fp: Fmaj[i] };
  };
  return { levels, weights, regionAt };
}

function solveDevice({ regions, contacts, Eg, T, bias = 0 }, eps, water = null) {
  const regs = normaliseRegions(regions);
  const stats = regs.map((r) => regionStats(r, Eg, T));
  const { kT: kt, Ec: Ec0, Ev: Ev0, Eg: gap, T: temp, EF } = stats[0];
  const regionAt = (x) => regs.findIndex((r, i) => x < r.to || i === regs.length - 1);
  const car = carrierModel(gap, kt);

  // The bias, in units of the first junction's V_bi (its two sides' bulk water tables apart):
  // regions of the first region's type keep the water table EF, the others move by qV, so the n
  // side's level sits qV above the p side's (forward, bias > 0).
  // The join timeline (07) gives each region its own water level instead (water.levels[i]), and
  // then the bias is not applied: both carriers fill from their own region's level (joinLevel).
  const b0 = water ? 0 : Number(bias);
  const biasV = clamp(Number.isFinite(b0) ? b0 : 0, BIAS_MIN, BIAS_MAX) + 0;
  const k0 = regs.findIndex((r) => r.type !== regs[0].type);
  const qV = biasV * (k0 > 0 ? Math.abs(stats[k0].EF - stats[k0 - 1].EF) : 0) + 0;
  const Fmaj = water ? regs.map((_, i) => water.levels[i])
    : regs.map((r) => (r.type === regs[0].type ? EF : EF + (regs[0].type === 'n' ? -qV : qV)));
  // Each region's neutral bend: what lifts its bulk E_F onto its own water level.
  const regionsOut = regs.map((r, i) => ({ ...r, EF: stats[i].EF, offset: Fmaj[i] - stats[i].EF }));
  // Each contact's water level is its region's.
  const contactLevel = (ct) => Fmaj[regionAt(Number(ct.at))];
  // Join timeline (07): both carriers fill from their own region's water level, stepping at each
  // region boundary (the mean of the two levels exactly on it).
  const joinLevel = (x) => {
    const i = regionAt(x);
    const F = i > 0 && x === regs[i].from ? (Fmaj[i - 1] + Fmaj[i]) / 2 : Fmaj[i];
    return { Fn: F, Fp: F };
  };

  // The grid, the doping, the Dirichlet nodes (the device's two ends, each held at its region's
  // neutral bend for its contact's level) and the neutral-slab guess.
  const M = GRID_POINTS; const h = 1 / (M - 1);
  const nodeX = (i) => i * h;
  const net = new Float64Array(M); const FnI = new Float64Array(M); const FpI = new Float64Array(M);
  const fixed = new Uint8Array(M); let guess = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const x = nodeX(i);
    net[i] = cellDoping(regs, x, h);
    guess[i] = regionsOut[regionAt(x)].offset;
  }
  const contactsOut = (Array.isArray(contacts) ? contacts : [])
    .map((ct) => ({ id: ct.id, at: Number(ct.at), region: regionAt(Number(ct.at)), EF: contactLevel(ct) }));
  // Only the device's two ends hold ψ: an interior contact (a BJT's base) sets its region's
  // majority quasi-Fermi level instead, as in any 1D device model.
  const hold = (i) => {
    const x = nodeX(i);
    const ct = contactsOut.find((c) => Math.abs(c.at - x) <= h);
    fixed[i] = 1;
    guess[i] = (ct ? ct.EF : Fmaj[regionAt(x)]) - stats[regionAt(x)].EF;
  };
  hold(0); hold(M - 1);

  // The junctions (each pair of unlike neighbours) and their depletion edges for densities n, p:
  // on each side, where that side's majority carrier density falls to half its net doping,
  // walking out from the junction.
  const pairs = [];
  for (let i = 1; i < regs.length; i++) if (regs[i].type !== regs[i - 1].type) pairs.push({ left: i - 1, right: i, at: regs[i].from });
  const edgesOf = (nf, pf) => pairs.map(({ left, right, at }) => {
    const L = regs[left]; const R = regs[right];
    const maj = (r) => (r.type === 'n' ? nf : pf);
    return { left, right, at, edges: [crossing(maj(L), L.N / 2, at, L.from, h), crossing(maj(R), R.N / 2, at, R.to, h)] };
  });

  // The solve. At zero bias the quasi-Fermi levels are the one water table, and one solve does.
  // Under bias they depend on the depletion edges, which depend on the solve: iterate from edges
  // at each junction itself until the edges settle (a few passes, each warm-started).
  let found = pairs.map((pr) => ({ ...pr, edges: [pr.at, pr.at] }));
  let qf; let sol; let bend;
  let passes = 0; let iterations = 0; let settled = qV === 0;
  for (;;) {
    passes++;
    qf = quasiFermi({ regs, Fmaj, junctions: found, kt });
    if (water) qf = { ...qf, levels: joinLevel };
    for (let i = 0; i < M; i++) { const lv = qf.levels(nodeX(i)); FnI[i] = lv.Fn; FpI[i] = lv.Fp; }
    sol = solvePoisson({ M, h, net, Fn: FnI, Fp: FpI, fixed, guess, eps, car, kt });
    iterations += sol.iterations;
    bend = hermite(sol.psi, h);
    if (settled || passes >= PASSES_MAX) break;
    const lv = qf.levels;
    const next = edgesOf((x) => car.n(bend.value(x), lv(x).Fn), (x) => car.p(bend.value(x), lv(x).Fp));
    const moved = Math.max(0, ...next.map((j, k) => Math.max(...j.edges.map((e, s) => Math.abs(e - found[k].edges[s])))));
    found = next;
    guess = sol.psi;
    settled = moved < EDGE_TOL;
  }

  const shift = (x) => bend.value(x) + 0;
  const E = (x) => bend.slope(x) + 0;
  const Fn = (x) => qf.levels(x).Fn;
  const Fp = (x) => qf.levels(x).Fp;
  const n = (x) => car.n(shift(x), Fn(x));
  const p = (x) => car.p(shift(x), Fp(x));
  const Nd = (x) => stats[regionAt(x)].Nd;
  const Na = (x) => stats[regionAt(x)].Na;
  const rho = (x) => Nd(x) - Na(x) + p(x) - n(x);

  const junctions = edgesOf(n, p).map(({ left: i0, right: i, at, edges: [a, b] }) => {
    const L = regs[i0]; const R = regs[i];
    const drop = regionsOut[i].offset - regionsOut[i0].offset;
    return { at, left: L.type, right: R.type, drop, Vbi: Math.abs(stats[i].EF - stats[i0].EF), barrier: Math.abs(drop),
      xl: at - a, xr: b - at, edges: [a, b], width: b - a, Emax: Math.abs(E(at)),
      top: Ec0 + Math.max(regionsOut[i].offset, regionsOut[i0].offset), nSide: L.type === 'n' ? i0 : i, pSide: L.type === 'n' ? i : i0 };
  });
  const depleted = (x) => junctions.some((j) => x >= j.edges[0] && x <= j.edges[1]);

  // Flows at the first junction: the electrons above the hill top, each side's from its own water
  // level. Climbers come from the n side, whose level rises toward the lowered top in forward bias
  // (so they grow as e^(qV/kT)); rollers are the p side's minority electrons, whose count above
  // the top is the p side's alone (independent of the bias).
  let flows = { climber: 0, roller: 0, net: 0 };
  const first = junctions[0];
  if (first) {
    const over = (F) => Math.exp(logElectrons(first.top, first.top + BAND_WIDTH, F, kt));
    const climber = over(Fmaj[first.nSide]); const roller = over(Fmaj[first.pSide]);
    flows = { climber, roller, net: climber - roller + 0 };
  }

  // Recombination: the net rate (np − n_i²)/(τ(n + p)), τ = 1, in the neutral regions (the little
  // inside a depletion region is ignored). Under Boltzmann statistics np − n_i² is
  // np(1 − e^(−(F_n − F_p)/kT)), exactly 0 where the levels meet. In forward bias it peaks just
  // outside each edge and fades over DIFFUSION_LENGTH; in reverse it is negative (thermal
  // generation, which feeds the saturation current).
  const recombination = (x) => {
    if (depleted(x)) return 0;
    const nx = n(x); const px = p(x);
    if (!(nx + px > 0)) return 0;
    return (nx * px * -Math.expm1(-(Fn(x) - Fp(x)) / kt)) / (nx + px) + 0;
  };

  // Which way the carriers move, for drawing travelling ripples: a signed weight per carrier (+
  // rightward, within [−1, 1]), 0 at zero bias. Forward: electrons run from the n side over the
  // hill and on into the p side, fading there as they recombine (the decay weight from the edge);
  // holes mirror them. Reverse: only the minority carriers past each edge move, the p side's
  // electrons draining down the hill and the n side's holes floating up it, strongest at the edge.
  const carrierMotion = (x) => {
    if (!first || qV === 0) return { electron: 0, hole: 0 };
    const toP = regs[first.nSide].from < regs[first.pSide].from ? 1 : -1;
    const seg = depleted(x) ? -1 : qf.regionAt(x);
    // The decay weight from the junction-facing end of region i's neutral segment.
    const decay = (i) => {
      const w = qf.weights(i, x);
      return (i === first.pSide) === (toP > 0) ? w.wLo : w.wHi;
    };
    if (qV > 0) {
      return { electron: toP * (seg === first.pSide ? decay(seg) : 1) + 0, hole: -toP * (seg === first.nSide ? decay(seg) : 1) + 0 };
    }
    return { electron: seg === first.pSide ? -toP * decay(seg) + 0 : 0, hole: seg === first.nSide ? toP * decay(seg) + 0 : 0 };
  };

  return {
    Eg: gap, T: temp, kT: kt, EF, bias: biasV, qV,
    Vbi: first ? first.Vbi : 0, barrier: first ? first.barrier : 0,
    regions: regionsOut, contacts: contactsOut, junctions: junctions.map(({ top: _t, nSide: _n, pSide: _p, ...j }) => j),
    depletion: first ? { edges: [...first.edges], width: first.width } : { edges: [0.5, 0.5], width: 0 },
    shift, Ec: (x) => Ec0 + shift(x), Ev: (x) => Ev0 + shift(x),
    n, p, Nd, Na, rho, E, depleted,
    sample: (x) => ({ Nd: Nd(x), Na: Na(x), n: n(x), p: p(x) }),
    flows, recombination, photonEnergy: gap + kt / 2, diffusionLength: DIFFUSION_LENGTH, carrierMotion,
    solver: { points: M, iterations, passes, converged: sol.converged && settled, residual: sol.residual },
  };
}

// The permittivity that makes the default junction's depletion region W_EQ wide. Every length in
// the solution scales as √ε (the Debye length and the depletion width alike), so one solve from
// the depletion approximation's estimate (W² = 4ε(V_bi − 2kT)/N, symmetric) and one rescale land
// on it.
function calibrateEps() {
  const desc = { ...pnJunction(), Eg: EG_DEFAULT, T: T_ROOM };
  const nS = regionStats({ type: 'n', N: JUNCTION_N }, EG_DEFAULT, T_ROOM);
  const pS = regionStats({ type: 'p', N: JUNCTION_N }, EG_DEFAULT, T_ROOM);
  let eps = (W_EQ ** 2 * JUNCTION_N) / (4 * (nS.EF - pS.EF - 2 * nS.kT));
  for (let k = 0; k < 2; k++) eps *= (W_EQ / solveDevice(desc, eps).depletion.width) ** 2;
  return eps;
}
export const EPS = calibrateEps();

export function junctionProfile({ regions, contacts, Eg = EG_DEFAULT, T = T_ROOM, bias = 0 } = pnJunction()) {
  return solveDevice({ regions, contacts, Eg, T, bias }, EPS);
}

// ── Join timeline (ticket 07) ──
// The n and p slabs just joined (τ = 0) relaxing to the equilibrium junction (τ = 1). At each τ
// the device is solved self-consistently, as above, with each side's carriers filling from its
// own water level, the two levels (1 − s)·V_bi apart about the equilibrium water table's
// midpoint path: the n side's starts V_bi/2 above EF and falls to it, the p side's starts V_bi/2
// below and rises to it. s(τ) is the relaxation fraction, an exponential approach.
export const JOIN_RATE = 3;
export const joinFraction = (tau) => (1 - Math.exp(-JOIN_RATE * tau)) / (1 - Math.exp(-JOIN_RATE));

export function joinProfile({ tau = 0, joined = true } = {}, { regions, contacts, Eg = EG_DEFAULT, T = T_ROOM } = pnJunction()) {
  const t = joined && Number.isFinite(Number(tau)) ? clamp(Number(tau), 0, 1) : 0;
  const eq = solveDevice({ regions, contacts, Eg, T }, EPS);
  const s = t === 1 ? 1 : joinFraction(t);
  const half = ((1 - s) * eq.Vbi) / 2;
  const regs = normaliseRegions(regions);
  // Every region at EF, ± half the gap still between the water tables (n above, p below).
  const levels = regs.map((r) => eq.EF + (r.type === 'n' ? half : -half));
  const J = s === 1 ? eq : solveDevice({ regions, contacts, Eg, T }, EPS, { levels });
  const first = regs.findIndex((r) => r.type === 'n');
  const pIdx = regs.findIndex((r) => r.type === 'p');
  const water = { n: levels[first] ?? eq.EF, p: levels[pIdx] ?? eq.EF };

  // The charge moved n → p (∫ρ over the n side of the first junction) and the exposed ions (the
  // dopant charge no majority carrier stands behind), by the midpoint rule on the solver's grid.
  const at = J.junctions[0]?.at ?? 0.5;
  const steps = 2 * (GRID_POINTS - 1); const dx = 1 / steps;
  let transferred = 0; let exposed = 0;
  for (let i = 0; i < steps; i++) {
    const x = (i + 0.5) * dx;
    if (x < at) transferred += J.rho(x) * dx;
    exposed += (Math.max(0, J.Nd(x) - J.Na(x) - J.n(x)) + Math.max(0, J.Na(x) - J.Nd(x) - J.p(x))) * dx;
  }
  const out = { ...J, Vbi: eq.Vbi, EF: water.n, water, tau: t, joined: Boolean(joined), fraction: s,
    transferred, exposed };
  // Exactly on the abrupt step the doping is the p side's while the carriers fill from the mean
  // level, a one-point spike in ρ before the bend has grown; there ρ is the mean of its two sides.
  if (s < 1) out.rho = (x) => (x === at ? (J.rho(x - 1e-12) + J.rho(x + 1e-12)) / 2 : J.rho(x));
  if (!joined) {
    // Apart: two bulk slabs, no junction between them, so nothing flows and nothing is depleted.
    out.flows = { climber: 0, roller: 0, net: 0 };
    out.depletion = { edges: [at, at], width: 0 };
    out.junctions = J.junctions.map((j) => ({ ...j, edges: [j.at, j.at], width: 0, xl: 0, xr: 0 }));
    out.depleted = () => false;
    out.rho = () => 0; out.E = () => 0; // two separate neutral slabs: no charge, no field
    out.transferred = 0; out.exposed = 0;
  }
  return out;
}
