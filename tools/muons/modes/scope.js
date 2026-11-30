// Muon Time Dilation Tool, Oscilloscope Mode: the student watches the scope live, takes Exposures of
// the masked scope face and collects them as Fig. 5-style photos.
//
// Setup: { site, layers, exposureMinutes } (any; DEFAULTS below). site and layers as in Detector
//   setup (each Mode keeps its own State); exposureMinutes is 1, 2, 5 or 10.
// State: mode ('scope'), site, layers, exposureMinutes, running (an Exposure is playing), mask (the
//   live view's Mask on toggle), and
//   exposures: [{ id, site, layers, minutes, counter, events, gratY, readings }], oldest first,
//   each stamped with the Site, iron and length in force when it was taken, with its graticule
//   offset (divisions down the face) and the student's Readings (µs; null for a blank row).
//   Changing the Site or iron keeps them.
// Controls (a toolbar along the top): 'site', 'layers' (the iron stepper), 'mask' (Mask on: the
//   live view previews the masked Fig. 4(c) face; off by default), 'exposureMinutes'
//   (1 / 2 / 5 / 10 min buttons, aria-pressed), 'take' (Take exposure) and 'stop' (Stop exposure;
//   a stopped Exposure is discarded). Only one Exposure runs at a time: 'take' is hidden while one
//   plays and 'stop' otherwise. A banner sends the student to Detector setup for the iron.
//   Over the Exposure list: 'download-csv' (Download CSV) and 'copy-csv' (Copy CSV), every
//   Reading of every Exposure as ../csv.js readingsCsv text.
// Displays: 'face' (the scope face: the live view whenever no Exposure plays, real-time traces at
//   the Site's through-going rate with ~0.1 s persistence (../live.js, ../live-run.js), and the
//   masked face while one does, with the simulated clock and the counter as statuses 'Clock' and
//   'Counter'; the live view adds to no counter and stops while an Exposure plays) and
//   'schematic' (the apparatus after Fig. 2, ../schematic.js: its pile follows the iron stepper,
//   each live trace and each event of a playing Exposure runs down its chain, and its register
//   shows the counter) side by side in the bench (.mu-bench), and 'exposures' (the Exposure list:
//   one photo per Exposure, newest first, captioned with its stamp and counter total, with the
//   graticule over it and its Readings table beside it: ../photo-card.js).
// serialize() is { site, layers, exposureMinutes }; restore() ignores what it can't read. The
// share link carries only those, so the Exposures autosave in a store of the Mode's own
// (../exposure-store.js; mount's third argument { storage } swaps localStorage for tests).
//
// Seams: the schematic takes pulse(event) and setRegister(n) from whatever plays the events (the
// live view and the Exposure animation); each photo card (.mu-exposure, data-exposure-id) is
// ../photo-card.js; the animation is exposure-run.js and the drawing face.js. The physics is the
// engine's (../engine.js, ../exposure.js, ../live.js).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, metric, select, toggle } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { SITES, SITE_IDS, THROUGH_RATE, ironOf, readLayers, readSite } from '../engine.js';
import { EXPOSURE_MINUTES, generateExposure } from '../exposure.js';
import { ironStepper } from '../controls.js';
import { GRATICULE, drawFace, drawLiveFace, faceScale } from '../face.js';
import { photoCard } from '../photo-card.js';
import { exposureStore } from '../exposure-store.js';
import { readingsCsv } from '../csv.js';
import { playExposure } from '../exposure-run.js';
import { PERSIST_S, runLive } from '../live-run.js';
import { createSchematic } from '../schematic.js';
import { prepCanvas, redrawOnResize, snapshotOf, toolStyles } from '../draw.js';

export const id = 'scope';
export const title = 'Oscilloscope';
export const setupKeys = ['site', 'layers', 'exposureMinutes'];

