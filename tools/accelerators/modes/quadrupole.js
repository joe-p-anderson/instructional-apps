// Particle Accelerators Tool, Quadrupole Mode: a single quad or an FD / DF pair focusing a
// seeded Gaussian cloud, in magnet units (g, ℓ, p), so the optics-bench rule 1/f = d/f² carries
// over to real magnets. Thin lenses; the physics is the engine's (quadrupole-optics.js).
// Spec: .scratch/accelerators/spec.md, Quadrupole Mode (variant D of the ticket 10 mockup).
//
// Setup: any of particle, relativity, K (MeV), g (T/m), l (m), quads ('single' | 'pair'),
//   quad1 ('F' | 'D', beam-relative) and d (m); DEFAULTS below.
// State (state.snapshot(), each described in describe()): mode, the shared beam values (particle,
//   relativity, K (eV), K_mc2, beta, gamma, fasterThanLight), pc (eV), every Control value (g, l,
//   quads, quad1, d, speed, z), and f, f1 and f2 (each quad's focal length in x: + focuses x;
//   f2 null for one quad), lattice ('F', 'D', 'FD' or 'DF', beam-relative), quad1Polarity (the
//   sign of quad 1's g, the magnet), fTotal and focalPoint (f²/d, and the overall focal point f²/d
//   past quad 2; null for one quad), xFocus and yFocus (m past the last quad, true values even
//   past the view; null for a plane with no focus), focusesBoth (false for a pair with d ≥ f;
//   null for one quad) and zEnd (the end of the side view).
// F | D follows the magnet: switching between a positive and a negative particle keeps the sign
//   of g (the N/S poles), so the beam's focusing plane flips and quad 1 reads D for F (FD → DF).
// Controls: Beam: 'particle', 'relativity', 'K' (MeV, log) with p and the beam readouts;
//   Quadrupole: 'g' (log), 'l', with the f and f_total readouts; Lattice: 'quads' (Single | Pair),
//   'quad1' (F (focus x) | D (focus y)), 'd'; Cloud: the stops, 'back' and 'step', the shared time
//   Controls ('play', 'reset', 'speed' in ×, 'runToEnd') and 'z' (the cursor; or drag on the
//   side view). Stepping, the cursor and dragging pause Play.
// Displays: 'side' (the side view along z: x and y 2σ envelopes, poles, pipe, foci, the overall
//   focal point and the cursor), 'entrance' and 'cursor' (x–y cross-sections at z = 0 and at the
//   cursor: pole tips, field lines, force arrows and the cloud) and 'focal-check', the strip of
//   DOM text under them (its snapshot is that text as lines).
// serialize() is { particle, relativity, K, g, l, quads, quad1, d, speed }; restore() ignores
//   what it can't read.

import { createControl, controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, slider, themeVars, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, fontOf, label, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { playLoop } from '../../../framework/v1/play.js';
import { QUAD_BEAM, particleOf, quadCloud, quadForce, quadTimeline, quadTransport, quadrupole, readParticle } from '../engine.js';
import { beamReadout, particlePicker, readBool, readIn, relativityToggle, timeControls } from '../controls.js';
import { formatEnergy } from '../format.js';
import { sig as sigFigs } from '../../../framework/v1/format.js';
import { readoutLines, textPng } from '../draw.js';

export const id = 'quadrupole';
export const title = 'Quadrupole';
export const setupKeys = ['particle', 'relativity', 'K', 'g', 'l', 'quads', 'quad1', 'd'];

const DEFAULTS = { particle: 'proton', relativity: false, K: 50, g: 5, l: 0.2, quads: 'pair', quad1: 'F', d: 0.5, speed: 1 };
const RANGES = {
  K: { min: 0.001, max: 1e4 }, // MeV: 1 keV to 10 GeV
  g: { min: 0.5, max: 100 },   // T/m
  l: { min: 0.05, max: 3 },    // m
  d: { min: 0.1, max: 3 },     // m
  speed: { min: 0.25, max: 4 },
};
const APERTURE = 0.025; // m, the pole-tip radius (drawing only)
const CLOUD_SIZE = 420;
const CLOUD_SEED = 7;

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  particle: { label: 'Particle', unit: '' },
  relativity: { label: 'Relativity on', unit: '' },
  K: { label: 'Kinetic energy K', unit: 'eV' },
  K_mc2: { label: 'K/mc²', unit: '' },
  beta: { label: 'Speed v/c', unit: '' },
  gamma: { label: 'γ (1 in the Newtonian model)', unit: '' },
  fasterThanLight: { label: 'v > c (the Newtonian model is invalid)', unit: '' },
  pc: { label: 'Momentum pc', unit: 'eV' },
  g: { label: 'Quad gradient |g|', unit: 'T/m' },
  l: { label: 'Quad length ℓ', unit: 'm' },
  quads: { label: 'Lattice: single or pair', unit: '' },
  quad1: { label: 'Quad 1 type as the beam sees it (F focuses x, D focuses y)', unit: '' },
  d: { label: 'Quad spacing d', unit: 'm' },
  speed: { label: 'Playback speed', unit: '×' },
  z: { label: 'Cloud (cursor) position z', unit: 'm' },
  zEnd: { label: 'End of the side view', unit: 'm' },
  f: { label: 'Focal length f = p/(qgℓ)', unit: 'm' },
  f1: { label: 'Quad 1 focal length in x (+ focuses x)', unit: 'm' },
  f2: { label: 'Quad 2 focal length in x (+ focuses x; null for one quad)', unit: 'm' },
  lattice: { label: 'Lattice as the beam sees it (F, D, FD or DF)', unit: '' },
  quad1Polarity: { label: 'Quad 1 polarity (the sign of g)', unit: '' },
  fTotal: { label: 'Overall focal length f_total = f²/d (null for one quad)', unit: 'm' },
  focalPoint: { label: 'Overall focal point past quad 2 (null for one quad)', unit: 'm' },
  xFocus: { label: 'x focus past the last quad (null if none)', unit: 'm' },
  yFocus: { label: 'y focus past the last quad (null if none)', unit: 'm' },
  focusesBoth: { label: 'The pair focuses both planes (d < f; null for one quad)', unit: '' },
};

