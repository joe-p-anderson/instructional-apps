// Aether Tool, Moving medium Mode: light crossing moving water, one tile per Model, drawn in the
// lab frame. Four toggles show and hide the tiles (at least one stays shown): one shown tile
// fills the width, two or more tile two to a row in MODELS order, so all four make a 2×2 grid.
// Each tile shows the water flowing at v (drifting arrows in the water's colour) and wavefronts
// crossing it at that Model's lab speed (../engine.js labSpeed).
//
// The three aether tiles are labelled as the 1880s models and draw the aether as a continuum:
// scattered arrows in the aether's colour that point along its drift (engine aetherDrift) and
// move with it, each as long as the drift is fast. Stationary has none (the aether is at rest),
// Total drag's match the water's, and Fresnel's are shorter and slower, shrinking to nothing as
// n → 1. Under each aether tile an arrow sum, "light relative to the aether" (c/n) + "the
// aether's drift" = "light in the lab", makes the drag visible. The Lorentz/Einstein tile draws
// no aether: its sum adds light's speed seen from the water to the water's speed relativistically,
// falling short of the plain sum (a dashed mark).
//
// Aether wind (off by default): Earth moves through the aether at E, in the plane of the picture
// at ψ (State windAngle, degrees, 0 = along the light, 90 = up the screen) from the light, at a
// fixed speed drawn on its own exaggeration (E_SHOWN). Each aether tile's drift then takes the
// wind as a vector (engine aetherDrift): Stationary −E, Fresnel fv − (1 − f)E, Total drag still v
// (Earth drags its aether); Lorentz/Einstein has no aether. The aether arrows point along the full
// drift; the wavefronts and the arrow sum use its part along the light. A dial beside the toggle
// shows the tube with the light fixed, Earth's motion at ψ and the wind (dashed) opposite; drag
// round it or use the arrow keys to turn the lab. The physics has y up and the canvas y down: y
// flips only where a drift or an angle becomes canvas motion (tick, drawPanel, the dial).
//
// Every moving thing advances by its velocity × the frame time, so a change of v, n or the drift
// changes motion only from then on and nothing jumps.
//
// No numbers: no speed readout, no drag coefficient f and no formula appear, because students
// derive f = 1 − 1/n² on paper. The water's speed is exaggerated by one factor (V_SHOWN: the
// top speed V_MAX is drawn as 0.3c) for every tile, and every tile draws speeds on one scale
// (px per c), so wavefront spacing and the arrow sums compare across tiles.
//
// Setup: { v, n, shown, wind, windAngle } (any subset; DEFAULTS below). v in m/s, signed (+ along the light): a
//   negative v sets the speed and the reversed flow. n the water's refractive index. shown the
//   Model ids to show, as a list or the State's text (readShown); all four by default. wind
//   true/false (off by default); windAngle ψ in degrees (0 by default).
// State (state.snapshot(), each with a label and unit in describe()): mode ('medium'), v (m/s,
//   signed), n, shown (the shown Model ids as text in MODELS order, 'stationary,total,...'),
//   wind (boolean), windAngle (degrees, 0 to 359, 0 = Earth moving along the light).
// Controls: 'shown' (the four Model toggles; get() is the State's text, set() takes a list or
//   that text and ignores one that names no Model); slider 'v' (Water speed v, 0 to V_MAX m/s,
//   reset 0; get()/set() use the signed v, so a negative set reverses the flow); toggle button
//   'reverse' (Reverse flow, pressed while the water runs against the light; get() is that
//   boolean); slider 'n' (Refractive index n, 1 to N_MAX, reset 1 for air);
//   toggle button 'wind' (Aether wind, pressed while on; get() is that
//   boolean); dial 'windAngle' (a focusable slider: drag round it, arrow keys turn it by
//   ANGLE_STEP; get()/set() in degrees, wrapped to 0 to 359; drawn greyed while the wind is off).
// Displays: 'stationary', 'total', 'fresnel', 'lorentz' (the tiles, in MODELS order; each an
//   HTML title and key over its canvas).
// serialize() is { v, n, shown, reverse, wind, windAngle }; restore() ignores non-numbers and unknown Models,
//   clamps, never leaves no Model shown, and reports once. reverse keeps the direction of a
//   still (v = 0) flow; a non-zero v's sign wins.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, section, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { C, FIZEAU, MODELS, aetherDrift, earthVelocity, labSpeed } from '../engine.js';
import { MODEL_STYLE } from '../plot.js';
import { fontOf, label, lineHeightOf, prepCanvas, readsAsNumber, redrawOnResize, snapshotOf } from '../draw.js';
import { STYLE, toolStyles } from '../styles.js';