const DEFAULTS = { site: 'summit', layers: 10, exposureMinutes: 10 };
const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  site: { label: 'Site', unit: '' },
  layers: { label: 'Iron layers (3 in each)', unit: '' },
  exposureMinutes: { label: 'Exposure length', unit: 'min' },
  running: { label: 'An Exposure is playing', unit: '' },
  mask: { label: 'Mask on in the live view', unit: '' },
  exposures: { label: 'Exposures (each with its graticule offset gratY, divisions, and Readings, µs)', unit: '' },
};

const readMinutes = (v) => (EXPOSURE_MINUTES.includes(Number(v)) ? Number(v) : null);
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const register = (n) => String(n).padStart(5, '0');
const FACE_BG = '#111';

/** The stamp on a photo: Site, iron, length and counter total. */
export const stampOf = (ex) => {
  const iron = ironOf(ex.layers);
  return `#${ex.id} · ${SITES[ex.site].label} · ${ex.layers} layers (${iron.ft.toFixed(2)} ft) · ${ex.minutes} min · counter ${ex.counter}`;
};

/** The Exposure length buttons: 1, 2, 5, 10 min (aria-pressed; the page's Mode tabs are the tabs). */
function lengthSwitch({ value, onChange }) {
  let current = value;
  const buttons = EXPOSURE_MINUTES.map((m) => {
    const b = h('button', { type: 'button', class: 'fw-button mu-seg', 'data-minutes': String(m) }, `${m} min`);
    b.addEventListener('click', () => set(m));
    return b;
  });
  const el = h('div', { class: 'mu-segs', role: 'group', 'aria-label': 'Exposure length' },
    h('span', { class: 'mu-toolbar-label' }, 'Length'), ...buttons);
  const refresh = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.minutes) === current)));
  function set(v) { const m = readMinutes(v); if (m === null) return; current = m; refresh(); onChange(current); }
  refresh();
  return createControl({ id: 'exposureMinutes', label: 'Exposure length', el, get: () => current, set });
}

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

