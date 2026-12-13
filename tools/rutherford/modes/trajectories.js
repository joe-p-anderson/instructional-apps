// Rutherford Scattering Tool, Trajectories Mode: the classical model. The student picks a beam, a
// target nucleus and K, sets the impact parameter b and fires one projectile at a point nucleus;
// its hyperbola is drawn, with θ and r_min read out, and the θ(b) plot shows the whole curve.
//
// Setup: { beam, target, K, b, zoom } (any; DEFAULTS below).
//   beam 'p' | 'alpha' | 'C12' | 'O16'; target 'Au' | 'Ag' | 'Cu' | 'Al' | 'C' (../particles-interim.js);
//   K the beam's kinetic energy, 0.5–100 MeV; b the impact parameter, fm (0 up to ZOOM.max);
//   zoom the view's visible half-height, fm (ZOOM: about 1 Å down to 3 fm). b is also the
//   handle's range, so b clamps into zoom on zooming in, and a b beyond the view zooms out to
//   ZOOM_MARGIN × b, just enough to show it with the handle clear of the edge.
//   The target is held fixed (no recoil yet), so the lab and CM frames coincide. Ticket 08 adds
//   the Setup keys model ('point' | 'thomson') and frame ('lab' | 'cm').
// State: mode ('trajectories'), the Setup keys, and for a shot at the current b (published
//   whether or not it has been fired, and whether or not the readouts are hidden): theta (°),
//   rmin (fm, analytic) and touching (r_min < R: the path stops at the touching radius).
// Controls (side column): 'beam' (select), 'target' (select 'Target nucleus'), 'K' (slider, log,
//   MeV); 'b' (the number field 'b (fm)': typing moves the handle and aims without firing, Enter
//   fires) and 'fire' (Fire), the keyboard route; then the readouts θ and r_min, each a Revealable
//   layer ('thetaLayer' hides the θ readout and the θ(b) plot, 'rminLayer' the r_min readout;
//   ../layers.js). On the view: 'zoom' (the + / − buttons; the scroll wheel or a pinch works too).
//   The b handle on the view is mouse and touch only, not a Control of its own: it is part of
//   'b' (locking or hiding 'b' locks or hides it). Dragging it sets b and updates the field live;
//   releasing fires.
// Toolbar above the view: Frame (Lab / CM) and Shot (Single / Sheet), each showing the one choice
//   this version has (Lab, Single); CM and Sheet arrive with ticket 08, the model toggle too.
// Displays: 'view' (../trajectory-view.js): the target at the centre, the touching circle dashed
//   and labelled "touching distance R = … fm", the path drawn as it flies (about 1.8 s over the
//   part in view), a scale bar bottom-centre, + / − top-right and the touching banner top-centre
//   ("reaches the nucleus: Rutherford no longer applies"), shown when a fired shot touches: its
//   path ends on R, the projectile a disk touching the nucleus disk. 'plot' (../theta-plot.js):
//   θ against b over the visible half-height, inset bottom-right, with the shot as a dot.
// A shot stays drawn until b changes (then the view aims again and the readouts show "—"); a
// change of beam, target or K fires again at the same b.
// serialize() is the Setup keys; restore() ignores what it can't read.
//
// Seams: the physics is ../classical.js (pointNucleus); text and the scale bar ../trajectory-format.js.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, select, slider, themeVars } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { TRAJECTORY_BEAMS as BEAMS, TRAJECTORY_TARGETS as TARGETS } from '../particles-interim.js';
import { nucleusRadius, pointNucleus } from '../classical.js';
import { angleText, lengthText } from '../trajectory-format.js';
import { createTrajectoryView } from '../trajectory-view.js';
import { createThetaPlot } from '../theta-plot.js';
import { canvasSnapshot, redrawOnResize, toolStyles } from '../draw.js';

export const id = 'trajectories';
export const title = 'Trajectories';
export const setupKeys = ['beam', 'target', 'K', 'b', 'zoom'];

