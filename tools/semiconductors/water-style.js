// Semiconductors Tool: every styling knob of the band diagrams in one place (colours, the
// liquid, ripples, droplets, bubbles, the static wavy surface, the textbook marks). Tweak the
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
  // Ripples on a surface that has carriers and headroom (engine rippleLevel > 0). The surface is
  // the sum of two travelling sines; amplitudes are in px at full ripple level.
  ripple: {
    amplitude: 3.5, // px, first sine, at ripple level 1
    wavelength: 52, // px
    speed: 0.9, // wavelengths per second
    amplitude2: 1.6, // px, second sine
    wavelength2: 21,
    speed2: -1.4,
    floor: 0.45, // the faintest ripple (the lowest visible level) as a fraction of full
  },
  // A thin layer of conduction electrons is drawn as a film, exaggerated to be visible.
  film: { minPx: 2, maxPx: 6, thin: 0.05 }, // thin: below this fill a band is drawn as a film
  droplet: {
    color: 'trace1', radius: 4.5, max: 18, // max droplets drawn (engine carrierMarks)
    highlight: 'rgba(255,255,255,0.75)',
    jiggle: 3, // px of side-to-side jiggle
    jiggleSpeed: 1.6, // rad/s
  },
  bubble: {
    stroke: 'trace1', fill: 'background', fillAlpha: 0.9, radius: 4.5, width: 1.5, max: 18,
    depth: 16, // px band under the surface where bubbles sit
    wobble: 1.5, wobbleSpeed: 2.1,
  },
  // Droplets thermally sprayed across the gap (animation only, never under reduced motion).
  spray: { share: 0.34, period: 2.8, flight: 0.4, arc: 26, alpha: 0.85 },

  // ── Textbook view ──
  textbook: {
    hatch: 'axis', hatchAlpha: 0.5, hatchGap: 7, hatchWidth: 1, // occupied states, hatched
    electron: { color: 'ink', radius: 3 },
    hole: { color: 'ink', radius: 3.5, width: 1.5 },
  },

  // ── The f(E) strip ──
  strip: { curve: 'ink', curveWidth: 2, fill: 'trace1', fillAlpha: 0.3, guide: 'axis' },

  // ── Labels ──
  label: { color: 'ink', size: 16, subSize: 13 },
};

const THEME_KEYS = { trace1: (t) => t.traces[0], trace2: (t) => t.traces[1], trace3: (t) => t.traces[2] };
const colourOf = (theme, v) => (THEME_KEYS[v] ? THEME_KEYS[v](theme) : theme[v] ?? v);
const COLOUR_FIELDS = new Set(['color', 'fill', 'stroke', 'highlight', 'hatch', 'curve', 'guide']);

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
