// Semiconductors Tool, Atoms Mode: bring N atoms together and watch each atomic level split into
// N levels, which merge into bands with a gap between them at "many".
//
// Setup: { N, spacing } (any subset; DEFAULTS below). N is a count from COUNTS, or N_MANY (or
//   'many') for "many"; spacing is in Å, clamped into the engine's [A_MIN, A_MAX].
// State (state.snapshot(), each with a label and unit in describe()): mode ('atoms'), N (the atom
//   count, or N_MANY = 1000 at "many": a number above every count, so State stays JSON-safe),
//   many (true at "many"), spacing (Å), bandWidth (the spread of the lower atomic level's split
//   levels, or its band's width at "many", eV), upperBandWidth (the same for the upper level, eV)
//   and gap (between the top of the lower group of levels or band and the bottom of the upper
//   one, eV).
// Controls: 'N' (the atom-count slider, ../count-slider.js: 1, 2, 4, 8, 16, many; get() is N as
//   in State) and 'spacing' (kit slider, "Spacing a", Å, A_MIN … A_MAX, reset to the crystal
//   spacing). Both are keyboard-operable range inputs.
// Displays: 'atoms' (one canvas, two panels on one energy axis: the row of N potential wells
//   with their split levels drawn where they are classically allowed, or at "many" the bands
//   filled across the row; and beside it (below it on a narrow Display) the splitting against
//   the spacing, the N levels (or the bands) fanning out as a shrinks, with the current spacing,
//   a dashed marker at the real crystal spacing labelled "crystal" and, at "many", the gap
//   marked at the current spacing). toScreen(x, E) is on the row of wells,
//   x in Å from the first atom's centre and E in eV.
// serialize() is { N, spacing }; restore() ignores what it can't read and reports once.
//
// All physics is the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { h, metric, section, slider, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize } from '../../../framework/v1/canvas.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { A_CRYSTAL, A_MAX, A_MIN, MANY, splitLevels, wellPotential } from '../engine.js';
import { energyAxis, frame, line, screenMapper, text } from '../draw.js';
import { countSlider } from '../count-slider.js';

export const id = 'atoms';
export const title = 'Atoms';

export const COUNTS = Object.freeze([1, 2, 4, 8, 16]);
export const N_MANY = 1000;
const DEFAULTS = { N: 2, spacing: A_CRYSTAL };
// Every Setup value is State.
export const setupKeys = ['N', 'spacing'];
const E_RANGE = [-11, 0];
const MANY_WELLS = 12; // wells drawn for "many", the outer ones cut off at the panel edges

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  N: { label: `Number of atoms N (${N_MANY} for "many")`, unit: '' },
  many: { label: 'Many atoms (bands)', unit: '' },
  spacing: { label: 'Interatomic spacing a', unit: 'Å' },
  bandWidth: { label: 'Width of the lower band (spread of its split levels)', unit: 'eV' },
  upperBandWidth: { label: 'Width of the upper band (spread of its split levels)', unit: 'eV' },
  gap: { label: 'Gap between the bands', unit: 'eV' },
};

