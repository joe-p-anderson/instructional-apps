// Gaussian Statistics Tool: X and Y as continuous shapes, for the Convolution Mode's continuous
// Pictures (Flip and slide; the Joint plane, ticket 04, shares it). It owns everything those
// Pictures have in common, so the Mode only switches between it and the dice:
//   - the shape Controls 'shapeX', 'shapeY' (selects, the Error sources grouped apart from the
//     abstract shapes; Start delay, subtracted for Y only) and 'sigmaX', 'sigmaY' (sliders,
//     2 … 60 ms). Choosing a shape sets its σ to that shape's default;
//   - the engine's grids at one step: X, Y, their convolution h and its exact σ;
//   - z, a registered Control 'z' moved by a kit handle on the binned histogram's axis
//     (draggable, arrow keys: 1% of the z range, Shift 10%, Home/End), and the stretches of z
//     visited so far, over which the histogram traces h(z);
//   - the seeded sample set of X + Y, which keeps each draw's (x, y) point for the Joint plane
//     (engine createPairSet), and the binned histogram (binned-histogram.js).
// Changing a shape or a σ clears the trace and the samples (the samples restart from the seed).
//
// shapePair({ setup, seed, onChange }) -> { controls, section, histogram, state(), units,
//   slideView(), render(), setSeed(seed), draw(k), clear(), serialize(), restore(saved), destroy() }
//   setup     { shapeX, sigmaX, shapeY, sigmaY, z } (any subset; invalid values are ignored)
//   onChange  called after every change the student (or a Task) makes; the Mode re-renders
//   state()   { shapeX, shapeY, sigmaX, sigmaY, sigmaSum (exact, from the convolution), z, hz,
//             sigmaSampled (null below two samples), n }
//   slideView() the Flip and slide Picture's view (flip-slide.js) at the current z
//   jointView() the Joint plane's view (joint-plane.js): the sampled points and the band (the
//             histogram's bin holding z)
//   render({ joint }) redraws the histogram (and places the handle); joint: the whole curve of
//             the sum, and the bar of the band highlighted, as the Joint plane wants
//   serialize() { shapeX, sigmaX, shapeY, sigmaY, z, visited, drawn, n }; restore(saved) takes it
//   back without calling onChange (the Mode renders after)

import { createControl } from '../../framework/v1/control.js';
import { h, handle, select, slider } from '../../framework/v1/ui-kit.js';
import { sig } from '../../framework/v1/format.js';
import { SHAPES, convolve, createPairSet, densityAt, extent, flipAndSlide, gridStep, moments, shape } from './engine.js';
import { binnedHistogram } from './binned-histogram.js';
import { niceStep } from './axes.js';

export const SIGMA_MIN = 2;
export const SIGMA_MAX = 60;
export const PAIR_DEFAULTS = { shapeX: 'stopDelay', shapeY: 'startDelaySubtracted' };
const GROUPS = [['source', 'Error sources'], ['abstract', 'Abstract shapes']];

const shapeInfo = (v) => SHAPES.find((s) => s.value === v);
const isShapeX = (v) => Boolean(shapeInfo(v)) && !shapeInfo(v).yOnly;
const isShapeY = (v) => Boolean(shapeInfo(v));
const isSigma = (v) => Number.isFinite(v) && v >= SIGMA_MIN && v <= SIGMA_MAX;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Add [a, b] to sorted, disjoint stretches, merging any it touches. */
function visit(stretches, a, b) {
  const all = [...stretches, [Math.min(a, b), Math.max(a, b)]].sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [lo, hi] of all) {
    const last = out.at(-1);
    if (last && lo <= last[1]) last[1] = Math.max(last[1], hi);
    else out.push([lo, hi]);
  }
  return out;
}

/** A shape select whose options are grouped: the Error sources, then the abstract shapes. */
function shapeSelect({ id, name, forY, value, onChange }) {
  const options = SHAPES.filter((s) => forY || !s.yOnly);
  const ctl = select({ id, name, options, value, onChange });
  const sel = ctl.el.querySelector('select');
  for (const [group, label] of GROUPS) {
    const og = h('optgroup', { label });
    for (const o of options.filter((s) => s.group === group)) og.append(sel.querySelector(`option[value="${o.value}"]`));
    sel.append(og);
  }
  sel.value = value;
  return ctl;
}

