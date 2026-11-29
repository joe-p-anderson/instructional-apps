// Aether Tool (framework v1): interferometric precursors to relativity. A Michelson
// interferometer's fringes (Interference Mode); later tickets add the Moving medium, Fizeau and
// Michelson–Morley Modes (ids 'medium', 'fizeau', 'mm'). Fizeau Mode: the moving-water
// apparatus, its reversal shift in the eyepiece, and each Model's ΔN_rev-vs-v line.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, which returns a v1 ToolInstance. To add a Mode, write its module and list it in MODES.
// Shared pieces: engine.js (the pure physics, no DOM), eyepiece.js (the round eyepiece Display
// every reading Mode uses), drum.js (the micrometer drum Control below it), draw.js (canvas
// plumbing), styles.js (the stylesheet link), plot.js (the canvas plot and the Models' line
// styles), layers.js (each Mode's Revealable layer ids, Node-safe), fizeau-schematic.js.
// See each Mode module's header for its Setup, State, Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as interference from './modes/interference.js';
import * as fizeau from './modes/fizeau.js';

const MODES = [interference, fizeau];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`aether: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'aether',
  title: 'Aether',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