const readQuads = (v) => (v === 'single' || v === 'pair' ? v : null);
const readType = (v) => (v === 'F' || v === 'D' ? v : null);

/** '1.02 m', '35.0 cm', '4.00 mm' (3 significant figures). */
function formatLength(m) {
  if (m == null || !Number.isFinite(m)) return '—';
  const a = Math.abs(m);
  if (a >= 1) return `${sigFigs(m, 3)} m`;
  if (a >= 0.01) return `${sigFigs(m * 100, 3)} cm`;
  return `${sigFigs(m * 1000, 3)} mm`;
}
/** n significant figures, trailing zeros dropped (framework sig): positions, foci and ticks. */
const sig = (v, n = 3) => sigFigs(v, n, { trim: true });

/** One of a few buttons pressed (aria-pressed). show(v) changes what is pressed without onChange. */
function segmented({ id, label, options, value, read, onChange }) {
  let current = value;
  const buttons = options.map((o) => {
    const b = h('button', { type: 'button', class: 'fw-button acc-seg' }, o.label);
    b.addEventListener('click', () => set(o.value));
    return [o.value, b];
  });
  const el = h('div', { class: 'acc-segs', role: 'group', 'aria-label': label }, ...buttons.map(([, b]) => b));
  const refresh = () => buttons.forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === current)));
  function set(v) { const r = read(v); if (r === null) return; current = r; refresh(); onChange(current); }
  refresh();
  const ctl = createControl({ id, label, el, get: () => current, set });
  return Object.assign(ctl, { display(v) { current = v; refresh(); } });
}

/** The cursor slider: its range follows the side view's length. */
function cursorSlider({ onChange }) {
  let current = 0;
  let max = 1;
  const range = h('input', { type: 'range', class: 'fw-range', min: 0, max, step: 'any', 'aria-label': 'z (cursor) (m)' });
  const value = h('span', { class: 'acc-quad-z' });
  const el = h('div', { class: 'fw-slider', role: 'group', 'aria-label': 'z (cursor) (m)' },
    h('div', { class: 'fw-slider-header' }, h('span', { class: 'fw-control-name' }, 'z (cursor)'), value),
    h('div', { class: 'fw-slider-row' }, range));
  const render = () => { range.max = String(max); range.value = String(current); value.textContent = `${sig(current)} m`; };
  const clampZ = (z) => Math.min(max, Math.max(0, z));
  function set(v) { const n = Number(v); if (!Number.isFinite(n)) return; current = clampZ(n); render(); onChange(current); }
  range.addEventListener('input', () => set(range.value));
  const ctl = createControl({ id: 'z', label: 'z (cursor)', el, get: () => current, set });
  render();
  return Object.assign(ctl, {
    /** Show z (and a new view end) without onChange. */
    display(z, zEnd = max) { max = zEnd; current = clampZ(z); render(); },
  });
}

