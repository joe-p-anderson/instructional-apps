// Muon Time Dilation Tool (framework v1), after Frisch and Smith, Am. J. Phys. 31, 342 (1963).
// Detector setup Mode: choose the Site and the iron, and read the Energy band, v/c and γ off the
// range–energy, speed and γ plots. Oscilloscope Mode ('scope'): a live view of the scope, and
// Exposures of the masked scope face as sped-up animations, each becoming a photo the student
// reads each decay time off with a graticule, typing the Readings into a table and exporting them
// as CSV. The Exposures and their Readings are the Mode's Log, so they survive a reload (the
// photos don't). Both Modes use the standard side layout: Controls in the left column, the Display beside.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, whose mount returns a v1 ToolInstance. To add a Mode, write its module and list it in
// MODES. Shared pieces: engine.js (the pure physics, no DOM: the main test seam), draw.js (canvas
// plumbing and the stylesheet link), plot.js (the setup plots), controls.js (the Controls both
// Modes share), exposure.js (the Exposure generator, pure), face.js (the scope face and photos),
// exposure-player.js (the Exposure animation clock), photo-card.js (an Exposure's photo with its
// graticule, and its Readings table), csv.js (the Readings as CSV, pure), live.js (the live view's
// trace stream, pure), live-player.js (its real-time loop), signal-flow.js and schematic.js (the
// apparatus after Fig. 2). See each Mode module's header for its Setup, State,
// Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as setup from './modes/setup.js';
import * as scope from './modes/scope.js';

const MODES = [setup, scope];

function mount(container, modeId = MODES[0].id, setupValues = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`muons: unknown Mode '${modeId}'`);
  return mode.mount(container, setupValues || {});
}

export default defineTool({
  id: 'muons',
  title: 'Muon Time Dilation',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
