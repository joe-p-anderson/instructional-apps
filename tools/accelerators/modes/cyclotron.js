// Particle Accelerators Tool, Cyclotron Mode (spec: Cyclotron Mode; mockup variant A): the dees
// and the spiral on the left at full height, K vs turn, a tabbed cell (Gap voltage | φ at gap |
// Frequency) and the readouts on the right. The physics is the engine's runCyclotron
// (../cyclotron.js); this module holds the Controls, replays the run, and publishes the State.
// Drawing is in cyclotron-draw.js, styles in cyclotron.css.
//
// Setup: { particle, relativity, B, Rext, V, detuning, track, inject } (any; DEFAULTS below).
// Controls: 'particle', 'relativity'; 'B' (T, log), 'Rext' (m, log), 'V' (kV, log); 'detuning'
//   (the f_RF slider: Δf/f_c in %, ±2 % in 0.01 % steps, read as the raw f_RF; its text box takes
//   a frequency or a %), 'matchFc' (button: detuning 0), 'track' (Track f_RF, the synchrocyclotron:
//   f_RF follows f_orbit; it disables the slider and Match f_c, which keep their setting); 'inject', 'play', 'reset', 'speed'
//   (turns/s, or RF cycles/s with no particle), 'runToEnd'.
// Displays: 'dees', 'energy' (K vs turn), 'phase' (the tabbed cell), 'readouts'.
// State: see STATE_INFO. The derived values are at the replay's current crossing; the run's own
//   (outcome, K_peak, turns) read 'running' and so far until the replay reaches the end.
// Changing any parameter recomputes the run and sends time back to injection (speed is not a
// parameter). serialize() is the parameters; restore() ignores what it can't read.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, slider, themeVars, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { cyclotronFc, kinematics, readParticle, runCyclotron } from '../engine.js';
import { particlePicker, readRelativity, relativityToggle, timeControls } from '../controls.js';
import { redrawOnResize, snapshotOf, toolStyles } from '../draw.js';
import { formatEnergy, formatNumber } from '../format.js';
import { drawDees, drawEnergy, drawFrequency, drawGapVoltage, drawPhase, prefixed, si } from './cyclotron-draw.js';

export const id = 'cyclotron';
export const title = 'Cyclotron';
export const setupKeys = ['particle', 'relativity', 'B', 'Rext', 'V', 'detuning', 'track', 'inject'];

const RANGES = {
  B: { min: 0.001, max: 2 }, // T: e/m-tube millitesla up to about 2 T
  Rext: { min: 0.01, max: 1 }, // m
  V: { min: 0.1, max: 200 }, // kV
  detuning: { min: -2, max: 2 }, // % of f_c
};
const DET_STEP = 0.01; // %
const DEFAULTS = { particle: 'proton', relativity: false, B: 1, Rext: 0.4, V: 20, detuning: 0, track: false,
  inject: true };
const SPEED = { min: 1, max: 200, value: 20 }; // turns/s
const RF_SPEED = 1; // RF cycles/s with no particle, until the student moves it
const FAST_RF = 2; // RF cycles/s past which what flips every half cycle is hidden
const TABS = [['gapVoltage', 'Gap voltage'], ['phase', 'φ at gap'], ['frequency', 'Frequency']];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  B: { label: 'Magnetic field B', unit: 'T' },
  Rext: { label: 'Extraction radius R_ext', unit: 'm' },
  V: { label: 'Dee voltage V', unit: 'kV' },
  detuning: { label: 'f_RF detuning from f_c (the slider; ignored while Track f_RF is on)', unit: '%' },
  track: { label: 'Track f_RF on (f_RF follows f_orbit)', unit: '' },
  inject: { label: 'Particles injected', unit: '' },
  speed: { label: 'Speed (turns/s, or RF cycles/s with no particle)', unit: '' },
  fc: { label: 'Cyclotron frequency f_c = qB/2πm (rest mass)', unit: 'Hz' },
  fRF: { label: 'RF frequency f_RF', unit: 'Hz' },
  fOrbit: { label: 'Orbital frequency f_orbit now (null with no particle)', unit: 'Hz' },
  turns: { label: 'Turns so far', unit: '' },
  outcome: { label: "Outcome: 'running', 'extracted', 'stalled' or 'limit' (null with no particle)", unit: '' },
  phi: { label: 'Phase φ at the last crossing (−180° … +180°)', unit: '°' },
  K: { label: 'Kinetic energy K now', unit: 'eV' },
  K_mc2: { label: 'K/mc² now', unit: '' },
  beta: { label: 'Speed v/c now', unit: '' },
  gamma: { label: 'γ now (1 in the Newtonian model)', unit: '' },
  fasterThanLight: { label: 'v > c (the Newtonian model is invalid)', unit: '' },
  Kpeak: { label: 'Peak K so far', unit: 'eV' },
  Kpeak_mc2: { label: 'Peak K so far / mc²', unit: '' },
  Kmax: { label: 'Predicted K_max = q²B²R_ext²/2m', unit: 'eV' },
};

