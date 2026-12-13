// Rutherford Scattering Tool, Trajectories Mode: the classical model. The student picks a beam, a
// target nucleus and K, sets the impact parameter b and fires one projectile, or a sheet of them,
// at a point nucleus or a Thomson atom; both bodies move (the target recoils) and the paths are
// drawn in the lab or the CM frame, with θ and r_min read out, and the θ(b) plot shows the curve.
//
// Setup: { beam, target, K, model, frame, b, zoom } (any; DEFAULTS below).
//   beam 'p' | 'alpha' | 'C12' | 'O16'; target 'Au' | 'Ag' | 'Cu' | 'Al' | 'C' (../particles.js);
//   K the beam's lab kinetic energy, 0.5–100 MeV; model 'point' | 'thomson'; frame 'lab' | 'cm';
//   b the impact parameter, fm (0 up to ZOOM.max); zoom the view's visible half-height, fm
//   (ZOOM: about 2.9 Å, twice the largest atomic radius so a whole Thomson atom fits with room
//   around it, down to 3 fm). b is also the handle's range, so b clamps into zoom on
//   zooming in, and a b beyond the view zooms out to ZOOM_MARGIN × b, just enough to show it
//   with the handle clear of the edge.
// State: mode ('trajectories'), the Setup keys, and for a single shot at the current b
//   (published whether or not it has been fired, whatever the frame or shot, and whether or not
//   the readouts are hidden): theta (lab, °), thetaCM (°), rmin (fm) and touching (r_min < R:
//   the path stops at the touching radius; never for a Thomson atom).
// Controls (side column): 'beam' (select), 'target' (select 'Target nucleus'), 'K' (slider, log,
//   MeV); 'b' (the number field 'b (fm)': typing moves the handle and aims without firing, Enter
//   fires) and 'fire' (Fire: a single shot at b, or a sheet), the keyboard route; then the
//   readouts θ (in the current frame, the other in brackets) and r_min, each a Revealable layer
//   ('thetaLayer' hides the θ readout and the θ(b) plot, 'rminLayer' the r_min readout;
//   ../layers.js). They follow b live while aiming (dragging or typing), then read the fired
//   single shot (the same b); "—" for a sheet.
//   On the view: 'zoom' (the + / − buttons; the scroll wheel or a pinch works too).
//   The b handle on the view is mouse and touch only, not a Control of its own: it is part of
//   'b' (locking or hiding 'b' locks or hides it). Dragging it sets b and updates the field live;
//   releasing fires.
// Toolbar above the view, each a segmented Control: 'model' (Target model: Point nucleus /
//   Thomson atom; switching animates the Thomson sphere collapsing to the nucleus, or back, and
//   fires again), 'frame' (Frame: Lab / CM; the shot on the view redraws in the new frame) and
//   'shot' (Shot: Single / Sheet; Sheet fires a sheet at once, Single goes back to aiming).
//   'shot' is not a Setup key: a share link opens on Single.
// Displays: 'view' (../trajectory-view.js): the target at the centre (a point nucleus, or the
//   Thomson sphere), the touching circle dashed and labelled "touching distance R = … fm" about
//   the nucleus (point nucleus only), the path drawn as it flies (about 1.8 s over the part in
//   view) with the recoiling target and its dashed trail, a scale bar bottom-centre, + / −
//   top-right and the touching banner top-centre ("reaches the nucleus: Rutherford no longer
//   applies"), shown when a fired shot touches: its path ends on R, the projectile a disk
//   touching the nucleus disk. A sheet is SHEET_N projectiles evenly across the visible b range,
//   flown as a wavefront leaving faint trails (about 4.2 s); one target stands fixed at the
//   origin for all of them, with the note "each path is a separate nucleus; recoil shown in
//   Single shot". 'plot' (../theta-plot.js): θ against b over the visible half-height in the
//   current frame and model, inset bottom-right, with the single shot as a dot.
// A single shot stays drawn until b changes (then the view aims again, the readouts following b);
// a change of beam, target, K or model fires again (the same b, or a new sheet).
// serialize() is the Setup keys; restore() ignores what it can't read.
//
// Seams: the physics is ../classical.js (classicalModel); text and the scale bar
// ../trajectory-format.js.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { button, h, section, select, slider, themeVars } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { ATOMIC_RADIUS_FM, BEAMS, ELEMENTS as TARGETS, LARGEST_ATOMIC_RADIUS_FM } from '../particles.js';
import { classicalModel, nucleusRadius } from '../classical.js';
import { angleText, lengthText } from '../trajectory-format.js';
import { createTrajectoryView } from '../trajectory-view.js';
import { createThetaPlot } from '../theta-plot.js';
import { canvasSnapshot, redrawOnResize, toolStyles } from '../draw.js';