function arrow(ctx, x1, y1, x2, y2, head = 6) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
  ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  ctx.closePath(); ctx.fill();
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };
  const pick = (key, read) => read(setup?.[key]) ?? DEFAULTS[key];

  // The magnet's polarity (the sign of quad 1's g) is what the State keeps; quad 1's F | D is
  // what the beam sees, so it depends on the particle's charge.
  const chargeSign = () => Math.sign(particleOf(particle.get()).q);
  const typeOf = (polarity) => (polarity * chargeSign() > 0 ? 'F' : 'D');
  let polarity = 1;
  let z = 0;

  // ── Controls ──
  const particle = particlePicker({ value: pick('particle', readParticle), onChange: changed });
  const relativity = relativityToggle({ value: pick('relativity', readBool), onChange: changed });
  const K = slider({ id: 'K', label: '<i>K</i>', name: 'K', unit: 'MeV', ...RANGES.K, value: pick('K', readIn(RANGES.K)),
    reset: DEFAULTS.K, log: true, decimals: 3, onChange: changed });
  const pReadout = metric({ name: 'p', label: '<i>p</i>', format: (pc) => `${formatEnergy(pc)}/c` });
  const beam = beamReadout();

  const g = slider({ id: 'g', label: '<i>g</i>', name: 'g', unit: 'T/m', ...RANGES.g, value: pick('g', readIn(RANGES.g)),
    reset: DEFAULTS.g, log: true, decimals: 2, onChange: changed });
  const l = slider({ id: 'l', label: 'ℓ', name: 'ℓ', unit: 'm', ...RANGES.l, step: 0.01, value: pick('l', readIn(RANGES.l)),
    reset: DEFAULTS.l, decimals: 2, onChange: changed });
  const fReadout = metric({ name: 'f', label: '<i>f</i> = <i>p</i>/(<i>qgℓ</i>)', format: formatLength });
  const fTotalReadout = metric({ name: 'f_total', label: '<i>f</i><sub>total</sub>',
    format: (v) => (v == null ? 'focuses one plane only' : formatLength(v)) });

  const quads = segmented({ id: 'quads', label: 'Lattice', value: pick('quads', readQuads), read: readQuads,
    options: [{ value: 'single', label: 'Single' }, { value: 'pair', label: 'Pair' }], onChange: changed });
  const quad1 = segmented({ id: 'quad1', label: 'Quad 1', value: 'F', read: readType,
    options: [{ value: 'F', label: 'F (focus x)' }, { value: 'D', label: 'D (focus y)' }],
    onChange: (v) => { polarity = (v === 'F' ? 1 : -1) * chargeSign(); changed(); } });
  const d = slider({ id: 'd', label: '<i>d</i>', name: 'd', unit: 'm', ...RANGES.d, step: 0.05, value: pick('d', readIn(RANGES.d)),
    reset: DEFAULTS.d, decimals: 2, onChange: changed });
  polarity = (pick('quad1', readType) === 'F' ? 1 : -1) * chargeSign();

  const stopList = h('ol', { class: 'acc-quad-stops', 'aria-label': 'Stops' });
  const back = h('button', { type: 'button', class: 'fw-button', 'aria-label': 'Back', title: 'Back to the previous stop' }, '◀ Back');
  const step = h('button', { type: 'button', class: 'fw-button', 'aria-label': 'Step', title: 'On to the next stop' }, 'Step ▶');
  const backCtl = createControl({ id: 'back', label: 'Back', el: back, get: () => 0, set: () => back.click() });
  const stepCtl = createControl({ id: 'step', label: 'Step', el: step, get: () => 0, set: () => step.click() });
  const time = timeControls({
    unit: '×', speed: { ...RANGES.speed, value: DEFAULTS.speed, step: 0.25, decimals: 2 },
    onPlay: (on) => { if (on) { if (z >= model.zEnd - 1e-12) moveTo(0); player.start(); } },
    onReset: () => moveTo(0),
    onRunToEnd: () => moveTo(model.zEnd),
    onSpeed: () => emit(),
  });
  const speed = time.control('speed');
  const cursor = cursorSlider({ onChange: (v) => { time.stop(); moveTo(v); } });

  // ── Layout ──
  const sideCv = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Side view along z' });
  const entranceCv = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Cross-section at the entrance' });
  const cursorCv = h('canvas', { class: 'acc-canvas', role: 'img', 'aria-label': 'Cross-section at the cursor' });
  const strip = h('div', { class: 'fw-display acc-quad-strip', 'data-display': 'focal-check', 'aria-live': 'polite' });
  const dWrap = h('div', {}, d.el);
  const root = h('div', { class: 'fw-tool acc-tool', 'data-tool': 'accelerators', 'data-mode': id },
    toolStylesheet(new URL('../accelerators.css', import.meta.url)),
    h('div', { class: 'fw-controls' },
      section('Beam', particle.el, relativity.el, K.el, pReadout.el, beam.el),
      section('Quadrupole', g.el, l.el, h('div', { class: 'acc-beam' }, fReadout.el, fTotalReadout.el)),
      section('Lattice', quads.el, h('div', { class: 'fw-hint' }, 'Quad 1'), quad1.el, dWrap),
      section('Cloud', stopList, h('div', { class: 'acc-time-buttons' }, back, step), time.el, cursor.el,
        h('div', { class: 'fw-hint' }, 'Or drag the cursor on the side view.'))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'acc-quad-grid' },
        h('div', { class: 'fw-display acc-quad-side', 'data-display': 'side' }, sideCv),
        h('div', { class: 'fw-display', 'data-display': 'entrance' }, entranceCv),
        h('div', { class: 'fw-display', 'data-display': 'cursor' }, cursorCv),
        strip)));
  container.append(root);

  // ── Model ──
  const cloud = quadCloud({ n: CLOUD_SIZE, seed: CLOUD_SEED });
  let model = null;
  let timeline = null;
  const build = () => {
    model = quadrupole({ particle: particle.get(), relativistic: relativity.get(), K: K.get() * 1e6,
      g: polarity * g.get(), l: l.get(), pair: quads.get() === 'pair', d: d.get() });
    timeline = quadTimeline(model);
  };
  const stopAt = (zz) => model.stops.findIndex((s) => Math.abs(s.z - zz) <= 1e-9 * Math.max(1, model.zEnd));

  const getState = () => {
    const [q1, q2] = model.quads;
    return {
      mode: id, particle: particle.get(), relativity: relativity.get(),
      K: model.beam.K, K_mc2: model.beam.K_mc2, beta: model.beam.beta, gamma: model.beam.gamma,
      fasterThanLight: model.beam.fasterThanLight, pc: model.beam.pc,
      g: g.get(), l: l.get(), quads: quads.get(), quad1: quad1.get(), d: d.get(), speed: speed.get(), z, zEnd: model.zEnd,
      f: model.f, f1: 1 / q1.kx, f2: q2 ? 1 / q2.kx : null,
      lattice: model.lattice, quad1Polarity: model.polarity,
      fTotal: model.fTotal, focalPoint: model.focalPoint, xFocus: model.foci.x, yFocus: model.foci.y,
      focusesBoth: model.focusesBoth,
    };
  };

  // ── Drawing ──
  let colors = null;
  let green = '';
  const readColors = () => { colors = plotTheme(root); green = themeVars(root, { green: '--fw-green' }).green; };
  let sideGeom = null;

  function drawSide() {
    const { ctx, W, H } = prepCanvas(sideCv, colors.background);
    const font = fontOf(colors);
    const bold = `bold ${font}`;
    const [cx, cy, accent] = colors.traces;
    const ml = 58; const mr = 18; const mt = 48; const mb = 44;
    const pw = W - ml - mr; const ph = H - mt - mb;
    const yMax = APERTURE * 1.5;
    const X = (zz) => ml + (zz / model.zEnd) * pw;
    const Y = (m) => mt + ph / 2 - (m / yMax) * (ph / 2);
    sideGeom = { ml, pw };
    const last = model.quads.at(-1);

    // Grid and ticks.
    ctx.font = font; ctx.fillStyle = colors.text; ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    const tick = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((s) => model.zEnd / s <= Math.max(4, Math.floor(pw / 60))) ?? 5;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let zz = 0; zz <= model.zEnd + 1e-9; zz += tick) {
      ctx.beginPath(); ctx.moveTo(X(zz), mt); ctx.lineTo(X(zz), mt + ph); ctx.stroke();
      ctx.fillText(sig(zz), X(zz), mt + ph + 6);
    }
    label(ctx, 'z (m)', ml + pw / 2, mt + ph + 24, { color: colors.text, font, baseline: 'top', W });
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const mm of [-25, 0, 25]) {
      ctx.beginPath(); ctx.moveTo(ml, Y(mm / 1000)); ctx.lineTo(ml + pw, Y(mm / 1000)); ctx.stroke();
      ctx.fillText(String(mm), ml - 6, Y(mm / 1000));
    }
    ctx.save(); ctx.translate(16, mt + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center';
    ctx.fillText('x, y (mm)', 0, 0); ctx.restore();

    // The beam pipe (the pole-tip radius) and the pole pieces, ℓ wide (at least 8 px).
    ctx.strokeStyle = colors.axis; ctx.setLineDash([5, 4]);
    for (const m of [APERTURE, -APERTURE]) { ctx.beginPath(); ctx.moveTo(ml, Y(m)); ctx.lineTo(ml + pw, Y(m)); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const quad of model.quads) {
      const qw = Math.max(8, (model.l / model.zEnd) * pw);
      for (const [a, b] of [[APERTURE, yMax], [-yMax, -APERTURE]]) {
        ctx.fillStyle = quad.type === 'F' ? cx : cy; ctx.globalAlpha = 0.25;
        ctx.fillRect(X(quad.z) - qw / 2, Y(b), qw, Y(a) - Y(b));
        ctx.globalAlpha = 1; ctx.strokeStyle = colors.axis;
        ctx.strokeRect(X(quad.z) - qw / 2, Y(b), qw, Y(a) - Y(b));
      }
      label(ctx, `Q${quad.n} ${quad.type}`, X(quad.z), mt - 4, { color: colors.ink, font: bold, baseline: 'bottom', W });
    }

    // The x and y envelopes (2σ).
    const N = Math.max(100, Math.round(pw));
    const env = Array.from({ length: N + 1 }, (_, i) => { const zz = (i / N) * model.zEnd; return [zz, model.sigma(zz)]; });
    ctx.save(); ctx.beginPath(); ctx.rect(ml, mt, pw, ph); ctx.clip();
    for (const [plane, col, dash] of [['y', cy, [7, 4]], ['x', cx, []]]) {
      const a = (s) => 2 * s[plane];
      ctx.fillStyle = col; ctx.globalAlpha = 0.1; ctx.beginPath();
      env.forEach(([zz, s], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(zz), Y(a(s))));
      for (let i = env.length - 1; i >= 0; i--) ctx.lineTo(X(env[i][0]), Y(-a(env[i][1])));
      ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash(dash);
      for (const sgn of [1, -1]) {
        ctx.beginPath(); env.forEach(([zz, s], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(zz), Y(sgn * a(s)))); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.restore();

    // The foci, or an arrow at the right edge for one past the view.
    const foci = [['x', model.foci.x, cx], ['y', model.foci.y, cy]].filter(([, f]) => f !== null);
    let edgeRow = 0;
    for (const [plane, f, col] of foci) {
      const zz = last.z + f;
      if (zz > model.zEnd + 1e-9) {
        label(ctx, `${plane} focus → ${sig(f)} m`, ml + pw - 4, mt + 4 + 18 * edgeRow++, { color: col, font: bold, align: 'right', baseline: 'top', W });
        continue;
      }
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(X(zz), mt); ctx.lineTo(X(zz), mt + ph); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X(zz), Y(0) - 7); ctx.lineTo(X(zz) - 6, Y(0) - 16); ctx.lineTo(X(zz) + 6, Y(0) - 16); ctx.closePath(); ctx.fill();
      const crowded = plane === 'y' && foci.length === 2 && model.foci.x !== null && Math.abs(model.foci.x - model.foci.y) * pw / model.zEnd < 70;
      label(ctx, `${plane} focus`, X(zz), mt + 4 + (crowded ? 18 : 0), { color: col, font: bold, baseline: 'top', W });
    }

    // The overall focal point, f²/d past quad 2, with its bracket (while the pair focuses both planes).
    if (model.focusesBoth && last.z + model.fTotal <= model.zEnd + 1e-9) {
      const zz = last.z + model.fTotal;
      ctx.strokeStyle = green; ctx.fillStyle = green; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(zz), Y(0), 6, 0, 2 * Math.PI); ctx.stroke();
      const yb = mt + ph - 22;
      ctx.lineWidth = 1.5;
      arrow(ctx, X(last.z) + 2, yb, X(zz) - 2, yb, 7); arrow(ctx, X(zz) - 2, yb, X(last.z) + 2, yb, 7);
      const mean = (model.foci.x + model.foci.y) / 2;
      const text = `f²/d = ${sig(model.fTotal)} m · mean of foci ${sig(mean)} m`;
      ctx.font = bold;
      const short = ctx.measureText(text).width > Math.abs(X(zz) - X(last.z)) + 120;
      label(ctx, short ? `f²/d = ${sig(model.fTotal)} m` : text, (X(last.z) + X(zz)) / 2, yb - 4,
        { color: green, font: bold, baseline: 'bottom', W });
    }

    // The cursor.
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(X(z), mt); ctx.lineTo(X(z), mt + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(z), mt + ph); ctx.lineTo(X(z) - 7, mt + ph + 9); ctx.lineTo(X(z) + 7, mt + ph + 9); ctx.closePath(); ctx.fill();

    // Legend and title.
    const lx = ml + 10; const ly = Y(-APERTURE) + 14;
    ctx.lineWidth = 2; ctx.strokeStyle = cx;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 22, ly); ctx.stroke();
    label(ctx, 'x (2σ)', lx + 28, ly, { color: colors.text, font, align: 'left', W });
    ctx.strokeStyle = cy; ctx.setLineDash([7, 4]);
    ctx.beginPath(); ctx.moveTo(lx + 92, ly); ctx.lineTo(lx + 114, ly); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, 'y (2σ)', lx + 120, ly, { color: colors.text, font, align: 'left', W });
    label(ctx, 'Side view along z', 10, 16, { color: colors.ink, font: bold, align: 'left', W });
  }

  /** The x–y cross-section at zz: pole tips, field lines, the cloud and the force arrows. */
  function drawSection(cv, zz, heading) {
    const { ctx, W, H } = prepCanvas(cv, colors.background);
    const font = fontOf(colors);
    const bold = `bold ${font}`;
    const [cx, cy, accent] = colors.traces;
    const head = 26;
    const side = Math.max(40, Math.min(W, H - head) - 12);
    const ox = W / 2; const oy = head + (H - head) / 2;
    const R = APERTURE;
    const sc = side / 2 / (R * 1.45); // px per m
    const X = (m) => ox + m * sc; const Y = (m) => oy - m * sc;
    const quad = timeline.inQuad(zz);
    const near = quad ?? model.quads.reduce((a, b) => (Math.abs(b.z - zz) < Math.abs(a.z - zz) ? b : a));
    const gSign = Math.sign(near.g);

    ctx.save();
    ctx.beginPath(); ctx.rect(ox - side / 2, oy - side / 2, side, side); ctx.clip();
    // Pole tips: beyond the hyperbolas |xy| = R²/2. A pole is S where B = g(y, x) points into it.
    const L = R * 1.5;
    for (const [sx, sy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const xm = (R * R) / (2 * L) + (L - (R * R) / (2 * L)) * (i / 40);
        (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(sx * xm), Y(sy * (R * R) / (2 * xm)));
      }
      ctx.lineTo(X(sx * L), Y(sy * L)); ctx.closePath();
      const south = sx * sy * gSign > 0;
      ctx.fillStyle = quad ? (south ? cx : cy) : colors.grid; ctx.globalAlpha = quad ? 0.25 : 1; ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = quad ? colors.axis : colors.muted; ctx.lineWidth = 1.5; ctx.stroke();
      label(ctx, south ? 'S' : 'N', X(sx * R * 1.08), Y(sy * R * 1.08), { color: quad ? colors.ink : colors.text, font: bold, W });
    }
    // Field lines inside a quad: the hyperbolas y² − x² = c, arrowed along B = g(y, x).
    if (quad) {
      ctx.strokeStyle = colors.axis; ctx.fillStyle = colors.axis; ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
      for (const c of [0.12, 0.35, 0.65].map((k) => k * R * R)) {
        for (const [flip, br] of [[false, 1], [false, -1], [true, 1], [true, -1]]) {
          const pts = [];
          for (let t = -R; t <= R; t += R / 40) {
            const u = br * Math.sqrt(c + t * t);
            const [x, y] = flip ? [u, t] : [t, u];
            if (Math.hypot(x, y) < R * 0.95) pts.push([x, y]);
          }
          if (pts.length < 2) continue;
          ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(x), Y(y))); ctx.stroke();
          const [mx, my] = flip ? [br * Math.sqrt(c), 0] : [0, br * Math.sqrt(c)];
          const bx = gSign * my; const by = gSign * mx; const n = Math.hypot(bx, by);
          const a = 0.002;
          arrow(ctx, X(mx - (a * bx) / n), Y(my - (a * by) / n), X(mx + (a * bx) / n), Y(my + (a * by) / n), 6);
        }
      }
      ctx.globalAlpha = 1;
    }
    // Axes.
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(-L), oy); ctx.lineTo(X(L), oy); ctx.moveTo(ox, Y(L)); ctx.lineTo(ox, Y(-L)); ctx.stroke();
    // The cloud.
    const moved = quadTransport(cloud, model.transfer(zz));
    ctx.fillStyle = colors.ink;
    for (const p of moved) {
      ctx.globalAlpha = Math.hypot(p.x, p.y) > R ? 0.35 : 0.75;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 1.8, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Force arrows on points around the cloud's 2.2σ ellipse: F = qvg(−x, y), scaled to read.
    if (quad) {
      const s = model.sigma(zz);
      const ax = 2.2 * s.x; const ay = 2.2 * s.y;
      const { q } = particleOf(particle.get());
      const n = 16;
      const pts = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * (i + 0.5)) / n;
        const x = ax * Math.cos(a); const y = ay * Math.sin(a);
        return { x, y, F: quadForce(q, model.beam.v, quad.g, x, y) };
      });
      const big = Math.max(...pts.map((p) => Math.hypot(p.F.Fx, p.F.Fy))) || 1;
      const k = Math.min(40, side * 0.12) / big; // px per newton: the largest arrow is 40 px
      ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 2;
      for (const p of pts) {
        ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3, 0, 2 * Math.PI); ctx.fill();
        arrow(ctx, X(p.x), Y(p.y), X(p.x) + k * p.F.Fx, Y(p.y) - k * p.F.Fy, 7);
      }
    }
    ctx.restore();
    // Frame and labels.
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1; ctx.strokeRect(ox - side / 2, oy - side / 2, side, side);
    label(ctx, 'x', ox + side / 2 - 10, oy - 10, { color: cx, font, W });
    label(ctx, 'y', ox + 10, oy - side / 2 + 12, { color: cy, font, W });
    if (side > 200) {
      const bx = ox - side / 2 + 12; const by = oy + side / 2 - 14;
      ctx.strokeStyle = colors.text; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 0.01 * sc, by); ctx.stroke();
      label(ctx, '10 mm', bx + 0.01 * sc + 6, by, { color: colors.text, font, align: 'left', W });
    }
    label(ctx, heading, 10, 14, { color: colors.ink, font: bold, align: 'left', W });
    // What the quad does, beside the heading where it fits.
    if (quad) {
      const what = quad.type === 'F' ? 'focuses x, defocuses y' : 'focuses y, defocuses x';
      ctx.font = bold; const used = ctx.measureText(heading).width;
      ctx.font = font; const need = ctx.measureText(what).width;
      if (10 + used + 24 + need <= W - 10) label(ctx, what, W - 10, 14, { color: colors.text, font, align: 'right', W });
    }
  }

  function draw() {
    if (!colors) readColors();
    drawSide();
    drawSection(entranceCv, 0, 'Entrance: z = 0 m');
    const at = stopAt(z);
    const quad = timeline.inQuad(z);
    drawSection(cursorCv, z, at >= 0 ? `${model.stops[at].name}: z = ${sig(z)} m`
      : `Cursor: z = ${sig(z)} m${quad ? ` (in Q${quad.n})` : ''}`);
  }

  // ── Readouts ──
  const span = (cls, text) => h('span', { class: cls }, text);
  const b = (text) => h('b', {}, text);
  function renderStrip() {
    strip.replaceChildren();
    const m = model;
    if (m.quads.length === 1) {
      const pl = m.quads[0].type === 'F' ? 'x' : 'y';
      const other = pl === 'x' ? 'y' : 'x';
      strip.append(
        h('span', {}, 'One quad: ', span(`acc-quad-${pl}`, pl), ' focuses at f = ', b(formatLength(m.f)), ' past Q1; ',
          span(`acc-quad-${other}`, other), ' diverges.'),
        span('acc-quad-dim', 'It focuses one plane only: a pair focuses both.'));
      return;
    }
    const focus = (v) => (v === null ? 'none' : formatLength(v));
    strip.append(h('span', {}, 'Past Q2: ', span('acc-quad-x', 'x focus'), ' ', b(focus(m.foci.x)), ', ',
      span('acc-quad-y', 'y focus'), ' ', b(focus(m.foci.y))));
    if (m.focusesBoth) {
      const mean = (m.foci.x + m.foci.y) / 2;
      const ok = Math.abs(mean - m.fTotal) <= 0.01 * m.fTotal;
      strip.append(h('span', {}, 'mean ', b(formatLength(mean))),
        h('span', {}, '1/f_total = d/f², so f_total = f²/d = ', b(formatLength(m.fTotal)), ok ? span('acc-quad-ok', ' ✓') : null));
      const s = m.sigma(m.quads[1].z + m.focalPoint);
      strip.append(h('span', {}, 'At f²/d: σx ', b(`${(s.x * 1000).toPrecision(2)} mm`), ', σy ', b(`${(s.y * 1000).toPrecision(2)} mm`),
        ` (entrance ${sig(QUAD_BEAM.sigma * 1000, 2)} mm): round, about d/f = `, b(sig(m.d / m.f, 2)), ' of its entrance size'));
    } else {
      const first = m.quads[0].type === 'F' ? 'x' : 'y';
      strip.append(h('span', {}, 'f_total = f²/d = ', b(formatLength(m.fTotal))),
        span('acc-quad-warn', `d ≥ f: no ${first} focus past Q2, so the pair doesn't focus both planes`));
    }
  }

  function renderStops() {
    const at = stopAt(z);
    stopList.replaceChildren(...model.stops.map((s, i) => h('li', {
      class: s.strong ? 'acc-quad-strong' : null, 'aria-current': i === at ? 'true' : null,
    }, s.name, ' ', span('acc-quad-dim', `z = ${sig(s.z)} m`))));
    if (!backCtl.isLocked()) back.disabled = z <= 1e-12;
    if (!stepCtl.isLocked()) step.disabled = !model.stops.some((s) => s.z > z + 1e-9);
  }

  function emit() { if (model) changes.emit(getState()); }

  /** Redraw what follows the cursor, and publish. */
  function moveTo(zz) {
    z = Math.min(model.zEnd, Math.max(0, zz));
    cursor.display(z, model.zEnd);
    renderStops();
    draw();
    emit();
  }

  function update() {
    build();
    quad1.display(typeOf(polarity));
    dWrap.hidden = quads.get() !== 'pair';
    pReadout.update(model.beam.pc);
    beam.update(model.beam);
    fReadout.update(model.f);
    fTotalReadout.update(model.fTotal);
    renderStrip();
    moveTo(z);
  }

  // ── Playback ──
  const player = playLoop((dt) => {
    if (!time.playing()) return false;
    if (!dt) return true; // the first frame only starts the clock
    const next = timeline.zAt(timeline.tAt(z) + dt * speed.get());
    if (next >= model.zEnd - 1e-12) { time.stop(); moveTo(model.zEnd); return false; }
    moveTo(next);
    return true;
  }, { maxDt: 0.05 });

  back.addEventListener('click', () => {
    if (backCtl.isLocked()) return;
    time.stop();
    moveTo(model.stops.filter((s) => s.z < z - 1e-9).at(-1)?.z ?? 0);
  });
  step.addEventListener('click', () => {
    if (stepCtl.isLocked()) return;
    time.stop();
    const next = model.stops.find((s) => s.z > z + 1e-9);
    if (next) moveTo(next.z);
  });

  // Drag the cursor along the side view.
  let dragging = false;
  const zAtPointer = (e) => {
    const r = sideCv.getBoundingClientRect();
    return ((e.clientX - r.left - sideGeom.ml) / sideGeom.pw) * model.zEnd;
  };
  sideCv.style.cursor = 'ew-resize';
  sideCv.style.touchAction = 'none';
  sideCv.addEventListener('pointerdown', (e) => {
    if (cursor.isLocked() || !sideGeom) return;
    dragging = true; time.stop();
    sideCv.setPointerCapture(e.pointerId);
    moveTo(zAtPointer(e));
  });
  sideCv.addEventListener('pointermove', (e) => { if (dragging) moveTo(zAtPointer(e)); });
  const endDrag = () => { dragging = false; };
  sideCv.addEventListener('pointerup', endDrag);
  sideCv.addEventListener('pointercancel', endDrag);

  const stopResizing = redrawOnResize(root, () => { if (model) draw(); });
  readColors();
  update();

  const controls = [particle, relativity, K, g, l, quads, quad1, d, backCtl, stepCtl, ...time.controls, cursor];
  const READERS = [
    ['particle', particle, readParticle], ['relativity', relativity, readBool], ['K', K, readIn(RANGES.K)],
    ['g', g, readIn(RANGES.g)], ['l', l, readIn(RANGES.l)], ['quads', quads, readQuads], ['quad1', quad1, readType],
    ['d', d, readIn(RANGES.d)], ['speed', speed, readIn(RANGES.speed)],
  ];
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(controls),
    displays: [
      { id: 'side', label: 'Side view along z', snapshot: canvasSnapshot(sideCv, draw) },
      { id: 'entrance', label: 'Cross-section at the entrance', snapshot: canvasSnapshot(entranceCv, draw) },
      { id: 'cursor', label: 'Cross-section at the cursor', snapshot: canvasSnapshot(cursorCv, draw) },
      { id: 'focal-check', label: 'Focal check', snapshot: async () => { if (!colors) readColors(); return textPng(readoutLines(strip, ':scope > span'), colors); } },
    ],
    serialize: () => Object.fromEntries(READERS.map(([key, control]) => [key, control.get()])),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const [key, control, read] of READERS) {
          const v = read(saved?.[key]);
          if (v !== null) control.set(v);
        }
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      player.stop();
      time.stop();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
