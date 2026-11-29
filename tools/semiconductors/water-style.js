// Semiconductors Tool: every styling knob of the band diagrams in one place (colours, the
// liquid, the exaggerated film, the shimmer and travelling ripples, the textbook marks). Tweak the
// numbers in STYLE; nothing here changes geometry, which slab-draw.js computes once for both
// views.
//
// Colours are either a plot-theme key ('trace1' … 'trace3', 'ink', 'text', 'axis', 'muted',
// 'grid', 'background'; see framework/v1/plot-theme.js) or any CSS colour ('#3a7bd5'). Each
// quantity keeps one colour across Displays: the liquid (electrons) is trace1 (blue), the water
// table E_F is trace3 (orange).
//
//   STYLE                     the knobs (below)
//   lookOf(theme, view) -> look   STYLE with every colour resolved against the theme, plus
//                                 { view, water: view === 'water', theme }

export const STYLE = {
  // The band tanks: a faint glass box around each band, in both views.
  tank: { fill: 'muted', fillAlpha: 0.16, stroke: 'axis', width: 1 },
  // The band edges facing the gap (E_c and E_v), in both views.
  edge: { color: 'ink', width: 2 },
  // The water table, E_F: dashed across the slab and the f(E) strip, in both views.
  fermi: { color: 'trace3', width: 2.5, dash: [8, 5] },

  // ── Water view ──
  liquid: {
    color: 'trace1',
    alpha: 0.5, // body of the liquid
    surfaceAlpha: 0.95, // its surface line
    surfaceWidth: 2,
  },
  // The exaggerated film (drawing only; the physics stays honest). Carriers are the liquid
  // itself, never droplets or bubbles: a band holding a small fraction x of carriers (electrons
  // in a nearly empty band, holes in a nearly full one) is drawn with a film above its bottom (or
  // a missing layer under its top) lerp(minPx, maxPx, engine displayLevel(x)) deep, or its honest
  // depth if that is deeper; 0 when displayLevel(x) is 0 (T = 0, a wide gap). A silicon-like gap
  // at 300 K draws ~13 px, at 900 K ~21 px; doped (ticket 04) the majority deepens to ~22 px at
  // N_MAX and the minority thins to ~3 px. Across a junction (ticket 06) the same rule is
  // applied per x, so the film thins continuously up the hill.
  film: { minPx: 2, maxPx: 24 },
  // At equilibrium a surface with carriers and headroom (engine rippleLevel > 0) shimmers: two
  // standing waves (sin(kx)·cos(ωt), no net direction), faint, scaled by the ripple level and by
  // kT / kT(room) (capped at 1), so a cold metal lies still. Amplitudes in px at full level.
  shimmer: {
    amplitude: 0.8, wavelength: 47, rate: 1.1, // rate: cycles per second
    amplitude2: 0.4, wavelength2: 19, rate2: 1.7,
  },
  // Travelling ripples mean moving carriers: off until a band is given a drift (ticket 03's
  // tilt), and only where it has carriers and headroom. Two travelling sines; amplitudes in px at
  // ripple level 1 and |drift| 1; the sign of drift sets the direction (+ is rightward).
  ripple: {
    amplitude: 3.5, wavelength: 52, speed: 0.9, // speed: wavelengths per second
    amplitude2: 1.6, wavelength2: 21, speed2: 1.4,
    floor: 0.45, // the faintest ripple (the lowest visible level) as a fraction of full
    filmShare: 0.4, // on a film or a missing layer, waves stay within this share of its depth
  },

  // ── Textbook view ──
  textbook: {
    hatch: 'axis', hatchAlpha: 0.5, hatchGap: 7, hatchWidth: 1, // occupied states, hatched
    // Plain carrier marks, up to max of each (engine carrierMarks).
    electron: { color: 'ink', radius: 3, max: 18 },
    hole: { color: 'ink', radius: 3.5, width: 1.5, max: 18, depth: 16 }, // depth: px band under E_v
    // A band whose density varies across the slab (the Junction): one candidate mark per
    // profileSpacing px, evenly spread, each kept where the local display level is above its
    // threshold, so the marks thin out where the carriers do.
    profileSpacing: 12,
    // Under a tilt, dots, circles and a partly filled band's hatching slide this fast (px/s at
    // |drift| 1), in the band's drift direction.
    drift: 40,
  },

  // ── The current-direction indicator (both views, shown under a tilt) ──
  // Beside each band whose carriers visibly move: the carriers' direction and the current's. The
  // current arrow has one colour, so "same direction for both" reads at a glance.
  // drop: how far below the band's top (as a share of the band's height) the row sits.
  current: { color: 'trace2', carriers: { color: 'ink' }, size: 13, arrow: 26, width: 2, head: 6, drop: 0.2 },

  // ── The f(E) strip ──
  strip: { curve: 'ink', curveWidth: 2, fill: 'trace1', fillAlpha: 0.3, guide: 'axis' },

  // ── Doping ──
  // Dopant levels in the gap (band diagram, both views): short dashes, no charge marks. dash is
  // [on, off] in px.
  dopant: { color: 'ink', width: 2, dash: [6, 6], alpha: 0.85 },
  // The real-space row (real-space-row.js), the same in both views. pitch is the lattice spacing
  // (px); dopantShare is the largest fraction of sites substituted, reached at engine
  // displayLevel 1.
  row: {
    pitch: 26, dopantShare: 0.4,
    frame: { color: 'axis', alpha: 0.5 },
    host: { color: 'axis', radius: 3, alpha: 0.35 }, // the neutral lattice, faint
    ion: { color: 'ink', radius: 6, width: 1.5 }, // ⊕ donor, ⊖ acceptor
    // The mobile carriers as a faint continuous wash behind the ions, sampled every step px
    // across the row: thin horizontal stripes (stripe px tall) alternate electron and hole, each
    // at opacity alpha · displayLevel(density)^gamma, so a doped slab's majority wash is strong
    // and its minority faint or gone. Electrons are the liquid's colour; holes a paler rose.
    wash: {
      step: 4, stripe: 3, gamma: 1.5,
      electron: { color: 'trace1', alpha: 0.42 },
      hole: { color: '#d86fa4', alpha: 0.34 },
      swatch: 14, // the legend's swatch width (px)
    },
  },

  // ── The battery (battery.js): Bulk's applied voltage, Junction's bias ──
  // contact: the metal plates at the slab's two ends (width px). wire: the leads down to the
  // circuit line. cell: the battery symbol, a long thin + plate and a short thick − plate, gap px
  // apart; long and short are half-heights (px). sign: the + and − beside each plate and contact
  // (px, ≥ 13). off: the whole circuit's opacity at V = 0, when the battery is off.
  battery: {
    contact: { color: 'ink', width: 6, alpha: 0.75 },
    wire: { color: 'ink', width: 1.5 },
    cell: { color: 'ink', gap: 8, long: 13, short: 7, width: 2, shortWidth: 5 },
    sign: { color: 'ink', size: 16 },
    label: { color: 'ink', size: 14 },
    off: { alpha: 0.45 },
  },

  // ── The Junction stack (junction-draw.js), the same in both views ──
  // guide: the depletion-edge guides through every Display of the stack. flow: the climber
  // (n → p) and roller (p → n) arrows across the junction, in the conduction band above the hill
  // top (at: each arrow's height above it, eV). Their thickness is width px when a flow equals the
  // reference (the equilibrium flow), growing by width per `decades` decades of flow, between min
  // and max; head is the arrowhead's size over the thickness (at least 5 px); pad is how far each
  // arrow reaches past the depletion edges (px). rho and field: the ρ(x) and E(x) plots, each one
  // colour, filled under the curve at fillAlpha. gap: the space between the n and p slabs while
  // they are apart, before the join (px).
  junction: {
    gap: 28,
    guide: { color: 'axis', width: 1.5, dash: [4, 4], alpha: 0.9 },
    // flow (08's mapping): width px at the reference (the roller flow, the same at every bias, so
    // the equilibrium pair and the reverse roller are this thin), perDecade px more per decade of
    // climbers over rollers (forward bias swells it: ≈ 11 decades at 0.9 V_bi), at most max; an
    // arrow thinner than min is dropped (the climbers a little way into reverse). The head's
    // half-height is width/2 + headOver, at least headMin.
    flow: { color: 'trace1', width: 4, perDecade: 1.8, min: 1.5, max: 26, headMin: 6, headOver: 4, pad: 14, at: [0.45, 1.15],
      label: { color: 'ink', size: 13 } },
    // Bias (08). tick: each contact's water level, a short solid stroke in the water table's
    // colour, length px in from the plot's end, width px thick (no level is drawn inside).
    tick: { length: 22, width: 3 },
    // motion: travelling ripples and drifting Textbook marks under bias (engine carrierMotion
    // times a gain): forward at most `forward`, reached once the climbers outnumber the rollers by
    // `decades` decades; reverse `reverse` once the net flow reaches the saturation flow.
    motion: { forward: 1, decades: 8, reverse: 0.9 },
    // recombination (forward bias; an idea to iterate on): drops every spacing px from each
    // depletion edge out to reach diffusion lengths, each at alpha · strength (strength the local
    // rate over the zone's peak, times the forward gain over `decades` decades; dropped under
    // minStrength); width px thin with a head px landing mark; in Water a pulse px long runs down
    // each at rate per second. Every photon.every-th drop emits a photon: a wavy arrow length px
    // long, starting start px out along it, at angle (radians above the horizontal, away from the
    // junction), amplitude and wavelength px, its wave running outward at rate per second. label:
    // "hν ≈ E_g" in the gap, gap px past the p-side zone (else before the n-side zone).
    recombination: {
      spacing: 15, reach: 2, decades: 8, minStrength: 0.08, alpha: 0.6, width: 1.5, head: 3.5,
      pulse: 6, rate: 0.9,
      photon: { every: 2, color: '#2e9e5b', alpha: 0.95, width: 1.5, length: 16, start: 3, angle: 0.9,
        amplitude: 2.5, wavelength: 6, rate: 1.4 },
      // color is the label's Textbook colour; in Water it takes the photon's.
      label: { text: 'hν ≈ E_g', size: 13, gap: 8, color: 'ink' }, // drawn with g as a subscript
    },
    rho: { color: '#c0504d', fillAlpha: 0.3, width: 2 },
    field: { color: '#7a5fb0', fillAlpha: 0.2, width: 2 },
  },

  // ── Labels ──
  // label: the band-edge labels E_c, E_F and E_v. caption: the words over the diagrams (Bulk's
  // "filled band", the Junction's region names, the f(E) strip's title), at the theme's font size.
  label: { color: 'ink', size: 16, subSize: 13 },
  caption: { color: 'ink' },
};

const THEME_KEYS = { trace1: (t) => t.traces[0], trace2: (t) => t.traces[1], trace3: (t) => t.traces[2] };
const colourOf = (theme, v) => (THEME_KEYS[v] ? THEME_KEYS[v](theme) : theme[v] ?? v);
const COLOUR_FIELDS = new Set(['color', 'fill', 'stroke', 'hatch', 'curve', 'guide']);

function resolve(theme, obj) {
  const out = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = resolve(theme, v);
    else out[k] = COLOUR_FIELDS.has(k) && typeof v === 'string' ? colourOf(theme, v) : v;
  }
  return out;
}

export function lookOf(theme, view) {
  return { ...resolve(theme, STYLE), view, water: view === 'water', theme };
}