export const id = 'medium';
export const title = 'Moving medium';
export const setupKeys = ['v', 'n', 'shown', 'wind', 'windAngle'];

export const V_MAX = FIZEAU.vMax; // m/s
export const N_MAX = 2;
const V_SHOWN = (0.3 * C) / V_MAX; // the drawn water speed per m/s of v, the same in every tile
const PX_PER_C = 110; // screen speed at c, px/s: wavefronts and arrows alike
const ARROW_PX_PER_C = 120; // a drifting arrow's length at speed c, px
const E_SHOWN = 0.15 * C; // Earth's drawn speed through the aether, fixed, on its own exaggeration
const ANGLE_STEP = 5; // degrees per arrow key on the dial
const WAVES_PER_S = 1.6; // the wavefronts' frequency on screen, the same in every tile
const ALL = MODELS.map((m) => m.id);

const DEFAULTS = { v: 4, n: FIZEAU.n, shown: ALL, wind: false, windAngle: 0 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  v: { label: 'Water speed v (+ along the light)', unit: 'm/s' },
  n: { label: 'Refractive index of water n', unit: '' },
  shown: { label: 'Models shown', unit: '' },
  wind: { label: 'Aether wind (Earth moving through the aether)', unit: '' },
  windAngle: { label: 'Earth’s motion ψ from the light’s direction', unit: 'degrees' },
};

