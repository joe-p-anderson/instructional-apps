// Particle Accelerators Tool, Synchrotron Mode: a ring whose B and f_RF ramp with the beam
// (spec: Synchrotron Mode; layout: mockup variant B, ticket 07). Turning a ramp off shows its
// failure: B frozen, the orbit drifts out to the wall; f_RF frozen, the beam slips off the RF.
// The physics is the engine's (runSynchrotron); the animation only replays its run.
//
// Setup and serialize(): { particle, relativity, rho, Kinj, V, rampB, rampF } (any of them;
//   DEFAULTS below), and serialize() also keeps 'speed'. restore() ignores what it can't read.
// State (state.snapshot(), each described in describe()): every Control value (rho in m, Kinj in
//   MeV, V in kV, rampB, rampF, speed in s), and at the play head: K (eV), K_mc2, beta, gamma,
//   fasterThanLight, B, Bneeded (T), fRF, fNeeded (Hz), x (m), phi (°), turns, gainPerTurn (eV),
//   outcome ('ready', 'running', then the run's outcome once the play head reaches its end:
//   'reachedTarget', 'hitWall', 'lostPhase' or 'injectedAboveTarget').
// Controls: Beam: 'particle', 'relativity' and the beam readouts; Ring: 'rho', 'Kinj', 'V',
//   'rampB', 'rampF'; Time: 'play', 'reset', 'runToEnd' and 'speed' ("Plays in", 3–120 s: the
//   whole run plays in that time; the dot laps at β laps per second, one animated lap standing
//   for many turns on a long run and never for fewer than one). Revealable layers (no switch in
//   the Controls column; hide() or set(false) hides one): 'neededB' (the needed-B band, its
//   callout and readout), 'neededF' (the same for f_RF), 'noLosses' (K's dotted line).
// Displays: 'ring' (the ring from above), 'pipe' (the true-scale pipe strip), 'ramps' (the
//   Ramps tab: B(t), f_RF(t), K(t)); a readout strip above them.
// B_max is fixed at B_MAX until the radiation ticket gives it a Control: the ramp ends there.

import { createControl, controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, slider, themeVars, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { C, circumference, readParticle, runSynchrotron, synchrotronAt } from '../engine.js';
import { beamReadout, particlePicker, readRelativity, relativityToggle, timeControls } from '../controls.js';
import { redrawOnResize, snapshotOf, toolStyles } from '../draw.js';
import { drawPipe, drawRamps, drawRing, si } from './synchrotron-draw.js';

export const id = 'synchrotron';
export const title = 'Synchrotron';
export const setupKeys = ['particle', 'relativity', 'rho', 'Kinj', 'V', 'rampB', 'rampF'];

const B_MAX = 1.5; // T
const RANGES = {
  rho: { min: 1, max: 5000 }, // m
  Kinj: { min: 0.001, max: 1e6 }, // MeV
  V: { min: 0.01, max: 1e4 }, // kV
};
const PLAYS_IN = { min: 3, max: 120, value: 20 }; // s
const DEFAULTS = { particle: 'proton', relativity: false, rho: 10, Kinj: 50, V: 10, rampB: true, rampF: true };
const LAYER_IDS = ['neededB', 'neededF', 'noLosses'];
const STATE_EVERY = 0.25; // s of wall time between State updates while playing

const OUTCOME_TEXT = {
  reachedTarget: (K) => `extracted at B_max, K = ${si(K, 'eV')}`,
  hitWall: () => 'hit the outer wall',
  lostPhase: () => 'lost phase',
  injectedAboveTarget: () => 'B_max is below the injection field',
};

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  rho: { label: 'Bending radius ρ', unit: 'm' },
  Kinj: { label: 'Injection energy K_inj', unit: 'MeV' },
  V: { label: 'Cavity voltage V', unit: 'kV' },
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
  outcome: { label: 'Outcome (ready, running, reachedTarget, hitWall, lostPhase, injectedAboveTarget)', unit: '' },
};

