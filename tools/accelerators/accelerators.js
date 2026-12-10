// Particle Accelerators Tool (framework v1), for the PHY 2300 accelerators lab: many small pushes
// in step with the particle beat one big push. Four Modes, each in the standard side layout
// (Controls in the left column, the Displays beside): Linac, Cyclotron, Synchrotron and
// Quadrupole. Spec: .scratch/accelerators/spec.md.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, whose mount returns a v1 ToolInstance; a Mode can be mounted many times on one page,
// each instance with its own State (ADR 0002). To add a Mode, write its module and list it in
// MODES. Shared pieces: engine.js (the pure physics, no DOM: the main test seam; one module per
// machine behind it), format.js (readout formats, pure), controls.js (the Controls every Mode
// shares, with the same ids in each: 'particle', 'relativity' and the time Controls, and the beam
// readouts with the v > c badge), draw.js (canvas plumbing and the stylesheet link).
//
// For now every Mode is a placeholder (modes/placeholder.js) holding the shared Controls; each
// Mode's own ticket replaces its module.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as linac from './modes/linac.js';
import * as cyclotron from './modes/cyclotron.js';
import * as synchrotron from './modes/synchrotron.js';
import * as quadrupole from './modes/quadrupole.js';

const MODES = [linac, cyclotron, synchrotron, quadrupole];

function mount(container, modeId = MODES[0].id, setupValues = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`accelerators: unknown Mode '${modeId}'`);
  return mode.mount(container, setupValues || {});
}

export default defineTool({
  id: 'accelerators',
  title: 'Particle Accelerators',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