export const id = 'trajectories';
export const title = 'Trajectories';
export const setupKeys = ['beam', 'target', 'K', 'model', 'frame', 'b', 'zoom'];

const K_RANGE = Object.freeze([0.5, 100]);
const ZOOM = Object.freeze({ min: 3, max: 2 * LARGEST_ATOMIC_RADIUS_FM });
const ZOOM_MARGIN = 1.1;
const MODELS = Object.freeze({ point: 'Point nucleus', thomson: 'Thomson atom' });
const FRAMES = Object.freeze({ lab: 'Lab', cm: 'CM' });
const SHOTS = Object.freeze({ single: 'Single', sheet: 'Sheet' });
const DEFAULTS = Object.freeze({ beam: 'alpha', target: 'Au', K: 5, model: 'point', frame: 'lab', b: 30, zoom: 100 });
const FLIGHT_MS = 1800;
const SHEET_MS = 4200;
const MORPH_MS = 1100;
const SHEET_N = 41;
const SHEET_NOTE = 'each path is a separate nucleus; recoil shown in Single shot';
const NUCLEUS = '#7a1a1a'; // the nucleus: an object, the same in every theme
const SPHERE = '#e8a0a0'; // the Thomson sphere's spread-out charge, likewise

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  beam: { label: 'Beam', unit: '' },
  target: { label: 'Target nucleus', unit: '' },
  K: { label: 'Beam energy K', unit: 'MeV' },
  model: { label: 'Target model (point nucleus or Thomson atom)', unit: '' },
  frame: { label: 'Frame the view is drawn in (lab or CM)', unit: '' },
  b: { label: 'Impact parameter b', unit: 'fm' },
  zoom: { label: 'View half-height (the range of b)', unit: 'fm' },
  theta: { label: 'Scattering angle θ (lab)', unit: '°' },
  thetaCM: { label: 'Scattering angle θ_CM', unit: '°' },
  rmin: { label: 'Closest approach r_min', unit: 'fm' },
  touching: { label: 'The shot reaches the nucleus (r_min < R)', unit: '' },
};

const num = (v) => (v === null || v === '' || typeof v === 'boolean' ? NaN : Number(v));
const inRange = (v, lo, hi) => { const n = num(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const oneOf = (table) => (v) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : null);
const readBeam = oneOf(BEAMS);
const readTarget = oneOf(TARGETS);
const readModel = oneOf(MODELS);
const readFrame = oneOf(FRAMES);
const readShot = oneOf(SHOTS);
const readK = (v) => inRange(v, ...K_RANGE);
const readB = (v) => inRange(v, 0, ZOOM.max);
const readZoom = (v) => inRange(v, ZOOM.min, ZOOM.max);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fieldText = (b) => String(Number(b.toPrecision(3)));
const deg = (rad) => (rad * 180) / Math.PI;
const smooth = (f) => f * f * (3 - 2 * f);

/** The points of a path up to time t, the last one interpolated to t. */
function upTo(pts, t) {
  const k = pts.findIndex((p) => p.t > t);
  if (k < 0) return pts;
  if (k === 0) return [pts[0]];
  const p = pts[k - 1]; const q = pts[k];
  const f = (t - p.t) / (q.t - p.t);
  return [...pts.slice(0, k), { x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y), t }];
}

/** The times a path of straight segments first and last crosses the box |x| ≤ hw, |y| ≤ hh, or null if it never does. */
function timeInBox(pts, hw, hh) {
  const meets = (p, q) => Math.max(p.x, q.x) >= -hw && Math.min(p.x, q.x) <= hw && Math.max(p.y, q.y) >= -hh && Math.min(p.y, q.y) <= hh;
  let first = -1; let last = -1;
  for (let i = 1; i < pts.length; i++) if (meets(pts[i - 1], pts[i])) { if (first < 0) first = i - 1; last = i; }
  return first < 0 ? null : [pts[first].t, pts[last].t];
}

