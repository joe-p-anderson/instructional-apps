// Diodes Tool (framework v1), "Diode Circuit Behavior": the diode as a circuit element, found by
// the load line construction (Load line Mode) and reasoned through diode by diode in rectifiers
// (Rectifier Mode).
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container, setup) },
// which returns a v1 ToolInstance; a page may mount each Mode many times (one per Part). To add
// a Mode, write its module and list it in MODES.
// Shared pieces: engine.js (the diode engine: the models and the load line, no DOM), diode-controls.js
// (the diode-model Controls both Modes share), draw.js (canvas helpers and Display plumbing),
// format.js (number checks, read-out text and Key swatches), layers.js (each Mode's hideable layer
// ids, Node-safe), styles.js; the Rectifier Mode's
// rectifier-engine.js (assume-and-verify, no DOM) and schematic.js (its circuit drawings and click
// targets). See each Mode module's header for its Setup, State, Controls and Displays.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as loadline from './modes/loadline.js';
import * as rectifier from './modes/rectifier.js';

const MODES = [loadline, rectifier];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`diodes: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'diodes',
  title: 'Diode Circuit Behavior',
  modes: modesOf(MODES),
  layout: 'side',
  mount,
});
