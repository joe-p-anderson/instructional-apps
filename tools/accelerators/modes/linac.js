// Particle Accelerators Tool, Linac Mode: a drift-tube (Wideröe) linac. The student sets the
// design (particle, V₀, f₀, N, K_inj) and presses Build, which lays the tubes out as
// L_n = v_n/2f₀; then detunes the running V and f and watches the particle lose the crest.
// Spec: .scratch/accelerators/spec.md, Linac Mode. The physics is the engine's (../linac.js).
//
// Setup: particle, relativity, V0, f0, N, Kinj (DEFAULTS below). It starts unbuilt.
// State (each described in describe()):
//   every Control value: particle, relativity, V0 (kV), f0 (MHz), N, Kinj (keV), V (kV),
//     f (MHz), inject, speed (gaps/s), zoom (1, 4 or 16), showTable, tableSpeed ('mps' | 'beta');
//   built, buildPending (a design Control, the particle or relativity changed since Build),
//   totalLength (m), L1 … LN (m), and for the whole run at the running V and f, Kgap1 … KgapN
//   (eV, after gap n), phi1 … phiN (°, −180 … 180), Kfinal (eV), totalKq (V) and stoppedAt (the
//   gap where K reached 0, or null): null until built, and null past a stop;
//   gapsCrossed (how far the shown moment has got) and the beam now: K, K_mc2, beta, gamma,
//   fasterThanLight (the Newtonian v > c flag).
// Controls: Beam: 'particle', 'relativity'; Design: 'V0', 'f0', 'N', 'Kinj', 'build'; Running:
//   'V', 'f' (re-ranged by each Build: 0 … 2V₀ and f₀ ± 10 %); Time: 'inject', 'play', 'back',
//   'step', 'reset', 'runToEnd', 'speed'; in the Displays: 'zoom', 'showTable', 'tableSpeed'.
// Displays: 'tubes', 'kVsGap', 'table', 'gapVoltage', 'phiVsGap' (./linac-displays.js), under a
//   strip of readouts. Changing V, f, the particle or relativity resets time to injection.
// serialize() is the Control values plus the design last built; restore() rebuilds it.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, numberBox, resetButton, section, slider, toggle } from '../../../framework/v1/ui-kit.js';
import { PARTICLES, buildLinac, kinematics, linacAt, readParticle, runLinac } from '../engine.js';
import { beamReadout, particlePicker, readRelativity, relativityToggle, timeControls } from '../controls.js';
import { redrawOnResize, snapshotOf, toolStyles } from '../draw.js';
import { drawGapVoltage, drawK, drawPhi, drawTable, drawTubes, formatLength, formatSI, linacColors, renderTable } from './linac-displays.js';

export const id = 'linac';
export const title = 'Linac';
export const setupKeys = ['particle', 'relativity', 'V0', 'f0', 'N', 'Kinj'];

