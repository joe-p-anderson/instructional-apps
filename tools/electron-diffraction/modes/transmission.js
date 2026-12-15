// Electron Diffraction Tool, Transmission Mode: a beam of 2–5 kV electrons through a very thin
// graphite Flake onto a flat detector. The student picks a spot to see which planes make it,
// turns the Flake and watches its spots sweep arcs, and raises the voltage to shrink the
// pattern. Qualitative: no ruler, and no values for λ, θ or ring size (the tube's result stays
// at the tube); only the picked planes' spacing d is named.
//
// Setup: { V, rotation, reflection, spot } (any).
//   V the accelerating voltage in kV, 2–5 in steps of 0.05 (3; the range is the engine's
//   GRAPHITE.volts); rotation the Flake's turn about the beam in degrees, 0–360 (0); reflection
//   the picked spot's reflection, '10', '11' or '20' ('10'); spot which of its six spots, 0–5 (0),
//   counted counterclockwise from the first.
// State: mode ('transmission') and the Setup keys.
// Controls (sections of the side column):
//   Beam: 'V' (slider, kV). Changing V clears the spot trails.
//   Flake: 'rotation' (slider; the Flake also turns by dragging it in the Flake view), and a note
//     that the Flake is very thin, which is why it shows all its spots at once.
//   Picked spot: 'reflection' ((10), (11), (20) buttons); 'spot' (the pick on the detector: click
//     a spot, or focus the detector and use the arrow keys: ←/→ around a ring, ↑/↓ between rings).
// Displays: one .fw-display holding two panes side by side (stacked when narrow):
//   'flake'     the Flake along the beam (../flake.js), its picked planes and their spacing d;
//   'detector'  the spots (../detector.js); the picked one circled in orange. While the Flake
//     turns, its spots leave arcs that fade over 5 s (blue; orange for the picked spot).
//   A polite live region names the picked spot and its spacing.
//   Not saved: the spot trails.
// serialize() is the Setup keys; restore() ignores what it can't read.
//
// Seams: the physics is ../engine.js (GRAPHITE, flakeSpots, reflection). Ticket 08 adds the
// number of Flakes, the mosaic and the side view strip below the two panes.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { h, section, slider, themeVars, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, redrawOnResize } from '../../../framework/v1/canvas.js';
import { fixed } from '../../../framework/v1/format.js';
import { GRAPHITE, flakeSpots, reflection as reflectionOf } from '../engine.js';
import { drawDetector, spotAt } from '../detector.js';
import { drawFlake } from '../flake.js';

export const id = 'transmission';
export const title = 'Transmission';
export const setupKeys = ['V', 'rotation', 'reflection', 'spot'];

const KV = { min: GRAPHITE.volts.min / 1000, max: GRAPHITE.volts.max / 1000, step: 0.05 };
const REFLECTIONS = GRAPHITE.reflections;
const DEFAULTS = { V: 3, rotation: 0, reflection: '10', spot: 0 };
const FADE = 5; // s, for a spot trail to fade
const BIN = 0.5; // degrees of rotation per trail bin

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  V: { label: 'Accelerating voltage V', unit: 'kV' },
  rotation: { label: 'Flake rotation', unit: '°' },
  reflection: { label: 'Picked reflection (hk)', unit: '' },
  spot: { label: 'Picked spot of its six (0–5, counterclockwise)', unit: '' },
};

