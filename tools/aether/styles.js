// Aether Tool: every fixed drawing colour in one place, and the stylesheet link each Mode's root
// carries (every rule in aether.css is scoped to .ae-tool).
//
// The theme-following colours (background, grid, axis, text, ink) come from plotTheme(root) at
// mount (framework/v1 themeVars). STYLE holds the colours that stay the same in every theme: the
// Models' line styles, the beams, and the apparatus drawn as real objects (glass, metal, water,
// stone, the brass drum, the dark eyepiece field).
//
//   STYLE.model[id]  -> { color, dash }  each Model's line style, the same in every plot (MODEL_STYLE
//                       in ./plot.js)
//   STYLE.beams      -> { green, orange } the two beams, Fizeau's figure and the M–M slab alike
//   STYLE.glass, STYLE.metal    the optics' fills (each figure keeps its own edge colour)
//   STYLE.fizeau, STYLE.slab, STYLE.drum, STYLE.eyepiece, STYLE.medium   one figure's own colours
//   toolStyles() -> the <link> to aether.css

import { h } from '../../framework/v1/ui-kit.js';

const freeze = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) =>
  [k, v && typeof v === 'object' && !Array.isArray(v) ? freeze(v) : v])));

export const STYLE = freeze({
  model: {
    stationary: { color: '#6b7280', dash: [] },
    total: { color: '#d97706', dash: [] },
    fresnel: { color: '#1d4ed8', dash: [] },
    lorentz: { color: '#15803d', dash: [7, 6] },
  },
  beams: { green: '#15803d', orange: '#c2410c' },
  glass: '#f3e7c9',
  metal: '#cfd5de',
  lamp: '#fde68a', // the source's glow
  fizeau: {
    water: '#bfdbfe', waterEdge: '#60a5fa', dash: '#1d4ed8',
    glassEdge: '#cdb98a', metalEdge: '#8a93a3',
    slits: '#3b82f6', rays: '#ea580c',
    eye: { white: '#ffffff', edge: '#374151', iris: '#60a5fa', pupil: '#111111' },
  },
  slab: { stone: '#c9c3b6', stoneEdge: '#8a8478', glassEdge: '#a8955f', metalEdge: '#5f6878' },
  drum: {
    face: '#d8d8d8', shade: '#8a8a8a', shine: '#f0f0f0', ticks: '#1a1a1a',
    mark: '#1b4f8a', index: '#b81c1c', font: '13px system-ui, sans-serif',
  },
  eyepiece: { field: '#050505', ring: '#3a3a3a', line: '#ffffff', lineEdge: 'rgba(0,0,0,0.75)' },
  // The water's fill, its flow's arrows and the aether's arrows (Moving medium); on the wind
  // dial, Earth's motion (the wind is drawn in the aether's colour).
  medium: { water: 'rgba(56, 140, 220, 0.16)', waterArrow: '#0e7490', aether: '#9333ea', earth: '#b45309' },
});

export const toolStyles = () => h('link', { rel: 'stylesheet', href: new URL('./aether.css', import.meta.url).href });
