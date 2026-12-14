// Rutherford Scattering Tool, Counting Mode: the modern Geiger–Marsden experiment on an
// accelerator beamline. The student sets the beam, the foil, the collimator, the arm angle, a
// preset beam charge and the beam current, takes Measurements, and builds up a Measurement log to
// export as CSV.
//
// Setup: { machine, beam, K, foil, thickness, collimator, angle, charge, current } (any;
//   ../apparatus.js DEFAULTS).
//   machine 'tandem' (RBS tandem) or 'cyclotron'; beam 'p', 'alpha', 'C12' or 'O16' (p⁺, α²⁺,
//   ¹²C⁶⁺, ¹⁶O⁸⁺); K in MeV, on the machine's step (0.05 MeV tandem, 1 MeV cyclotron) inside its
//   range for the beam (../apparatus.js K_RANGE, the spec's table); foil and thickness (µm) name a
//   target ladder slot ('Au', 0.05); collimator 'wide', 'medium' or 'narrow' (±2.5°, ±1°,
//   ±0.25°); angle in degrees, 10–170 in 0.5° steps; charge the preset beam charge in µC (0.001,
//   0.01, 0.1, 1 or 10); current the beam current in nA, on 1-2-5 log steps from 0.001 (1 pA) to
//   100 (../apparatus.js CURRENTS).
// State: mode ('counting'), the Setup keys, playing (a Measurement is playing) and expectedCounts
//   (nature's mean count for the current Setup; never shown on the page, for a future Activity to
//   grade against). Single values only: the Measurements are the Log.
// Log (instance.log, ADR 0006): the Measurement log, oldest first, one entry per Measurement:
//   { n, machine, beam, K, foil, thickness, collimator, angle, charge, current, beamTime, counts,
//   rateHigh }, each stamped with its Setup, its beam time (s), its counts and whether the
//   rate-high light came on (LOG_INFO describes them). n numbers them in the order taken; a deleted
//   number is not reused while the page is open, and after log.restore() numbering carries on past
//   the highest n restored (so the number of a newest row deleted just before a reload comes back:
//   no counter is kept outside the Log, as serialize() stays the Setup). Taking or deleting a Measurement fires log.onChange; log.restore() reads
//   each entry with the Setup readers and skips one it can't read (or a repeated n). The framework
//   saves and restores the Log, so the log, its plot and its numbering survive a reload.
// Controls (sections of the side column, by apparatus, Take at the bottom):
//   Accelerator: 'machine' (select), 'beam' (select), 'K' (slider, MeV; ../controls.js kControl:
//     its range and step follow the machine and the beam, and a change of either carries K over,
//     moved into the new range).
//   Target ladder: 'slot' (select 'Foil': every slot as element and µm, e.g. 'Au 0.05 µm').
//   Detector: 'collimator' (Wide / Medium / Narrow buttons; the solid angles are never shown),
//     'angle' (slider 'Arm angle θ', °), with the small-angle note only at the 10° stop.
//   Beam charge: 'charge' (select 'Preset charge'), 'current' (log-step slider 'Beam current',
//     ../controls.js currentControl).
//   Measurement: 'take' (Take measurement) and 'stop' (Stop (discard)). Only one Measurement plays
//     at a time: 'take' is hidden while one plays and 'stop' otherwise. While one plays the Setup
//     Controls and the log's × buttons are locked (a Control already locked, e.g. by an Activity,
//     stays locked after). Stop (discard) throws the Measurement away: no log row.
//   On the log tab: 'logScale' (toggle 'Log scale', on at first; not State), 'download-csv'
//     (Download CSV) and 'copy-csv' (Copy CSV), the log as ../csv.js measurementsCsv text.
// Displays: one .fw-display with two Display tabs (framework displayTabs), Chamber first:
//   'chamber': the chamber from above (../chamber.js), the arm at the angle, over the rack strip
//     (../rack.js): integrator, counter, beam clock, rate-high light and the detector line. While a
//     Measurement plays (../playback.js, for ../nature.js playbackLength of its beam time) the
//     integrator's charge climbs to the preset, the clock runs, and the counter ticks with a flash
//     at the detector per hit (at most 25 flashes per second of playback; a busier Measurement's
//     counter runs pro rata). The rate-high light comes on early in a Measurement whose recorded
//     rate passed the limit (nature's rateHigh; the counts lost to dead time are never shown) and
//     stays on after it. The rack keeps the last Measurement's values until the next Take.
//   'log': the tab 'Measurement log' with a badge counting the rows, marked new (data-new) while
//     rows have come in since the tab was last in view. The plot (../plot.js) over the table
//     (../log.js) and the CSV buttons. Take brings the Chamber tab back, so every Measurement
//     plays in view.
// serialize() is the Setup keys; restore() ignores what it can't read. The share link carries
// only those.
//
// Seams: the physics is ../nature.js (expectedCounts, generateMeasurement, playbackLength); the
// apparatus's values and readers ../apparatus.js; the K slider ../controls.js; the readouts'
// formats ../format.js.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, displayTabs, h, section, select, themeVars, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { BEAMS } from '../particles.js';
import {
  ANGLE, CHARGES, COLLIMATORS, DEFAULTS, LADDER, MACHINES, SETUP_KEYS, SETUP_READERS, foilName,
  readAngle, readBeam, readCharge, readCollimator, readCurrent, readKOnMachine, readMachine, readSlot, slotKey,
} from '../apparatus.js';
import { expectedCounts, generateMeasurement, playbackLength } from '../nature.js';
import { measurementsCsv } from '../csv.js';
import { chargeName, hourDigits } from '../format.js';
import { currentControl, kControl, segmented, steppedSlider } from '../controls.js';
import { createChamber } from '../chamber.js';
import { createRack } from '../rack.js';
import { createLog } from '../log.js';
import { createPlot } from '../plot.js';
import { playMeasurement } from '../playback.js';
import { canvasSnapshot, redrawOnResize, svgSnapshot, toolStyles } from '../draw.js';

