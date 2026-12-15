// Gaussian Statistics Tool (framework v1): convolution, the central limit theorem and
// hypothesis tests, for PHY 4120. Spec: .scratch/gaussian-stats/spec.md.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, which returns a v1 ToolInstance. To add a Mode, write its module and list it in MODES.
// The Tests Mode's statistics and pendulum model are in hypothesis-tests.js.
// Shared pieces: engine.js (the pure statistics, no DOM), svg.js (drawing, sizing and PNG
// snapshots for the SVG Displays), sum-picker.js, sigma-triangle.js (the σ triangle, a Revealable
// layer any Picture can show), layers.js (the Revealable layer ids per Mode, Node-safe), styles.js
// and gaussian-stats.css.
// See each Mode module's header for its Setup, State, Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as convolution from './modes/convolution.js';
import * as clt from './modes/clt.js';
import * as tests from './modes/tests.js';

const MODES = [convolution, clt, tests];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`gaussian-stats: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'gaussian-stats',
  title: 'Gaussian Statistics',
  modes: modesOf(MODES),
  layout: 'side',
  minDisplayWidth: 560, // the Picture and the sum histogram side by side
  maxDisplayWidth: 1200, // past this the square grid strands the histogram at the far edge
  mount,
});
