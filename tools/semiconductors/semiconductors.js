// Semiconductors Tool (framework v1), "Bands and Junctions": energy bands from atoms, a bulk
// slab's filling and doping, and the p–n junction, in the liquid-in-tanks picture.
//
// Each Mode is its own module in ./modes/ exporting { id, title, mount(container, setup) },
// which returns a v1 ToolInstance; a page may mount each Mode many times (one per Part). To add
// a Mode, write its module and list it in MODES.
// Shared pieces: engine.js (the band engine, the Tool's only physics, no DOM), draw.js (canvas
// helpers and Display plumbing), styles.js. See each Mode module's header for its Setup, State,
// Controls and Displays.

import { defineTool } from '../../framework/v1/tool.js';
import * as atoms from './modes/atoms.js';
import * as bulk from './modes/bulk.js';
import * as junction from './modes/junction.js';

const MODES = [atoms, bulk, junction];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`semiconductors: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'semiconductors',
  title: 'Bands and Junctions',
  modes: MODES.map(({ id, title }) => ({ id, title })),
  layout: 'side',
  mount,
});
