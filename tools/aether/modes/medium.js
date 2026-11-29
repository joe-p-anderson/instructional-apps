// Aether Tool, Moving medium Mode: light crossing moving water, one panel per Model, side by
// side. Each panel shows the water flowing at v and wavefronts crossing it at that Model's lab
// speed (../engine.js labSpeed), with an arrow for the lab speed against the vacuum speed c.
// The three aether panels are labelled as the 1880s models and draw the aether in the water as
// dots: Stationary leaves it all at rest, Total drag carries it all, and Fresnel carries the
// excess, n² − 1 of every n² dots (the water holds n² times the vacuum's aether). The
// Lorentz/Einstein panel draws no aether: its arrows add light's speed seen from the water to
// the water's speed relativistically, falling short of the plain sum (a dashed mark).
// Running n down to 1 makes Stationary, Fresnel and Lorentz/Einstein agree.
//
// No numbers: no speed readout, no drag coefficient f and no formula appear, because students
// derive f = 1 − 1/n² on paper. The water's speed is exaggerated by one factor (V_SHOWN: the
// top speed V_MAX is drawn as 0.3c) for every panel, and the wavefronts move at the engine's
// lab speed for that drawn speed, so relativistic addition is exact in the picture too.
//
// Setup: { v, n } (any subset; DEFAULTS below). v in m/s, signed (+ along the light), n the
//   water's refractive index.
// State (state.snapshot(), each with a label and unit in describe()): mode ('medium'), v (m/s),
//   n.
// Controls: sliders 'v' (Water speed v, −V_MAX to V_MAX m/s) and 'n' (Refractive index n, 1 to
//   N_MAX).
// Displays: 'stationary', 'total', 'fresnel', 'lorentz' (the panels, in MODELS order; each an
//   HTML title over its canvas).
// serialize() is { v, n }; restore() ignores non-numbers, clamps, and reports once.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, section, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { C, FIZEAU, MODELS, labSpeed } from '../engine.js';
import { MODEL_STYLE } from '../plot.js';
import { fontOf, label, prepCanvas, redrawOnResize, snapshotOf } from '../draw.js';
import { toolStyles } from '../styles.js';

export const id = 'medium';
export const title = 'Moving medium';
export const setupKeys = ['v', 'n'];

export const V_MAX = FIZEAU.vMax; // m/s
export const N_MAX = 2;
const V_SHOWN = (0.3 * C) / V_MAX; // the drawn water speed per m/s of v, the same in every panel
const PX_PER_C = 110; // the wavefronts' screen speed at c, px/s
const WAVES_PER_S = 1.6; // the wavefronts' frequency on screen, the same in every panel
const BASE_DOTS = 10; // aether dots in the water at n = 1; n² times as many in the water

const DEFAULTS = { v: 4, n: FIZEAU.n };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  v: { label: 'Water speed v (+ along the light)', unit: 'm/s' },
  n: { label: 'Refractive index of water n', unit: '' },
};

const SUBTITLE = {
  stationary: '1880s aether model',
  total: '1880s aether model',
  fresnel: '1880s aether model',
  lorentz: 'Velocity addition, no aether',
};

const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Fixed pseudo-random spots for the aether dots and the water's streaks (unit square).
const spots = (count, seed) => {
  let s = seed;
  const next = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  return Array.from({ length: count }, () => [next(), next()]);
};
const DOTS = spots(BASE_DOTS * N_MAX * N_MAX, 7);
const STREAKS = spots(14, 99);

