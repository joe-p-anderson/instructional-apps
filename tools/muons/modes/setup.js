// Muon Time Dilation Tool, Detector setup Mode: the student chooses the Site and stacks the iron,
// one 3-in layer of bars at a time, and reads off the graphs which muons stop in the plastic (the
// Energy band) and their speeds and γ. The app never prints the band's E, v/c or γ: State
// publishes them for a future Activity to grade.
//
// Setup: { site, layers } (either; DEFAULTS below). site is 'summit' (Mt. Washington) or
//   'cambridge'; layers is a whole number 0–MAX_LAYERS.
// State (state.snapshot(), each with a label and unit in describe()): mode ('setup'), site,
//   layers, ironGcm2 (g/cm²), ironFt (ft), Elo, Ehi (the band's edges, in m_μc²), vlo, vhi (v/c
//   at the edges), gammaLo, gammaHi.
// Controls (a toolbar along the top, as the mockup decided): 'site' (select, Mt. Washington or
//   Cambridge), 'layers' (stepper: Remove a layer / Add a layer), 'plot' (which plot is shown:
//   'range', 'speed' or 'gamma'; not State). The 'Iron thickness' readout gives ft and g/cm².
// Displays: 'side' (the pile of iron bars over the plastic scintillator and its photomultiplier;
//   at Cambridge a note of the 218 g/cm² of air the muons have crossed) and 'plot' (one of the
//   range–energy plot after Fig. 7, with a second axis in joules, the iron and iron-plus-plastic
//   lines and the Energy band shaded; v/c after Fig. 8a; γ after Fig. 8b).
// serialize() is { site, layers }; restore() ignores what it can't read, clamps, and reports once.
//
// The physics is the engine's (../engine.js).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, select, themeVars } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import {
  AIR_COLUMN_GCM2, LAYER, MAX_LAYERS, MU_JOULES, PLASTIC_GCM2, SITES, SITE_IDS, energyBand, gammaOf, ironOf,
  rangeInIron, readLayers, readSite, speedOf,
} from '../engine.js';
import { fontOf, label, lineHeightOf, prepCanvas, redrawOnResize, snapshotOf, toolStyles } from '../draw.js';
import { drawPlot } from '../plot.js';

export const id = 'setup';
export const title = 'Detector setup';
export const setupKeys = ['site', 'layers'];

const DEFAULTS = { site: 'summit', layers: 10 };

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  site: { label: 'Site', unit: '' },
  layers: { label: 'Iron layers (3 in each)', unit: '' },
  ironGcm2: { label: 'Iron thickness', unit: 'g/cm²' },
  ironFt: { label: 'Iron thickness', unit: 'ft' },
  Elo: { label: 'Energy band, lower edge E_lo', unit: 'm_μc²' },
  Ehi: { label: 'Energy band, upper edge E_hi', unit: 'm_μc²' },
  vlo: { label: 'Speed at E_lo', unit: 'c' },
  vhi: { label: 'Speed at E_hi', unit: 'c' },
  gammaLo: { label: 'γ at E_lo', unit: '' },
  gammaHi: { label: 'γ at E_hi', unit: '' },
};

const PLOTS = [
  { id: 'range', label: 'Range (Fig. 7)' },
  { id: 'speed', label: 'v/c (Fig. 8a)' },
  { id: 'gamma', label: 'γ (Fig. 8b)' },
];

/** The iron stepper: − and + around the layer count. */
function ironStepper({ value, onChange }) {
  let layers = value;
  const less = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Remove a layer', title: 'Remove a layer' }, '−');
  const more = h('button', { type: 'button', class: 'fw-button mu-step', 'aria-label': 'Add a layer', title: 'Add a layer' }, '+');
  const count = h('span', { class: 'mu-step-value', 'aria-live': 'polite' });
  const el = h('div', { class: 'mu-stepper', role: 'group', 'aria-label': 'Iron layers' },
    h('span', { class: 'mu-toolbar-label' }, 'Iron'), less, count, more);
  const refresh = () => {
    count.textContent = `${layers} layer${layers === 1 ? '' : 's'}`;
    if (!ctl.isLocked()) { less.disabled = layers <= 0; more.disabled = layers >= MAX_LAYERS; }
  };
  const set = (v) => { const n = readLayers(v); if (n === null) return; layers = n; refresh(); onChange(layers); };
  less.addEventListener('click', () => set(layers - 1));
  more.addEventListener('click', () => set(layers + 1));
  const ctl = createControl({ id: 'layers', label: 'Iron layers', el, get: () => layers, set, onLock: (locked) => { if (!locked) refresh(); } });
  refresh();
  return { ...ctl, refresh };
}