export function mount(container, setup = {}, { storage } = {}) {
  const changes = createEmitter();
  let quiet = false;
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const store = exposureStore(storage);
  const exposures = store.load();
  const saveExposures = () => store.save(exposures);
  let run = null; // { exposure, player }

  // ── Controls ──
  const site = select({ id: 'site', name: 'Site', label: 'Site',
    options: SITE_IDS.map((s) => ({ value: s, label: SITES[s].label })),
    value: readSite(setup?.site) ?? DEFAULTS.site, onChange: () => { refreshSetup(); emit(); } });
  const layers = ironStepper({ value: readLayers(setup?.layers) ?? DEFAULTS.layers, onChange: () => { refreshSetup(); emit(); } });
  const thickness = metric({ name: 'Iron thickness', label: 'Thickness',
    format: ({ ft, gcm2 }) => `${ft.toFixed(2)} ft · ${gcm2.toFixed(0)} g/cm²` });
  const minutes = lengthSwitch({ value: readMinutes(setup?.exposureMinutes) ?? DEFAULTS.exposureMinutes, onChange: emit });
  const mask = toggle({ id: 'mask', name: 'Mask on', value: false, onChange: () => { if (!run) drawFaceNow(); emit(); } });
  const take = button({ id: 'take', name: 'Take exposure', onClick: () => start() });
  const stop = button({ id: 'stop', name: 'Stop exposure', title: 'Stop and discard this Exposure', onClick: () => discard() });
  take.el.classList.add('mu-take');
  const csvStatus = h('span', { class: 'fw-hint mu-csv-status', role: 'status' });
  const downloadCsv = button({ id: 'download-csv', name: 'Download CSV', title: 'Save every Reading of every Exposure as a .csv file',
    onClick: () => download(readingsCsv(exposures), CSV_FILE) });
  const copyCsv = button({ id: 'copy-csv', name: 'Copy CSV', title: 'Copy every Reading of every Exposure, to paste into a spreadsheet',
    onClick: () => copy(readingsCsv(exposures), csvStatus) });
  const banner = h('p', { class: 'fw-hint mu-banner' },
    'Work out the iron in Detector setup first, from the range and speed graphs, then set the same Site and iron here.');

  const getState = () => ({
    mode: id, site: site.get(), layers: layers.get(), exposureMinutes: minutes.get(), running: Boolean(run), mask: mask.get(),
    exposures: exposures.map((e) => structuredClone(e)),
  });

  // ── Layout ──
  const faceCv = h('canvas', { class: 'mu-canvas', role: 'img', 'aria-label': 'The oscilloscope face: live traces, or the masked face while an Exposure plays' });
  const clockOut = h('span', { class: 'mu-clock', role: 'status', 'aria-label': 'Clock' }, '--:--');
  const counterOut = h('span', { class: 'mu-register', role: 'status', 'aria-label': 'Counter' }, register(0));
  const schematicCv = h('canvas', { class: 'mu-canvas', role: 'img',
    'aria-label': 'The apparatus: iron pile, scintillator and photomultiplier, amplifier and discriminator to the trigger, delay cable to the vertical input, camera, counting photomultiplier and register' });
  const schematic = createSchematic(schematicCv);
  const runNote = h('span', { class: 'fw-hint mu-run-note' });
  const list = h('div', { class: 'mu-exposure-list' });
  const empty = h('p', { class: 'fw-hint mu-empty' }, 'No Exposures yet. Choose a length and press Take exposure.');
  const root = h('div', { class: 'fw-tool mu-tool', 'data-tool': 'muons', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls mu-toolbar' }, banner, site.el, layers.el, thickness.el, mask.el, minutes.el, take.el, stop.el),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'mu-scope-displays' },
        h('div', { class: 'mu-bench' },
          h('div', { class: 'fw-display mu-face', 'data-display': 'face' },
            h('div', { class: 'mu-face-screen' }, faceCv),
            h('div', { class: 'mu-face-readouts' },
              h('span', {}, 'clock ', clockOut), runNote, h('span', {}, 'counter ', counterOut))),
          h('div', { class: 'fw-display mu-schematic', 'data-display': 'schematic' }, schematicCv)),
        h('div', { class: 'fw-display mu-exposures', 'data-display': 'exposures' },
          h('div', { class: 'mu-list-head' }, h('h3', { class: 'mu-list-title' }, 'Exposures'), downloadCsv.el, copyCsv.el, csvStatus),
          empty, list))));
  container.append(root);

  let fontFamily = 'system-ui, sans-serif';
  const readTheme = () => { const colors = plotTheme(root); fontFamily = colors.font.family; schematic.setTheme(colors); };
  const showCount = (n) => { counterOut.textContent = register(n); schematic.setRegister(n); };

  // ── Drawing ──
  function drawOnto(cv, events, opts) {
    const { ctx, W, H } = prepCanvas(cv, FACE_BG);
    const { k, x0, y0 } = faceScale(W, H);
    ctx.translate(x0, y0);
    return drawFace(ctx, k, events, { font: fontFamily, ...opts });
  }
  let live = { traces: [], now: 0 }; // the live view's last frame
  function drawLiveNow() {
    const { ctx, W, H } = prepCanvas(faceCv, FACE_BG);
    const { k, x0, y0 } = faceScale(W, H);
    ctx.translate(x0, y0);
    drawLiveFace(ctx, k, live.traces, { now: live.now, persist: PERSIST_S, mask: mask.get(), font: fontFamily });
  }
  const drawFaceNow = (sim = 0) => (run
    ? drawOnto(faceCv, run.exposure.events, { look: 'phosphor', upTo: sim })
    : drawLiveNow());
  // The live view: real-time traces whenever no Exposure plays; it adds to no counter.
  const liveRun = runLive(faceCv, {
    setup: () => ({ site: site.get(), layers: layers.get() }),
    onTrace: (tr) => schematic.pulse(tr),
    draw(traces, now) { live = { traces, now }; drawLiveNow(); },
  });
  const stopLive = () => { liveRun.stop(); live = { traces: [], now: 0 }; schematic.clear(); };
  const cards = new Map(); // exposure id → its photo card
  function draw() { drawFaceNow(run?.sim ?? 0); schematic.draw(); cards.forEach((c) => c.draw()); }

  // A Reading typed or the graticule moved: keep it, and publish the State.
  const onCardChange = () => { saveExposures(); emit(); };

  function renderList() {
    cards.clear();
    for (const ex of exposures) cards.set(ex.id, photoCard(ex, { caption: stampOf(ex), font: () => fontFamily, onChange: onCardChange }));
    list.replaceChildren(...[...exposures].reverse().map((ex) => cards.get(ex.id).el));
    empty.hidden = exposures.length > 0;
    cards.forEach((c) => c.draw());
  }

  // ── Exposures ──
  function refreshRun() {
    take.el.hidden = Boolean(run);
    stop.el.hidden = !run;
    runNote.textContent = run ? `${run.exposure.minutes}-min Exposure at ${SITES[run.exposure.site].label}`
      : `live · ${THROUGH_RATE[site.get()]} traces/s`;
  }

  function start() {
    if (run) return;
    stopLive();
    const exposure = generateExposure({ site: site.get(), layers: layers.get(), minutes: minutes.get(), random: Math.random });
    exposure.id = exposures.reduce((m, e) => Math.max(m, e.id), 0) + 1;
    run = { exposure, sim: 0, shown: 0 };
    run.player = playExposure(exposure, {
      onFrame(sim, shown) {
        run.sim = sim;
        drawFaceNow(sim);
        clockOut.textContent = clock(sim);
        exposure.events.slice(run.shown, shown).forEach((ev) => schematic.pulse(ev));
        run.shown = shown;
        showCount(shown);
      },
      onDone() {
        const { id: exId, site: s, layers: n, minutes: m, counter, events } = run.exposure;
        exposures.push({ id: exId, site: s, layers: n, minutes: m, counter, events, gratY: GRATICULE.y, readings: [] });
        saveExposures();
        run = null;
        refreshRun();
        renderList();
        drawFaceNow();
        liveRun.start();
        emit();
      },
    });
    clockOut.textContent = clock(0);
    showCount(0);
    refreshRun();
    emit();
  }

  function discard() {
    if (!run) return;
    run.player.stop();
    run = null;
    refreshRun();
    clockOut.textContent = '--:--';
    showCount(0);
    schematic.clear();
    drawFaceNow();
    liveRun.start();
    emit();
  }

  function refreshSetup() {
    thickness.update(ironOf(layers.get()));
    refreshRun();
    schematic.setLayers(layers.get());
  }

  const stopResizing = redrawOnResize(root, draw);
  readTheme();
  refreshSetup();
  refreshRun();
  renderList();
  draw();
  liveRun.start();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([site, layers, mask, minutes, take, stop, downloadCsv, copyCsv]),
    displays: [
      { id: 'face', label: 'Scope face', snapshot: snapshotOf(faceCv, draw) },
      { id: 'schematic', label: 'Apparatus schematic', snapshot: snapshotOf(schematicCv, draw) },
      { id: 'exposures', label: 'Exposures', snapshot: async () => list.querySelector('canvas')?.toDataURL('image/png') ?? '' },
    ],
    serialize: () => ({ site: site.get(), layers: layers.get(), exposureMinutes: minutes.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        const s = readSite(saved?.site); if (s !== null) site.set(s);
        const n = readLayers(saved?.layers); if (n !== null) layers.set(n);
        const m = readMinutes(saved?.exposureMinutes); if (m !== null) minutes.set(m);
      } finally {
        quiet = false;
      }
      refreshSetup();
      emit();
    },
    resize: () => { readTheme(); draw(); },
    destroy() {
      run?.player.stop();
      run = null;
      liveRun.destroy();
      schematic.destroy();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
