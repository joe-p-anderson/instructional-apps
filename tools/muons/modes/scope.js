// Muon Time Dilation Tool, Oscilloscope Mode: the student watches the scope live, takes Exposures of
// the masked scope face, and reads each one's photo into a Readings table.
//
// Setup: { site, layers, exposureMinutes } (any; DEFAULTS below). site and layers as in Detector
//   setup (each Mode keeps its own State); exposureMinutes is 1, 2, 5 or 10.
// State: mode ('scope'), site, layers, exposureMinutes, playing (an Exposure is playing) and mask
//   (the live view's Mask on toggle). Single values only: the Exposures are the Log.
// Log (instance.log, ADR 0006): the Exposures, oldest first, one entry each:
//   { id, site, layers, minutes, counter, gratY, readings, seed } (LOG_INFO describes them): the
//   Site, iron and length in force when it was taken, its counter total, its graticule offset
//   (divisions down the face), the student's Readings (µs, a list of numbers; a blank row is left
//   out) and the seed its events were generated from (../exposure.js seededRandom). The simulated
//   events stay out of the Log: log.restore() generates them again from the seed, so a restored
//   Exposure has the same photo and its Readings stay editable. A finished Exposure, a Reading
//   typed or deleted and the graticule moved fire log.onChange. Changing the Site or iron keeps
//   the Exposures. restore() skips an entry it can't read (or a repeated id). The framework saves
//   and restores the Log, so the Exposures survive a reload.
// Controls (sections of the side column; ../controls.js):
//   Detector: a hint sending the student to Detector setup for the iron, 'site', 'layers' (the
//     iron stepper) and the 'Iron thickness' readout.
//   Live view: 'mask' (Mask on: the live view shows the masked Fig. 4(c) face; off by default);
//     the section is hidden while a photo is in view.
//   Exposure: 'exposureMinutes' (1 / 2 / 5 / 10 min, aria-pressed), 'take' (Take exposure) and
//     'stop' (Stop exposure; a stopped Exposure is discarded). Only one Exposure plays at a time:
//     'take' is hidden while one plays and 'stop' otherwise.
//   Exposures: 'view' (select: 'live', the live scope, or an Exposure's id, its photo; not State).
//   Readings: the Readings table of the Exposure in view (../photo-card.js), shown only then. The
//     table grows with the Readings; the Controls column scrolls, the Display never does.
//   Export: 'download-csv' (Download CSV) and 'copy-csv' (Copy CSV), every Reading of every
//     Exposure as ../csv.js readingsCsv text.
// Displays, one view at a time in the same space:
//   the bench (view 'live'): 'face' (the scope face: the live view whenever no Exposure plays,
//     real-time traces at the Site's through-going rate with ~0.1 s persistence (../live.js,
//     ../live-player.js), and the masked face while one does, with the simulated clock and the
//     counter as statuses 'Clock' and 'Counter'; the live view adds to no counter) beside
//     'schematic' (the apparatus after Fig. 2, ../schematic.js: its pile follows the iron stepper,
//     each live trace and each visible pulse of a playing Exposure runs down its chain, and its
//     register shows the counter);
//   'photo' (view an Exposure's id): its photo with the graticule over it, zoom buttons and its
//     stamp. A finished Exposure comes into view at once; Take exposure brings back the bench.
// serialize() is { site, layers, exposureMinutes }; restore() ignores what it can't read. The
// share link carries only those.
//
// Seams: the schematic takes pulse(event) and setRegister(n) from whatever plays the events (the
// live view and the Exposure animation); each photo (.mu-exposure, data-exposure-id) and its
// Readings table (.mu-readings) is ../photo-card.js; the animation is ../exposure-player.js and the
// drawing ../face.js. The physics is the engine's (../engine.js, ../exposure.js, ../live.js).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { SITES, THROUGH_RATE, ironOf, readLayers, readSite } from '../engine.js';
import { EXPOSURE_MINUTES, generateExposure, randomSeed, seededRandom } from '../exposure.js';
import { ironStepper, restoreSetup, segmented, siteSelect, thicknessReadout } from '../controls.js';
import { GRATICULE, drawFace, drawLiveFace, prepFace } from '../face.js';
import { makeExposure, photoCard } from '../photo-card.js';
import { readingsCsv } from '../csv.js';
import { playExposure } from '../exposure-player.js';
import { PERSIST_S, playLive } from '../live-player.js';
import { createSchematic } from '../schematic.js';
import { redrawOnResize, snapshotOf, toolStyles } from '../draw.js';

export const id = 'scope';
export const title = 'Oscilloscope';
export const setupKeys = ['site', 'layers', 'exposureMinutes'];

