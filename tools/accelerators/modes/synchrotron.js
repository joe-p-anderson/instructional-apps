// Particle Accelerators Tool, Synchrotron Mode: a ring whose B and f_RF ramp with the beam
// (spec: Synchrotron Mode; layout: mockup variant B, ticket 07). Turning a ramp off shows its
// failure: B frozen, the orbit drifts out to the wall; f_RF frozen, the beam slips off the RF.
// Radiation is always on, so an electron ring stalls at its radiation ceiling while a proton ring
// runs into its magnet limit, B_max.
// The physics is the engine's (runSynchrotron); the animation only replays its run.
//
// Setup and serialize(): { particle, relativity, rho, Kinj, V, Bmax, rampB, rampF } (any of them;
//   DEFAULTS below), and serialize() also keeps 'speed'. restore() ignores what it can't read.
// State (state.snapshot(), each described in describe()): every Control value (rho in m, Kinj in
//   MeV, V in kV, Bmax in T, rampB, rampF, speed in s), and at the play head: K (eV), K_mc2, beta,
//   gamma, fasterThanLight, B, Bneeded (T), fRF, fNeeded (Hz), x (m), phi (°), turns, gainPerTurn
//   and lossPerTurn (the radiation loss U, eV), outcome ('ready', 'running', then the run's
//   outcome once the play head reaches its end: 'bMaxReached', 'radiationCeiling', 'hitWall',
//   'lostPhase', 'injectedAboveBmax' or 'stopped', the engine's step-limit safeguard).
// Controls: Beam: 'particle', 'relativity' and the beam readouts; Ring: 'rho', 'Kinj', 'V',
//   'Bmax', 'rampB', 'rampF'; Time: 'play', 'reset', 'runToEnd' and 'speed' ("Plays in", 3–120 s: the
//   whole run plays in that time; the dot laps at β laps per second, one animated lap standing
//   for many turns on a long run and never for fewer than one). Revealable layers (no switch in
//   the Controls column; hide() or set(false) hides one): 'neededB' (the needed-B band, its
//   callout and readout), 'neededF' (the same for f_RF), 'noLosses' (K's dotted line), 'bMaxLine'
//   (the dashed B_max line on Loss vs gain), 'ceilingDot' (the labelled radiation-ceiling dot).
// Displays: 'ring' (the ring from above), 'pipe' (the true-scale pipe strip), 'ramps' (the
//   Ramps Display tab: B(t), f_RF(t), K(t)), 'loss' (the Loss vs gain Display tab, framework displayTabs: loss and gain per turn against
//   K, log-log, with the other particles' loss curves faint); 'readouts', the strip above them
//   (its snapshot is the readouts as text lines).

