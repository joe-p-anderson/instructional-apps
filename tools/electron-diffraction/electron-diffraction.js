// Electron Diffraction Tool (framework v1): λ = h/p from Davisson and Germer's nickel crystal,
// then (later tickets) graphite's spots becoming rings in transmission, and the TEM image built
// from the diffracted beams. Each Mode uses the side layout: Controls in the left column, the
// Display beside.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, setupOptions?,
// mount(container, setup) }, whose mount returns a v1 ToolInstance. To add a Mode, write its
// module and list it in MODES, in the spec's order (Davisson–Germer, Transmission, TEM).
// Shared pieces: engine.js (the physics engine's one entry, pure: wavelengths and the nickel
// lobe, growing to cover graphite and the TEM), layers.js (the hideable Controls' ids, pure),
// apparatus.js (the Davisson–Germer drawing, pure markup), meter.js (the needle meter) and
// waves.js (the layer waves window). See each Mode module's header for its Setup, State,
// Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as davissonGermer from './modes/davisson-germer.js';

const MODES = [davissonGermer];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`electron-diffraction: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'electron-diffraction',
  title: 'Electron Diffraction',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