export const id = 'counting';
export const title = 'Counting';
export const setupKeys = SETUP_KEYS;

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  machine: { label: 'Machine', unit: '' },
  beam: { label: 'Beam', unit: '' },
  K: { label: 'Beam energy K (lab)', unit: 'MeV' },
  foil: { label: 'Foil element', unit: '' },
  thickness: { label: 'Foil thickness', unit: 'µm' },
  collimator: { label: 'Collimator', unit: '' },
  angle: { label: 'Arm angle θ (lab)', unit: '°' },
  charge: { label: 'Preset beam charge', unit: 'µC' },
  current: { label: 'Beam current', unit: 'nA' },
  playing: { label: 'A Measurement is playing', unit: '' },
  expectedCounts: { label: 'Expected counts for this Setup (not shown)', unit: '' },
};

const LOG_INFO = {
  n: { label: 'Measurement', unit: '' },
  machine: { label: 'Machine', unit: '' },
  beam: { label: 'Beam', unit: '' },
  K: { label: 'Beam energy K (lab)', unit: 'MeV' },
  foil: { label: 'Foil element', unit: '' },
  thickness: { label: 'Foil thickness', unit: 'µm' },
  collimator: { label: 'Collimator', unit: '' },
  angle: { label: 'Arm angle θ (lab)', unit: '°' },
  charge: { label: 'Preset beam charge', unit: 'µC' },
  current: { label: 'Beam current', unit: 'nA' },
  beamTime: { label: 'Beam time', unit: 's' },
  counts: { label: 'Counts', unit: '' },
  rateHigh: { label: 'Rate high', unit: '' },
};

/** A saved Measurement, read with the Setup readers; null if any field can't be read. */
function readMeasurement(e) {
  if (!e || typeof e !== 'object') return null;
  const machine = readMachine(e.machine);
  const beam = readBeam(e.beam);
  const slot = readSlot({ foil: e.foil, thickness: e.thickness });
  const m = {
    n: Number.isInteger(e.n) && e.n > 0 ? e.n : null,
    machine, beam, K: machine && beam ? readKOnMachine(e.K, machine, beam) : null,
    foil: slot?.foil ?? null, thickness: slot?.thickness ?? null,
    collimator: readCollimator(e.collimator), angle: readAngle(e.angle), charge: readCharge(e.charge), current: readCurrent(e.current),
    beamTime: Number.isFinite(e.beamTime) && e.beamTime >= 0 ? e.beamTime : null,
    counts: Number.isInteger(e.counts) && e.counts >= 0 ? e.counts : null,
    rateHigh: typeof e.rateHigh === 'boolean' ? e.rateHigh : null,
  };
  return Object.values(m).includes(null) ? null : m;
}