const inRange = ({ min, max }) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const READ = {
  particle: readParticle,
  relativity: readRelativity,
  B: inRange(RANGES.B),
  Rext: inRange(RANGES.Rext),
  V: inRange(RANGES.V),
  detuning: inRange(RANGES.detuning),
  track: (v) => (typeof v === 'boolean' ? v : null),
  inject: (v) => (typeof v === 'boolean' ? v : null),
};

const PREFIX = { '': 1, k: 1e3, M: 1e6, G: 1e9 };
/** A typed f_RF: '15.2', '15.2 MHz' or '+0.2 %'; returns the detuning in %, or null. */
export function parseRF(text, fc, shownScale) {
  const t = String(text).trim().replace(/−/g, '-').replace(/\s+/g, '');
  const pct = /^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)%$/i.exec(t);
  if (pct) return Number(pct[1]);
  const fm = /^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)(?:([kMG]?)Hz)?$/.exec(t);
  if (!fm) return null;
  const f = Number(fm[1]) * (fm[2] !== undefined ? PREFIX[fm[2]] : shownScale);
  return (f / fc - 1) * 100;
}

const detText = (d) => {
  const onStep = Math.abs(d / DET_STEP - Math.round(d / DET_STEP)) < 1e-6;
  const s = Math.abs(d).toFixed(onStep ? 2 : 4).replace(/(\.\d\d\d*?)0+$/, '$1');
  return `${d < 0 ? '−' : '+'}${s} %`;
};

/** The f_RF slider: it sets the detuning (%), and reads as the raw f_RF with the detuning under it. */
function rfControl({ value, fcOf, onChange, onLock }) {
  let current = value;
  let scale = 1e6;
  let shown = null;
  const text = h('input', { type: 'text', class: 'fw-number acc-cyc-frf-text', inputmode: 'decimal', 'aria-label': 'f_RF',
    title: 'A frequency (15.2 or 15.2 MHz) or a detuning (+0.2 %)' });
  const unit = h('span', { class: 'fw-unit' });
  const range = h('input', { type: 'range', class: 'fw-range', min: RANGES.detuning.min, max: RANGES.detuning.max, step: DET_STEP,
    'aria-label': 'f_RF detuning (%)' });
  const el = h('div', { class: 'fw-slider acc-cyc-frf', role: 'group', 'aria-label': 'f_RF' },
    h('div', { class: 'fw-slider-header' }, h('span', { class: 'fw-control-name', html: '<i>f</i><sub>RF</sub>' }),
      h('span', { class: 'acc-cyc-frf-value' }, text, ' ', unit)),
    h('div', { class: 'fw-slider-row' }, range));

  function render() {
    range.value = String(current);
    range.setAttribute('aria-valuetext', `${detText(current)} from f_c`);
    const [t, u, s] = prefixed(fcOf() * (1 + current / 100), 'Hz', 6);
    text.value = t; shown = t; scale = s; unit.textContent = u;
    text.removeAttribute('aria-invalid'); text.classList.remove('fw-invalid');
  }
  function set(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    current = Math.min(RANGES.detuning.max, Math.max(RANGES.detuning.min, n));
    render();
    onChange(current);
  }
  range.addEventListener('input', () => set(Math.round(Number(range.value) / DET_STEP) * DET_STEP));
  const commit = () => {
    if (text.value === shown) return;
    const d = parseRF(text.value, fcOf(), scale);
    if (d === null) { text.setAttribute('aria-invalid', 'true'); text.classList.add('fw-invalid'); return; }
    set(d);
  };
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); });
  text.addEventListener('change', commit);
  render();
  const ctl = createControl({ id: 'detuning', label: 'f_RF detuning (%)', el, get: () => current, set, onLock });
  return { ...ctl, render };
}