const K_RANGE = Object.freeze([0.5, 100]);
const ZOOM = Object.freeze({ min: 3, max: 1e5 });
const ZOOM_MARGIN = 1.1;
const DEFAULTS = Object.freeze({ beam: 'alpha', target: 'Au', K: 5, b: 30, zoom: 100 });
const FLIGHT_MS = 1800;
const NUCLEUS = '#7a1a1a'; // the nucleus: an object, the same in every theme

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  beam: { label: 'Beam', unit: '' },
  target: { label: 'Target nucleus', unit: '' },
  K: { label: 'Beam energy K', unit: 'MeV' },
  b: { label: 'Impact parameter b', unit: 'fm' },
  zoom: { label: 'View half-height (the range of b)', unit: 'fm' },
  theta: { label: 'Scattering angle θ', unit: '°' },
  rmin: { label: 'Closest approach r_min', unit: 'fm' },
  touching: { label: 'The shot reaches the nucleus (r_min < R)', unit: '' },
};

const num = (v) => (v === null || v === '' || typeof v === 'boolean' ? NaN : Number(v));
const inRange = (v, lo, hi) => { const n = num(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const readBeam = (v) => (typeof v === 'string' && Object.hasOwn(BEAMS, v) ? v : null);
const readTarget = (v) => (typeof v === 'string' && Object.hasOwn(TARGETS, v) ? v : null);
const readK = (v) => inRange(v, ...K_RANGE);
const readB = (v) => inRange(v, 0, ZOOM.max);
const readZoom = (v) => inRange(v, ZOOM.min, ZOOM.max);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fieldText = (b) => String(Number(b.toPrecision(3)));

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const emit = () => { if (!quiet) changes.emit(getState()); };
  let b = readB(setup?.b) ?? DEFAULTS.b;
  let zoom = readZoom(setup?.zoom) ?? DEFAULTS.zoom;
  if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
  let fired = null; // { b, t0 }: the shot on the view, flying until t0 + FLIGHT_MS
  let frame = 0;
  let colors = null;

  // ── Controls ──
  const onSetup = () => { if (fired) fire(); else draw(); emit(); };
  const beam = select({ id: 'beam', name: 'Beam', options: Object.entries(BEAMS).map(([value, p]) => ({ value, label: p.name })),
    value: readBeam(setup?.beam) ?? DEFAULTS.beam, onChange: onSetup });
  const target = select({ id: 'target', name: 'Target nucleus', options: Object.entries(TARGETS).map(([value, t]) => ({ value, label: `${t.name} (${value})` })),
    value: readTarget(setup?.target) ?? DEFAULTS.target, onChange: onSetup });
  const K = slider({ id: 'K', name: 'K', label: '<i>K</i>', unit: 'MeV', min: K_RANGE[0], max: K_RANGE[1], log: true,
    value: readK(setup?.K) ?? DEFAULTS.K, reset: DEFAULTS.K, decimals: 2, onChange: onSetup });

  const field = h('input', { type: 'number', class: 'fw-number rf-b-field', min: 0, step: 'any', 'aria-label': 'b (fm)' });
  field.addEventListener('input', () => { const v = readB(field.value); if (v !== null) setB(v, { typed: true }); });
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fire(); } });
  const fireBtn = button({ id: 'fire', name: 'Fire', title: 'Fire one projectile at this b', onClick: () => fire() });
  fireBtn.el.classList.add('rf-fire');
  const bRow = h('div', { class: 'rf-b-row' },
    h('label', { class: 'rf-b-label' }, h('i', {}, 'b'), h('span', { class: 'fw-unit' }, ' (fm)'), field), fireBtn.el);
  const bCtl = createControl({ id: 'b', label: 'b (fm)', el: h('div', { class: 'rf-b-control' }, bRow), get: () => b,
    set: (v) => { const r = readB(v); if (r !== null) setB(r); },
    onLock: (on) => view.lockHandle(on), onHide: (hidden) => view.showHandle(!hidden) });

  const readout = (name, html) => {
    const value = h('span', { class: 'fw-metric-value', role: 'status', 'aria-label': name }, '—');
    return { value, el: h('div', { class: 'fw-metric rf-readout' }, h('span', { html }), ' = ', value) };
  };
  const thetaOut = readout('Scattering angle θ', '<i>θ</i>');
  const rminOut = readout('Closest approach r_min', '<i>r</i><sub>min</sub>');
  const layer = (lid, label, out) => {
    const ctl = createControl({ id: lid, label, el: out.el, get: () => !ctl.isHidden(), set: (v) => (v ? ctl.show() : ctl.hide()),
      onHide: () => draw() });
    return ctl;
  };
  const thetaLayer = layer('thetaLayer', 'θ readout and θ(b) plot', thetaOut);
  const rminLayer = layer('rminLayer', 'r_min readout', rminOut);

  // ── Displays ──
  const view = createTrajectoryView({
    onDrag: (v) => { if (!bCtl.isLocked()) setB(Math.min(v, zoom)); },
    onRelease: () => fire(),
    onZoom: (factor) => setZoom(zoom * factor),
  });
  const zoomCtl = createControl({ id: 'zoom', label: 'Zoom', el: view.zoomButtons, get: () => zoom, set: (v) => { const r = readZoom(v); if (r !== null) setZoom(r); } });
  const plot = createThetaPlot();
  view.el.append(plot.el);

  const pill = (text, on) => h('button', { type: 'button', class: 'rf-seg-btn', 'aria-pressed': String(on), disabled: !on || null,
    title: on ? null : 'Coming in a later version' }, text);
  const toolbar = h('div', { class: 'rf-toolbar' },
    h('div', { class: 'rf-seg', role: 'group', 'aria-label': 'Frame' }, h('span', { class: 'rf-seg-name' }, 'Frame'), pill('Lab', true), pill('CM', false)),
    h('div', { class: 'rf-seg', role: 'group', 'aria-label': 'Shot' }, h('span', { class: 'rf-seg-name' }, 'Shot'), pill('Single', true), pill('Sheet', false)));

  const root = h('div', { class: 'fw-tool rf-tool', 'data-tool': 'rutherford', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Projectile and target', beam.el, target.el, K.el),
      section('Fire', bCtl.el, h('p', { class: 'fw-hint rf-b-hint' }, 'or drag the projectile on the view; releasing fires')),
      section('Readouts', thetaOut.el, rminOut.el)),
    h('div', { class: 'fw-displays rf-traj-displays' }, toolbar, view.el));
  container.append(root);

  // ── Model ──
  const model = () => pointNucleus({ beam: BEAMS[beam.get()], target: TARGETS[target.get()], K: K.get() });
  const getState = () => {
    const s = model().scatter(b);
    return { mode: id, beam: beam.get(), target: target.get(), K: K.get(), b, zoom,
      theta: (s.theta * 180) / Math.PI, rmin: s.rmin, touching: s.touching };
  };

  function setB(v, { typed = false } = {}) {
    b = clamp(v, 0, ZOOM.max);
    if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
    if (!typed) field.value = fieldText(b);
    fired = null;
    draw();
    emit();
  }

  function setZoom(v) {
    zoom = clamp(v, ZOOM.min, ZOOM.max);
    if (b > zoom) { b = zoom; field.value = fieldText(b); fired = null; }
    draw();
    emit();
  }

  function fire() {
    if (fireBtn.isLocked()) return;
    fired = { b, t0: performance.now() };
    animate();
    emit();
  }

  function animate() {
    cancelAnimationFrame(frame);
    const tick = () => {
      draw();
      if (fired && performance.now() - fired.t0 < FLIGHT_MS) frame = requestAnimationFrame(tick);
    };
    tick();
  }

  // ── Drawing ──
  function readTheme() {
    const theme = plotTheme(root);
    colors = { ...theme, ...themeVars(root, { paper: '--fw-paper', ink: '--fw-text', dim: '--fw-text-dim', blue: '--fw-blue', red: '--fw-red' }), nucleus: NUCLEUS };
  }

  /** The fired shot's path, up to where the projectile is now: the part in view flies in FLIGHT_MS. */
  function flight(m, now) {
    const r = view.canvas.getBoundingClientRect();
    const halfWidth = zoom * ((r.width || 480) / (r.height || 300));
    const shot = m.shot(fired.b, { reach: Math.max(1.2 * Math.hypot(halfWidth, zoom), 200 * m.d) });
    const inView = (p) => Math.abs(p.x) <= halfWidth * 1.05 && Math.abs(p.y) <= zoom * 1.05;
    const { path } = shot;
    let iA = path.findIndex(inView); if (iA < 0) iA = 0;
    let iB = path.length - 1; while (iB > iA && !inView(path[iB])) iB -= 1;
    const f = Math.min(1, (now - fired.t0) / FLIGHT_MS);
    const done = f >= 1;
    const tNow = path[iA].t + f * (path[iB].t - path[iA].t);
    const k = done ? path.length - 1 : Math.max(1, path.findIndex((p) => p.t > tNow));
    return { shot, path: path.slice(0, k + 1), done };
  }

  function draw() {
    if (!colors) return;
    const m = model();
    const now = performance.now();
    const fly = fired ? flight(m, now) : null;
    const A = { beam: BEAMS[beam.get()].A, target: TARGETS[target.get()].A };
    view.draw({ zoom, b, R: m.R, targetRadius: nucleusRadius(A.target), beamRadius: nucleusRadius(A.beam),
      path: fly?.path ?? null, touching: Boolean(fly?.shot.touching), done: Boolean(fly?.done) }, colors);

    const shown = fly?.done ? fly.shot : null;
    thetaOut.value.textContent = shown ? (shown.touching ? '— (reaches R)' : angleText((shown.theta * 180) / Math.PI)) : '—';
    rminOut.value.textContent = shown ? (shown.touching ? `R = ${lengthText(m.R)}` : lengthText(shown.rmin)) : '—';
    plot.el.hidden = thetaLayer.isHidden();
    plot.draw({ curve: m.thetaCurve(zoom), bMax: zoom, bTouch: m.bTouch, shot: shown && { b: shown.b, theta: shown.theta, touching: shown.touching } }, colors);
  }

  const stopResizing = [redrawOnResize(view.canvas, draw), redrawOnResize(plot.canvas, draw)];
  field.value = fieldText(b);
  readTheme();
  draw();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([beam, target, K, bCtl, fireBtn, zoomCtl, thetaLayer, rminLayer]),
    displays: [
      { id: 'view', label: 'Trajectory view', snapshot: canvasSnapshot(view.canvas, draw) },
      { id: 'plot', label: 'θ against b plot', snapshot: canvasSnapshot(plot.canvas, draw) },
    ],
    serialize: () => ({ beam: beam.get(), target: target.get(), K: K.get(), b, zoom }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control, read] of [['beam', beam, readBeam], ['target', target, readTarget], ['K', K, readK]]) {
          const v = read(saved?.[key]);
          if (v !== null) control.set(v);
        }
        const z = readZoom(saved?.zoom);
        if (z !== null) zoom = z;
        const v = readB(saved?.b);
        if (v !== null) b = v;
        if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
        field.value = fieldText(b);
        fired = null;
      } finally {
        quiet = false;
      }
      draw();
      emit();
    },
    resize: () => { readTheme(); draw(); },
    destroy() {
      cancelAnimationFrame(frame);
      stopResizing.forEach((off) => off());
      changes.clear();
      root.remove();
    },
  };
}
