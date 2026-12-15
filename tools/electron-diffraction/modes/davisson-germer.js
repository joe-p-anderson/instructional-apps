// Electron Diffraction Tool, Davisson–Germer Mode: electrons at normal incidence on a nickel
// (111) crystal, a collector on an arm that swings from φ = 20° to 90° from the incoming beam,
// and a needle meter. The student sets the voltage, swings the collector and finds the diffracted
// lobe from the needle: none below about 32 V, then coming in from 90° and moving inward as V
// rises, strong near 54 V and again near 105 V.
//
// Setup: { V, phi, azimuth, sweepFrom, sweepTo } (any), and the option wavesOpen.
//   V the accelerating voltage, whole volts 20–110 (54 at first); phi the collector angle φ in °,
//   20–90 in 0.5° steps (75); azimuth the crystal's turn about the beam in whole degrees, 0–360
//   (0, the preset 54 V direction); sweepFrom, sweepTo the Sweep stops, whole degrees 20–90 and at
//   least 5° apart (20 and 90).
// Setup option (not State): wavesOpen: true opens the layer waves window at first (Standalone
//   mode passes it; an Activity leaves it minimized, as it gives away the strongest voltage).
// State: mode ('davisson-germer'), the Setup keys, and current: the noise-free collector current
//   at the Setup in the dial's arbitrary units, published for Conditions, never shown as a number.
// Log (instance.log, ADR 0006): the Collector readings, oldest first, one entry per Record:
//   { n, V, phi, azimuth, current } (../readings.js), current being what the student typed. n
//   numbers them in the order recorded; a deleted number is not reused while the page is open,
//   and after log.restore() numbering carries on past the highest number restored. Recording or
//   deleting fires log.onChange. The framework saves and restores the Log, so the readings
//   survive a reload; a share link (serialize()) leaves them out.
// Controls (sections of the side column):
//   Electron gun: 'V' (slider).
//   Collector: 'phi' (slider 'Angle φ'; the arm also drags in the drawing), 'sweepFrom' and
//     'sweepTo' (number boxes, the Sweep stops, which also drag on the angle scale), 'sweep'
//     (button Sweep: glides the arm to the first stop, waits 0.3 s while the needle settles, then
//     starts the maximum pointer afresh and swings the arm to the other stop in 2.5 s, whatever
//     the range; it records nothing; pressed again, it stops), 'record' (the box 'Current you
//     read from the needle' and the button Record: adds a Collector reading at the arm's position
//     with the current typed; a blank, or a value off the dial, is refused with a hint in the
//     status line under it. set(v) types v and presses Record).
//   Nickel crystal: the given row spacing D = 0.215 nm; 'azimuth' (slider) and 'azimuthSweep'
//     (button Sweep azimuth: one full turn in 5 s with the collector held still, ending where it
//     began) — Standalone only, so an Activity hides both (../layers.js STANDALONE_ONLY).
//   While either sweep runs, the Setup Controls, Record and the other sweep button are locked (a Control
//   already locked, e.g. by an Activity, stays locked after).
//   In the Display: 'resetMax' (button Reset max on the meter); 'layerWaves' (the layer waves
//     window, a Revealable layer: ../layers.js LAYERS); 'copy-csv' (Copy CSV, on the readings tab:
//     the readings as ../readings.js readingsCsv text); 'azimuthColumn' (the readings table's
//     azimuth column, and the CSV's: hidden, both leave it out. Standalone only, so an Activity
//     hides it; the Log keeps each reading's azimuth).
// Displays: one .fw-display with two Display tabs (framework displayTabs), Apparatus first:
//   'apparatus': the drawing (../apparatus.js), with the needle meter (../meter.js) and the layer
//     waves window (../waves.js) in its empty left when the pane is at least 700 px wide, else as
//     strips below it. The needle shows the current with 1 % noise (../engine.js measuredCurrent,
//     resampled every 0.22 s, every frame during a sweep); no number and no plot of current.
//   'readings': the tab 'Collector readings' with a badge counting the rows, marked new (data-new)
//     while there are readings recorded since the tab was last shown: the table
//     (../readings-table.js) with a × per row, and Copy CSV.
//   Not saved: the maximum pointer, whether the layer waves are open, and the tab shown.
// serialize() is the Setup keys; restore() ignores what it can't read. λ is never shown.
//
// Seams: the physics is ../engine.js (collectorCurrent, measuredCurrent, layerWaves, NICKEL).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, displayTabs, h, numberBox, section, slider, themeVars, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { copyText } from '../../../framework/v1/export.js';
import { fixed } from '../../../framework/v1/format.js';
import { redrawOnResize, svgSnapshot } from '../../../framework/v1/canvas.js';
import { playLoop } from '../../../framework/v1/play.js';
import { NICKEL, collectorCurrent, layerWaves, measuredCurrent } from '../engine.js';
import { angleAt, apparatus, at, layout, scaleRadius } from '../apparatus.js';
import { createMeter } from '../meter.js';
import { createWaves } from '../waves.js';
import { READING_INFO, readReading, readTypedCurrent, readingsCsv } from '../readings.js';
import { createReadingsTable } from '../readings-table.js';