const DEFAULTS = { particle: 'proton', relativity: false, V0: 100, f0: 10, N: 12, Kinj: 50 };
const DESIGN = {
  V0: { label: 'V₀', name: 'V₀', unit: 'kV', min: 10, max: 500, step: 10 },
  f0: { label: 'f₀', name: 'f₀', unit: 'MHz', min: 1, max: 200, step: 1 },
  N: { label: 'N gaps', name: 'N gaps', unit: '', min: 2, max: 40, step: 1 },
  Kinj: { label: '<i>K</i><sub>inj</sub>', name: 'K_inj', unit: 'keV', min: 1, max: 500, step: 1 },
};
const MAX_N = DESIGN.N.max;
const SPEED = { min: 0.5, max: 4, value: 2, step: 0.5, decimals: 1 };
const ZOOMS = [1, 4, 16];
const FLASH_MS = 600;

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  V0: { label: 'Design gap voltage V₀', unit: 'kV' },
  f0: { label: 'Design frequency f₀', unit: 'MHz' },
  N: { label: 'Number of gaps N', unit: '' },
  Kinj: { label: 'Injection energy K_inj', unit: 'keV' },
  V: { label: 'Running gap voltage V', unit: 'kV' },
  f: { label: 'Running frequency f', unit: 'MHz' },
  inject: { label: 'Inject particles', unit: '' },
  speed: { label: 'Playback speed', unit: 'gaps/s' },
  zoom: { label: 'Drift-tube zoom (1 = Fit)', unit: '×' },
  showTable: { label: 'Tube table shown', unit: '' },
  tableSpeed: { label: 'Tube table speed column (mps: m/µs, beta: v/c)', unit: '' },
  built: { label: 'Built', unit: '' },
  buildPending: { label: 'The design changed since Build', unit: '' },
  totalLength: { label: 'Total length', unit: 'm' },
  Kfinal: { label: 'Final K (whole run)', unit: 'eV' },
  totalKq: { label: 'Total K/q (whole run)', unit: 'V' },
  stoppedAt: { label: 'Gap the run stopped at (K reached 0)', unit: '' },
  gapsCrossed: { label: 'Gaps crossed so far', unit: '' },
  K: { label: 'Kinetic energy K now', unit: 'eV' },
  K_mc2: { label: 'K/mc² now', unit: '' },
  beta: { label: 'Speed v/c now', unit: '' },
  gamma: { label: 'γ now (1 in the Newtonian model)', unit: '' },
  fasterThanLight: { label: 'v > c now (the Newtonian model is invalid)', unit: '' },
};
for (let n = 1; n <= MAX_N; n += 1) {
  STATE_INFO[`L${n}`] = { label: `Length of tube ${n}`, unit: 'm' };
  STATE_INFO[`Kgap${n}`] = { label: `K after gap ${n}`, unit: 'eV' };
  STATE_INFO[`phi${n}`] = { label: `RF phase φ at gap ${n}`, unit: '°' };
}

const readIn = (range) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= range.min && v <= range.max ? v : null);
const READ = {
  particle: readParticle,
  relativity: readRelativity,
  V0: readIn(DESIGN.V0), f0: readIn(DESIGN.f0), Kinj: readIn(DESIGN.Kinj),
  N: (v) => (Number.isInteger(v) && v >= DESIGN.N.min && v <= DESIGN.N.max ? v : null),
};
const readBool = (v) => (typeof v === 'boolean' ? v : null);

/**
 * A running slider (V or f): its range follows the design value of the last Build, a ▲ marks
 * the design on the track, and the detuning ("design" or "+3.0 %") shows under it.
 */
function tunedSlider({ id: cid, name, unit, lo, hi, stepFraction, onChange }) {
  const a11y = `${name} (${unit})`;
  let design = 1; let value = 1; let min = lo; let max = hi; let step = stepFraction; let decimals = 2;
  let enabled = false;
  const range = h('input', { type: 'range', class: 'fw-range', 'aria-label': a11y });
  const num = numberBox({ name: a11y, onCommit: (n) => set(n) });
  const reset = resetButton({ text: 'design', onReset: () => set(design), atDefault: () => value === design,
    isLocked: () => ctl.isLocked() || !enabled });
  const mark = h('span', { class: 'acc-design-mark', title: 'Design value' });
  const note = h('div', { class: 'acc-detune' });
  const el = h('div', { class: 'fw-slider acc-tuned', role: 'group', 'aria-label': a11y },
    h('div', { class: 'fw-slider-header' }, h('span', { class: 'fw-control-name' }, name, h('span', { class: 'fw-unit' }, ` (${unit})`)), num.el),
    h('div', { class: 'fw-slider-row' }, range, reset.el),
    h('div', { class: 'acc-design-track' }, mark), note);

  function render() {
    for (const [k, v] of [['min', min], ['max', max], ['step', step]]) { range[k] = String(v); num.el[k] = String(v); }
    range.value = String(value);
    num.show(value.toFixed(decimals));
    mark.style.left = `${(100 * (design - min)) / (max - min)}%`;
    const pct = 100 * (value / design - 1);
    const off = Math.abs(pct) >= 0.05;
    note.textContent = off ? `${pct > 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)} %` : 'design';
    note.classList.toggle('acc-off', off);
    const disabled = ctl.isLocked() || !enabled;
    range.disabled = disabled; num.el.disabled = disabled;
    reset.sync();
  }
  function set(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || !enabled) return;
    value = Math.min(max, Math.max(min, n));
    render();
    onChange(value);
  }
  range.addEventListener('input', () => set(range.value));
  const ctl = createControl({ id: cid, label: name, el, get: () => value, set, onLock: () => render() });
  return Object.assign(ctl, {
    /** Re-range on a new design value and return to it (no onChange). */
    setDesign(d) {
      design = d; value = d; min = lo * d; max = hi * d; step = stepFraction * d;
      decimals = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
      enabled = true;
      render();
    },
    /** Restore a saved value without onChange. */
    put(v) { if (enabled && Number.isFinite(v)) { value = Math.min(max, Math.max(min, v)); render(); } },
  });
}