const DEFAULTS = { site: 'summit', layers: 10, exposureMinutes: 10 };
const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  site: { label: 'Site', unit: '' },
  layers: { label: 'Iron layers (3 in each)', unit: '' },
  exposureMinutes: { label: 'Exposure length', unit: 'min' },
  playing: { label: 'An Exposure is playing', unit: '' },
  mask: { label: 'Mask on in the live view', unit: '' },
};

const LOG_INFO = {
  id: { label: 'Exposure', unit: '' },
  site: { label: 'Site', unit: '' },
  layers: { label: 'Iron layers (3 in each)', unit: '' },
  minutes: { label: 'Exposure length', unit: 'min' },
  counter: { label: 'Counter total', unit: '' },
  gratY: { label: 'Graticule offset', unit: 'div' },
  readings: { label: 'Readings', unit: 'µs' },
  seed: { label: 'Photo seed', unit: '' },
};

/** An Exposure as the Log holds it: no events, and only the typed Readings. */
const entryOf = (ex) => ({ id: ex.id, site: ex.site, layers: ex.layers, minutes: ex.minutes, counter: ex.counter,
  gratY: ex.gratY, readings: ex.readings.filter(Number.isFinite), seed: ex.seed });

const readMinutes = (v) => (EXPOSURE_MINUTES.includes(Number(v)) ? Number(v) : null);

/** A saved Exposure, its events generated again from its seed; null if any field can't be read. */
function readExposure(e) {
  if (!e || typeof e !== 'object') return null;
  const site = readSite(e.site);
  const layers = readLayers(e.layers);
  const minutes = typeof e.minutes === 'number' ? readMinutes(e.minutes) : null;
  const ok = Number.isInteger(e.id) && e.id > 0 && site !== null && layers !== null && minutes !== null
    && Number.isInteger(e.counter) && e.counter >= 0
    && Number.isFinite(e.gratY) && e.gratY >= GRATICULE.min && e.gratY <= GRATICULE.max
    && Array.isArray(e.readings) && e.readings.every(Number.isFinite)
    && Number.isInteger(e.seed) && e.seed >= 0 && e.seed < 2 ** 32;
  if (!ok) return null;
  const ex = makeExposure(generateExposure({ site, layers, minutes, random: seededRandom(e.seed) }), e.id, e.seed);
  return { ...ex, counter: e.counter, gratY: e.gratY, readings: [...e.readings] };
}
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const register = (n) => String(n).padStart(5, '0');
const LIVE = 'live';

/** The stamp on a photo: Site, iron, length and counter total. */
export const stampOf = (ex) => {
  const iron = ironOf(ex.layers);
  return `#${ex.id} · ${SITES[ex.site].label} · ${ex.layers} layers (${iron.ft.toFixed(2)} ft) · ${ex.minutes} min · counter ${ex.counter}`;
};

const CSV_FILE = 'muon-readings.csv';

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

