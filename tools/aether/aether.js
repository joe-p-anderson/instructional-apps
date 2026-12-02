// Aether Tool (framework v1): interferometric precursors to relativity. A Michelson
// interferometer's fringes (Interference Mode). Moving medium Mode: light crossing moving water,
// one tile per shown Model. Fizeau Mode: the moving-water apparatus, its reversal shift in the
// eyepiece, and each Model's ΔN_rev-vs-v line. Michelson–Morley Mode ('mm'): the interferometer
// on its turning slab, a reading at each of 16 marks, and each Model's cos 2θ curve.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) } (plus setupOptions, the Setup values that are not State: Fizeau's and M–M's
// `adjustable`), whose mount returns a v1 ToolInstance. To add a Mode, write its module and list it in MODES.
// Shared pieces: engine.js (the pure physics, no DOM), eyepiece.js (the round eyepiece Display
// every reading Mode uses), drum.js (the micrometer drum Control below it), draw.js (canvas
// plumbing), styles.js (every fixed drawing colour, STYLE, and the stylesheet link), plot.js (the
// canvas plot), layers.js (each Mode's Revealable layer ids, Node-safe), experiment.js (what the
// Fizeau and M–M Modes share: Model-layer toggles, apparatus sliders, the plot's Model and
// prediction lines), fizeau-schematic.js, mm-slab.js, readings.js (the recorded readings, their
// table and Plot | Readings pane, and Copy CSV), predictions.js (the prediction entries).
// See each Mode module's header for its Setup, State, Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as interference from './modes/interference.js';
import * as medium from './modes/medium.js';
import * as fizeau from './modes/fizeau.js';
import * as mm from './modes/mm.js';

const MODES = [interference, medium, fizeau, mm];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`aether: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'aether',
  title: 'Æther',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
