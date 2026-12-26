// Spectrometer Tool (framework v1), for PHY 4120: a pre-lab for the AO Spencer spectrometer. It
// teaches the reasoning behind setting the instrument up; the hand skill stays at the bench.
// Spec: .scratch/spectrometer/spec.md.
//
// Each Mode is its own module in ./modes/ exporting { id, title, setupKeys, mount(container,
// setup) }, whose mount returns a v1 ToolInstance; a Mode can be mounted many times on one page,
// each instance with its own State (ADR 0002). To add a Mode, write its module and list it in
// MODES. Shared pieces: engine.js (the pure optics, no DOM: the main test seam, with the
// instrument's dimensions behind it), draw.js (colours and the pen the Displays draw with),
// spectrometer.css (scoped to .sp-tool).
//
// The Modes: focus.js (Focus and align: one part of the instrument moved per step:
// the eyepiece, the telescope, squaring and the collimator), with its drawing in focus-draw.js and the squaring step
// in squaring.js and squaring-draw.js; condenser.js (Condenser: a light source moved
// until it fills the collimator lens), with its drawing in condenser-draw.js.

import { defineTool, modesOf } from '../../framework/v1/tool.js';
import * as focus from './modes/focus.js';
import * as condenser from './modes/condenser.js';

const MODES = [focus, condenser];

function mount(container, modeId = MODES[0].id, setup = {}) {
  const mode = MODES.find((m) => m.id === modeId);
  if (!mode) throw new Error(`spectrometer: unknown Mode '${modeId}'`);
  return mode.mount(container, setup || {});
}

export default defineTool({
  id: 'spectrometer',
  title: 'Spectrometer',
  modes: modesOf(MODES),
  layout: 'side',
  minDisplayWidth: 640, // below it the close-up and the eyepiece view no longer fit side by side
  mount,
});