/** The view select: the live scope, or one Exposure's photo. Its options follow the Exposures. */
function viewSelect({ onChange }) {
  const sel = h('select', { 'aria-label': 'View' });
  const el = h('label', { class: 'fw-select' }, h('span', {}, 'View'), sel);
  const read = (v) => (v === LIVE || [...sel.options].some((o) => o.value === String(v)) ? String(v) : null);
  const set = (v) => { const r = read(v); if (r === null) return; sel.value = r; onChange(r); };
  sel.addEventListener('change', () => onChange(sel.value));
  const ctl = createControl({ id: 'view', label: 'View', el, get: () => sel.value, set });
  ctl.setOptions = (exposures) => {
    const now = sel.value || LIVE;
    sel.replaceChildren(h('option', { value: LIVE }, 'Live scope'),
      ...[...exposures].reverse().map((ex) => h('option', { value: String(ex.id) },
        `Exposure #${ex.id} · ${SITES[ex.site].label} · ${ex.layers} layers · ${ex.minutes} min`)));
    sel.value = read(now) ?? LIVE;
  };
  return ctl;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  const logChanges = createEmitter();
  let quiet = false;
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const exposures = [];
  let playing = null; // { exposure, player, sim, shown }

  // ── Controls ──
  const site = siteSelect({ value: readSite(setup?.site) ?? DEFAULTS.site, onChange: () => { refreshSetup(); emit(); } });
  const layers = ironStepper({ value: readLayers(setup?.layers) ?? DEFAULTS.layers, onChange: () => { refreshSetup(); emit(); } });
  const thickness = thicknessReadout();
  const minutes = segmented({ id: 'exposureMinutes', label: 'Exposure length',
    options: EXPOSURE_MINUTES.map((m) => ({ value: m, label: `${m} min` })),
    value: readMinutes(setup?.exposureMinutes) ?? DEFAULTS.exposureMinutes, read: readMinutes, onChange: emit });
  const mask = toggle({ id: 'mask', name: 'Mask on', value: false, onChange: () => { if (!playing) drawFaceNow(); emit(); } });
  const take = button({ id: 'take', name: 'Take exposure', onClick: () => start() });
  const stop = button({ id: 'stop', name: 'Stop exposure', title: 'Stop and discard this Exposure', onClick: () => discard() });
  take.el.classList.add('mu-take');
  const view = viewSelect({ onChange: () => showView() });
  const csvStatus = h('span', { class: 'fw-hint mu-csv-status', role: 'status' });
  const downloadCsv = button({ id: 'download-csv', name: 'Download CSV', title: 'Save every Reading of every Exposure as a .csv file',
    onClick: () => download(readingsCsv(exposures), CSV_FILE) });
  const copyCsv = button({ id: 'copy-csv', name: 'Copy CSV', title: 'Copy every Reading of every Exposure, to paste into a spreadsheet',
    onClick: () => copy(readingsCsv(exposures), csvStatus) });
  const empty = h('p', { class: 'fw-hint mu-empty' }, 'No Exposures yet. Choose a length and press Take exposure.');

  const getState = () => ({
    mode: id, site: site.get(), layers: layers.get(), exposureMinutes: minutes.get(), playing: Boolean(playing), mask: mask.get(),
  });

  // ── Layout ──
  const faceCv = h('canvas', { class: 'mu-canvas', role: 'img', 'aria-label': 'The oscilloscope face: live traces, or the masked face while an Exposure plays' });
  const clockOut = h('span', { class: 'mu-clock', role: 'status', 'aria-label': 'Clock' }, '--:--');
  const counterOut = h('span', { class: 'mu-register', role: 'status', 'aria-label': 'Counter' }, register(0));
  const schematicCv = h('canvas', { class: 'mu-canvas', role: 'img',
    'aria-label': 'The apparatus: iron pile, scintillator and photomultiplier, amplifier and discriminator to the trigger, delay cable to the vertical input, camera, counting photomultiplier and register' });
  const schematic = createSchematic(schematicCv);
  const faceNote = h('span', { class: 'mu-face-note' });
  const readingsHolder = h('div', { class: 'mu-readings-holder' });
  const readingsSection = section('Readings', readingsHolder);
  const liveSection = section('Live view', mask.el);
  const photoView = h('div', { class: 'fw-display mu-photo-view', 'data-display': 'photo', hidden: '' });
  const bench = h('div', { class: 'mu-bench' },
    h('div', { class: 'fw-display mu-face', 'data-display': 'face' },
      h('div', { class: 'mu-face-screen' }, faceCv),
      h('div', { class: 'mu-face-readouts' },
        h('span', {}, 'clock ', clockOut), faceNote, h('span', {}, 'counter ', counterOut))),
    h('div', { class: 'fw-display mu-schematic', 'data-display': 'schematic' }, schematicCv));
  const root = h('div', { class: 'fw-tool mu-tool', 'data-tool': 'muons', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Detector',
        h('p', { class: 'fw-hint mu-hint' }, 'Work out the iron in Detector setup first, then set the same Site and iron here.'),
        site.el, layers.el, thickness.el),
      liveSection,
      section('Exposure', minutes.el, h('div', { class: 'mu-take-row' }, take.el, stop.el)),
      section('Exposures', view.el, empty),
      readingsSection,
      section('Export', h('div', { class: 'mu-csv' }, downloadCsv.el, copyCsv.el, csvStatus))),
    h('div', { class: 'fw-displays' }, h('div', { class: 'mu-scope-displays' }, bench, photoView)));
  container.append(root);

  let fontFamily = 'system-ui, sans-serif';
  const readTheme = () => { const colors = plotTheme(root); fontFamily = colors.font.family; schematic.setTheme(colors); };
  const showCount = (n) => { counterOut.textContent = register(n); schematic.setRegister(n); };

  // ── Drawing ──
  /** Clear the face canvas and draw on it at the face's scale. */
  const paintFace = (paint) => {
    const { ctx, k, x0, y0 } = prepFace(faceCv);
    ctx.translate(x0, y0);
    paint(ctx, k);
  };
  let live = { traces: [], now: 0 }; // the live view's last frame
  const drawFaceNow = (sim = 0) => paintFace((ctx, k) => (playing
    ? drawFace(ctx, k, playing.exposure.events, { look: 'phosphor', upTo: sim, font: fontFamily })
    : drawLiveFace(ctx, k, live.traces, { now: live.now, persist: PERSIST_S, mask: mask.get(), font: fontFamily })));
  // The live view: real-time traces whenever no Exposure plays and the bench is in view; it adds to no counter.
  const livePlayer = playLive(faceCv, {
    setup: () => ({ site: site.get(), layers: layers.get() }),
    onTrace: (tr) => schematic.pulse(tr),
    draw(traces, now) { live = { traces, now }; drawFaceNow(); },
  });
  const stopLive = () => { livePlayer.stop(); live = { traces: [], now: 0 }; schematic.clear(); };
  const cards = new Map(); // exposure id → its photo card
  const shownCard = () => cards.get(Number(view.get()));
  function draw() { drawFaceNow(playing?.sim ?? 0); schematic.draw(); shownCard()?.draw(); }

  // ── Views ──
  function showView() {
    const card = shownCard();
    bench.hidden = Boolean(card);
    photoView.hidden = !card;
    readingsSection.hidden = !card;
    liveSection.hidden = Boolean(card);
    photoView.replaceChildren(...(card ? [card.el] : []));
    readingsHolder.replaceChildren(...(card ? [card.readings] : []));
    if (card) { stopLive(); card.draw(); } else { draw(); if (!playing) livePlayer.start(); }
  }

  // A Reading typed or deleted, or the graticule moved: the Log changed.
  const onCardChange = () => logChanges.emit();
  const addCard = (exposure) => cards.set(exposure.id,
    photoCard(exposure, { caption: stampOf(exposure), font: () => fontFamily, onChange: onCardChange }));

  // ── Exposures ──
  function refreshPlaying() {
    take.el.hidden = Boolean(playing);
    stop.el.hidden = !playing;
    empty.hidden = exposures.length > 0;
    faceNote.textContent = playing ? `${playing.exposure.minutes}-min Exposure at ${SITES[playing.exposure.site].label}`
      : `live · ${THROUGH_RATE[site.get()]} traces/s`;
  }

  function start() {
    if (playing) return;
    view.set(LIVE);
    stopLive();
    const seed = randomSeed();
    const exposure = makeExposure(generateExposure({ site: site.get(), layers: layers.get(), minutes: minutes.get(), random: seededRandom(seed) }),
      exposures.reduce((m, e) => Math.max(m, e.id), 0) + 1, seed);
    playing = { exposure, sim: 0, shown: 0 };
    playing.player = playExposure(exposure, {
      onFrame(sim, shown) {
        playing.sim = sim;
        if (!bench.hidden) drawFaceNow(sim);
        clockOut.textContent = clock(sim);
        exposure.events.slice(playing.shown, shown).forEach((ev) => schematic.pulse(ev));
        playing.shown = shown;
        showCount(shown);
      },
      onDone() {
        exposures.push(exposure);
        addCard(exposure);
        playing = null;
        refreshPlaying();
        view.setOptions(exposures);
        view.set(String(exposure.id));
        emit();
        logChanges.emit();
      },
    });
    clockOut.textContent = clock(0);
    showCount(0);
    refreshPlaying();
    emit();
  }

  function discard() {
    if (!playing) return;
    playing.player.stop();
    playing = null;
    refreshPlaying();
    clockOut.textContent = '--:--';
    showCount(0);
    schematic.clear();
    showView();
    emit();
  }

  function refreshSetup() {
    thickness.update(layers.get());
    refreshPlaying();
    schematic.setLayers(layers.get());
  }

  const stopResizing = redrawOnResize(root, draw);
  readTheme();
  refreshSetup();
  view.setOptions(exposures);
  showView();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([site, layers, mask, minutes, take, stop, view, downloadCsv, copyCsv]),
    displays: [
      { id: 'face', label: 'Scope face', snapshot: snapshotOf(faceCv, draw) },
      { id: 'schematic', label: 'Apparatus schematic', snapshot: snapshotOf(schematicCv, draw) },
      { id: 'photo', label: 'Exposure photo', snapshot: async () => { draw(); return photoView.querySelector('canvas')?.toDataURL('image/png') ?? ''; } },
    ],
    log: {
      entries: () => exposures.map(entryOf),
      describe: () => structuredClone(LOG_INFO),
      onChange: (fn) => logChanges.on(fn),
      restore(entries) {
        discard();
        const seen = new Set();
        const read = (Array.isArray(entries) ? entries : []).map(readExposure)
          .filter((ex) => ex && !seen.has(ex.id) && seen.add(ex.id));
        exposures.splice(0, exposures.length, ...read);
        cards.clear();
        read.forEach(addCard);
        view.setOptions(exposures);
        refreshPlaying();
        showView();
        logChanges.emit();
      },
    },
    serialize: () => ({ site: site.get(), layers: layers.get(), exposureMinutes: minutes.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        restoreSetup(saved, [['site', site, readSite], ['layers', layers, readLayers], ['exposureMinutes', minutes, readMinutes]]);
      } finally {
        quiet = false;
      }
      refreshSetup();
      emit();
    },
    resize: () => { readTheme(); draw(); },
    destroy() {
      playing?.player.stop();
      playing = null;
      livePlayer.destroy();
      schematic.destroy();
      stopResizing();
      changes.clear();
      logChanges.clear();
      root.remove();
    },
  };
}
