// Rutherford Scattering Tool (framework v1), after Geiger and Marsden, Phil. Mag. 25, 604 (1913).
// Counting Mode: the modern Geiger–Marsden experiment, Measurements of an accelerator beam
// scattered by a foil into a silicon detector on a rotating arm, logged and exported as CSV.
// Trajectories Mode: the classical model, single shots at a point nucleus (θ(b), r_min, the
// touching radius) in a zoomable view. Both Modes use the standard side layout: Controls in the
// left column, the Display beside.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, whose mount returns a v1 ToolInstance. To add a Mode, write its module and list it in
// MODES. Shared pieces: particles.js (the particle and element data both engines read, pure),
// apparatus.js (what the Counting student can set, and the readers, pure), nature.js (the nature
// engine: cross-section, expected counts, the Measurement generator and the playback length; the
// main test seam, pure), csv.js (the Measurement log as CSV, pure), format.js (the instruments'
// fixed-width readouts, pure), chamber.js (the chamber drawing), rack.js (the instruments),
// playback.js (the Measurement animation clock), log.js (the log table), plot.js (the log tab's
// plot), tabs.js (tabs inside a Display) and draw.js (drawing plumbing); for Trajectories,
// classical.js (the classical model, pure), particles-interim.js (its beams and targets until
// ticket 04 fills particles.js, pure), trajectory-format.js (lengths, angles, scale bar, pure),
// trajectory-view.js (the view), theta-plot.js (the θ(b) inset) and layers.js (the Revealable
// layers' ids, pure). See each Mode module's
// header for its Setup, State, Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as counting from './modes/counting.js';
import * as trajectories from './modes/trajectories.js';

const MODES = [counting, trajectories];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`rutherford: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'rutherford',
  title: 'Rutherford Scattering',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