/** A segmented Control: one of a few buttons pressed, with its name in front. */
function segmented({ id: cid, label, options, value, read, onChange }) {
  let current = value;
  const buttons = Object.entries(options).map(([v, text]) => {
    const btn = h('button', { type: 'button', class: 'rf-seg-btn' }, text);
    btn.addEventListener('click', () => set(v));
    return [v, btn];
  });
  const el = h('div', { class: 'rf-seg', role: 'group', 'aria-label': label }, h('span', { class: 'rf-seg-name' }, label), ...buttons.map(([, btn]) => btn));
  const refresh = () => buttons.forEach(([v, btn]) => btn.setAttribute('aria-pressed', String(v === current)));
  function set(v, { quietly = false } = {}) {
    const r = read(v);
    if (r === null || r === current) return;
    current = r;
    refresh();
    if (!quietly) onChange(current);
  }
  refresh();
  const ctl = createControl({ id: cid, label, el, get: () => current, set: (v) => set(v),
    onLock: (on) => buttons.forEach(([, btn]) => { btn.disabled = on; }) });
  ctl.setQuietly = (v) => set(v, { quietly: true });
  return ctl;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const emit = () => { if (!quiet) changes.emit(getState()); };
  let b = readB(setup?.b) ?? DEFAULTS.b;
  let zoom = readZoom(setup?.zoom) ?? DEFAULTS.zoom;
  if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
  let fired = null; // { kind: 'single' | 'sheet', b, t0 }: what is on the view, flying from t0
  let morph = null; // { to: 'point' | 'thomson', t0 }: the Thomson sphere collapsing or growing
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
  const fireBtn = button({ id: 'fire', name: 'Fire', title: 'Fire a projectile at this b, or a sheet of them', onClick: () => fire() });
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

  const modelCtl = segmented({ id: 'model', label: 'Target model', options: MODELS, value: readModel(setup?.model) ?? DEFAULTS.model, read: readModel,
    onChange: (to) => { morph = { to, t0: performance.now() }; if (fired) fire(); else animate(); emit(); } });
  const frameCtl = segmented({ id: 'frame', label: 'Frame', options: FRAMES, value: readFrame(setup?.frame) ?? DEFAULTS.frame, read: readFrame,
    onChange: () => { draw(); emit(); } });
  const shotCtl = segmented({ id: 'shot', label: 'Shot', options: SHOTS, value: 'single', read: readShot,
    onChange: (kind) => { if (kind === 'sheet') fire(); else { fired = null; cancelAnimationFrame(frame); draw(); } } });

  // ── Displays ──
  const view = createTrajectoryView({
    onDrag: (v) => { if (!bCtl.isLocked()) setB(Math.min(v, zoom)); },
    onRelease: () => fire(),
    onZoom: (factor) => setZoom(zoom * factor),
  });
  const zoomCtl = createControl({ id: 'zoom', label: 'Zoom', el: view.zoomButtons, get: () => zoom, set: (v) => { const r = readZoom(v); if (r !== null) setZoom(r); } });
  const plot = createThetaPlot();
  view.el.append(plot.el);

  const toolbar = h('div', { class: 'rf-toolbar' }, modelCtl.el, frameCtl.el, shotCtl.el);

  const root = h('div', { class: 'fw-tool rf-tool', 'data-tool': 'rutherford', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Projectile and target', beam.el, target.el, K.el),
      section('Fire', bCtl.el, h('p', { class: 'fw-hint rf-b-hint' }, 'or drag the projectile on the view; releasing fires')),
      section('Readouts', thetaOut.el, rminOut.el)),
    h('div', { class: 'fw-displays rf-traj-displays' }, toolbar, view.el));
  container.append(root);

  // ── Model ──
  const particles = () => ({ beam: BEAMS[beam.get()], target: TARGETS[target.get()] });
  const model = () => classicalModel({ ...particles(), K: K.get(), model: modelCtl.get() });
  const getState = () => {
    const s = aimedShot(model());
    return { mode: id, beam: beam.get(), target: target.get(), K: K.get(), model: modelCtl.get(), frame: frameCtl.get(), b, zoom,
      theta: deg(s.theta), thetaCM: deg(s.thetaCM), rmin: s.rmin, touching: s.touching };
  };

  // Paths and curves are integrated once per setting, not per animation frame.
  const memo = new Map();
  const cached = (key, make) => {
    if (!memo.has(key)) { if (memo.size > 40) memo.clear(); memo.set(key, make()); }
    return memo.get(key);
  };
  const settingKey = () => [beam.get(), target.get(), K.get(), modelCtl.get(), frameCtl.get()].join('|');
  /** The single shot at the current b, fired or not (integrated for a Thomson atom, so cached). */
  const aimedShot = (m) => cached(`scatter|${settingKey()}|${b}`, () => m.scatter(b));

  function setB(v, { typed = false } = {}) {
    b = clamp(v, 0, ZOOM.max);
    if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
    if (!typed) field.value = fieldText(b);
    if (fired?.kind === 'single') fired = null;
    draw();
    emit();
  }

  function setZoom(v) {
    zoom = clamp(v, ZOOM.min, ZOOM.max);
    if (b > zoom) { b = zoom; field.value = fieldText(b); if (fired?.kind === 'single') fired = null; }
    if (fired?.kind === 'sheet') fired = null; // the sheet spans the old view: fire again for this one
    draw();
    emit();
  }

  function fire() {
    if (fireBtn.isLocked()) return;
    fired = { kind: shotCtl.get(), b, t0: performance.now() };
    animate();
    emit();
  }

  function animate() {
    cancelAnimationFrame(frame);
    const tick = () => {
      draw();
      const now = performance.now();
      const flying = fired && now - fired.t0 < (fired.kind === 'sheet' ? SHEET_MS : FLIGHT_MS);
      const morphing = morph && now - morph.t0 < MORPH_MS;
      if (flying || morphing) frame = requestAnimationFrame(tick);
    };
    tick();
  }

  // ── Drawing ──
  function readTheme() {
    const theme = plotTheme(root);
    colors = { ...theme, ...themeVars(root, { paper: '--fw-paper', ink: '--fw-text', dim: '--fw-text-dim', blue: '--fw-blue', red: '--fw-red' }),
      nucleus: NUCLEUS, sphere: SPHERE };
  }

  /** The view's half-width and half-height, fm. */
  function viewBox() {
    const r = view.canvas.getBoundingClientRect();
    return { hw: zoom * ((r.width || 480) / (r.height || 300)), hh: zoom };
  }
  const reachFor = (m, { hw, hh }) => Math.max(1.2 * Math.hypot(hw, hh), 200 * m.d);

  /** The single shot, both bodies up to where they are now: the part in view flies in FLIGHT_MS. */
  function singleFlight(m, now) {
    const box = viewBox();
    const reach = reachFor(m, box);
    const shot = cached(`single|${settingKey()}|${fired.b}|${reach}`, () => m.shot(fired.b, { reach, frame: frameCtl.get() }));
    const [tA, tB] = timeInBox(shot.projectile, box.hw * 1.05, box.hh * 1.05) ?? [shot.projectile[0].t, shot.projectile.at(-1).t];
    const f = Math.min(1, (now - fired.t0) / FLIGHT_MS);
    const t = tA + f * (tB - tA); // done, the target stays where it was as the projectile left the view
    return { shot, projectile: upTo(shot.projectile, t), target: upTo(shot.target, t), done: f >= 1 };
  }

  /** The sheet, as a wavefront crossing the view in SHEET_MS. */
  function sheetFlight(m, now) {
    const box = viewBox();
    const reach = reachFor(m, box);
    const frameName = frameCtl.get();
    const { sheet, tA } = cached(`sheet|${settingKey()}|${zoom}|${reach}`, () => {
      const paths = m.sheet(zoom, SHEET_N, { reach, frame: frameName });
      const entries = paths.map((s) => timeInBox(s.projectile, box.hw, box.hh)?.[0]).filter((t) => t !== undefined);
      return { sheet: paths, tA: entries.length ? Math.min(...entries) : 0 };
    });
    const speed = frameName === 'cm' ? 1 / (1 + m.massRatio) : 1; // the projectile's starting speed
    const f = Math.min(1, (now - fired.t0) / SHEET_MS);
    const t = tA + f * ((3 * box.hw) / speed);
    return sheet.map((s) => {
      if (f >= 1) return { trail: s.projectile, tip: null };
      const trail = upTo(s.projectile, t);
      const ended = t >= s.projectile.at(-1).t;
      return { trail, tip: ended ? null : trail.at(-1) };
    });
  }

  /** The Thomson sphere's drawn radius now (fm), or 0 for the nucleus; it collapses geometrically, so it shows at any zoom. */
  function sphereRadius(Ra, nucleus, now) {
    const f = morph ? Math.min(1, (now - morph.t0) / MORPH_MS) : 1;
    if (f >= 1) return modelCtl.get() === 'thomson' ? Ra : 0;
    const [from, to] = morph.to === 'point' ? [Ra, nucleus] : [nucleus, Ra];
    return from * (to / from) ** smooth(f);
  }

  function draw() {
    if (!colors) return;
    const m = model();
    const now = performance.now();
    const isSheet = fired?.kind === 'sheet';
    const single = fired?.kind === 'single' ? singleFlight(m, now) : null;
    const sheet = isSheet ? sheetFlight(m, now) : null;
    const { beam: B, target: T } = particles();
    const nucleus = nucleusRadius(T.A);
    const Ra = ATOMIC_RADIUS_FM[T.Z];
    const sphere = sphereRadius(Ra, nucleus, now);
    const at = single ? single.target.at(-1) : { x: 0, y: 0 };
    const recoiled = single && Math.hypot(at.x - single.target[0].x, at.y - single.target[0].y) * (view.canvas.clientHeight / 2 / zoom) > 3;
    const isThomson = modelCtl.get() === 'thomson';
    view.draw({
      zoom, b, aim: shotCtl.get() === 'single',
      R: !isThomson && !sphere ? m.R : 0,
      target: { x: at.x, y: at.y, radius: nucleus, sphere },
      sphereText: `Thomson sphere: charge ${T.Z}e spread over r = ${lengthText(Ra)}`,
      targetTrail: recoiled || (single && frameCtl.get() === 'cm') ? single.target : null,
      beamRadius: nucleusRadius(B.A),
      path: single?.projectile ?? null, touching: Boolean(single?.shot.touching), done: Boolean(single?.done),
      sheet, shadow: Boolean(sheet) && !isThomson, note: shotCtl.get() === 'sheet' ? SHEET_NOTE : null,
    }, colors);

    const inFrame = (s) => (frameCtl.get() === 'cm' ? s.thetaCM : s.theta);
    const shown = isSheet ? null : aimedShot(m); // live while aiming; a fired single shot is at this b too
    const [here, there] = frameCtl.get() === 'cm' ? ['CM', 'lab'] : ['lab', 'CM'];
    thetaOut.value.textContent = shown
      ? (shown.touching ? '— (reaches R)' : `${angleText(deg(inFrame(shown)))} ${here} (${there} ${angleText(deg(frameCtl.get() === 'cm' ? shown.theta : shown.thetaCM))})`)
      : '—';
    rminOut.value.textContent = shown ? (shown.touching ? `R = ${lengthText(m.R)}` : lengthText(shown.rmin)) : '—';

    plot.el.hidden = thetaLayer.isHidden();
    const curve = cached(`curve|${settingKey()}|${zoom}`, () => m.thetaCurve(zoom, isThomson ? 60 : 200, frameCtl.get()));
    plot.draw({
      curve, bMax: zoom, bTouch: m.bTouch, frame: frameCtl.get(),
      thetaMax: frameCtl.get() === 'lab' && m.thetaMaxLab < Math.PI ? m.thetaMaxLab : null,
      note: isThomson ? `largest θ in view ≈ ${angleText(deg(Math.max(...curve.map((p) => p.theta))))}` : null,
      shot: shown && { b: shown.b, theta: inFrame(shown), touching: shown.touching },
    }, colors);
  }

  const stopResizing = [redrawOnResize(view.canvas, draw), redrawOnResize(plot.canvas, draw)];
  field.value = fieldText(b);
  readTheme();
  draw();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([beam, target, K, modelCtl, frameCtl, shotCtl, bCtl, fireBtn, zoomCtl, thetaLayer, rminLayer]),
    displays: [
      { id: 'view', label: 'Trajectory view', snapshot: canvasSnapshot(view.canvas, draw) },
      { id: 'plot', label: 'θ against b plot', snapshot: canvasSnapshot(plot.canvas, draw) },
    ],
    serialize: () => ({ beam: beam.get(), target: target.get(), K: K.get(), model: modelCtl.get(), frame: frameCtl.get(), b, zoom }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control, read] of [['beam', beam, readBeam], ['target', target, readTarget], ['K', K, readK]]) {
          const v = read(saved?.[key]);
          if (v !== null) control.set(v);
        }
        const mv = readModel(saved?.model);
        if (mv !== null) modelCtl.setQuietly(mv);
        const fv = readFrame(saved?.frame);
        if (fv !== null) frameCtl.setQuietly(fv);
        const z = readZoom(saved?.zoom);
        if (z !== null) zoom = z;
        const v = readB(saved?.b);
        if (v !== null) b = v;
        if (b > zoom) zoom = Math.min(ZOOM.max, b * ZOOM_MARGIN);
        field.value = fieldText(b);
        fired = null;
        morph = null;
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