/** A row of pressed / unpressed buttons as one Control (zoom, the table's speed unit, the tabs). */
function segmented({ id: cid, name, options, value, onChange, cls = 'acc-seg' }) {
  let current = value;
  const buttons = options.map((o) => {
    const b = h('button', { type: 'button', 'aria-label': o.name ?? o.label }, o.label);
    b.addEventListener('click', () => set(o.value));
    return b;
  });
  const el = h('span', { class: cls, role: 'group', 'aria-label': name }, buttons);
  const render = () => options.forEach((o, i) => buttons[i].setAttribute('aria-pressed', String(o.value === current)));
  function set(v) {
    if (!options.some((o) => o.value === v)) return;
    current = v;
    render();
    onChange(v);
  }
  render();
  return createControl({ id: cid, label: name, el, get: () => current, set });
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const initial = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, READ[k](setup?.[k]) ?? d]));

  let linac = null; let run = null; let builtDesign = null;
  let t = 0; let lastCrossed = 0; let flash = null; let tablePage = null;
  let leftTab = 'k'; let rightTab = 'gapv';
  let frameId = 0; let prevNow = 0;

  // ── Controls ──
  const particle = particlePicker({ value: initial.particle, onChange: () => { if (!quiet) beamChanged(); } });
  const relativity = relativityToggle({ value: initial.relativity, onChange: () => { if (!quiet) beamChanged(); } });
  const design = Object.fromEntries(Object.entries(DESIGN).map(([key, d]) => [key, slider({ id: key, label: d.label,
    name: d.name, unit: d.unit, min: d.min, max: d.max, step: d.step, value: initial[key], decimals: 0,
    onChange: () => { if (!quiet) update(); } })]));
  const buildBtn = button({ id: 'build', name: 'Build', label: 'Build', onClick: () => doBuild() });
  const buildNote = h('div', { class: 'acc-note' });
  const buildWarn = h('div', { class: 'acc-note acc-warn', hidden: true });

  const V = tunedSlider({ id: 'V', name: 'V', unit: 'kV', lo: 0, hi: 2, stepFraction: 0.01, onChange: () => { if (!quiet) rerun(); } });
  const f = tunedSlider({ id: 'f', name: 'f', unit: 'MHz', lo: 0.9, hi: 1.1, stepFraction: 0.001, onChange: () => { if (!quiet) rerun(); } });

  const inject = toggle({ id: 'inject', name: 'Inject particles', label: 'Inject particles', value: true,
    onChange: () => { if (!quiet) { stop(); toStart(); update(); } } });
  const time = timeControls({ unit: 'gaps/s', speed: SPEED,
    onPlay: (on) => (on ? play() : stop()),
    onReset: () => { stop(); toStart(); update(); },
    onRunToEnd: () => { stop(); if (run && inject.get()) { t = run.tEnd; lastCrossed = run.gaps.length; flash = null; tablePage = null; } update(); },
    onSpeed: () => { if (!quiet) { syncSpeedNote(); emit(); } } });
  const [play_, reset_, speed_, runToEnd_] = time.controls;
  const back = button({ id: 'back', name: 'Back', label: '◀ Back', title: 'Back to the previous gap crossing', onClick: () => stepGap(-1) });
  const step = button({ id: 'step', name: 'Step', label: 'Step ▶', title: 'On to the next gap crossing, then pause', onClick: () => stepGap(1) });
  const timeButtons = time.el.querySelector('.acc-time-buttons');
  timeButtons.replaceChildren(h('div', { class: 'acc-time-row' }, play_.el, back.el, step.el), h('div', { class: 'acc-time-row' }, reset_.el, runToEnd_.el));
  const speedNote = h('div', { class: 'acc-note' });

  // In the Displays.
  const zoom = segmented({ id: 'zoom', name: 'Zoom', value: 1, onChange: () => { if (!quiet) { draw(); emit(); } },
    options: ZOOMS.map((z) => ({ value: z, label: z === 1 ? 'Fit' : `×${z}`, name: z === 1 ? 'Fit' : `Zoom ×${z}` })) });
  const showTable = toggle({ id: 'showTable', name: 'Show', label: 'Show', value: true,
    onChange: () => { if (!quiet) { tablePage = null; update(); } }, onLock: () => update() });
  const tableSpeed = segmented({ id: 'tableSpeed', name: 'Speed column', value: 'mps', onChange: () => { if (!quiet) { draw(); emit(); } },
    options: [{ value: 'mps', label: 'm/µs', name: 'm/µs' }, { value: 'beta', label: 'β', name: 'β' }] });
  const leftTabs = segmented({ id: 'leftTab', name: 'Left cell', value: leftTab, cls: 'acc-tabs',
    options: [{ value: 'k', label: 'K vs gap' }, { value: 'table', label: 'Tube table' }],
    onChange: (v) => { leftTab = v; layoutTabs(); draw(); } });
  const rightTabs = segmented({ id: 'rightTab', name: 'Right cell', value: rightTab, cls: 'acc-tabs',
    options: [{ value: 'gapv', label: 'Gap voltage' }, { value: 'phi', label: 'φ vs gap' }],
    onChange: (v) => { rightTab = v; layoutTabs(); draw(); } });

  // ── Readouts (the strip on top of the Displays) ──
  const beam = beamReadout();
  const totalKq = metric({ name: 'Total K/q', label: 'Total <i>K</i>/<i>q</i>', format: (v) => (v == null ? '…' : formatSI(v, 'V')) });
  const V0read = metric({ name: 'V₀', label: '<i>V</i>₀', format: (v) => formatSI(v, 'V') });
  const length = metric({ name: 'Total length', label: 'Length', format: (v) => (v == null ? 'hidden with the table' : formatLength(v)) });
  const rfF = metric({ name: 'f', label: '<i>f</i>', format: (v) => formatSI(v, 'Hz') });
  const period = metric({ name: 'Period', label: 'Period', format: (v) => formatSI(v, 's') });
  const gapV = metric({ name: 'Gap V', label: 'Gap <i>V</i>', format: (v) => formatSI(v, 'V') });
  const stoppedBadge = h('span', { class: 'acc-stopped-badge', hidden: true });
  const beamGroup = h('div', { class: 'acc-readout-group' }, beam.el, totalKq.el, V0read.el);
  const rfGroup = h('div', { class: 'acc-readout-group', hidden: true }, h('span', { class: 'acc-note' }, 'No particle injected'), rfF.el, period.el, gapV.el);
  const readouts = h('div', { class: 'acc-readouts' }, beamGroup, rfGroup, length.el, stoppedBadge);

  // ── Displays ──
  const canvas = (name) => h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': name });
  const cv = { tubes: canvas('Drift tubes to scale'), k: canvas('K vs gap'), phi: canvas('φ vs gap'), gapv: canvas('Gap voltage over one RF period') };
  const tableHost = h('div', { class: 'acc-table-host' });
  const tableCanvas = h('canvas');
  const tableTools = h('span', { class: 'acc-panel-tools' }, tableSpeed.el, showTable.el);
  const display = (displayId, ...children) => h('div', { class: 'acc-body', 'data-display': displayId }, ...children);
  const kBody = display('kVsGap', cv.k);
  const tableBody = display('table', tableHost);
  const gapvBody = display('gapVoltage', cv.gapv);
  const phiBody = display('phiVsGap', cv.phi);
  const grid = h('div', { class: 'acc-linac' },
    h('div', { class: 'fw-display acc-readout-strip' }, readouts),
    h('div', { class: 'fw-display acc-panel acc-tubes' },
      h('div', { class: 'acc-panel-head' }, h('span', { class: 'acc-panel-title' }, 'Drift tubes, to scale'), h('span', { class: 'acc-panel-tools' }, zoom.el)),
      display('tubes', cv.tubes)),
    h('div', { class: 'fw-display acc-panel acc-left' }, h('div', { class: 'acc-panel-head' }, leftTabs.el, tableTools), kBody, tableBody),
    h('div', { class: 'fw-display acc-panel acc-right' }, h('div', { class: 'acc-panel-head' }, rightTabs.el), gapvBody, phiBody));

  const root = h('div', { class: 'fw-tool acc-tool', 'data-tool': 'accelerators', 'data-mode': id },
    toolStyles(), h('link', { rel: 'stylesheet', href: new URL('./linac.css', import.meta.url).href }),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el),
      section('Design', design.V0.el, design.f0.el, design.N.el, design.Kinj.el, h('div', { class: 'acc-build-row' }, buildBtn.el, buildNote), buildWarn),
      section('Running', V.el, f.el),
      section('Time', inject.el, time.el, speedNote)),
    h('div', { class: 'fw-displays' }, grid));
  container.append(root);

  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let colors = null;
  const readColors = () => { colors = linacColors(root); };

  // ── Model ──
  const designNow = () => ({ particle: particle.get(), relativity: relativity.get(),
    ...Object.fromEntries(Object.keys(DESIGN).map((k) => [k, design[k].get()])) });
  const buildPending = () => Boolean(builtDesign) && Object.entries(designNow()).some(([k, v]) => builtDesign[k] !== v);
  const injecting = () => inject.get();
  const atNow = () => (run && injecting() ? linacAt(linac, run, t) : null);

  function doBuild(saved = null) {
    builtDesign = saved ?? designNow();
    linac = buildLinac({ particle: builtDesign.particle, relativistic: builtDesign.relativity, V0: builtDesign.V0 * 1e3,
      f0: builtDesign.f0 * 1e6, N: builtDesign.N, Kinj: builtDesign.Kinj * 1e3 });
    V.setDesign(builtDesign.V0);
    f.setDesign(builtDesign.f0);
    rerun();
  }

  function rerun() {
    if (!linac) { update(); return; }
    run = runLinac(linac, { V: V.get() * 1e3, f: f.get() * 1e6, particle: particle.get(), relativistic: relativity.get() });
    stop();
    toStart();
    update();
  }

  function beamChanged() { if (linac) rerun(); else update(); }

  function toStart() {
    t = run && injecting() ? run.tEntry : 0;
    lastCrossed = 0; flash = null; tablePage = null;
  }

  function stepGap(dir) {
    if (!run || !injecting()) return;
    stop();
    const eps = 1e-6 / run.f;
    if (dir > 0) {
      const next = run.gaps.find((g) => g.t > t + eps);
      t = next ? next.t : run.tEnd;
    } else {
      const prev = run.gaps.filter((g) => g.t < t - eps).pop();
      t = prev ? prev.t : run.tEntry;
      flash = null;
    }
    lastCrossed = linacAt(linac, run, t).crossed;
    tablePage = null;
    update();
  }

  // ── Animation: it replays the engine's run ──
  function play() {
    if (!run) { time.stop(); return; }
    if (injecting() && t >= run.tEnd) toStart();
    prevNow = performance.now();
    loop();
  }
  function stop() { if (time.playing()) time.stop(); }
  function loop() {
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(frame);
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - prevNow) / 1000);
    prevNow = now;
    let crossedChanged = false;
    if (time.playing() && run) {
      t += (dt * speed_.get()) / (2 * run.f); // a gap is half an RF period apart
      if (!injecting()) t %= 1 / run.f; // fields only: loop for ever
      else if (t >= run.tEnd) { t = run.tEnd; time.stop(); }
      const at = atNow();
      if (at && at.crossed > lastCrossed) { flash = { n: at.crossed, until: now + FLASH_MS }; crossedChanged = true; }
      if (at) lastCrossed = at.crossed;
    }
    if (flash && now >= flash.until) flash = null;
    if (crossedChanged || !time.playing()) update(); else draw();
    if (time.playing() || flash) loop();
  }

  // ── State ──
  function getState() {
    const at = atNow();
    const kin = kinematics(particle.get(), relativity.get());
    const s = kin.fromK(at ? at.K : (linac ? linac.Kinj : design.Kinj.get() * 1e3));
    const N = linac ? linac.N : design.N.get();
    const out = {
      mode: id, particle: particle.get(), relativity: relativity.get(),
      ...Object.fromEntries(Object.keys(DESIGN).map((k) => [k, design[k].get()])),
      V: linac ? V.get() : null, f: linac ? f.get() : null,
      inject: inject.get(), speed: speed_.get(), zoom: zoom.get(), showTable: showTable.get(), tableSpeed: tableSpeed.get(),
      built: Boolean(linac), buildPending: buildPending(), totalLength: linac ? linac.totalLength : null,
      Kfinal: run ? run.Kfinal : null, totalKq: run ? run.totalKq : null, stoppedAt: run ? run.stoppedAt : null,
      gapsCrossed: at ? at.crossed : 0,
      K: s.K, K_mc2: s.K_mc2, beta: s.beta, gamma: s.gamma, fasterThanLight: s.fasterThanLight,
    };
    for (let n = 1; n <= N; n += 1) {
      const g = run?.gaps[n - 1];
      out[`L${n}`] = linac ? linac.tubes[n - 1].L : null;
      out[`Kgap${n}`] = g ? g.K : null;
      out[`phi${n}`] = g ? g.phi : null;
    }
    return out;
  }
  const emit = () => { if (!quiet) changes.emit(getState()); };

  // ── View ──
  function syncSpeedNote() {
    const cycles = speed_.get() / 2;
    speedNote.textContent = injecting() ? `${cycles} RF cycle${cycles === 1 ? '' : 's'}/s` : `Fields only: ${cycles} RF cycle${cycles === 1 ? '' : 's'}/s, looping`;
  }

  function syncControls() {
    const pending = buildPending();
    buildBtn.el.innerHTML = pending ? 'Build ●' : 'Build';
    buildBtn.el.classList.toggle('acc-pending', pending || !linac);
    const tableVisible = showTable.get();
    if (!linac) buildNote.textContent = 'Not built yet';
    else if (pending) buildNote.textContent = 'Design changed: tubes not rebuilt';
    else buildNote.textContent = `Built: ${linac.N} tubes${tableVisible ? `, ${formatLength(linac.totalLength)}` : ''}`;
    const other = builtDesign && (builtDesign.particle !== particle.get() || builtDesign.relativity !== relativity.get());
    buildWarn.hidden = !other;
    if (other) buildWarn.textContent = `Tubes were built for ${PARTICLES[builtDesign.particle].symbol}, ${builtDesign.relativity ? 'relativistic' : 'Newtonian'}.`;

    const on = injecting();
    const eps = run ? 1e-6 / run.f : 0;
    const able = (ctl, ok) => { ctl.el.disabled = ctl.isLocked() || !ok; };
    able(play_, Boolean(run));
    able(reset_, Boolean(run));
    able(back, Boolean(run) && on && t > run.tEntry + eps);
    able(step, Boolean(run) && on && t < run.tEnd - eps);
    able(runToEnd_, Boolean(run) && on);
    syncSpeedNote();
  }

  function syncReadouts(at) {
    const on = injecting();
    beamGroup.hidden = !on;
    rfGroup.hidden = on;
    const kin = kinematics(particle.get(), relativity.get());
    beam.update(kin.fromK(at ? at.K : (linac ? linac.Kinj : design.Kinj.get() * 1e3)));
    totalKq.update(run && at && t >= run.tEnd ? run.totalKq : null);
    V0read.update((linac ? linac.V0 : design.V0.get() * 1e3));
    length.update(linac && showTable.get() ? linac.totalLength : (linac ? null : NaN));
    if (run) { rfF.update(run.f); period.update(1 / run.f); gapV.update(run.V); }
    const stopped = run && at && run.stoppedAt && at.crossed >= run.stoppedAt;
    stoppedBadge.hidden = !stopped;
    if (stopped) stoppedBadge.textContent = `Stopped at gap ${run.stoppedAt}`;
  }

  function layoutTabs() {
    kBody.hidden = leftTab !== 'k';
    tableBody.hidden = leftTab !== 'table';
    tableTools.hidden = leftTab !== 'table';
    gapvBody.hidden = rightTab !== 'gapv';
    phiBody.hidden = rightTab !== 'phi';
    const locked = showTable.isLocked() && !showTable.get();
    leftTabs.el.querySelectorAll('button')[1].textContent = locked ? 'Tube table 🔒' : 'Tube table';
  }

  function viewOf(at, now = performance.now()) {
    return {
      colors, linac, run, at, t, inject: injecting(), zoom: zoom.get(),
      still: Boolean(media?.matches) && time.playing(),
      flash: flash && now < flash.until ? { n: flash.n, k: (flash.until - now) / FLASH_MS } : null,
      particle: particle.get(), relativity: relativity.get(),
      tableShown: showTable.get(), tableLocked: showTable.isLocked() && !showTable.get(), tableSpeed: tableSpeed.get(),
    };
  }

  function draw() {
    if (!colors) readColors();
    const at = atNow();
    const view = viewOf(at);
    syncReadouts(at);
    drawTubes(cv.tubes, view);
    if (leftTab === 'k') cv.k.dataset.points = String(drawK(cv.k, view));
    else tablePage = renderTable(tableHost, view, { page: time.playing() ? null : tablePage,
      onPage: (p) => { tablePage = p; stop(); draw(); }, onShow: () => showTable.set(true) });
    if (rightTab === 'gapv') drawGapVoltage(cv.gapv, view);
    else cv.phi.dataset.points = String(drawPhi(cv.phi, view));
  }

  function update() {
    syncControls();
    layoutTabs();
    draw();
    emit();
  }

  const snap = (canvasEl, fn) => snapshotOf(canvasEl, () => { if (!colors) readColors(); return fn(canvasEl, viewOf(atNow())); });
  const stopResizing = redrawOnResize(root, () => draw());
  const onMotion = () => draw();
  media?.addEventListener?.('change', onMotion);
  readColors();
  layoutTabs();
  update();

  const controls = [particle, relativity, design.V0, design.f0, design.N, design.Kinj, buildBtn, V, f,
    inject, play_, back, step, reset_, runToEnd_, speed_, zoom, showTable, tableSpeed];
  const SAVED = ['particle', 'relativity', ...Object.keys(DESIGN)];
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'tubes', label: 'Drift tubes', snapshot: snap(cv.tubes, drawTubes) },
      { id: 'kVsGap', label: 'K vs gap', snapshot: snap(cv.k, drawK) },
      { id: 'table', label: 'Tube table', snapshot: snap(tableCanvas, drawTable) },
      { id: 'gapVoltage', label: 'Gap voltage', snapshot: snap(cv.gapv, drawGapVoltage) },
      { id: 'phiVsGap', label: 'φ vs gap', snapshot: snap(cv.phi, drawPhi) },
    ],
    serialize: () => ({
      ...Object.fromEntries(SAVED.map((k) => [k, k === 'particle' ? particle.get() : k === 'relativity' ? relativity.get() : design[k].get()])),
      built: builtDesign ? { ...builtDesign } : null,
      V: linac ? V.get() : null, f: linac ? f.get() : null,
      inject: inject.get(), speed: speed_.get(), zoom: zoom.get(), showTable: showTable.get(), tableSpeed: tableSpeed.get(),
    }),
    restore(saved = {}) {
      quiet = true;
      try {
        stop();
        const ctl = { particle, relativity, ...design };
        for (const k of SAVED) { const v = READ[k](saved?.[k]); if (v !== null) ctl[k].set(v); }
        for (const [key, control, read] of [['inject', inject, readBool], ['showTable', showTable, readBool],
          ['speed', speed_, readIn(SPEED)], ['zoom', zoom, (v) => (ZOOMS.includes(v) ? v : null)],
          ['tableSpeed', tableSpeed, (v) => (v === 'mps' || v === 'beta' ? v : null)]]) {
          const v = read(saved?.[key]);
          if (v !== null) control.set(v);
        }
        const b = saved?.built;
        const ok = b && SAVED.every((k) => READ[k](b[k]) !== null);
        if (ok) {
          doBuild(Object.fromEntries(SAVED.map((k) => [k, b[k]])));
          V.put(saved.V); f.put(saved.f);
          run = runLinac(linac, { V: V.get() * 1e3, f: f.get() * 1e6, particle: particle.get(), relativistic: relativity.get() });
        } else { linac = null; run = null; builtDesign = null; }
        toStart();
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      cancelAnimationFrame(frameId);
      stopResizing();
      media?.removeEventListener?.('change', onMotion);
      changes.clear();
      root.remove();
    },
  };
}