export function shapePair({ setup = {}, seed: firstSeed, onChange = () => {} }) {
  let seed = firstSeed;
  let shapeX = isShapeX(setup.shapeX) ? setup.shapeX : PAIR_DEFAULTS.shapeX;
  let shapeY = isShapeY(setup.shapeY) ? setup.shapeY : PAIR_DEFAULTS.shapeY;
  let sigmaX = isSigma(setup.sigmaX) ? setup.sigmaX : shapeInfo(shapeX).sigma;
  let sigmaY = isSigma(setup.sigmaY) ? setup.sigmaY : shapeInfo(shapeY).sigma;
  let m = null; // the model: grids, ranges and scales for the current shapes and σ's
  let z = 0;
  let visited = [];
  let samples = null;
  let builds = 0; // counts rebuilds, so a view's key changes whenever its points might

  /** Rebuild the grids for the current shapes and σ's; keep z (clamped) and start a new trace and sample set. */
  function build({ drawn = 0, n = 0 } = {}) {
    const dx = gridStep(sigmaX, sigmaY);
    const X = shape(shapeX, { sigma: sigmaX, dx });
    const Y = shape(shapeY, { sigma: sigmaY, dx });
    const sum = convolve(X.grid, Y.grid);
    const [hLo, hHi] = extent(sum);
    const pad = 0.04 * (hHi - hLo);
    const zRange = [hLo - pad, hHi + pad];
    const [fLo, fHi] = extent(X.grid);
    const [gLo, gHi] = extent(Y.grid);
    // The x window: f, with half of g's width either side, so g(z − x) is seen coming and going.
    const half = 0.5 * (gHi - gLo);
    const window = [fLo - half, fHi + half];
    const peak = (grid) => Math.max(...grid.p) / grid.dx;
    // The strip's axis holds the largest product over every z, so the student sees it grow and shrink.
    let productMax = 0;
    for (let i = 0; i <= 80; i += 1) {
      const sl = flipAndSlide(X.grid, Y.grid, zRange[0] + ((zRange[1] - zRange[0]) * i) / 80, { lo: fLo, hi: fHi });
      for (const v of sl.product) if (v > productMax) productMax = v;
    }
    const padded = ([lo, hi]) => [lo - 0.06 * (hi - lo), hi + 0.06 * (hi - lo)];
    const exact = moments(sum);
    const w = niceStep(exact.sigma, 4); // bin width: about σ/4
    m = { X, Y, sum, exact, zRange, window, w, productMax, densityMax: 1.1 * Math.max(peak(X.grid), peak(Y.grid)), hPeak: peak(sum),
      xRange: padded([fLo, fHi]), yRange: padded([gLo, gHi]) };
    samples = createPairSet({ seed, X, Y, w, drawn, n });
    builds += 1;
  }

  const hAt = (v) => flipAndSlide(m.X.grid, m.Y.grid, v, { lo: 0, hi: 0 }).area;

  function moveZ(next) {
    const to = clamp(next, ...m.zRange);
    visited = visit(visited, z, to);
    z = to;
  }
  function resetZ(at) {
    z = clamp(Number.isFinite(at) ? at : z, ...m.zRange);
    visited = [[z, z]];
  }

  build();
  resetZ(Number.isFinite(setup.z) ? setup.z : extent(m.sum)[0]);

  // ── Controls ──
  let quiet = false; // a shape choice sets its σ without a second rebuild
  const changed = () => { syncHandle(); onChange(); };
  const rebuild = () => { build(); resetZ(); changed(); };
  const sigmaSlider = (axis) => slider({ id: `sigma${axis}`, name: `σ_${axis}`, label: `σ<sub>${axis}</sub>`, unit: 'ms',
    min: SIGMA_MIN, max: SIGMA_MAX, step: 'any', decimals: 1, value: axis === 'X' ? sigmaX : sigmaY, reset: 20,
    onChange: (v) => { if (axis === 'X') sigmaX = v; else sigmaY = v; if (!quiet) rebuild(); } });
  const sigmaXCtl = sigmaSlider('X');
  const sigmaYCtl = sigmaSlider('Y');
  const choose = (axis, v) => {
    if (axis === 'X') shapeX = v; else shapeY = v;
    quiet = true;
    (axis === 'X' ? sigmaXCtl : sigmaYCtl).set(shapeInfo(v).sigma);
    quiet = false;
    rebuild();
  };
  const shapeXCtl = shapeSelect({ id: 'shapeX', name: 'Shape of X', forY: false, value: shapeX, onChange: (v) => choose('X', v) });
  const shapeYCtl = shapeSelect({ id: 'shapeY', name: 'Shape of Y', forY: true, value: shapeY, onChange: (v) => choose('Y', v) });

  // z: a registered Control (a Setup or Task places it), moved on screen by a kit handle whose
  // value is z's place in the current z range (0 … 1), since that range follows the shapes.
  const histogram = binnedHistogram();
  const frac = () => (z - m.zRange[0]) / (m.zRange[1] - m.zRange[0]);
  const fromFrac = (t) => m.zRange[0] + t * (m.zRange[1] - m.zRange[0]);
  const zHandle = handle({ id: 'z-handle', name: 'z', min: 0, max: 1, step: 0.01, coarse: 0.1, value: frac(),
    format: () => `z = ${sig(z, 3)} ms, h(z) = ${sig(hAt(z), 3)} ms⁻¹`,
    toScreen: (t) => histogram.toScreen(fromFrac(t), 0),
    fromScreen: (cx) => { const v = histogram.fromScreenX(cx); return v == null ? null : (v - m.zRange[0]) / (m.zRange[1] - m.zRange[0]); },
    onChange: (t) => { moveZ(fromFrac(t)); changed(); } });
  histogram.layer.append(zHandle.el);
  histogram.onDraw = () => zHandle.place();
  function syncHandle() { zHandle.update(frac()); }
  const zCtl = createControl({ id: 'z', label: 'z',
    get: () => z,
    set: (v) => { const n = Number(v); if (!Number.isFinite(n)) return; moveZ(n); changed(); },
    onLock: (locked) => (locked ? zHandle.lock() : zHandle.unlock()),
    onHide: (hidden) => (hidden ? zHandle.hide() : zHandle.show()) });

  const section = h('div', { class: 'gs-shapes' }, shapeXCtl.el, sigmaXCtl.el, shapeYCtl.el, sigmaYCtl.el,
    h('div', { class: 'fw-hint' }, 'Drag z on the histogram, or use the arrow keys.'));

  const sampled = () => { const s = samples.stats().sigma; return Number.isFinite(s) ? s : null; };

  return {
    controls: { shapeX: shapeXCtl, shapeY: shapeYCtl, sigmaX: sigmaXCtl, sigmaY: sigmaYCtl, z: zCtl },
    section,
    histogram,
    state: () => ({ shapeX, shapeY, sigmaX, sigmaY, sigmaSum: m.exact.sigma, z, hz: hAt(z), sigmaSampled: sampled(), n: samples.n }),
    slideView() {
      const slide = flipAndSlide(m.X.grid, m.Y.grid, z, { lo: m.window[0], hi: m.window[1] });
      return { slide, z, hz: slide.area, window: m.window, densityMax: m.densityMax, productMax: m.productMax };
    },
    jointView: () => ({ points: samples.points(), n: samples.n, key: `${builds}:${samples.drawn}:${samples.n}`,
      xRange: m.xRange, yRange: m.yRange, band: samples.band(z) }),
    render({ joint = false } = {}) {
      histogram.render({ range: m.zRange, w: m.w, tally: samples.tally, n: samples.n, curve: (v) => densityAt(m.sum, v),
        peak: m.hPeak, visited: joint ? [m.zRange] : visited, z, hz: hAt(z), band: joint ? samples.band(z) : null });
    },
    /** Use another seed (the Mode's, after a restore): the samples restart from it. */
    setSeed(next) { if (next !== seed) { seed = next; build(); } },
    draw(k) { samples.add(k); },
    clear() { samples.clear(); },
    serialize: () => ({ shapeX, sigmaX, shapeY, sigmaY, z, visited: visited.map((s) => [...s]), drawn: samples.drawn, n: samples.n }),
    restore(saved = {}) {
      if (isShapeX(saved.shapeX)) { shapeX = saved.shapeX; shapeXCtl.el.querySelector('select').value = shapeX; }
      if (isShapeY(saved.shapeY)) { shapeY = saved.shapeY; shapeYCtl.el.querySelector('select').value = shapeY; }
      quiet = true;
      if (isSigma(saved.sigmaX)) sigmaXCtl.set(saved.sigmaX);
      if (isSigma(saved.sigmaY)) sigmaYCtl.set(saved.sigmaY);
      quiet = false;
      build({ drawn: isCount(saved.drawn) ? saved.drawn : 0, n: isCount(saved.n) ? saved.n : 0 });
      resetZ(Number.isFinite(saved.z) ? saved.z : z);
      if (Array.isArray(saved.visited)) {
        for (const s of saved.visited) {
          if (Array.isArray(s) && s.length === 2 && s.every(Number.isFinite)) visited = visit(visited, ...s.map((v) => clamp(v, ...m.zRange)));
        }
      }
      syncHandle();
    },
    destroy() { zHandle.destroy(); histogram.destroy(); },
  };
}