export function mount(container, setup = {}) {
  const start = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (finite(setup?.[k])) start[k] = Number(setup[k]);
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    v: slider({ id: 'v', label: 'Water speed v', name: 'Water speed v', unit: 'm/s',
      min: -V_MAX, max: V_MAX, step: 0.01, decimals: 2, value: clamp(start.v, -V_MAX, V_MAX), onChange: changed }),
    n: slider({ id: 'n', label: 'Refractive index n', name: 'Refractive index n',
      min: 1, max: N_MAX, step: 0.001, decimals: 3, value: clamp(start.n, 1, N_MAX), onChange: changed }),
  };
  const getState = () => ({ mode: id, v: ctl.v.get(), n: ctl.n.get() });
  const shownV = () => ctl.v.get() * V_SHOWN; // m/s, the exaggerated speed every panel draws

  // ── Layout ──
  const panels = MODELS.map((m) => {
    const cv = h('canvas', { class: 'ae-canvas', role: 'img', 'aria-label': `${m.label}: light in moving water` });
    const el = h('div', { class: 'fw-display ae-panel', 'data-display': m.id },
      h('div', { class: 'ae-panel-head' },
        h('h3', { class: 'ae-panel-title' }, m.label),
        h('p', { class: 'ae-panel-sub' }, SUBTITLE[m.id])),
      cv);
    return { model: m, cv, el, phase: 0 };
  });
  const root = h('div', { class: 'fw-tool ae-tool', 'data-tool': 'aether', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Water', ctl.v.el, ctl.n.el,
        h('p', { class: 'ae-model-note' },
          'Positive v runs with the light. Speeds are drawn exaggerated, by the same factor in every panel.'))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'ae-displays ae-medium' }, ...panels.map((p) => p.el))));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // ── Animation: the wavefronts and the water move, so one loop runs while mounted ──
  let waterPhase = 0;
  let raf = 0;
  let last = 0;
  function tick(now) {
    raf = 0;
    if (!root.isConnected) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const n = ctl.n.get();
    waterPhase += (shownV() / C) * PX_PER_C * dt;
    for (const p of panels) p.phase += (labSpeed(p.model, n, shownV()) / C) * PX_PER_C * dt;
    if (root.offsetParent) draw();
    raf = requestAnimationFrame(tick);
  }

  // ── Drawing ──
  const arrow = (ctx, x0, x1, y, { color, width = 3, dash = [] }) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.setLineDash([]);
    const dir = Math.sign(x1 - x0) || 1;
    if (Math.abs(x1 - x0) > 2) {
      ctx.beginPath(); ctx.moveTo(x1 + dir * 2, y); ctx.lineTo(x1 - dir * 8, y - 5); ctx.lineTo(x1 - dir * 8, y + 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  const dot = (ctx, x, y, carried, color) => {
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
    if (carried) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); }
  };

  function drawPanel(p) {
    const { ctx, W, H } = prepCanvas(p.cv, colors.background);
    const font = fontOf(colors);
    const lineH = Math.max(13, colors.font.size) * 1.3;
    const m = p.model;
    const n = ctl.n.get();
    const u = shownV();
    const color = MODEL_STYLE[m.id].color;
    const text = { color: colors.text, font, W, align: 'left' };
    const pad = 8;
    const reserved = 5.6 * lineH; // the same for every panel, so the water lines up across them
    const wTop = pad; const wBot = Math.max(wTop + 40, H - reserved);
    const wH = wBot - wTop;

    // The water, its streaks moving at the drawn water speed.
    ctx.save();
    ctx.fillStyle = 'rgba(56, 140, 220, 0.16)';
    ctx.fillRect(0, wTop, W, wH);
    ctx.strokeStyle = 'rgba(56, 140, 220, 0.55)';
    ctx.lineWidth = 2;
    const wrap = (x) => ((x % (W + 40)) + W + 40) % (W + 40) - 20;
    for (const [sx, sy] of STREAKS) {
      const x = wrap(sx * (W + 40) + waterPhase);
      const y = wTop + 6 + sy * (wH - 12);
      ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.stroke();
    }
    ctx.restore();

    // The aether in the water: n² times the vacuum's; which dots ride with the water is the Model.
    const dragged = { stationary: 0, total: 1, fresnel: 1 - 1 / (n * n) }[m.id];
    if (dragged !== undefined) {
      const count = Math.round(BASE_DOTS * n * n);
      const carriedCount = Math.round(count * dragged);
      ctx.save();
      DOTS.slice(0, count).forEach(([dx, dy], i) => {
        const carried = i >= count - carriedCount;
        const x = carried ? wrap(dx * (W + 40) + waterPhase) : dx * W;
        dot(ctx, x, wTop + 6 + dy * (wH - 12), carried, colors.ink);
      });
      ctx.restore();
    }

    // The wavefronts, spaced by speed over a common frequency and moving at the lab speed.
    const speed = labSpeed(m, n, u) / C; // in units of c
    const spacing = Math.max(6, (speed * PX_PER_C) / WAVES_PER_S);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    for (let x = ((p.phase % spacing) + spacing) % spacing; x < W; x += spacing) {
      ctx.beginPath(); ctx.moveTo(x, wTop); ctx.lineTo(x, wBot); ctx.stroke();
    }
    ctx.restore();

    // Below the water: the key, then the speed arrows (c drawn at the same length everywhere).
    const x0 = pad;
    const perC = (W - 2 * pad) / 1.35;
    const cX = x0 + perC;
    let y = wBot + lineH * 0.9;
    if (dragged !== undefined) {
      const keys = [];
      if (dragged < 1) keys.push([false, 'aether at rest']);
      if (dragged > 0) keys.push([true, 'aether carried by the water']);
      for (const [carried, words] of keys) {
        dot(ctx, x0 + 4, y, carried, colors.ink);
        label(ctx, words, x0 + 14, y, text);
        y += lineH;
      }
    }
    const rows = m.id === 'lorentz'
      ? [['light, seen from the water', x0, x0 + (perC / n)],
        ['the water', x0 + perC / n, x0 + perC / n + (u / C) * perC],
        ['light in the lab', x0, x0 + speed * perC]]
      : [['light in the lab', x0, x0 + speed * perC]];
    y = H - rows.length * lineH * 1.7 - 2;
    // The vacuum speed c, a dashed mark through the arrows.
    ctx.save();
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(cX, y + lineH * 0.2); ctx.lineTo(cX, H - 2); ctx.stroke();
    ctx.restore();
    label(ctx, 'c', cX + 4, y + lineH * 0.4, text);
    rows.forEach(([words, a, b], i) => {
      const ly = y + lineH * 0.5; const ay = y + lineH * 1.25;
      label(ctx, words, x0, ly, { ...text, W: cX - 2 });
      const last = i === rows.length - 1;
      arrow(ctx, a, b, ay, { color: last ? color : colors.ink, width: last ? 3.5 : 2.5 });
      if (m.id === 'lorentz' && last) {
        // Where the plain sum would end: relativity falls short of it.
        const sum = x0 + perC / n + (u / C) * perC;
        ctx.save();
        ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(sum, ay - 7); ctx.lineTo(sum, ay + 7); ctx.stroke();
        ctx.restore();
      }
      y += lineH * 1.7;
    });
  }

  function draw() {
    if (!colors) readColors();
    for (const p of panels) drawPanel(p);
  }

  function update() {
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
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
    serialize: () => ({ v: ctl.v.get(), n: ctl.n.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        for (const k of ['v', 'n']) if (finite(saved?.[k])) ctl[k].set(Number(saved[k]));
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