export const id = 'davisson-germer';
export const title = 'Davisson–Germer';
export const setupKeys = ['V', 'phi', 'azimuth', 'sweepFrom', 'sweepTo'];
export const setupOptions = ['wavesOpen'];

const VOLTS = { min: 20, max: 110 };
const PHI = { min: NICKEL.phiMin, max: NICKEL.phiMax };
const GAP = 5; // the least gap between the Sweep stops, degrees
const DEFAULTS = { V: 54, phi: 75, azimuth: NICKEL.presetAzimuth, sweepFrom: PHI.min, sweepTo: PHI.max };
const GLIDE = 0.5; // s, the arm's glide to the first stop
const SETTLE = 0.3; // s, the wait there while the needle settles
const SWEEP = 2.5; // s, from one stop to the other
const TURN = 5; // s, Sweep azimuth's full turn
const RESAMPLE = 0.22; // s between live readings when no sweep runs

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  V: { label: 'Accelerating voltage V', unit: 'V' },
  phi: { label: 'Collector angle φ', unit: '°' },
  azimuth: { label: 'Crystal azimuth', unit: '°' },
  sweepFrom: { label: 'Sweep from', unit: '°' },
  sweepTo: { label: 'Sweep to', unit: '°' },
  current: { label: 'Collector current, noise-free (not shown)', unit: 'arb. units' },
};

