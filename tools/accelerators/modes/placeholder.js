// Particle Accelerators Tool: the placeholder every Mode mounts until its own ticket builds it.
// It holds the shared Controls with their fixed ids, a stand-in beam energy and the beam
// readouts, and a Display that names the Mode.
//
// mountPlaceholder(container, setup, { id, title, timed, speedUnit }) -> ToolInstance
// Setup: { particle, relativity } (either; DEFAULTS below).
// State (state.snapshot(), each described in describe()): mode, particle, relativity, K (eV),
//   K_mc2, beta (v/c), gamma, fasterThanLight (the Newtonian v > c flag).
// Controls (the side column): Beam: 'particle', 'relativity', 'K' (a stand-in for the Mode's
//   own energy Controls, in MeV) and the beam readouts with the v > c badge; Time (when timed):
//   'play', 'reset', 'speed', 'runToEnd' (../controls.js; they don't run anything yet).
// Displays: 'machine' (the Mode's name, where its machine will be drawn).
// serialize() is { particle, relativity, K }; restore() ignores what it can't read.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, section, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { kinematics, readParticle } from '../engine.js';
import { beamReadout, particlePicker, readRelativity, relativityToggle, timeControls } from '../controls.js';
import { fontOf, label, lineHeightOf, prepCanvas, redrawOnResize, snapshotOf, toolStyles } from '../draw.js';

const DEFAULTS = { particle: 'proton', relativity: false, K: 1 };
const K_RANGE = { min: 0.001, max: 1e7 }; // MeV: 1 keV to 10 TeV

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  K: { label: 'Kinetic energy K', unit: 'eV' },
  K_mc2: { label: 'K/mc²', unit: '' },
  beta: { label: 'Speed v/c', unit: '' },
  gamma: { label: 'γ (1 in the Newtonian model)', unit: '' },
  fasterThanLight: { label: 'v > c (the Newtonian model is invalid)', unit: '' },
};

const readK = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= K_RANGE.min && v <= K_RANGE.max ? v : null);

export function mountPlaceholder(container, setup = {}, { id, title, timed, speedUnit }) {
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const particle = particlePicker({ value: readParticle(setup?.particle) ?? DEFAULTS.particle, onChange: changed });
  const relativity = relativityToggle({ value: readRelativity(setup?.relativity) ?? DEFAULTS.relativity, onChange: changed });
  const K = slider({ id: 'K', label: '<i>K</i>', name: 'K', unit: 'MeV', ...K_RANGE, value: DEFAULTS.K, log: true,
    decimals: 3, onChange: changed });
  const beam = beamReadout();
  const time = timed ? timeControls({ unit: speedUnit }) : null;

  const beamOf = () => kinematics(particle.get(), relativity.get()).fromK(K.get() * 1e6);
  const getState = () => {
    const s = beamOf();
    return {
      mode: id, particle: particle.get(), relativity: relativity.get(),
      K: s.K, K_mc2: s.K_mc2, beta: s.beta, gamma: s.gamma, fasterThanLight: s.fasterThanLight,
    };
  };

  // ── Layout ──
  const cv = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': `${title} (placeholder)` });
  const root = h('div', { class: 'fw-tool acc-tool', 'data-tool': 'accelerators', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el, K.el, beam.el),
      time ? section('Time', time.el) : null),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display acc-machine', 'data-display': 'machine' }, cv)));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  function draw() {
    if (!colors) readColors();
    const { ctx, W, H } = prepCanvas(cv, colors.background);
    const font = fontOf(colors);
    const lineH = lineHeightOf(colors);
    label(ctx, title, W / 2, H / 2 - lineH * 0.6, { color: colors.ink, font: `bold ${font}`, W });
    label(ctx, 'This Mode is still being built.', W / 2, H / 2 + lineH * 0.6, { color: colors.text, font, W });
  }

  function update() {
    beam.update(beamOf());
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  readColors();
  update();

  const controls = [particle, relativity, K, ...(time ? time.controls : [])];
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [{ id: 'machine', label: title, snapshot: snapshotOf(cv, draw) }],
    serialize: () => ({ particle: particle.get(), relativity: relativity.get(), K: K.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control, read] of [['particle', particle, readParticle], ['relativity', relativity, readRelativity], ['K', K, readK]]) {
          const v = read(saved?.[key]);
          if (v !== null) control.set(v);
        }
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