const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const readIn = ({ min, max }) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const readBool = (v) => (typeof v === 'boolean' ? v : null);
const READERS = {
  particle: readParticle, relativity: readRelativity, rho: readIn(RANGES.rho), Kinj: readIn(RANGES.Kinj), V: readIn(RANGES.V),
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
  const rampB = toggle({ id: 'rampB', name: 'Ramp B', label: 'Ramp <i>B</i>', value: start('rampB'), onChange: changed });
  const rampF = toggle({ id: 'rampF', name: 'Ramp f_RF', label: 'Ramp <i>f</i><sub>RF</sub>', value: start('rampF'), onChange: changed });
  const time = timeControls({ unit: 's', speed: PLAYS_IN, speedLabel: 'Plays in', onPlay: (on) => (on ? play() : pause()),
    onReset: () => { pause(); tHead = 0; render(true); }, onSpeed: () => render(true),
    onRunToEnd: () => { pause(); tHead = run.tEnd; render(true); } });
  const speed = time.controls.find((c) => c.id === 'speed');
  const playNote = h('p', { class: 'acc-sy-note' });
  const layers = Object.fromEntries(LAYER_IDS.map((lid, i) => [lid, layer(lid,
    ['Needed B band and callout', 'Needed f_RF band and callout', 'K "no losses" line'][i], () => render(false))]));

  // ── Displays ──
  const cvRing = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'The ring from above' });
  const cvPipe = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Beam position in the pipe, true scale' });
  const cvRamps = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'B, f_RF and K against time' });
  const readouts = {
    turn: metric({ name: 'Turn', label: 'Turn' }),
    B: metric({ name: 'B', label: '<i>B</i>' }),
    f: metric({ name: 'f_RF', label: '<i>f</i><sub>RF</sub>' }),
    phi: metric({ name: 'φ', label: 'φ' }),
    gain: metric({ name: 'Gain per turn', label: 'Gain per turn' }),
    outcome: metric({ name: 'Outcome', label: 'Outcome' }),
  };
  const tab = h('button', { type: 'button', class: 'fw-tab', role: 'tab', 'aria-selected': 'true' }, 'Ramps');

  const root = h('div', { class: 'fw-tool acc-tool', 'data-tool': 'accelerators', 'data-mode': id },
    toolStyles(),
    h('link', { rel: 'stylesheet', href: new URL('./synchrotron.css', import.meta.url).href }),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el, beam.el),
      section('Ring', rho.el, Kinj.el, V.el, rampB.el, rampF.el),
      section('Time', time.el, playNote)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'acc-sy-readouts' }, ...Object.values(readouts).map((m) => m.el)),
      h('div', { class: 'acc-sy-grid' },
        h('div', { class: 'acc-sy-cell' },
          h('div', { class: 'fw-display acc-sy-ring', 'data-display': 'ring' }, cvRing),
          h('div', { class: 'fw-display acc-sy-pipe', 'data-display': 'pipe' }, cvPipe)),
        h('div', { class: 'acc-sy-cell' },
          h('div', { class: 'acc-sy-tabs', role: 'tablist', 'aria-label': 'Plots' }, tab),
          h('div', { class: 'fw-display acc-sy-ramps', 'data-display': 'ramps', role: 'tabpanel' }, cvRamps)))));
  container.append(root);
  readouts.outcome.el.classList.add('acc-sy-outcome');

  // ── The run and the play head ──
  let run = null;
  let tHead = 0; // the play head, in the run's real time (s)
  let raf = 0; let lastFrame = 0; let sinceState = 0;

  const params = () => ({ particle: particle.get(), relativistic: relativity.get(), rho: rho.get(), Kinj: Kinj.get() * 1e6,
    V: V.get() * 1e3, rampB: rampB.get(), rampF: rampF.get(), Bmax: B_MAX });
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
      mode: id, particle: particle.get(), relativity: relativity.get(), rho: rho.get(), Kinj: Kinj.get(), V: V.get(),
      rampB: rampB.get(), rampF: rampF.get(), speed: speed.get(),
      K: s.K, K_mc2: s.K_mc2, beta: s.beta, gamma: s.gamma, fasterThanLight: s.fasterThanLight,
      B: s.B, Bneeded: s.Bneeded, fRF: s.fRF, fNeeded: s.fNeeded, x: s.x, phi: s.phi,
      turns: Math.floor(s.n), gainPerTurn: s.gain, outcome: outcomeId(),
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
    colors.quantities = { K, B, f, ok: themeVars(root, { ok: '--fw-green' }).ok };
  };

  function draw() {
    if (!colors) readColors();
    const cur = current();
    const shown = run.samples.filter((s) => s.t <= tHead);
    if (!shown.length || shown.at(-1).t < cur.t) shown.push(cur);
    const view = {
      run, cur, shown, lap: cur.n / turnsPerLap(), Bmax: B_MAX, V: V.get() * 1e3, Vrange: [RANGES.V.min * 1e3, RANGES.V.max * 1e3],
      ended: ended(), outcomeText: capitalized(OUTCOME_TEXT[run.outcome.id](run.outcome.K)),
      layers: Object.fromEntries(LAYER_IDS.map((lid) => [lid, layers[lid].get()])), colors: colors.quantities,
    };
    drawRing(cvRing, colors, view);
    drawPipe(cvPipe, colors, view);
    drawRamps(cvRamps, colors, view);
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
    const oc = outcomeId();
    readouts.outcome.update(oc === 'ready' ? 'ready' : oc === 'running' ? 'running…' : OUTCOME_TEXT[oc](run.outcome.K));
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

  function frame(ts) {
    const dt = lastFrame ? Math.min(0.1, (ts - lastFrame) / 1000) : 0;
    lastFrame = ts;
    tHead = Math.min(run.tEnd, tHead + (dt * run.tEnd) / playSecs());
    sinceState += dt;
    const done = ended();
    render(done || sinceState >= STATE_EVERY);
    if (sinceState >= STATE_EVERY) sinceState = 0;
    if (done) { raf = 0; time.stop(); return; }
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (!(run.tEnd > 0)) { time.stop(); render(true); return; } // nothing to play
    if (ended()) tHead = 0;
    lastFrame = 0; sinceState = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  const stopResizing = redrawOnResize(root, () => draw());
  readColors();
  run = runSynchrotron(params());
  render(true);

  const sharedControls = [particle, relativity, rho, Kinj, V, rampB, rampF, ...time.controls];
  const restorable = { particle, relativity, rho, Kinj, V, rampB, rampF, speed };
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([...sharedControls, ...Object.values(layers)]),
    displays: [
      { id: 'ring', label: 'Ring', snapshot: snapshotOf(cvRing, draw) },
      { id: 'pipe', label: 'Pipe strip', snapshot: snapshotOf(cvPipe, draw) },
      { id: 'ramps', label: 'Ramps', snapshot: snapshotOf(cvRamps, draw) },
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