/** The plot tabs: one large plot at a time. Buttons with aria-pressed (the page's Mode tabs are the tabs). */
function plotSwitch({ value, onChange }) {
  let current = value;
  const buttons = PLOTS.map((p) => {
    const b = h('button', { type: 'button', class: 'fw-button mu-plot-tab', 'data-plot': p.id }, p.label);
    b.addEventListener('click', () => set(p.id));
    return b;
  });
  const el = h('div', { class: 'mu-plot-tabs', role: 'group', 'aria-label': 'Plot' }, ...buttons);
  const refresh = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plot === current)));
  function set(v) { if (!PLOTS.some((p) => p.id === v)) return; current = v; refresh(); onChange(current); }
  refresh();
  return createControl({ id: 'plot', label: 'Plot', el, get: () => current, set });
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const site = select({ id: 'site', name: 'Site', label: 'Site',
    options: SITE_IDS.map((s) => ({ value: s, label: SITES[s].label })),
    value: readSite(setup?.site) ?? DEFAULTS.site, onChange: changed });
  const layers = ironStepper({ value: readLayers(setup?.layers) ?? DEFAULTS.layers, onChange: changed });
  const plot = plotSwitch({ value: 'range', onChange: () => draw() });
  const thickness = metric({ name: 'Iron thickness', label: 'Thickness',
    format: ({ ft, gcm2 }) => `${ft.toFixed(2)} ft · ${gcm2.toFixed(0)} g/cm²` });

  const getState = () => {
    const iron = ironOf(layers.get());
    return { mode: id, site: site.get(), layers: layers.get(), ironGcm2: iron.gcm2, ironFt: iron.ft, ...energyBand(iron.gcm2) };
  };

  // ── Layout ──
  const sideCv = h('canvas', { class: 'mu-canvas', role: 'img', 'aria-label': 'Side view of the iron pile over the scintillator' });
  const plotCv = h('canvas', { class: 'mu-canvas', role: 'img', 'aria-label': 'Plot' });
  const root = h('div', { class: 'fw-tool mu-tool', 'data-tool': 'muons', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls mu-toolbar' }, site.el, layers.el, thickness.el),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'mu-setup-displays' },
        h('div', { class: 'fw-display mu-side', 'data-display': 'side' }, sideCv),
        h('div', { class: 'fw-display mu-plot', 'data-display': 'plot' }, plot.el, plotCv))));
  container.append(root);

  let colors = null;
  const readColors = () => { colors = { ...plotTheme(root), ...themeExtras(root) }; };

  // ── Drawing ──
  function drawSide() {
    const { ctx, W, H } = prepCanvas(sideCv, colors.paper);
    const font = fontOf(colors);
    const lineH = lineHeightOf(colors);
    const text = { color: colors.text, font, W };
    const n = layers.get();
    const cambridge = site.get() === 'cambridge';
    // The scintillator is 11 in tall and across, the bars 3 in a layer: one scale for both.
    const headroom = lineH * 3.2;
    const pmH = lineH * 2.6;
    const inch = Math.max(2, Math.min((W - 40) / 40, (H - headroom - pmH - 12) / (MAX_LAYERS * LAYER.inches + 11)));
    const cx = W / 2;
    const pileW = Math.min(W - 24, 28 * inch);
    const scintTop = H - pmH - 11 * inch;
    const lh = LAYER.inches * inch;
    const pileTop = scintTop - n * lh;

    // The sky: the summit's ridge, or at Cambridge the air already crossed.
    if (cambridge) {
      ctx.fillStyle = colors.air;
      ctx.fillRect(0, 0, W, lineH * 2.4);
      label(ctx, 'Muons have already crossed', cx, lineH * 0.65, { ...text, color: colors.airText });
      label(ctx, `${AIR_COLUMN_GCM2} g/cm² of air since the summit`, cx, lineH * 1.75, { ...text, color: colors.airText });
    } else {
      label(ctx, 'Mt. Washington summit, 6265 ft', cx, lineH * 0.7, text);
    }
    // Muons coming straight down.
    ctx.save();
    ctx.strokeStyle = colors.muon;
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([3, 4]);
    for (let i = -2; i <= 2; i += 1) {
      const x = cx + i * pileW * 0.16;
      ctx.beginPath(); ctx.moveTo(x, headroom - lineH * 0.6); ctx.lineTo(x, Math.max(headroom, pileTop - 4)); ctx.stroke();
    }
    ctx.restore();

    // The pile: n layers of bars, five bars a layer.
    for (let L = 0; L < n; L += 1) {
      const y = scintTop - (L + 1) * lh;
      for (let i = 0; i < 5; i += 1) {
        const bw = pileW / 5;
        ctx.fillStyle = (L + i) % 2 ? colors.iron : colors.ironAlt;
        ctx.strokeStyle = colors.ironEdge;
        ctx.lineWidth = 0.8;
        ctx.fillRect(cx - pileW / 2 + i * bw + 0.5, y + 0.5, bw - 1, lh - 1);
        ctx.strokeRect(cx - pileW / 2 + i * bw + 0.5, y + 0.5, bw - 1, lh - 1);
      }
    }
    if (n) label(ctx, `${n} × 3 in iron`, cx, pileTop - lineH * 0.5, text);

    // The scintillator (11 in × 11 in) and the photomultiplier under it.
    const sw = 11 * inch;
    ctx.fillStyle = colors.plastic;
    ctx.strokeStyle = colors.plasticEdge;
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - sw / 2, scintTop, sw, sw);
    ctx.strokeRect(cx - sw / 2, scintTop, sw, sw);
    label(ctx, 'plastic', cx, scintTop + sw / 2 - lineH * 0.5, { ...text, color: colors.plasticText });
    label(ctx, 'scintillator', cx, scintTop + sw / 2 + lineH * 0.5, { ...text, color: colors.plasticText });
    const pmTop = scintTop + sw;
    ctx.fillStyle = colors.pm;
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.25, pmTop); ctx.lineTo(cx + sw * 0.25, pmTop);
    ctx.lineTo(cx + sw * 0.12, pmTop + pmH * 0.45); ctx.lineTo(cx - sw * 0.12, pmTop + pmH * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - sw * 0.08, pmTop + pmH * 0.45, sw * 0.16, pmH * 0.2);
    label(ctx, 'photomultiplier', cx, pmTop + pmH * 0.82, text);
  }

  const E_AXIS = { min: 0, max: 20, step: 2, minor: 0.5, title: 'total energy E / mμc²' };
  const joules = {
    title: 'total energy (10⁻¹⁰ J)',
    ticks: [0, 1, 2, 3].map((j) => ({ x: (j * 1e-10) / MU_JOULES, label: String(j) })),
  };

  function drawCurrentPlot() {
    const { ctx, W, H } = prepCanvas(plotCv, colors.background);
    const textOpts = { colors, font: fontOf(colors), lineH: lineHeightOf(colors) };
    const iron = ironOf(layers.get()).gcm2;
    const { Elo, Ehi } = energyBand(iron);
    const band = { lo: Elo, hi: Ehi };
    const common = { x: E_AXIS, band, bandColor: colors.band };
    const which = plot.get();
    if (which === 'range') {
      drawPlot(ctx, W, H, {
        ...common, top: joules, curve: rangeInIron,
        y: { min: 0, max: 1100, step: 100, minor: 20, title: 'range in iron (g/cm²)' },
        hlines: [
          { y: iron, label: 'iron', color: colors.ink, below: true },
          { y: iron + PLASTIC_GCM2, label: 'iron + plastic', color: colors.plusPlastic, dash: [6, 4] },
        ],
      }, textOpts);
    } else if (which === 'speed') {
      drawPlot(ctx, W, H, {
        ...common, curve: speedOf,
        y: { min: 0.98, max: 1, step: 0.002, minor: 0.0005, title: 'v / c', format: (v) => v.toFixed(3) },
      }, textOpts);
    } else {
      drawPlot(ctx, W, H, {
        ...common, curve: gammaOf,
        y: { min: 0, max: 20, step: 2, minor: 0.5, title: 'γ' },
      }, textOpts);
    }
  }

  function draw() {
    if (!colors) readColors();
    drawSide();
    drawCurrentPlot();
  }

  function update() {
    thickness.update(ironOf(layers.get()));
    draw();
    changes.emit(getState());
  }

  const stopResizing = redrawOnResize(root, draw);
  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry([site, layers, plot]),
    displays: [
      { id: 'side', label: 'Side view', snapshot: snapshotOf(sideCv, draw) },
      { id: 'plot', label: 'Plot', snapshot: snapshotOf(plotCv, draw) },
    ],
    serialize: () => ({ site: site.get(), layers: layers.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        const s = readSite(saved?.site);
        if (s !== null) site.set(s);
        const n = readLayers(saved?.layers);
        if (n !== null) layers.set(n);
      } finally {
        quiet = false;
      }
      update();
    },
    resize: () => { readColors(); draw(); },
    destroy() {
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}

// The colours CSS can't reach on a canvas: theme ones (paper, ink, the band and the iron-plus-
// plastic line) and the apparatus drawn as real objects, the same in every theme.

function themeExtras(root) {
  return {
    ...themeVars(root, { paper: '--fw-paper', band: '--fw-orange', plusPlastic: '--fw-red' }),
    iron: '#6d6f73', ironAlt: '#7a7c80', ironEdge: '#3b3c3f',
    plastic: '#cfe6ff', plasticEdge: '#3a6ea5', plasticText: '#1f3f63',
    pm: '#6b6b6b', muon: '#b81c1c',
    air: '#dbe8f3', airText: '#2b4d6e',
  };
}