const engineN = (N) => (N >= N_MANY ? MANY : N);
const eV = (v) => `${v.toFixed(2)} eV`;

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false; // restore() sets both Controls, then reports once
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    N: countSlider({ id: 'N', name: 'Number of atoms', counts: COUNTS, manyValue: N_MANY,
      value: setup.N ?? DEFAULTS.N, onChange: changed }),
    spacing: slider({ id: 'spacing', name: 'Spacing a', label: 'Spacing <i>a</i>', unit: 'Å', min: A_MIN, max: A_MAX,
      step: 0.01, decimals: 2, value: readsAsNumber(setup.spacing) ? Number(setup.spacing) : DEFAULTS.spacing,
      reset: A_CRYSTAL, onChange: changed }),
  };
  const result = () => splitLevels(engineN(ctl.N.get()), ctl.spacing.get());

  const getState = () => {
    const r = result();
    return { mode: id, N: ctl.N.get(), many: r.many, spacing: ctl.spacing.get(),
      bandWidth: r.bands[0].width, upperBandWidth: r.bands[1].width, gap: r.gap };
  };

  // ── Readouts ──
  const readouts = {
    lower: metric({ name: 'Lower band width', label: 'Lower band width', format: eV }),
    upper: metric({ name: 'Upper band width', label: 'Upper band width', format: eV }),
    gap: metric({ name: 'Gap', label: 'Gap', format: eV }),
  };

  // ── Layout ──
  const cv = h('canvas', { class: 'sc-canvas' });
  const root = h('div', { class: 'fw-tool sc-tool', 'data-tool': 'semiconductors', 'data-mode': id },
    toolStylesheet(new URL('../semiconductors.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Atoms', ctl.N.el, ctl.spacing.el,
        h('p', { class: 'fw-hint' }, 'The dashed line marks the real crystal spacing.')),
      section('Levels', h('div', { class: 'sc-readouts' }, readouts.lower.el, readouts.upper.el, readouts.gap.el))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display', 'data-display': 'atoms' }, cv)));
  container.append(root);

  let colors = null;
  const readColors = () => {
    const theme = plotTheme(root);
    colors = { ...theme, bands: [theme.traces[0], theme.traces[1]] };
  };

  // ── Drawing ──
  let wellsFrame = null;

  function layout(W, H) {
    const side = W >= 620;
    if (side) {
      const split = Math.round(W * 0.6);
      return {
        wells: { L: 54, R: split, T: 30, B: H - 40 },
        fan: { L: split + 34, R: W - 16, T: 30, B: H - 40 },
        fanAxis: false,
      };
    }
    const mid = Math.round(H / 2);
    return {
      wells: { L: 54, R: W - 16, T: 30, B: mid - 34 },
      fan: { L: 54, R: W - 16, T: mid + 22, B: H - 40 },
      fanAxis: true,
    };
  }

  function drawWells(ctx, rect, r) {
    const a = r.spacing;
    const n = r.many ? MANY_WELLS : r.N;
    const centres = r.many
      ? Array.from({ length: n + 4 }, (_, i) => (i - 2) * a)
      : Array.from({ length: n }, (_, i) => i * a);
    const xr = r.many ? [0.5 * a, (n - 1.5) * a] : [-0.9 * a, (n - 1) * a + 0.9 * a];
    const f = frame(rect, xr, E_RANGE);
    const V = (px) => Math.max(E_RANGE[0], wellPotential(f.ix(px), centres));
    energyAxis(ctx, f, colors, 'E (eV)');

    // The levels (or bands) where they are classically allowed, above the potential.
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.L, rect.T, rect.R - rect.L, rect.B - rect.T); ctx.clip();
    r.bands.forEach((b, k) => {
      const color = colors.bands[k];
      if (r.many) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.45;
        for (let px = rect.L; px < rect.R; px++) {
          const v = V(px + 0.5);
          if (v >= b.top) continue;
          const lo = Math.max(b.bottom, v);
          ctx.fillRect(px, f.Y(b.top), 1, f.Y(lo) - f.Y(b.top));
        }
        ctx.globalAlpha = 1;
        return;
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (const E of b.levels) {
        ctx.beginPath();
        let on = false;
        for (let px = rect.L; px <= rect.R; px++) {
          const allowed = E > V(px);
          if (allowed && !on) { ctx.moveTo(px, f.Y(E)); on = true; } else if (allowed) ctx.lineTo(px, f.Y(E));
          else on = false;
        }
        ctx.stroke();
      }
    });

    // The potential wells.
    ctx.beginPath();
    for (let px = rect.L; px <= rect.R; px++) ctx[px === rect.L ? 'moveTo' : 'lineTo'](px, f.Y(V(px)));
    ctx.lineTo(rect.R, rect.B); ctx.lineTo(rect.L, rect.B); ctx.closePath();
    ctx.fillStyle = colors.muted; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let px = rect.L; px <= rect.R; px++) ctx[px === rect.L ? 'moveTo' : 'lineTo'](px, f.Y(V(px)));
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    line(ctx, { x: rect.L, y: rect.B }, { x: rect.R, y: rect.B }, colors.axis);

    if (r.many) {
      // The row continues past both edges, and the gap opens between the two bands.
      const yDots = f.Y(E_RANGE[1] - 0.6);
      text(ctx, '…', { x: rect.L + 14, y: yDots }, colors, { color: colors.ink, size: 18 });
      text(ctx, '…', { x: rect.R - 14, y: yDots }, colors, { color: colors.ink, size: 18 });
    }
    const caption = r.many ? `many atoms, a = ${a.toFixed(2)} Å` : `${r.N} atom${r.N === 1 ? '' : 's'}, a = ${a.toFixed(2)} Å`;
    text(ctx, caption, { x: (rect.L + rect.R) / 2, y: rect.B + 20 }, colors);
    return f;
  }

  function drawFan(ctx, rect, r, withAxis) {
    const f = frame(rect, [A_MIN, A_MAX], E_RANGE);
    if (withAxis) energyAxis(ctx, f, colors, 'E (eV)');
    else line(ctx, { x: rect.L, y: rect.T }, { x: rect.L, y: rect.B }, colors.axis);
    line(ctx, { x: rect.L, y: rect.B }, { x: rect.R, y: rect.B }, colors.axis);
    for (let v = 3; v <= A_MAX + 1e-9; v += 1) {
      line(ctx, { x: f.X(v), y: rect.B }, { x: f.X(v), y: rect.B + 4 }, colors.axis);
      text(ctx, String(v), { x: f.X(v), y: rect.B + 6 }, colors, { baseline: 'top' });
    }
    text(ctx, 'spacing a (Å)', { x: (rect.L + rect.R) / 2, y: rect.B + 26 }, colors);

    const S = 60;
    const as = Array.from({ length: S + 1 }, (_, i) => A_MIN + ((A_MAX - A_MIN) * i) / S);
    const bandsAt = as.map((a) => splitLevels(MANY, a).bands);
    const levelsAt = r.many ? null : as.map((a) => splitLevels(r.N, a).bands);
    r.bands.forEach((_, k) => {
      const color = colors.bands[k];
      // The band envelope (where the levels go as N grows), faint until "many".
      ctx.beginPath();
      as.forEach((a, i) => ctx[i ? 'lineTo' : 'moveTo'](f.X(a), f.Y(bandsAt[i][k].top)));
      for (let i = S; i >= 0; i--) ctx.lineTo(f.X(as[i]), f.Y(bandsAt[i][k].bottom));
      ctx.closePath();
      ctx.fillStyle = color; ctx.globalAlpha = r.many ? 0.45 : 0.12; ctx.fill(); ctx.globalAlpha = 1;
      if (r.many) return;
      ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      for (let j = 0; j < r.N; j++) {
        ctx.beginPath();
        as.forEach((a, i) => ctx[i ? 'lineTo' : 'moveTo'](f.X(a), f.Y(levelsAt[i][k].levels[j])));
        ctx.stroke();
      }
    });

    line(ctx, { x: f.X(A_CRYSTAL), y: rect.T - 6 }, { x: f.X(A_CRYSTAL), y: rect.B }, colors.ink, { dashed: true });
    text(ctx, 'crystal', { x: f.X(A_CRYSTAL) + 2, y: rect.T - 14 }, colors, { color: colors.ink, align: 'left' });
    line(ctx, { x: f.X(r.spacing), y: rect.T }, { x: f.X(r.spacing), y: rect.B }, colors.ink, { width: 2 });

    // At "many", the gap between the bands at the current spacing.
    if (r.many && r.gap > 0) {
      const x = f.X(r.spacing) + 12;
      const yTop = f.Y(r.bands[1].bottom); const yBot = f.Y(r.bands[0].top);
      line(ctx, { x, y: yTop }, { x, y: yBot }, colors.ink, { width: 1.5 });
      line(ctx, { x: x - 5, y: yTop }, { x: x + 5, y: yTop }, colors.ink, { width: 1.5 });
      line(ctx, { x: x - 5, y: yBot }, { x: x + 5, y: yBot }, colors.ink, { width: 1.5 });
      text(ctx, 'gap', { x: x + 8, y: (yTop + yBot) / 2 }, colors, { color: colors.ink, align: 'left' });
    }
  }

  function draw() {
    if (!colors) readColors();
    const { ctx, W, H, laidOut } = prepCanvas(cv, colors.background, { fallback: [640, 400] });
    const r = result();
    const lay = layout(W, H);
    const f = drawWells(ctx, lay.wells, r);
    drawFan(ctx, lay.fan, r, lay.fanAxis);
    wellsFrame = laidOut ? f : null;
  }

  function update() {
    const s = getState();
    readouts.lower.update(s.bandWidth);
    readouts.upper.update(s.upperBandWidth);
    readouts.gap.update(s.gap);
    draw();
    changes.emit(s);
  }

  const stopResizing = redrawOnResize(root, draw);
  const toScreen = screenMapper(cv, () => wellsFrame);
  readColors();
  update();

  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(ctl),
    displays: [{ id: 'atoms', label: 'Atoms and their levels', snapshot: canvasSnapshot(cv, draw), toScreen }],
    serialize: () => ({ N: ctl.N.get(), spacing: ctl.spacing.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (saved?.N === 'many' || readsAsNumber(saved?.N)) ctl.N.set(saved.N);
        if (readsAsNumber(saved?.spacing)) ctl.spacing.set(Number(saved.spacing));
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