const number = (v) => (readsAsNumber(v) ? Number(v) : NaN);
const inRange = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const mod = (x, m) => ((x % m) + m) % m;
const readV = (v) => { const n = number(v); return inRange(n, KV.min, KV.max) ? Math.round(n / KV.step) * KV.step : null; };
const readRotation = (v) => { const n = number(v); return inRange(n, 0, 360) ? Math.round(n * 10) / 10 : null; };
const readReflection = (v) => (REFLECTIONS.includes(String(v)) ? String(v) : null);
const readSpot = (v) => { const n = number(v); return Number.isInteger(n) && n >= 0 && n < 6 ? n : null; };
const tidyV = (v) => Number(v.toFixed(2));

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const s = {
    V: tidyV(readV(setup?.V) ?? DEFAULTS.V),
    rotation: readRotation(setup?.rotation) ?? DEFAULTS.rotation,
    reflection: readReflection(setup?.reflection) ?? DEFAULTS.reflection,
    spot: readSpot(setup?.spot) ?? DEFAULTS.spot,
  };

  const getState = () => ({ mode: id, V: s.V, rotation: s.rotation, reflection: s.reflection, spot: s.spot });
  const emit = () => { if (!quiet) changes.emit(getState()); };

  // ── Spot trails: when each bin of rotation was last passed (0: never). Not saved. ──
  const now = () => performance.now() / 1000;
  const trail = { own: new Float64Array(60 / BIN), picked: new Float64Array(360 / BIN) };
  function leaveTrail(from, to) {
    const t = now(); const n = Math.ceil(Math.abs(to - from) / BIN);
    for (let i = 0; i <= n; i++) {
      const r = from + ((to - from) * i) / (n || 1);
      trail.own[Math.floor(mod(r, 60) / BIN)] = t;
      trail.picked[Math.floor(mod(r, 360) / BIN)] = t;
    }
  }
  const clearTrails = () => { trail.own.fill(0); trail.picked.fill(0); };
  /** Runs of neighbouring bins with the same (rounded) visibility: [from°, to°, visibility]. */
  function runs(bins) {
    const out = []; const t = now();
    bins.forEach((at, i) => {
      const v = at ? Math.ceil(Math.max(0, 1 - (t - at) / FADE) * 12) / 12 : 0;
      const last = out.at(-1);
      if (!v) return;
      if (last && last[2] === v && last[1] === i * BIN) last[1] = (i + 1) * BIN;
      else out.push([i * BIN, (i + 1) * BIN, v]);
    });
    return out;
  }

  // ── Controls ──
  const V = slider({ id: 'V', label: 'Voltage <i>V</i>', name: 'Voltage V', unit: 'kV', min: KV.min, max: KV.max, step: KV.step,
    value: s.V, reset: DEFAULTS.V, decimals: 2,
    onChange: (v) => {
      const n = tidyV(readV(v) ?? s.V);
      if (n !== v) { V.set(n); return; }
      if (n === s.V) return;
      s.V = n;
      clearTrails();
      changed();
    } });

  let dragging = false;
  const rotation = slider({ id: 'rotation', label: 'Rotation', name: 'Rotation', unit: '°', min: 0, max: 360, step: 1,
    value: s.rotation, reset: DEFAULTS.rotation, decimals: 0,
    onChange: (v) => {
      const n = Math.round(v * 10) / 10;
      if (n === s.rotation) return;
      if (!dragging && !quiet) leaveTrail(s.rotation, n);
      s.rotation = n;
      changed();
    } });

  function pick(r, k) {
    const k6 = mod(k, 6);
    if (r !== s.reflection || k6 !== s.spot) trail.picked.fill(0);
    s.reflection = r;
    s.spot = k6;
    syncReflection();
    changed();
  }
  const reflectionButtons = REFLECTIONS.map((r) => h('button', { type: 'button', onclick: () => { if (!reflection.isLocked()) pick(r, s.spot); } }, `(${r})`));
  const syncReflection = () => reflectionButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(REFLECTIONS[i] === s.reflection)));
  const reflectionEl = h('div', { role: 'group', 'aria-label': 'Reflection' },
    h('span', { class: 'ed-name' }, 'Reflection'), h('div', { class: 'ed-seg' }, reflectionButtons));
  const reflection = createControl({ id: 'reflection', label: 'Reflection', el: reflectionEl, get: () => s.reflection,
    set: (v) => { const r = readReflection(v); if (r) pick(r, s.spot); } });
  const spot = createControl({ id: 'spot', label: 'Picked spot', get: () => s.spot,
    set: (v) => { const k = readSpot(v); if (k !== null) pick(s.reflection, k); },
    onLock: (locked) => detCv.setAttribute('aria-disabled', String(locked)) });

  // ── Displays ──
  const pane = (cls, name, sub, attrs) => {
    const cv = h('canvas', attrs);
    return { cv, el: h('div', { class: `ed-view ${cls}`, 'data-display': cls.replace('ed-', '') }, h('h2', {}, name, h('span', {}, ` ${sub}`)), cv) };
  };
  const flakeP = pane('ed-flake', 'Flake', 'along the beam; drag to turn', { role: 'img', 'aria-label': 'Flake view' });
  const detP = pane('ed-detector', 'Detector', 'pick a spot', { tabindex: '0', role: 'application',
    'aria-label': 'Detector. Left and right arrows move around a ring of spots, up and down move between rings.' });
  const flakeCv = flakeP.cv; const detCv = detP.cv;
  const say = h('div', { class: 'fw-sr-only', 'aria-live': 'polite' });

  const root = h('div', { class: 'fw-tool ed-tool', 'data-tool': 'electron-diffraction', 'data-mode': id },
    toolStylesheet(new URL('../electron-diffraction.css', import.meta.url)),
    h('div', { class: 'fw-controls' },
      section('Beam', V.el),
      section('Flake', rotation.el,
        h('p', { class: 'fw-hint' }, 'The Flake is one very thin graphite crystal, which is why it shows all its spots at once.')),
      section('Picked spot', reflectionEl,
        h('p', { class: 'fw-hint' }, 'Or pick a spot on the detector: click it, or use the arrow keys.'))),
    h('div', { class: 'fw-displays' }, h('div', { class: 'fw-display ed-main ed-transmission' },
      h('div', { class: 'ed-grid' }, flakeP.el, detP.el), say)));
  container.append(root);

  // ── Drawing, coalesced to one frame; it keeps going while the trails fade ──
  let colors = null;
  const readTheme = () => {
    colors = { ...themeVars(root, { ink: '--fw-text', blue: '--fw-blue', orange: '--fw-orange', paper: '--fw-paper', font: '--fw-font' }),
      rust: '#A34700', det: [20, 23, 26], light: [250, 244, 226], picked: [255, 165, 60], own: '143,193,255' };
  };
  let flakeGeo = null; let detGeo = null; let frame = 0;
  const spots = () => flakeSpots(s.V * 1000, s.rotation);
  function draw() {
    frame = 0;
    const r = reflectionOf(s.reflection);
    const unturned = flakeSpots(s.V * 1000, 0).find((p) => p.reflection === s.reflection && p.k === s.spot);
    flakeGeo = drawFlake(flakeCv, { a: GRAPHITE.a, rotation: s.rotation, reflection: r, angle: unturned.angle }, colors) ?? flakeGeo;
    const own = runs(trail.own);
    detGeo = drawDetector(detCv, { spots: spots(), picked: { reflection: s.reflection, k: s.spot }, rotation: s.rotation,
      halfAngle: GRAPHITE.detectorHalfAngle, trails: { own, picked: runs(trail.picked) } }, colors) ?? detGeo;
    flakeCv.setAttribute('aria-label', `Flake view: graphite turned ${fixed(s.rotation, 0)} degrees, its (${s.reflection}) planes ${fixed(r.d, 3)} nm apart highlighted`);
    const text = `Picked spot (${s.reflection}), number ${s.spot + 1} of 6. Its planes are ${fixed(r.d, 3)} nm apart.`;
    if (say.textContent !== text) say.textContent = text;
    if (own.length) redraw(); // only the trails are changing
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }
  function changed() { redraw(); emit(); }

  // ── Turning the Flake by dragging it ──
  const local = (e) => { const b = e.currentTarget.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const angleAt = (e) => { const [x, y] = local(e); return (Math.atan2(flakeGeo.cy - y, x - flakeGeo.cx) * 180) / Math.PI; };
  let lastAngle = 0;
  flakeCv.addEventListener('pointerdown', (e) => {
    if (e.button || !flakeGeo || rotation.isLocked()) return;
    e.preventDefault();
    flakeCv.setPointerCapture(e.pointerId);
    dragging = true;
    lastAngle = angleAt(e);
  });
  flakeCv.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const a = angleAt(e); const step = mod(a - lastAngle + 180, 360) - 180;
    lastAngle = a;
    leaveTrail(s.rotation, s.rotation + step);
    rotation.set(mod(s.rotation + step, 360));
  });
  for (const type of ['pointerup', 'pointercancel']) flakeCv.addEventListener(type, () => { dragging = false; });

  // ── Picking a spot on the detector ──
  detCv.addEventListener('pointerdown', (e) => {
    if (!detGeo || spot.isLocked()) return;
    const [x, y] = local(e);
    const p = spotAt(detGeo, spots(), x, y);
    if (p) pick(p.reflection, p.k);
  });
  detCv.addEventListener('keydown', (e) => {
    const i = REFLECTIONS.indexOf(s.reflection);
    const moves = { ArrowLeft: [i, s.spot + 1], ArrowRight: [i, s.spot - 1],
      ArrowUp: [Math.min(REFLECTIONS.length - 1, i + 1), s.spot], ArrowDown: [Math.max(0, i - 1), s.spot] };
    if (!moves[e.key] || spot.isLocked()) return;
    e.preventDefault();
    const [r, k] = moves[e.key];
    pick(REFLECTIONS[r], k);
  });

  readTheme();
  syncReflection();
  const stopResizing = [flakeCv, detCv].map((cv) => redrawOnResize(cv, redraw));
  redraw();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([V, rotation, reflection, spot]),
    displays: [
      { id: 'flake', label: 'Flake view', snapshot: canvasSnapshot(flakeCv, draw) },
      { id: 'detector', label: 'Detector', snapshot: canvasSnapshot(detCv, draw) },
    ],
    serialize: () => ({ V: s.V, rotation: s.rotation, reflection: s.reflection, spot: s.spot }),
    restore(saved = {}) {
      quiet = true;
      try {
        const v = readV(saved?.V);
        if (v !== null) { s.V = tidyV(v); V.set(s.V); }
        const r = readRotation(saved?.rotation);
        if (r !== null) { rotation.set(r); s.rotation = r; }
        const refl = readReflection(saved?.reflection);
        if (refl !== null) s.reflection = refl;
        const k = readSpot(saved?.spot);
        if (k !== null) s.spot = k;
        syncReflection();
        clearTrails();
      } finally {
        quiet = false;
      }
      changed();
    },
    resize: () => { readTheme(); redraw(); },
    destroy() {
      cancelAnimationFrame(frame);
      stopResizing.forEach((stop) => stop());
      changes.clear();
      root.remove();
    },
  };
}