import { createControl, controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { displayTabs, h, metric, section, slider, themeVars, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { playLoop } from '../../../framework/v1/play.js';
import { C, circumference, readParticle, runSynchrotron, synchrotronAt } from '../engine.js';
import { beamReadout, particlePicker, readBool, readIn, relativityToggle, timeControls } from '../controls.js';
import { readoutLines, textPng } from '../draw.js';
import { drawLoss, drawPipe, drawRamps, drawRing, si } from './synchrotron-draw.js';

export const id = 'synchrotron';
export const title = 'Synchrotron';
export const setupKeys = ['particle', 'relativity', 'rho', 'Kinj', 'V', 'Bmax', 'rampB', 'rampF'];

const RANGES = {
  rho: { min: 1, max: 5000 }, // m
  Kinj: { min: 0.001, max: 1e6 }, // MeV
  V: { min: 0.01, max: 1e4 }, // kV
  Bmax: { min: 0.01, max: 10 }, // T
};
const PLAYS_IN = { min: 3, max: 120, value: 20 }; // s
const DEFAULTS = { particle: 'proton', relativity: false, rho: 10, Kinj: 50, V: 10, Bmax: 1.5, rampB: true, rampF: true };
const LAYER_IDS = ['neededB', 'neededF', 'noLosses', 'bMaxLine', 'ceilingDot'];
const LAYER_LABELS = ['Needed B band and callout', 'Needed f_RF band and callout', 'K "no losses" line', 'B_max line', 'Radiation-ceiling dot'];
const LOSS_COLOR = '#7B3FA0'; // the radiation loss U: the plot theme has only three traces (K, B, f_RF)
const STATE_EVERY = 0.25; // s of wall time between State updates while playing

const OUTCOME_TEXT = {
  bMaxReached: (K) => `B_max reached: extracted at K = ${si(K, 'eV')}`,
  radiationCeiling: (K) => `Radiation ceiling: loss = gain at K = ${si(K, 'eV')}`,
  hitWall: () => 'hit the outer wall',
  lostPhase: () => 'lost phase',
  injectedAboveBmax: () => 'B_max is below the injection field',
  stopped: (K) => `stopped at the step limit at K = ${si(K, 'eV')}`, // the engine's safeguard
};
/** The outcome line for an outcome id of the engine's run, at the run's final K (eV). */
export const outcomeText = (outcomeId, K) => OUTCOME_TEXT[outcomeId](K);

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  rho: { label: 'Bending radius ρ', unit: 'm' },
  Kinj: { label: 'Injection energy K_inj', unit: 'MeV' },
  V: { label: 'Cavity voltage V', unit: 'kV' },
  Bmax: { label: 'Magnet limit B_max', unit: 'T' },
  rampB: { label: 'Ramp B on', unit: '' },
  rampF: { label: 'Ramp f_RF on', unit: '' },
  speed: { label: 'Plays in', unit: 's' },
  K: { label: 'Kinetic energy K', unit: 'eV' },
  K_mc2: { label: 'K/mc²', unit: '' },
  beta: { label: 'Speed v/c', unit: '' },
  gamma: { label: 'γ (1 in the Newtonian model)', unit: '' },
  fasterThanLight: { label: 'v > c (the Newtonian model is invalid)', unit: '' },
  B: { label: 'Bending field B', unit: 'T' },
  Bneeded: { label: 'Field the beam needs, p/qρ', unit: 'T' },
  fRF: { label: 'RF frequency f_RF', unit: 'Hz' },
  fNeeded: { label: 'RF frequency the beam needs, v/C', unit: 'Hz' },
  x: { label: 'Beam position x from the pipe centreline', unit: 'm' },
  phi: { label: 'RF phase φ at the cavity (crest +90°)', unit: '°' },
  turns: { label: 'Turns', unit: '' },
  gainPerTurn: { label: 'Energy gain per turn, qV sin φ', unit: 'eV' },
  lossPerTurn: { label: 'Radiation loss per turn U (Larmor, or Liénard with relativity on)', unit: 'eV' },
  outcome: { label: 'Outcome (ready, running, bMaxReached, radiationCeiling, hitWall, lostPhase, injectedAboveBmax, stopped)', unit: '' },
};

const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const READERS = {
  particle: readParticle, relativity: readBool, rho: readIn(RANGES.rho), Kinj: readIn(RANGES.Kinj), V: readIn(RANGES.V), Bmax: readIn(RANGES.Bmax),
  rampB: readBool, rampF: readBool, speed: readIn(PLAYS_IN),
};

/** A revealable layer: a Control with no element, shown unless hidden or set to false. */
function layer(layerId, label, redraw) {
  let on = true;
  const ctl = createControl({ id: layerId, label, get: () => on && !ctl.isHidden(), set: (v) => { on = Boolean(v); redraw(); }, onHide: redraw });
  return ctl;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const start = (key) => READERS[key](setup?.[key]) ?? DEFAULTS[key];
  const changed = () => { if (!quiet) recompute(); };

  // ── Controls ──
  const particle = particlePicker({ value: start('particle'), onChange: changed });
  const relativity = relativityToggle({ value: start('relativity'), onChange: changed });
  const beam = beamReadout();
  const rho = slider({ id: 'rho', name: 'ρ', label: 'Bending radius <i>ρ</i>', unit: 'm', ...RANGES.rho, value: start('rho'), log: true, decimals: 1, onChange: changed });
  const Kinj = slider({ id: 'Kinj', name: 'K_inj', label: '<i>K</i><sub>inj</sub>', unit: 'MeV', ...RANGES.Kinj, value: start('Kinj'), log: true, decimals: 3, onChange: changed });
  const V = slider({ id: 'V', name: 'Cavity V', label: 'Cavity <i>V</i> (Δ<i>K</i> per turn)', unit: 'kV', ...RANGES.V, value: start('V'), log: true, decimals: 2, onChange: changed });
  const Bmax = slider({ id: 'Bmax', name: 'B_max', label: '<i>B</i><sub>max</sub>', unit: 'T', ...RANGES.Bmax, value: start('Bmax'), log: true, decimals: 2, onChange: changed });
  const rampB = toggle({ id: 'rampB', name: 'Ramp B', label: 'Ramp <i>B</i>', value: start('rampB'), onChange: changed });
  const rampF = toggle({ id: 'rampF', name: 'Ramp f_RF', label: 'Ramp <i>f</i><sub>RF</sub>', value: start('rampF'), onChange: changed });
  const time = timeControls({ unit: 's', speed: PLAYS_IN, speedLabel: 'Plays in', onPlay: (on) => (on ? play() : pause()),
    onReset: () => { pause(); tHead = 0; render(true); }, onSpeed: () => render(true),
    onRunToEnd: () => { pause(); tHead = run.tEnd; render(true); } });
  const speed = time.control('speed');
  const playNote = h('p', { class: 'acc-sy-note' });
  const layers = Object.fromEntries(LAYER_IDS.map((lid, i) => [lid, layer(lid, LAYER_LABELS[i], () => render(false))]));

  // ── Displays ──
  const cvRing = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'The ring from above' });
  const cvPipe = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Beam position in the pipe, true scale' });
  const cvRamps = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'B, f_RF and K against time' });
  const cvLoss = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Radiation loss and RF gain per turn against K' });
  const readouts = {
    turn: metric({ name: 'Turn', label: 'Turn' }),
    B: metric({ name: 'B', label: '<i>B</i>' }),
    f: metric({ name: 'f_RF', label: '<i>f</i><sub>RF</sub>' }),
    phi: metric({ name: 'φ', label: 'φ' }),
    gain: metric({ name: 'Gain per turn', label: 'Gain per turn' }),
    loss: metric({ name: 'Loss per turn U', label: 'Loss per turn <i>U</i>' }),
    outcome: metric({ name: 'Outcome', label: 'Outcome' }),
  };
  const readoutsEl = h('div', { class: 'acc-sy-readouts', 'data-display': 'readouts' }, ...Object.values(readouts).map((m) => m.el));
  // Only the shown plot redraws with the run; a pane draws when it comes forward, and each
  // snapshot draws its own canvas.
  const pane = (display, cv) => h('div', { class: 'acc-sy-pane', 'data-display': display }, cv);
  const plotTabs = displayTabs({ name: 'Plots', panes: [
    { id: 'ramps', label: 'Ramps', el: pane('ramps', cvRamps) },
    { id: 'loss', label: 'Loss vs gain', el: pane('loss', cvLoss) },
  ], onShow: () => draw() });

  const root = h('div', { class: 'fw-tool acc-tool', 'data-tool': 'accelerators', 'data-mode': id },
    toolStylesheet(new URL('../accelerators.css', import.meta.url)),
    h('link', { rel: 'stylesheet', href: new URL('./synchrotron.css', import.meta.url).href }),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el, beam.el),
      section('Ring', rho.el, Kinj.el, V.el, Bmax.el, rampB.el, rampF.el),
      section('Time', time.el, playNote)),
    h('div', { class: 'fw-displays' },
      readoutsEl,
      h('div', { class: 'acc-sy-grid' },
        h('div', { class: 'acc-sy-cell' },
          h('div', { class: 'fw-display acc-sy-ring', 'data-display': 'ring' }, cvRing),
          h('div', { class: 'fw-display acc-sy-pipe', 'data-display': 'pipe' }, cvPipe)),
        h('div', { class: 'acc-sy-cell' },
          h('div', { class: 'fw-display acc-sy-plots' }, plotTabs.el)))));
  container.append(root);
  readouts.outcome.el.classList.add('acc-sy-outcome');

  // ── The run and the play head ──
  let run = null;
  let tHead = 0; // the play head, in the run's real time (s)
  let sinceState = 0;

  const params = () => ({ particle: particle.get(), relativistic: relativity.get(), rho: rho.get(), Kinj: Kinj.get() * 1e6,
    V: V.get() * 1e3, rampB: rampB.get(), rampF: rampF.get(), Bmax: Bmax.get() });
  /** Real turns per animated lap: at least 1, so the dot laps at β laps per second. */
  const turnsPerLap = () => Math.max(1, (C * run.tEnd) / (speed.get() * circumference(run.rho)));
  /** Wall seconds the run takes to play. */
  const playSecs = () => (C * run.tEnd) / (turnsPerLap() * circumference(run.rho));
  const ended = () => tHead >= run.tEnd;
  const current = () => synchrotronAt(run, tHead);
  const outcomeId = () => (ended() ? run.outcome.id : tHead > 0 ? 'running' : 'ready');

  function getState() {
    const s = current();
    return {
      mode: id, particle: particle.get(), relativity: relativity.get(), rho: rho.get(), Kinj: Kinj.get(), V: V.get(), Bmax: Bmax.get(),
      rampB: rampB.get(), rampF: rampF.get(), speed: speed.get(),
      K: s.K, K_mc2: s.K_mc2, beta: s.beta, gamma: s.gamma, fasterThanLight: s.fasterThanLight,
      B: s.B, Bneeded: s.Bneeded, fRF: s.fRF, fNeeded: s.fNeeded, x: s.x, phi: s.phi,
      turns: Math.floor(s.n), gainPerTurn: s.gain, lossPerTurn: s.loss, outcome: outcomeId(),
    };
  }

  function recompute() {
    pause();
    time.stop();
    run = runSynchrotron(params());
    tHead = 0;
    render(true);
  }

  let colors = null;
  const readColors = () => {
    colors = plotTheme(root);
    const [K, B, f] = colors.traces;
    colors.quantities = { K, B, f, U: LOSS_COLOR, ok: themeVars(root, { ok: '--fw-green' }).ok };
  };

  /** What the Displays draw: the run up to the play head. */
  function view() {
    if (!colors) readColors();
    const cur = current();
    const shown = run.samples.filter((s) => s.t <= tHead);
    if (!shown.length || shown.at(-1).t < cur.t) shown.push(cur);
    return {
      run, cur, shown, lap: cur.n / turnsPerLap(), Bmax: Bmax.get(), particle: particle.get(), relativistic: relativity.get(),
      V: V.get() * 1e3, Vrange: [RANGES.V.min * 1e3, RANGES.V.max * 1e3],
      ended: ended(), outcomeText: capitalized(outcomeText(run.outcome.id, run.outcome.K)),
      layers: Object.fromEntries(LAYER_IDS.map((lid) => [lid, layers[lid].get()])), colors: colors.quantities,
    };
  }

  function draw() {
    const v = view();
    drawRing(cvRing, colors, v);
    drawPipe(cvPipe, colors, v);
    if (plotTabs.current() === 'ramps') drawRamps(cvRamps, colors, v);
    else drawLoss(cvLoss, colors, v);
  }

  function renderReadouts() {
    const s = current();
    beam.update(s);
    const n = Math.floor(s.n).toLocaleString('en-US');
    readouts.turn.update(`${n} of ${run.turns.toLocaleString('en-US')}`);
    readouts.B.update(`${si(s.B, 'T')}${layers.neededB.get() ? ` (needs ${si(s.Bneeded, 'T')})` : ''}`);
    readouts.f.update(`${si(s.fRF, 'Hz')}${layers.neededF.get() ? ` (needs ${si(s.fNeeded, 'Hz')})` : ''}`);
    readouts.phi.update(`${s.phi.toFixed(0)}°`);
    readouts.gain.update(si(s.gain, 'eV'));
    readouts.loss.update(si(s.loss, 'eV'));
    const oc = outcomeId();
    readouts.outcome.update(oc === 'ready' ? 'ready' : oc === 'running' ? 'running…' : outcomeText(oc, run.outcome.K));
    readouts.outcome.el.dataset.outcome = oc;
    const M = turnsPerLap();
    playNote.textContent = `This run: ${run.turns.toLocaleString('en-US')} turns in ${si(run.tEnd, 's')}. It plays in `
      + `${Number(playSecs().toPrecision(2))} s; ${M <= 1.05 ? 'each animated lap is one turn' : `one animated lap ≈ ${Number(M.toPrecision(2)).toLocaleString('en-US')} turns`}. `
      + 'The dot’s speed is proportional to v: 1 lap/s is c.';
  }

  /** Redraw; announce the State when `announce` (every discrete change, and a few times a second while playing). */
  function render(announce) {
    renderReadouts();
    draw();
    if (announce) changes.emit(getState());
  }

  const player = playLoop(frame);
  function frame(dt) {
    tHead = Math.min(run.tEnd, tHead + (dt * run.tEnd) / playSecs());
    sinceState += dt;
    const done = ended();
    render(done || sinceState >= STATE_EVERY);
    if (sinceState >= STATE_EVERY) sinceState = 0;
    if (done) { time.stop(); return false; }
    return true;
  }
  function play() {
    if (!(run.tEnd > 0)) { time.stop(); render(true); return; } // nothing to play
    if (ended()) tHead = 0;
    sinceState = 0;
    player.start();
  }
  function pause() { player.stop(); }

  const stopResizing = redrawOnResize(root, () => draw());
  readColors();
  run = runSynchrotron(params());
  render(true);

  const sharedControls = [particle, relativity, rho, Kinj, V, Bmax, rampB, rampF, ...time.controls];
  const restorable = { particle, relativity, rho, Kinj, V, Bmax, rampB, rampF, speed };
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([...sharedControls, ...Object.values(layers)]),
    displays: [
      { id: 'ring', label: 'Ring', snapshot: canvasSnapshot(cvRing, draw) },
      { id: 'pipe', label: 'Pipe strip', snapshot: canvasSnapshot(cvPipe, draw) },
      { id: 'ramps', label: 'Ramps', snapshot: canvasSnapshot(cvRamps, () => drawRamps(cvRamps, colors, view())) },
      { id: 'loss', label: 'Loss vs gain', snapshot: canvasSnapshot(cvLoss, () => drawLoss(cvLoss, colors, view())) },
      { id: 'readouts', label: 'Readouts', snapshot: async () => { if (!colors) readColors(); return textPng(readoutLines(readoutsEl), colors); } },
    ],
    serialize: () => Object.fromEntries(Object.entries(restorable).map(([k, c]) => [k, c.get()])),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control] of Object.entries(restorable)) {
          const v = READERS[key](saved?.[key]);
          if (v !== null) control.set(v);
        }
      } finally {
        quiet = false;
      }
      recompute();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      pause();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