/** The readouts as a PNG: one line per readout, as they read now. */
function readoutsPng(el, colors) {
  const lines = [...el.querySelectorAll('.acc-cyc-ro')].map((r) => [...r.children].map((c) => c.textContent).filter(Boolean).join('  '));
  const cv = document.createElement('canvas');
  cv.width = 420; cv.height = 22 * lines.length + 16;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = colors.background; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = colors.ink; ctx.font = `14px ${colors.font.family}`; ctx.textBaseline = 'top';
  lines.forEach((t, j) => ctx.fillText(t, 10, 8 + 22 * j));
  return cv.toDataURL('image/png');
}

/** Relabel the shared speed slider's unit ('turns/s' or 'RF cycles/s'). */
function relabelSpeed(speedEl, unit) {
  const u = speedEl.querySelector('.fw-unit');
  if (u) u.textContent = ` (${unit})`;
  const name = `Speed (${unit})`;
  speedEl.setAttribute('aria-label', name);
  for (const input of speedEl.querySelectorAll('input')) input.setAttribute('aria-label', name);
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const start = (key) => READ[key](setup?.[key]) ?? DEFAULTS[key];

  // ── Run and replay ──
  let run = null;
  const anim = { pos: 0, rf: 0, playing: false, last: 0, frame: 0, shownIdx: -1 };
  const speeds = { inject: SPEED.value, none: RF_SPEED };

  const params = () => ({ particle: particle.get(), relativistic: relativity.get(), B: B.get(), Rext: Rext.get(), V: V.get() * 1e3,
    detuning: detuning.get() / 100, track: track.get() });
  const changed = () => {
    if (quiet) return;
    recompute();
    anim.pos = 0; anim.rf = 0;
    update();
  };
  const recompute = () => { run = runCyclotron(params()); };

  // ── Controls ──
  const particle = particlePicker({ value: start('particle'), onChange: () => { detuning.render(); changed(); } });
  const relativity = relativityToggle({ value: start('relativity'), onChange: changed });
  const B = slider({ id: 'B', label: '<i>B</i>', name: 'B', unit: 'T', ...RANGES.B, value: start('B'), reset: DEFAULTS.B, log: true,
    decimals: 4, onChange: () => { detuning.render(); changed(); } });
  const Rext = slider({ id: 'Rext', label: '<i>R</i><sub>ext</sub>', name: 'R_ext', unit: 'm', ...RANGES.Rext, value: start('Rext'),
    reset: DEFAULTS.Rext, log: true, decimals: 3, onChange: changed });
  const V = slider({ id: 'V', label: '<i>V</i>', name: 'V', unit: 'kV', ...RANGES.V, value: start('V'), reset: DEFAULTS.V, log: true,
    decimals: 2, onChange: changed });
  const fcOf = () => cyclotronFc(particle.get(), B.get());
  // Track f_RF disables the slider and Match f_c (as a lock would), and they keep their setting.
  const syncTrack = () => {
    for (const c of [detuning, matchFc]) {
      const off = track.get() || c.isLocked();
      for (const node of [c.el, ...c.el.querySelectorAll('input, button')]) if (node.matches('input, button')) node.disabled = off;
    }
  };
  const detuning = rfControl({ value: start('detuning'), fcOf, onChange: changed, onLock: () => syncTrack() });
  const matchFc = button({ id: 'matchFc', name: 'Match f_c', label: 'Match <i>f</i><sub>c</sub>', title: 'Set f_RF to f_c = qB/2πm',
    onClick: () => detuning.set(0), onLock: () => syncTrack() });
  matchFc.el.classList.add('acc-cyc-match');
  const track = toggle({ id: 'track', name: 'Track f_RF', label: 'Track <i>f</i><sub>RF</sub>', value: start('track'),
    onChange: () => { syncTrack(); changed(); } });
  track.el.classList.add('acc-cyc-track');
  track.el.title = 'Synchrocyclotron: f_RF follows the orbital frequency f_orbit';
  syncTrack();
  const inject = toggle({ id: 'inject', name: 'Inject particles', label: 'Inject particles', value: start('inject'), onChange: (on) => {
    speeds[on ? 'none' : 'inject'] = time.controls[2].get();
    anim.playing = false; time.stop();
    quiet = true;
    try { time.controls[2].set(speeds[on ? 'inject' : 'none']); } finally { quiet = false; }
    relabelSpeed(time.controls[2].el, on ? 'turns/s' : 'RF cycles/s');
    anim.pos = 0; anim.rf = 0;
    update();
  } });
  const time = timeControls({
    unit: 'turns/s', speed: SPEED,
    onPlay: (on) => {
      if (on && inject.get() && anim.pos >= run.n - 1) anim.pos = 0;
      anim.playing = on;
      if (on) loop(); else update();
    },
    onReset: () => { anim.playing = false; anim.pos = 0; anim.rf = 0; update(); },
    onSpeed: () => { if (!quiet) render(); },
    onRunToEnd: () => { anim.playing = false; if (inject.get()) anim.pos = run.n - 1; update(); },
  });
  const [play, , speed, runToEnd] = time.controls;
  if (!inject.get()) { time.controls[2].set(RF_SPEED); relabelSpeed(speed.el, 'RF cycles/s'); }

  // ── Layout ──
  const canvas = (name) => h('canvas', { class: 'acc-cyc-canvas', role: 'img', 'aria-label': name });
  const cvDees = canvas('Top-down view of the dees and the spiral');
  const cvEnergy = canvas('K vs turn');
  const cvPhase = canvas('Gap voltage, φ at gap or frequency');
  let tab = 'gapVoltage';
  const tabButtons = TABS.map(([key, name]) => h('button', { type: 'button', class: 'fw-tab', role: 'tab', 'data-tab': key,
    onclick: () => { tab = key; syncTabs(); render(); } }, name));
  const syncTabs = () => {
    for (const b of tabButtons) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    cvPhase.setAttribute('aria-label', TABS.find(([k]) => k === tab)[1]);
  };
  syncTabs();

  const ro = {};
  const readout = (key, name, cls = '') => {
    ro[key] = h('span', { class: `acc-cyc-ro-v ${cls}`, role: 'status', 'aria-label': name });
    ro[`${key}Sub`] = h('span', { class: 'acc-cyc-ro-s' });
    return h('div', { class: 'acc-cyc-ro', 'data-ro': key }, h('span', { class: 'acc-cyc-ro-l' }, name), ro[key], ro[`${key}Sub`]);
  };
  const badge = h('div', { class: 'acc-ftl-badge acc-cyc-badge', hidden: true }, 'v > c: Newtonian model invalid');
  const readoutsEl = h('div', { class: 'fw-display acc-cyc-readouts', 'data-display': 'readouts' },
    readout('turn', 'Turn'), readout('K', 'K', 'acc-cyc-k'), readout('beta', 'v/c'),
    readout('Kpeak', 'Peak K', 'acc-cyc-k'), readout('Kmax', 'K_max = q²B²R_ext²/2m'), readout('outcome', 'Outcome'),
    readout('fRF', 'f_RF', 'acc-cyc-frf-ro'), readout('fOrbit', 'f_orbit', 'acc-cyc-forb-ro'), badge);

  const root = h('div', { class: 'fw-tool acc-tool acc-cyc', 'data-tool': 'accelerators', 'data-mode': id },
    toolStyles(),
    h('link', { rel: 'stylesheet', href: new URL('./cyclotron.css', import.meta.url).href }),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el),
      section('Magnet and dees', B.el, Rext.el, V.el),
      section('RF', detuning.el, h('div', { class: 'acc-cyc-frf-note' }, h('span', { class: 'acc-cyc-det' }), matchFc.el), track.el),
      section('Time', inject.el, time.el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'acc-cyc-grid' },
        h('div', { class: 'fw-display acc-cyc-dees', 'data-display': 'dees' }, cvDees),
        h('div', { class: 'fw-display acc-cyc-energy', 'data-display': 'energy' }, cvEnergy),
        h('div', { class: 'fw-display acc-cyc-phase', 'data-display': 'phase' },
          h('div', { class: 'acc-cyc-tabs', role: 'tablist', 'aria-label': 'Phase plots' }, tabButtons), cvPhase),
        readoutsEl)));
  container.append(root);
  const detNote = root.querySelector('.acc-cyc-det');

  // ── Drawing ──
  let colors = null;
  const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const readColors = () => {
    colors = { ...plotTheme(root), ...themeVars(root, { green: '--fw-green', red: '--fw-red' }),
      plus: '#E2B3A6', minus: '#AFC2D6', odd: '#0E7C86', even: '#7A3E9D' }; // the Linac's tube colours
  };
  // Speed is in turns/s (about one RF cycle a turn), or RF cycles/s with no particle.
  const calm = () => anim.playing && (Boolean(reduce?.matches) || speed.get() > FAST_RF);
  const view = () => {
    const p = kinematics(particle.get(), false).particle;
    return { run, pos: anim.pos, rf: anim.rf, inject: inject.get(), calm: calm(), sign: p.q > 0 ? 1 : -1, symbol: p.symbol,
      V: V.get() * 1e3, fRF: run.fRFset, Rext: Rext.get() };
  };
  const drawPhaseCell = () => {
    if (!colors) readColors();
    ({ gapVoltage: drawGapVoltage, phase: drawPhase, frequency: drawFrequency })[tab](cvPhase, colors, view());
  };
  const drawDeesCell = () => { if (!colors) readColors(); drawDees(cvDees, colors, view()); };
  const drawEnergyCell = () => { if (!colors) readColors(); drawEnergy(cvEnergy, colors, view()); };
  function render() {
    drawDeesCell(); drawEnergyCell(); drawPhaseCell();
    renderReadouts();
  }

  const idx = () => Math.min(Math.floor(anim.pos), run.n - 1);
  const atEnd = () => idx() >= run.n - 1;
  function renderReadouts() {
    const fRF = run.fRFset;
    detNote.textContent = track.get() ? 'follows f_orbit' : `${detText(detuning.get())} from f_c`;
    runToEnd.el.disabled = !inject.get() || runToEnd.isLocked();
    ro.Kmax.textContent = formatEnergy(run.Kmax);
    if (!inject.get()) {
      for (const k of ['turn', 'K', 'beta', 'Kpeak', 'outcome', 'fOrbit']) ro[k].textContent = '—';
      for (const k of ['turnSub', 'KSub', 'betaSub', 'KpeakSub', 'KmaxSub', 'outcomeSub', 'fOrbitSub']) ro[k].textContent = '';
      ro.KSub.textContent = 'no particle injected';
      ro.fRF.textContent = si(fRF, 'Hz', 6); ro.fRFSub.textContent = `period ${si(1 / fRF, 's')}`;
      ro.beta.dataset.ftl = 'false'; badge.hidden = true; ro.outcome.dataset.outcome = '';
      return;
    }
    const s = getState();
    ro.turn.textContent = String(s.turns);
    ro.K.textContent = formatEnergy(s.K); ro.KSub.textContent = `${formatNumber(s.K_mc2)} mc²`;
    ro.beta.textContent = formatNumber(s.beta); ro.betaSub.textContent = relativity.get() ? `γ = ${formatNumber(s.gamma)}` : 'Newtonian';
    ro.beta.dataset.ftl = String(s.fasterThanLight); badge.hidden = !s.fasterThanLight;
    ro.Kpeak.textContent = formatEnergy(s.Kpeak); ro.KpeakSub.textContent = `${formatNumber(s.Kpeak_mc2)} mc²`;
    ro.KmaxSub.textContent = `reached ${((100 * s.Kpeak) / s.Kmax).toFixed(1)} %`;
    ro.outcome.textContent = { running: 'running', extracted: 'extracted at R_ext', stalled: 'stalled', limit: 'turn limit reached' }[s.outcome];
    ro.outcome.dataset.outcome = s.outcome;
    ro.fRF.textContent = si(s.fRF, 'Hz', 6); ro.fRFSub.textContent = '';
    ro.fOrbit.textContent = si(s.fOrbit, 'Hz', 6);
  }

  function getState() {
    const base = {
      mode: id, particle: particle.get(), relativity: relativity.get(), B: B.get(), Rext: Rext.get(), V: V.get(),
      detuning: detuning.get(), track: track.get(), inject: inject.get(), speed: speed.get(), fc: run.fc, Kmax: run.Kmax,
    };
    if (!inject.get()) {
      return { ...base, fRF: run.fRFset, fOrbit: null, turns: 0, outcome: null, phi: null, K: 0, K_mc2: 0, beta: 0, gamma: 1,
        fasterThanLight: false, Kpeak: 0, Kpeak_mc2: 0 };
    }
    const i = idx();
    const b = kinematics(particle.get(), relativity.get()).fromK(run.K[i]);
    let Kpeak = run.Kpeak;
    if (i < run.peakIndex) { Kpeak = 0; for (let j = 0; j <= i; j++) Kpeak = Math.max(Kpeak, run.K[j]); }
    return {
      ...base, fRF: run.fRF[i], fOrbit: run.fOrbit[i], turns: Math.floor((run.crossing[i] + 1) / 2), outcome: atEnd() ? run.outcome : 'running',
      phi: run.phi[i], K: b.K, K_mc2: b.K_mc2, beta: b.beta, gamma: b.gamma, fasterThanLight: b.fasterThanLight,
      Kpeak, Kpeak_mc2: Kpeak / run.mc2,
    };
  }

  function update() {
    render();
    anim.shownIdx = inject.get() ? idx() : -1;
    changes.emit(getState());
  }

  // ── Animation: replays the precomputed run (or, with no particle, runs the RF on its own) ──
  function loop() {
    cancelAnimationFrame(anim.frame);
    anim.last = 0;
    const step = (t) => {
      if (!anim.playing) return;
      const dt = anim.last ? Math.min(0.1, (t - anim.last) / 1000) : 0;
      anim.last = t;
      if (!inject.get()) {
        anim.rf = (anim.rf + dt * speed.get()) % 1;
        render();
      } else {
        anim.pos = Math.min(run.n - 1, anim.pos + (dt * speed.get() * 2) / run.stride); // a coarse run keeps every stride-th turn
        if (anim.pos >= run.n - 1) { anim.playing = false; time.stop(); update(); return; }
        if (idx() !== anim.shownIdx) update(); else render();
      }
      anim.frame = requestAnimationFrame(step);
    };
    anim.frame = requestAnimationFrame(step);
  }

  const stopResizing = redrawOnResize(root, render);
  readColors();
  recompute();
  update();

  const controls = [particle, relativity, B, Rext, V, detuning, matchFc, track, inject, ...time.controls];
  const PARAMS = { particle, relativity, B, Rext, V, detuning, track, inject };
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'dees', label: 'Dees and spiral', snapshot: snapshotOf(cvDees, drawDeesCell) },
      { id: 'energy', label: 'K vs turn', snapshot: snapshotOf(cvEnergy, drawEnergyCell) },
      { id: 'phase', label: 'Gap voltage | φ at gap | Frequency', snapshot: snapshotOf(cvPhase, drawPhaseCell) },
      { id: 'readouts', label: 'Readouts', snapshot: async () => readoutsPng(readoutsEl, colors) },
    ],
    serialize: () => Object.fromEntries(Object.entries(PARAMS).map(([k, c]) => [k, c.get()])),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control] of Object.entries(PARAMS)) {
          if (key === 'inject') continue;
          const v = READ[key](saved?.[key]);
          if (v !== null) control.set(v);
        }
      } finally {
        quiet = false;
      }
      const inj = READ.inject(saved?.inject);
      if (inj !== null && inj !== inject.get()) inject.set(inj);
      detuning.render();
      changed();
    },
    resize: () => { readColors(); render(); },
    destroy() {
      anim.playing = false;
      cancelAnimationFrame(anim.frame);
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