const SUBTITLE = {
  stationary: '1880s aether model',
  total: '1880s aether model',
  fresnel: '1880s aether model',
  lorentz: 'Velocity addition, no aether',
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const wrapAngle = (deg) => ((Math.round(deg) % 360) + 360) % 360;

/**
 * The Model ids a Setup, saved or set `shown` value names, in MODELS order: a list of ids or the
 * State's comma-separated text. Unknown and repeated ids are dropped; [] when it names none.
 */
export function readShown(value) {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const named = new Set(list.map((x) => (typeof x === 'string' ? x.trim() : x)));
  return ALL.filter((m) => named.has(m));
}

// Fixed pseudo-random spots for the water's and the aether's arrows (unit square).
const spots = (count, seed) => {
  let s = seed;
  const next = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  return Array.from({ length: count }, () => [next(), next()]);
};
const WATER_SPOTS = spots(12, 3);
const AETHER_SPOTS = spots(14, 41);

export function mount(container, setup = {}) {
  const initial = { ...DEFAULTS };
  for (const k of ['v', 'n']) if (readsAsNumber(setup?.[k])) initial[k] = Number(setup[k]);
  if (readShown(setup?.shown).length) initial.shown = readShown(setup.shown);
  if (typeof setup?.wind === 'boolean') initial.wind = setup.wind;
  if (readsAsNumber(setup?.windAngle)) initial.windAngle = Number(setup.windAngle);
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  let reversed = initial.v < 0;
  let shown = new Set(initial.shown);

  const speed = slider({ id: 'v', label: 'Water speed v', name: 'Water speed v', unit: 'm/s',
    min: 0, max: V_MAX, step: 0.01, decimals: 2, value: clamp(Math.abs(initial.v), 0, V_MAX), reset: 0, onChange: changed });
  const signedV = () => (reversed ? -speed.get() : speed.get()) + 0; // + 0: a still flow is 0, not −0

  const reverseBtn = h('button', { type: 'button', class: 'fw-button ae-reverse', 'aria-label': 'Reverse flow' }, 'Reverse flow');
  const direction = h('p', { class: 'ae-model-note ae-flow-direction', 'aria-live': 'polite' });
  const setReversed = (r) => {
    reversed = Boolean(r);
    reverseBtn.setAttribute('aria-pressed', String(reversed));
    direction.textContent = reversed ? 'The water runs against the light (←).' : 'The water runs with the light (→).';
    changed();
  };
  const reverse = createControl({ id: 'reverse', label: 'Reverse flow', el: reverseBtn, get: () => reversed, set: setReversed });
  reverseBtn.addEventListener('click', () => { if (!reverse.isLocked()) setReversed(!reversed); });

  // The v Control is the speed slider, read and set as the signed v.
  const v = {
    ...speed,
    get: signedV,
    set(value) {
      const x = Number(value);
      if (!Number.isFinite(x)) return;
      const was = quiet;
      quiet = true; // one report for the direction and the speed together
      try {
        if (x !== 0) setReversed(x < 0);
        speed.set(Math.abs(x));
      } finally {
        quiet = was;
      }
      changed();
    },
  };

  const n = slider({ id: 'n', label: 'Refractive index n', name: 'Refractive index n',
    min: 1, max: N_MAX, step: 0.001, decimals: 3, value: clamp(initial.n, 1, N_MAX), reset: 1, onChange: changed });

  const toggles = MODELS.map((m) => {
    const b = h('button', { type: 'button', class: 'ae-model-toggle', 'data-model': m.id,
      style: `--ae-model:${MODEL_STYLE[m.id].color}` }, m.short);
    b.addEventListener('click', () => {
      if (shownCtl.isLocked()) return;
      const next = new Set(shown);
      if (next.has(m.id)) next.delete(m.id); else next.add(m.id);
      setShown([...next]);
    });
    return b;
  });
  const togglesEl = h('div', { class: 'ae-model-toggles', role: 'group', 'aria-label': 'Models shown' }, ...toggles);
  const shownText = () => ALL.filter((m) => shown.has(m)).join(',');
  function setShown(value) {
    const list = readShown(value);
    if (!list.length) return; // at least one Model stays shown
    shown = new Set(list);
    layout();
    changed();
  }
  const shownCtl = createControl({ id: 'shown', label: 'Models shown', el: togglesEl, get: shownText, set: setShown });

  // The aether wind: a toggle and the lab-orientation dial.
  let windOn = Boolean(initial.wind);
  let psi = wrapAngle(initial.windAngle);
  const windBtn = h('button', { type: 'button', class: 'fw-button ae-wind', 'aria-label': 'Aether wind' }, 'Aether wind');
  const dialCv = h('canvas', { class: 'ae-wind-dial', role: 'slider', tabindex: '0',
    'aria-label': 'Earth’s motion through the aether, from the light’s direction',
    'aria-valuemin': '0', 'aria-valuemax': '359' });
  const dialEl = h('div', { class: 'ae-wind-dial-wrap' }, dialCv);
  const setWind = (on) => {
    windOn = Boolean(on);
    windBtn.setAttribute('aria-pressed', String(windOn));
    dialEl.classList.toggle('ae-off', !windOn);
    changed();
  };
  const windCtl = createControl({ id: 'wind', label: 'Aether wind', el: windBtn, get: () => windOn, set: setWind });
  windBtn.addEventListener('click', () => { if (!windCtl.isLocked()) setWind(!windOn); });

  const setAngle = (deg) => {
    const x = Number(deg);
    if (!Number.isFinite(x)) return;
    psi = wrapAngle(x);
    dialCv.setAttribute('aria-valuenow', String(psi));
    dialCv.setAttribute('aria-valuetext', `${psi} degrees from the light’s direction, counter-clockwise`);
    changed();
  };
  let dragging = false;
  const dialCtl = createControl({ id: 'windAngle', label: 'Earth’s motion ψ', el: dialEl, get: () => psi, set: setAngle,
    onLock(locked) {
      if (locked) { dialCv.setAttribute('aria-disabled', 'true'); dialCv.tabIndex = -1; dragging = false; }
      else { dialCv.removeAttribute('aria-disabled'); dialCv.tabIndex = 0; }
    } });
  const pointAt = (e) => { // y flips here: up the screen is +ψ
    const r = dialCv.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2; const dy = e.clientY - r.top - r.height / 2;
    if (Math.hypot(dx, dy) > 2) setAngle((Math.atan2(-dy, dx) * 180) / Math.PI);
  };
  dialCv.addEventListener('pointerdown', (e) => {
    if (dialCtl.isLocked()) return;
    dragging = true;
    dialCv.setPointerCapture?.(e.pointerId);
    dialCv.focus();
    pointAt(e);
    e.preventDefault();
  });
  dialCv.addEventListener('pointermove', (e) => { if (dragging && !dialCtl.isLocked()) pointAt(e); });
  const endDrag = () => { dragging = false; };
  dialCv.addEventListener('pointerup', endDrag);
  dialCv.addEventListener('pointercancel', endDrag);
  dialCv.addEventListener('keydown', (e) => {
    if (dialCtl.isLocked()) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') setAngle(psi + ANGLE_STEP);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') setAngle(psi - ANGLE_STEP);
    else if (e.key === 'Home') setAngle(0);
    else return;
    e.preventDefault();
  });

  const ctl = { shown: shownCtl, v, reverse, n, wind: windCtl, windAngle: dialCtl };
  const getState = () => ({ mode: id, v: signedV(), n: n.get(), shown: shownText(), wind: windOn, windAngle: psi });
  const shownV = () => signedV() * V_SHOWN; // m/s, the exaggerated speed every tile draws
  // Earth's drawn velocity through the aether ({ along, across }, y up), none while the wind is off.
  const earth = () => (windOn ? earthVelocity(E_SHOWN, psi) : undefined);

  // ── Layout ──
  const swatch = (color, words) => h('span', { class: 'ae-key-item', style: `--ae-key:${color}` }, words);
  const panels = MODELS.map((m) => {
    const cv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': `${m.label}: light in moving water` });
    const aether = m.id !== 'lorentz';
    const key = h('p', { class: 'ae-key' },
      swatch(STYLE.medium.waterArrow, 'the water’s flow'),
      aether ? swatch(STYLE.medium.aether, 'the aether’s drift') : null,
      swatch(MODEL_STYLE[m.id].color, 'wavefronts'));
    const el = h('div', { class: 'fw-display ae-panel', 'data-display': m.id },
      h('div', { class: 'ae-panel-head' },
        h('h3', { class: 'ae-panel-title' }, m.label),
        h('p', { class: 'ae-panel-sub' }, SUBTITLE[m.id]),
        key),
      cv);
    // Each moving thing's travel so far (px): the water's and the aether's arrows, the wavefronts.
    return { model: m, cv, el, water: [0, 0], aether: [0, 0], phase: 0 };
  });
  const grid = h('div', { class: 'ae-displays ae-medium' }, ...panels.map((p) => p.el));
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Show Models', togglesEl),
      section('Water', speed.el, h('div', { class: 'ae-reverse-row' }, reverseBtn), direction, n.el,
        h('p', { class: 'ae-model-note' },
          'Speeds are drawn exaggerated, by the same factor in every panel.')),
      section('Aether wind', h('div', { class: 'ae-reverse-row' }, windBtn), dialEl,
        h('p', { class: 'ae-model-note' },
          'Earth moves through the aether. Drag round the dial to turn the lab.'))),
    h('div', { class: 'fw-displays' }, grid));
  container.append(root);

  // Stationary's key says its aether is at rest, until the wind blows through it.
  const stationaryKey = panels[0].el.querySelectorAll('.ae-key-item')[1];
  const keyWords = () => { stationaryKey.textContent = windOn ? 'the aether’s drift' : 'the aether’s drift (none: at rest)'; };

  function layout() {
    for (const p of panels) p.el.hidden = !shown.has(p.model.id);
    toggles.forEach((b, i) => b.setAttribute('aria-pressed', String(shown.has(MODELS[i].id))));
    grid.dataset.count = String(shown.size);
  }

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Animation: velocity × frame time, so a change of speed re-aims motion from now on ──
  let raf = 0;
  let last = 0;
  function tick(now) {
    raf = 0;
    if (!root.isConnected) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const nn = n.get();
    const u = shownV();
    const E = earth();
    const step = (PX_PER_C / C) * dt; // px per (m/s) this frame
    for (const p of panels) {
      p.water[0] += u * step;
      const d = aetherDrift(p.model, nn, u, E);
      if (d) { p.aether[0] += d.along * step; p.aether[1] -= d.across * step; } // canvas y runs down
      p.phase += labSpeed(p.model, nn, u, E) * step;
    }
    if (root.offsetParent) draw();
    raf = requestAnimationFrame(tick);
  }

  // ── Drawing ──
  // An arrow from (x0, y0) to (x1, y1); its head scales down on a short arrow.
  const arrow = (ctx, x0, y0, x1, y1, { color, width = 3, dash = [] }) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1) return;
    const ux = (x1 - x0) / len; const uy = (y1 - y0) / len;
    const head = Math.min(9, len * 0.6);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * head * 0.8, y1 - uy * head * 0.8); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * head - uy * head * 0.55, y1 - uy * head + ux * head * 0.55);
    ctx.lineTo(x1 - ux * head + uy * head * 0.55, y1 - uy * head - ux * head * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  const wrap = (x, span) => ((x % span) + span) % span;

  // Scattered arrows drifting at velocity (vx, vy) m/s (canvas axes), travelled `at` px so far.
  function driftingArrows(ctx, pts, box, [vx, vy], at, color) {
    const sp = Math.hypot(vx, vy);
    const len = (sp / C) * ARROW_PX_PER_C;
    if (len < 1) return; // at rest (or nearly): no arrows
    const ux = vx / sp; const uy = vy / sp;
    const spanX = box.w + 40; const spanY = box.h - 12;
    ctx.save();
    ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
    for (const [a, b] of pts) {
      const x = box.x - 20 + wrap(a * spanX + at[0], spanX);
      const y = box.y + 6 + wrap(b * spanY + at[1], spanY);
      arrow(ctx, x - (ux * len) / 2, y - (uy * len) / 2, x + (ux * len) / 2, y + (uy * len) / 2, { color, width: 2 });
    }
    ctx.restore();
  }

  function drawPanel(p) {
    const { ctx, W, H } = prepCanvas(p.cv, colors.background);
    const font = fontOf(colors);
    const lineH = lineHeightOf(colors);
    const m = p.model;
    const nn = n.get();
    const u = shownV();
    const color = MODEL_STYLE[m.id].color;
    const text = { color: colors.text, font, W, align: 'left' };
    const pad = 8;
    const ROWS = 3;
    const reserved = ROWS * lineH * 1.7 + lineH * 1.2; // the same for every tile, so the water lines up
    const box = { x: 0, y: pad, w: W, h: Math.max(40, H - reserved - pad) };

    // The water, its arrows drifting at the drawn water speed; the aether's at its drift.
    ctx.save();
    ctx.fillStyle = STYLE.medium.water;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    driftingArrows(ctx, WATER_SPOTS, box, [u, 0], p.water, STYLE.medium.waterArrow);
    const E = earth();
    const d = aetherDrift(m, nn, u, E);
    if (d) driftingArrows(ctx, AETHER_SPOTS, box, [d.along, -d.across], p.aether, STYLE.medium.aether);

    // The wavefronts, spaced by speed over a common frequency and moving at the lab speed.
    const lab = labSpeed(m, nn, u, E) / C; // in units of c
    const spacing = Math.max(6, (lab * PX_PER_C) / WAVES_PER_S);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    for (let x = wrap(p.phase, spacing); x < W; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); ctx.stroke();
    }
    ctx.restore();

    // Below the water: the arrow sum, c drawn at the same length in every tile.
    const x0 = pad;
    const perC = (W - 2 * pad) / 1.35;
    const cX = x0 + perC;
    const still = x0 + perC / nn; // where c/n ends
    const rows = d
      ? [['light relative to the aether', x0, still, colors.ink],
        ['+ the aether’s drift', still, still + (d.along / C) * perC, STYLE.medium.aether],
        ['= light in the lab', x0, x0 + lab * perC, color]]
      : [['light, seen from the water', x0, still, colors.ink],
        ['+ the water', still, still + (u / C) * perC, STYLE.medium.waterArrow],
        ['= light in the lab', x0, x0 + lab * perC, color]];
    let y = H - ROWS * lineH * 1.7 - 2;
    // The vacuum speed c, a dashed mark through the arrows.
    ctx.save();
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(cX, y + lineH * 0.2); ctx.lineTo(cX, H - 2); ctx.stroke();
    ctx.restore();
    label(ctx, 'c', cX + 4, y + lineH * 0.4, text);
    rows.forEach(([words, a, b, rowColor], i) => {
      const ly = y + lineH * 0.5; const ay = y + lineH * 1.25;
      label(ctx, words, x0, ly, { ...text, W: cX - 2 });
      const sum = i === rows.length - 1;
      arrow(ctx, a, ay, b, ay, { color: rowColor, width: sum ? 3.5 : 2.5 });
      if (!d && sum) {
        // Where the plain sum would end: relativity falls short of it.
        const plain = still + (u / C) * perC;
        ctx.save();
        ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(plain, ay - 7); ctx.lineTo(plain, ay + 7); ctx.stroke();
        ctx.restore();
      }
      y += lineH * 1.7;
    });
  }

  // The dial: the tube with the light fixed along +x, Earth's motion at ψ, the wind (dashed)
  // opposite; greyed while the wind is off. Physics y is up, so on the canvas it is −sin ψ.
  function drawDial() {
    const { ctx, W, H } = prepCanvas(dialCv, colors.background);
    const cx = W / 2; const cy = H / 2; const R = Math.min(W, H) * 0.42;
    const font = fontOf(colors);
    ctx.save();
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
    ctx.fillStyle = STYLE.medium.water;
    ctx.fillRect(cx - R * 0.6, cy - 8, R * 1.2, 16);
    ctx.restore();
    arrow(ctx, cx - R * 0.5, cy, cx + R * 0.55, cy, { color: colors.ink, width: 2 });
    label(ctx, 'light', cx + R * 0.15, cy + 18, { color: colors.ink, font, W });
    const ux = Math.cos((psi * Math.PI) / 180); const uy = -Math.sin((psi * Math.PI) / 180);
    const earthColor = windOn ? STYLE.medium.earth : colors.grid;
    const windColor = windOn ? STYLE.medium.aether : colors.grid;
    arrow(ctx, cx, cy, cx + ux * R * 0.95, cy + uy * R * 0.95, { color: earthColor, width: 3 });
    label(ctx, 'Earth', cx + ux * R * 0.65 - uy * 26, cy + uy * R * 0.65 + ux * 26, { color: earthColor, font, W });
    arrow(ctx, cx - ux * R * 0.2, cy - uy * R * 0.2, cx - ux * R * 0.95, cy - uy * R * 0.95,
      { color: windColor, width: 2, dash: [5, 4] });
    label(ctx, 'wind', cx - ux * R * 0.65 - uy * 26, cy - uy * R * 0.65 + ux * 26, { color: windColor, font, W });
  }

  function draw() {
    if (!colors) readColors();
    for (const p of panels) if (shown.has(p.model.id)) drawPanel(p);
    drawDial();
  }

  function update() {
    keyWords();
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  quiet = true;
  setReversed(reversed);
  setWind(windOn);
  setAngle(psi);
  quiet = false;
  layout();
  readColors();
  update();
  raf = requestAnimationFrame(tick);

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(ctl),
    displays: panels.map((p) => ({ id: p.model.id, label: p.model.label, snapshot: snapshotOf(p.cv, draw) })),
    serialize: () => ({ v: signedV(), n: n.get(), shown: shownText(), reverse: reversed, wind: windOn, windAngle: psi }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (typeof saved?.reverse === 'boolean') setReversed(saved.reverse);
        if (readsAsNumber(saved?.v)) v.set(Number(saved.v));
        if (readsAsNumber(saved?.n)) n.set(Number(saved.n));
        setShown(saved?.shown);
        if (typeof saved?.wind === 'boolean') setWind(saved.wind);
        if (readsAsNumber(saved?.windAngle)) setAngle(Number(saved.windAngle));
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