const CSV_FILE = 'rutherford-measurements.csv';
const STOP_NOTE = 'At the 10° stop: the beam pipe and the Faraday cup are in the way. Small-angle scattering is its own field, so the Tool doesn\'t go there.';

/** Offer text as a file to save. */
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = h('a', { href: url, download: name, hidden: '' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copy text to the clipboard; status says how it went, then clears. */
async function copy(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied!';
  } catch {
    const ta = h('textarea', { 'aria-label': 'CSV text' });
    ta.value = text; document.body.append(ta); ta.select();
    status.textContent = document.execCommand?.('copy') ? 'Copied!' : 'Copy failed: use Download CSV';
    ta.remove();
  }
  setTimeout(() => { status.textContent = ''; }, 2500);
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  const logChanges = createEmitter();
  let quiet = false;
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const measurements = [];
  let nextN = 1;
  let playing = null; // { measurement, player }
  let unseen = 0;
  let rackShown = false; // the rack shows a Measurement (else it follows the preset)
  let colors = null; // the theme's, read at mount and on resize()

  // ── Controls ──
  const startMachine = readMachine(setup?.machine) ?? DEFAULTS.machine;
  const startBeam = readBeam(setup?.beam) ?? DEFAULTS.beam;
  const onSetup = () => { refresh(); emit(); };
  const onAccelerator = () => { K.use(machine.get(), beam.get()); onSetup(); };
  const machine = select({ id: 'machine', name: 'Machine', options: Object.entries(MACHINES).map(([value, m]) => ({ value, label: m.name })),
    value: startMachine, onChange: onAccelerator });
  const beam = select({ id: 'beam', name: 'Beam', options: Object.entries(BEAMS).map(([value, b]) => ({ value, label: b.name })),
    value: startBeam, onChange: onAccelerator });
  const K = kControl({ machine: startMachine, beam: startBeam, value: setup?.K, onChange: onSetup });
  const startSlot = readSlot({ foil: setup?.foil, thickness: setup?.thickness }) ?? readSlot(DEFAULTS);
  const slot = select({ id: 'slot', name: 'Foil', options: LADDER.map((s) => ({ value: slotKey(s), label: foilName(s) })),
    value: slotKey(startSlot), onChange: onSetup });
  const angle = steppedSlider({ id: 'angle', name: 'Arm angle θ', label: 'Arm angle <i>θ</i>', unit: '°', min: ANGLE.min, max: ANGLE.max,
    step: ANGLE.step, value: readAngle(setup?.angle) ?? DEFAULTS.angle, reset: DEFAULTS.angle, decimals: 1, onChange: onSetup }, readAngle);
  const collimator = segmented({ id: 'collimator', label: 'Collimator',
    options: Object.entries(COLLIMATORS).map(([value, c]) => ({ value, label: c.name, title: `${c.name} collimator, ±${c.halfWidth}°` })),
    value: readCollimator(setup?.collimator) ?? DEFAULTS.collimator, read: readCollimator, onChange: onSetup, fill: true });
  const stopNote = h('p', { class: 'fw-hint rf-stop-note', role: 'note' }, STOP_NOTE);
  const charge = select({ id: 'charge', name: 'Preset charge', options: CHARGES.map((q) => ({ value: q, label: chargeName(q) })),
    value: readCharge(setup?.charge) ?? DEFAULTS.charge, onChange: onSetup });
  const current = currentControl({ value: readCurrent(setup?.current) ?? DEFAULTS.current, onChange: onSetup });
  const take = button({ id: 'take', name: 'Take measurement', onClick: () => start() });
  const stop = button({ id: 'stop', name: 'Stop (discard)', title: 'Stop and discard this Measurement: no log row', onClick: () => discard() });
  take.el.classList.add('rf-take');
  stop.el.classList.add('rf-take');
  const SETUP_CONTROLS = [machine, beam, K, slot, collimator, angle, charge, current];

  const logScale = toggle({ id: 'logScale', name: 'Log scale', value: true, onChange: () => draw() });
  const csvStatus = h('span', { class: 'rf-csv-status', role: 'status' });
  const downloadCsv = button({ id: 'download-csv', name: 'Download CSV', title: 'Save the Measurement log as a .csv file',
    onClick: () => download(measurementsCsv(measurements), CSV_FILE) });
  const copyCsv = button({ id: 'copy-csv', name: 'Copy CSV', title: 'Copy the Measurement log, to paste into a spreadsheet',
    onClick: () => copy(measurementsCsv(measurements), csvStatus) });

  // Each Setup key is the Control of that id, except foil and thickness: the ladder slot's.
  const setupControls = controlRegistry(SETUP_CONTROLS);
  const currentSetup = () => {
    const s = readSlot(slot.get());
    return Object.fromEntries(SETUP_KEYS.map((key) => [key, Object.hasOwn(s, key) ? s[key] : setupControls.get(key).get()]));
  };
  const getState = () => ({
    mode: id, ...currentSetup(), playing: Boolean(playing),
    expectedCounts: expectedCounts(currentSetup()),
  });

  // ── Displays ──
  const chamber = createChamber();
  const rack = createRack();
  const plot = createPlot();
  const log = createLog({ onDelete: (n) => {
    const i = measurements.findIndex((m) => m.n === n);
    if (i < 0 || playing) return;
    measurements.splice(i, 1);
    refreshLog();
    logChanges.emit();
  } });
  // The log tab's label: the name and a badge counting the rows (set through tabs.label).
  const logLabel = () => ['Measurement log',
    h('span', { class: 'rf-badge', 'data-new': unseen > 0 ? 'true' : null }, String(measurements.length))];
  const tabs = displayTabs({ name: 'Chamber or Measurement log', panes: [
    { id: 'chamber', label: 'Chamber', el: h('div', { class: 'rf-chamber-pane', 'data-display': 'chamber' }, chamber.el, rack.el) },
    { id: 'log', label: logLabel(), el: h('div', { class: 'rf-log-pane', 'data-display': 'log' },
      h('div', { class: 'rf-plot-bar' }, h('span', { class: 'rf-plot-title' }, 'Counts per beam charge'), logScale.el,
        h('span', { class: 'rf-plot-note' }, 'error bars ±√N')),
      plot.el, log.el,
      h('div', { class: 'rf-csv' }, downloadCsv.el, copyCsv.el, csvStatus)) },
  ], onShow: (tab) => { if (tab === 'log') { unseen = 0; refreshLog(); } else draw(); } });

  const root = h('div', { class: 'fw-tool rf-tool', 'data-tool': 'rutherford', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Accelerator', machine.el, beam.el, K.el),
      section('Target ladder', slot.el),
      section('Detector', collimator.el, angle.el, stopNote),
      section('Beam charge', charge.el, current.el),
      section('Measurement', take.el, stop.el)),
    h('div', { class: 'fw-displays' }, h('div', { class: 'fw-display rf-main' }, tabs.el)));
  container.append(root);

  // ── Drawing ──
  function readTheme() {
    const theme = plotTheme(root);
    const extra = themeVars(root, { paper: '--fw-paper', ink: '--fw-text', dim: '--fw-text-muted', wall: '--fw-border-dk', det: '--fw-blue',
      red: '--fw-red', foil: '--fw-orange', slot: '--fw-border', cup: '--fw-hint-bg', green: '--fw-green', yellow: '--fw-yellow', textDim: '--fw-text-dim' });
    colors = { ...theme, paper: extra.paper, series: [...theme.traces, extra.green, extra.yellow, extra.textDim] };
    chamber.setColors({ ...extra, flash: '#ffe14d', font: theme.font.family }); // the flash: a scintillation, the same in every theme
  }
  const scene = () => {
    const s = currentSetup();
    const shown = playing?.measurement ?? s;
    return {
      angle: shown.angle, beamName: BEAMS[shown.beam].name, K: shown.K.toFixed(MACHINES[shown.machine].kDecimals),
      machineName: MACHINES[shown.machine].name, collimator: shown.collimator, collimatorName: COLLIMATORS[shown.collimator].name,
      slots: LADDER.map((sl) => ({ foil: sl.foil, thickness: sl.thickness.toFixed(2), name: foilName(sl),
        inBeam: sl.foil === shown.foil && sl.thickness === shown.thickness })),
      running: Boolean(playing),
    };
  };
  function draw() {
    if (!colors) return;
    chamber.draw(scene());
    plot.draw(measurements, { logY: logScale.get(), colors });
  }

  // ── Measurements ──
  function refreshLog() {
    log.set(measurements);
    tabs.label('log', logLabel());
    draw();
  }

  function refresh() {
    take.el.hidden = Boolean(playing);
    stop.el.hidden = !playing;
    stopNote.hidden = angle.get() > ANGLE.min;
    if (!rackShown && !playing) rack.show({ q: 0, preset: charge.get(), n: 0, t: 0, hours: 1, lamp: false });
    draw();
  }

  let lockedHere = [];
  function lockSetup(on) {
    if (on) {
      lockedHere = SETUP_CONTROLS.filter((c) => !c.isLocked());
      lockedHere.forEach((c) => c.lock());
    } else {
      lockedHere.forEach((c) => c.unlock());
      lockedHere = [];
    }
    log.lock(on);
  }

  function start() {
    if (playing) return;
    tabs.show('chamber');
    const s = currentSetup();
    const result = generateMeasurement(s, Math.random);
    const measurement = { n: 0, ...s, beamTime: result.beamTime, counts: result.counts, rateHigh: result.rateHigh };
    const hours = hourDigits(result.beamTime);
    const thinned = result.hits.length < result.counts;
    const showFrame = (f, shown) => rack.show({ q: f * s.charge, preset: s.charge, n: thinned ? Math.round(result.counts * f) : shown,
      t: f * result.beamTime, hours, lamp: result.rateHigh && f > 0.03 });
    let flashed = 0;
    playing = { measurement };
    playing.player = playMeasurement({ length: playbackLength(result.beamTime), beamTime: result.beamTime, hits: result.hits }, {
      onFrame(f, shown) {
        if (shown > flashed) { chamber.flash(); flashed = shown; }
        showFrame(f, shown);
      },
      onDone() {
        showFrame(1, result.hits.length);
        measurement.n = nextN++;
        measurements.push(measurement);
        if (tabs.current() !== 'log') unseen += 1;
        playing = null;
        lockSetup(false);
        refreshLog();
        refresh();
        emit();
        logChanges.emit();
      },
    });
    rackShown = true;
    lockSetup(true);
    showFrame(0, 0);
    refresh();
    emit();
  }

  function discard() {
    if (!playing) return;
    playing.player.stop();
    playing = null;
    lockSetup(false);
    rackShown = false;
    refresh();
    emit();
  }

  const stopResizing = [redrawOnResize(chamber.el, draw), redrawOnResize(plot.canvas, draw)];
  readTheme();
  refreshLog();
  refresh();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([machine, beam, K, slot, collimator, angle, charge, current, take, stop, logScale, downloadCsv, copyCsv]),
    displays: [
      { id: 'chamber', label: 'Scattering chamber', snapshot: () => svgSnapshot(chamber.el.querySelector('svg'), draw, colors.paper)() },
      { id: 'log', label: 'Counts per beam charge plot', snapshot: canvasSnapshot(plot.canvas, draw) },
    ],
    log: {
      entries: () => measurements.map((m) => ({ ...m })),
      describe: () => structuredClone(LOG_INFO),
      onChange: (fn) => logChanges.on(fn),
      restore(entries) {
        if (playing) discard();
        const seen = new Set();
        const read = (Array.isArray(entries) ? entries : []).map(readMeasurement)
          .filter((m) => m && !seen.has(m.n) && seen.add(m.n));
        measurements.splice(0, measurements.length, ...read);
        nextN = read.reduce((top, m) => Math.max(top, m.n), 0) + 1;
        unseen = 0;
        refreshLog();
        logChanges.emit();
      },
    },
    serialize: () => currentSetup(),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const control of SETUP_CONTROLS.filter((c) => Object.hasOwn(SETUP_READERS, c.id))) { // machine and beam first, for K
          const v = SETUP_READERS[control.id](saved?.[control.id]);
          if (v !== null) control.set(v);
        }
        const k = readKOnMachine(saved?.K, machine.get(), beam.get());
        if (k !== null) K.set(k);
        const s = readSlot({ foil: saved?.foil, thickness: saved?.thickness });
        if (s) slot.set(slotKey(s));
      } finally {
        quiet = false;
      }
      refresh();
      emit();
    },
    resize: () => { readTheme(); draw(); },
    destroy() {
      playing?.player.stop();
      playing = null;
      stopResizing.forEach((off) => off());
      changes.clear();
      logChanges.clear();
      root.remove();
    },
  };
}