const number = (v) => (readsAsNumber(v) ? Number(v) : NaN);
const inRange = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const readV = (v) => { const n = number(v); return inRange(n, VOLTS.min, VOLTS.max) ? Math.round(n) : null; };
const readPhi = (v) => { const n = number(v); return inRange(n, PHI.min, PHI.max) ? Math.round(n * 2) / 2 : null; };
const readAzimuth = (v) => { const n = number(v); return inRange(n, 0, 360) ? Math.round(n) : null; };
const readStop = (v) => { const n = number(v); return inRange(n, PHI.min, PHI.max) ? Math.round(n) : null; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function mount(container, setup = {}) {
  const changes = createEmitter();
  const logChanges = createEmitter();
  const readings = []; // the Log
  let nextN = 1;
  let unseen = 0; // readings recorded since the readings tab was last shown
  let quiet = false;
  let paper = '#fff';
  const s = {
    V: readV(setup?.V) ?? DEFAULTS.V,
    phi: readPhi(setup?.phi) ?? DEFAULTS.phi,
    azimuth: readAzimuth(setup?.azimuth) ?? DEFAULTS.azimuth,
    from: DEFAULTS.sweepFrom,
    to: DEFAULTS.sweepTo,
  };
  let sweeping = null; // { kind: 'arm' | 'azimuth', t, startPhi, startAzimuth, fresh }
  let live = 0; // the noisy current the needle heads for
  let sinceRead = 0;
  let geo = null;

  const getState = () => ({
    mode: id, V: s.V, phi: s.phi, azimuth: s.azimuth, sweepFrom: s.from, sweepTo: s.to,
    current: collectorCurrent(s.V, s.phi, s.azimuth),
  });
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const readLive = () => { live = measuredCurrent(s.V, s.phi, s.azimuth, Math.random); sinceRead = 0; };
  const changed = () => { readLive(); draw(); emit(); };

  // ── Controls ──
  const V = slider({ id: 'V', label: 'Voltage <i>V</i>', name: 'Voltage V', unit: 'V', min: VOLTS.min, max: VOLTS.max, step: 1,
    value: s.V, reset: DEFAULTS.V, decimals: 0,
    onChange: (v) => {
      const n = Math.round(v);
      if (n !== v) { V.set(n); return; }
      if (n === s.V) return;
      s.V = n;
      changed();
    } });
  const phi = slider({ id: 'phi', label: 'Angle <i>φ</i>', name: 'Angle φ', unit: '°', min: PHI.min, max: PHI.max, step: 0.5,
    value: s.phi, reset: DEFAULTS.phi, decimals: 1,
    onChange: (v) => {
      const n = Math.round(v * 2) / 2;
      if (n !== v) { phi.set(n); return; }
      if (quiet || n === s.phi) return;
      s.phi = n;
      changed();
    } });
  const azimuth = slider({ id: 'azimuth', label: 'Azimuth', unit: '°', min: 0, max: 360, step: 1,
    value: s.azimuth, reset: DEFAULTS.azimuth, decimals: 0,
    onChange: (v) => {
      const n = Math.round(v);
      if (n !== v) { azimuth.set(n); return; }
      if (quiet || n === s.azimuth) return;
      s.azimuth = n;
      changed();
    } });

  // The Sweep stops: whole degrees, at least GAP apart; moving one past the other pushes it along.
  // A value that is not a number is refused (Number() would read '', null and booleans as 0 or 1).
  function setStop(which, v) {
    const n = Math.round(number(v));
    if (Number.isFinite(n)) {
      if (which === 'from') {
        s.from = clamp(n, PHI.min, PHI.max - GAP);
        s.to = Math.max(s.to, s.from + GAP);
      } else {
        s.to = clamp(n, PHI.min + GAP, PHI.max);
        s.from = Math.min(s.from, s.to - GAP);
      }
    }
    stopBox.from.show(String(s.from));
    stopBox.to.show(String(s.to));
    draw();
    emit();
  }
  const stopBox = {
    from: numberBox({ name: 'Sweep from (°)', min: PHI.min, max: PHI.max - GAP, step: 1, onCommit: (n) => setStop('from', n) }),
    to: numberBox({ name: 'Sweep to (°)', min: PHI.min + GAP, max: PHI.max, step: 1, onCommit: (n) => setStop('to', n) }),
  };
  const sweepFrom = createControl({ id: 'sweepFrom', label: 'Sweep from', el: stopBox.from.el, get: () => s.from, set: (v) => setStop('from', v),
    onLock: () => draw() });
  const sweepTo = createControl({ id: 'sweepTo', label: 'Sweep to', el: stopBox.to.el, get: () => s.to, set: (v) => setStop('to', v),
    onLock: () => draw() });
  const stopRow = h('div', { class: 'ed-stops', role: 'group', 'aria-label': 'Sweep stops' }, 'Stops (°)', stopBox.from.el, 'to', stopBox.to.el);

  const sweep = button({ id: 'sweep', name: 'Sweep', title: 'Swing the collector from one stop to the other. Watch the needle.',
    onClick: () => (sweeping ? stopSweep() : startSweep('arm')) });
  const azimuthSweep = button({ id: 'azimuthSweep', name: 'Sweep azimuth', title: 'Turn the crystal once around, with the collector held still. Watch the needle.',
    onClick: () => (sweeping ? stopSweep() : startSweep('azimuth')) });
  for (const b of [sweep, azimuthSweep]) b.el.classList.add('ed-wide');
  const resetMax = button({ id: 'resetMax', name: 'Reset max', title: 'Bring the black maximum pointer back to the needle', onClick: () => meter.resetMax() });
  const SETUP_CONTROLS = [V, phi, azimuth, sweepFrom, sweepTo];

  // ── Record: the student types the current they read; V and the angles come from the Controls ──
  const readBox = h('input', { type: 'number', class: 'fw-number', min: 0, max: NICKEL.meterFull, step: 0.1,
    'aria-label': 'Current you read from the needle (arb. units)' });
  const recordButton = h('button', { type: 'button', class: 'fw-button ed-record', title: 'Add a Collector reading to the table' }, 'Record');
  const status = h('p', { class: 'fw-hint ed-status', role: 'status' });
  const recordRow = h('div', { class: 'ed-record-row' }, h('span', { 'aria-hidden': 'true' }, 'Current'), readBox, recordButton);
  const record = createControl({ id: 'record', label: 'Record', el: recordRow, get: () => readings.length,
    set: (v) => { if (!record.isLocked()) { readBox.value = String(v ?? ''); takeReading(); } } });
  recordButton.addEventListener('click', () => { if (!record.isLocked()) takeReading(); });
  readBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !record.isLocked()) takeReading(); });
  const refused = (bad) => {
    readBox.classList.toggle('fw-invalid', bad);
    if (bad) readBox.setAttribute('aria-invalid', 'true'); else readBox.removeAttribute('aria-invalid');
  };
  function takeReading() {
    const current = readTypedCurrent(readBox.value);
    refused(current === null);
    if (current === null) {
      status.textContent = `Read the needle, type the current (0 to ${NICKEL.meterFull}), then press Record.`;
      readBox.focus();
      return;
    }
    const r = { n: nextN++, V: s.V, phi: Math.round(s.phi * 2) / 2, azimuth: s.azimuth, current };
    readings.push(r);
    readBox.value = '';
    status.innerHTML = `Collector reading ${r.n} added: ${fixed(r.V, 0)}&#8239;V, <i>φ</i> ${fixed(r.phi, 1)}°.`;
    if (tabs.current() !== 'readings') unseen += 1;
    refreshReadings();
    logChanges.emit();
  }

  // ── Displays ──
  const meter = createMeter({ full: NICKEL.meterFull, resetMax: resetMax.el });
  const waves = createWaves({ open: setup?.wavesOpen === true });
  waves.onToggle(() => draw());
  const layerWavesCtl = createControl({ id: 'layerWaves', label: 'Layer waves', el: waves.el,
    get: () => !layerWavesCtl.isHidden(), set: (v) => (v ? layerWavesCtl.show() : layerWavesCtl.hide()), onHide: () => draw() });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('role', 'img');
  const stage = h('div', { class: 'ed-stage' }, svg);
  const pane = h('div', { class: 'ed-pane', 'data-display': 'apparatus' }, stage, meter.el, waves.el);
  const table = createReadingsTable({ onDelete: (n) => {
    const i = readings.findIndex((r) => r.n === n);
    if (i < 0) return;
    readings.splice(i, 1);
    refreshReadings();
    logChanges.emit();
  } });
  const csvStatus = h('span', { class: 'ed-csv-status', role: 'status' });
  const copyCsv = button({ id: 'copy-csv', name: 'Copy CSV', title: 'Copy the Collector readings, to paste into a spreadsheet',
    onClick: () => copyText(readingsCsv(readings, { azimuth: !azimuthColumn.isHidden() }), csvStatus) });
  const azimuthColumn = createControl({ id: 'azimuthColumn', label: 'Azimuth column',
    get: () => !azimuthColumn.isHidden(), set: (v) => (v ? azimuthColumn.show() : azimuthColumn.hide()),
    onHide: (hidden) => table.showAzimuth(!hidden) });
  const readingsLabel = () => ['Collector readings',
    h('span', { class: 'ed-badge', 'data-new': unseen > 0 ? 'true' : null }, String(readings.length))];
  const tabs = displayTabs({ name: 'Apparatus or Collector readings', panes: [
    { id: 'apparatus', label: 'Apparatus', el: pane },
    { id: 'readings', label: readingsLabel(), el: h('div', { class: 'ed-log-pane', 'data-display': 'readings' },
      table.el, h('div', { class: 'ed-csv' }, copyCsv.el, csvStatus)) },
  ], onShow: (tab) => { if (tab === 'readings') { unseen = 0; refreshReadings(); } else draw(); } });
  function refreshReadings() {
    table.set(readings);
    tabs.label('readings', readingsLabel());
  }

  const root = h('div', { class: 'fw-tool ed-tool', 'data-tool': 'electron-diffraction', 'data-mode': id },
    toolStylesheet(new URL('../electron-diffraction.css', import.meta.url)),
    h('div', { class: 'fw-controls' },
      section('Electron gun', V.el),
      section('Collector', phi.el, h('p', { class: 'fw-hint', html: '<i>φ</i> is measured from the incoming beam.' }), stopRow, sweep.el,
        recordRow, status),
      section('Nickel crystal', h('p', { class: 'ed-given', html: 'The rows of atoms are <i>D</i> = 0.215&#8239;nm apart.' }),
        azimuth.el, azimuthSweep.el)),
    h('div', { class: 'fw-displays' }, h('div', { class: 'fw-display ed-main' }, tabs.el)));
  container.append(root);

  // ── Drawing ──
  function draw() {
    const box = stage.getBoundingClientRect();
    const place = pane.clientWidth >= 700 ? 'inside' : 'strip';
    if (pane.dataset.place !== place) {
      pane.dataset.place = place;
      meter.place(place);
      return draw();
    }
    if (box.width && box.height) {
      geo = layout(box.width, box.height, { wide: place === 'inside' });
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      svg.setAttribute('aria-label', `Electron gun at ${s.V} V above a nickel crystal, collector at ${s.phi.toFixed(1)} degrees from the beam`);
      svg.innerHTML = apparatus(geo, { V: s.V, phi: s.phi, azimuth: s.azimuth, from: s.from, to: s.to,
        sweeping: Boolean(sweeping) || sweepFrom.isLocked() });
    }
    if (!layerWavesCtl.isHidden()) waves.draw(layerWaves(s.V, s.azimuth), s.V);
  }

  // ── Sweeps ──
  let lockedHere = [];
  function lockSetup(on, other) {
    if (on) {
      lockedHere = [...SETUP_CONTROLS, record, other].filter((c) => !c.isLocked());
      lockedHere.forEach((c) => c.lock());
    } else {
      lockedHere.forEach((c) => c.unlock());
      lockedHere = [];
    }
  }
  const sweepButton = (kind) => (kind === 'arm' ? sweep : azimuthSweep);
  function startSweep(kind) {
    if (sweeping) return;
    sweeping = { kind, t: 0, startPhi: s.phi, startAzimuth: s.azimuth, fresh: false };
    meter.resetMax();
    lockSetup(true, sweepButton(kind === 'arm' ? 'azimuth' : 'arm'));
    const b = sweepButton(kind).el;
    b.textContent = 'Stop';
    b.setAttribute('aria-label', `Stop: ${kind === 'arm' ? 'Sweep' : 'Sweep azimuth'}`);
  }
  function stopSweep() {
    if (!sweeping) return;
    const { kind } = sweeping;
    sweeping = null;
    lockSetup(false);
    const b = sweepButton(kind).el;
    b.textContent = kind === 'arm' ? 'Sweep' : 'Sweep azimuth';
    b.removeAttribute('aria-label');
    quiet = true;
    try {
      phi.set(Math.round(s.phi * 2) / 2);
      s.phi = phi.get();
    } finally {
      quiet = false;
    }
    changed();
  }
  function stepSweep(dt) {
    sweeping.t += dt;
    const { t } = sweeping;
    quiet = true;
    try {
      if (sweeping.kind === 'azimuth') {
        const f = Math.min(1, t / TURN);
        s.azimuth = Math.round(sweeping.startAzimuth + 360 * f) % 360;
        if (f === 1) s.azimuth = sweeping.startAzimuth;
        azimuth.set(s.azimuth);
      } else {
        if (t < GLIDE) s.phi = sweeping.startPhi + ((s.from - sweeping.startPhi) * t) / GLIDE;
        else s.phi = s.from + (s.to - s.from) * clamp((t - GLIDE - SETTLE) / SWEEP, 0, 1);
        phi.set(Math.round(s.phi * 2) / 2);
      }
    } finally {
      quiet = false;
    }
    readLive();
    draw();
    emit();
    const done = sweeping.kind === 'azimuth' ? t >= TURN : t >= GLIDE + SETTLE + SWEEP;
    if (done) stopSweep();
  }

  // ── Dragging the arm and the Sweep stops ──
  let dragging = null; // { arm: offset } or { stop: 'from' | 'to' }
  function pointer(e) {
    const b = stage.getBoundingClientRect();
    const { angle, r } = angleAt(geo, e.clientX - b.left, e.clientY - b.top);
    const R = scaleRadius(geo);
    const off = (k) => Math.abs(((angle - s[k]) * Math.PI) / 180) * r;
    const k = off('from') < off('to') ? 'from' : 'to';
    const stop = !sweeping && !sweepFrom.isLocked() && r > R - 10 && r < R + 28 && off(k) < 20 ? k : null;
    const near = !sweeping && !phi.isLocked() && r > 0.55 * geo.R && r < geo.R + 34 && Math.abs(((angle - s.phi) * Math.PI) / 180) * r < 26;
    return { angle: angle < -90 ? 180 : angle, stop, near }; // past straight down, hold at the 90° end
  }
  stage.addEventListener('pointerdown', (e) => {
    if (!geo) return;
    const p = pointer(e);
    if (p.stop) dragging = { stop: p.stop };
    else if (p.near) dragging = { arm: p.angle - s.phi };
    else return;
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!geo) return;
    const p = pointer(e);
    stage.style.cursor = dragging ? 'grabbing' : p.near || p.stop ? 'grab' : '';
    if (dragging?.stop) setStop(dragging.stop, p.angle);
    else if (dragging) phi.set(Math.round(2 * clamp(p.angle - dragging.arm, PHI.min, PHI.max)) / 2);
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, () => { dragging = null; stage.style.cursor = ''; });

  // ── Running: the needle moves every frame ──
  const loop = playLoop((dt) => {
    if (sweeping) stepSweep(dt);
    else if ((sinceRead += dt) > RESAMPLE) readLive();
    meter.step(live, dt);
    // A Sweep starts the maximum pointer afresh once the needle has settled at the first stop.
    if (sweeping?.kind === 'arm' && !sweeping.fresh && sweeping.t >= GLIDE + SETTLE) {
      sweeping.fresh = true;
      meter.resetMax();
    }
  });

  const stopResizing = redrawOnResize(stage, draw);
  const readTheme = () => { paper = themeVars(root, { paper: '--fw-paper' }).paper; };
  readTheme();
  setStop('from', readStop(setup?.sweepFrom) ?? DEFAULTS.sweepFrom);
  setStop('to', readStop(setup?.sweepTo) ?? DEFAULTS.sweepTo);
  readLive();
  refreshReadings();
  loop.start();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([V, phi, sweepFrom, sweepTo, sweep, record, azimuth, azimuthSweep, resetMax, layerWavesCtl, copyCsv, azimuthColumn]),
    displays: [{ id: 'apparatus', label: 'Davisson–Germer apparatus', snapshot: () => svgSnapshot(svg, draw, paper)() }],
    log: {
      entries: () => readings.map((r) => ({ ...r })),
      describe: () => structuredClone(READING_INFO),
      onChange: (fn) => logChanges.on(fn),
      restore(entries) {
        const seen = new Set();
        const read = (Array.isArray(entries) ? entries : []).map(readReading)
          .filter((r) => r && !seen.has(r.n) && seen.add(r.n));
        readings.splice(0, readings.length, ...read);
        nextN = read.reduce((top, r) => Math.max(top, r.n), 0) + 1;
        unseen = 0;
        refreshReadings();
        logChanges.emit();
      },
    },
    serialize: () => ({ V: s.V, phi: s.phi, azimuth: s.azimuth, sweepFrom: s.from, sweepTo: s.to }),
    restore(saved = {}) {
      stopSweep();
      quiet = true;
      try {
        const v = readV(saved?.V);
        if (v !== null) { V.set(v); s.V = v; }
        const p = readPhi(saved?.phi);
        if (p !== null) { phi.set(p); s.phi = p; }
        const a = readAzimuth(saved?.azimuth);
        if (a !== null) { azimuth.set(a); s.azimuth = a; }
        const from = readStop(saved?.sweepFrom);
        const to = readStop(saved?.sweepTo);
        if (from !== null && to !== null && to - from >= GAP) { s.from = from; s.to = to; setStop('from', from); }
        else {
          if (from !== null) setStop('from', from);
          if (to !== null) setStop('to', to);
        }
      } finally {
        quiet = false;
      }
      changed();
    },
    resize: () => { readTheme(); draw(); },
    destroy() {
      loop.stop();
      stopResizing();
      changes.clear();
      logChanges.clear();
      root.remove();
    },
  };
}
