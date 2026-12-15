// Electron Diffraction Tool, TEM Mode: the same graphite film in a 200 kV transmission electron
// microscope. The diffraction pattern in the objective lens's back focal plane is always in view,
// with the aperture drawn on it; the student opens the aperture one ring at a time and watches the
// image, built only from the beams the aperture admits, go from blank to a lattice to finer
// detail (Abbe). The image spans the boundary between two Flakes with different rotations.
//
// Setup: { apertureR, apertureTheta, apertureRadius, showAtoms } (any).
//   apertureR the aperture centre's distance from the central beam, 0–25 mrad (0); apertureTheta
//   its direction, 0–360° counterclockwise from the right (0); apertureRadius its radius,
//   0.5–25 mrad (16, the + (10) preset); showAtoms whether the true atom positions are ringed on
//   the image (false).
// State: mode ('tem'), the Setup keys, and magnification ('high', fixed until ticket 12), and the
//   resolution panel's panelV (200, kV) and corrector (false). The panel's two are State but not
//   Setup keys: not saved, and an Activity hides the panel.
// Controls (sections of the side column):
//   Preset apertures: 'aperture' (radio group: Central beam only, + (10), + (11); each centres the
//     aperture and sets its radius; none is checked when the aperture matches no preset).
//   Image: 'showAtoms' (toggle, "Show atoms").
//   Microscope: V = 200 kV, fixed, and a note that the lens is ideal and the film is treated as
//     absorbing.
// Displays: two side by side (stacked when narrow), neither scrolling:
//   'image' and 'ray', Display tabs in the first: the image, 2.5 nm wide, with Flake 1 and Flake 2
//     named under it and a 0.5 nm scale bar; and the ray diagram (../tem-drawings.js), with what
//     passes the aperture and the note that 10 mrad is only 0.57°.
//   'pattern': "Diffraction pattern, in the back focal plane", always in view.
//   Under the rays in the Ray diagram tab: the resolution panel (../resolution-panel.js),
//     minimized at first, with its Controls 'resolution' (the panel, a Revealable layer),
//     'panelV' and 'corrector'. Standalone only (../layers.js). It never changes the image.
// serialize() is the Setup keys; restore() ignores what it can't read.
//
// Seams: the physics is ../engine.js (TEM, temBeams, flakeImage); the drawings are
// ../tem-drawings.js. Ticket 12 adds the off-centre presets, the manual aperture Controls,
// dragging and low magnification.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { displayTabs, h, section, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, prepCanvas, redrawOnResize, svgSnapshot } from '../../../framework/v1/canvas.js';
import { TEM, flakeImage, temBeams } from '../engine.js';
import { COLOURS, diffractionPattern, isCentred, paintImage, rayDiagram } from '../tem-drawings.js';
import { createResolutionPanel } from '../resolution-panel.js';

export const id = 'tem';
export const title = 'TEM';
export const setupKeys = ['apertureR', 'apertureTheta', 'apertureRadius', 'showAtoms'];

const DEFAULTS = { apertureR: 0, apertureTheta: 0, apertureRadius: 16, showAtoms: false };
const FIXED = { magnification: 'high' };
const NB = ' ';

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  apertureR: { label: 'Aperture centre r, from the central beam', unit: 'mrad' },
  apertureTheta: { label: 'Aperture centre θ, counterclockwise from the right', unit: '°' },
  apertureRadius: { label: 'Aperture radius', unit: 'mrad' },
  showAtoms: { label: 'Show atoms', unit: '' },
  magnification: { label: 'Magnification (high or low)', unit: '' },
  panelV: { label: 'Resolution panel voltage V', unit: 'kV' },
  corrector: { label: 'Aberration corrector', unit: '' },
};

const number = (v) => (readsAsNumber(v) ? Number(v) : NaN);
const reader = (lo, hi) => (v) => { const n = number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 100) / 100 : null; };
const readR = reader(0, TEM.centre.max);
const readTheta = reader(0, 360);
const readRadius = reader(TEM.radius.min, TEM.radius.max);
const readBool = (v) => (typeof v === 'boolean' ? v : null);
let mounts = 0;

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const s = {
    apertureR: readR(setup?.apertureR) ?? DEFAULTS.apertureR,
    apertureTheta: readTheta(setup?.apertureTheta) ?? DEFAULTS.apertureTheta,
    apertureRadius: readRadius(setup?.apertureRadius) ?? DEFAULTS.apertureRadius,
    showAtoms: readBool(setup?.showAtoms) ?? DEFAULTS.showAtoms,
  };
  const serialize = () => ({ apertureR: s.apertureR, apertureTheta: s.apertureTheta, apertureRadius: s.apertureRadius, showAtoms: s.showAtoms });
  const resolutionPanel = createResolutionPanel({ kV: 200, corrector: false, onChange: () => emit() });
  const panelState = () => { const p = resolutionPanel.value(); return { panelV: p.kV, corrector: p.corrector }; };
  const getState = () => ({ mode: id, ...serialize(), ...FIXED, ...panelState() });
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const aperture = () => ({ r: s.apertureR, theta: s.apertureTheta, radius: s.apertureRadius });

  // ── Controls ──
  const group = `ed-aperture-${++mounts}`;
  const presetOf = () => TEM.presets.find((p) => s.apertureR === 0 && p.radius === s.apertureRadius)?.id ?? null;
  const radios = TEM.presets.map((p) => {
    const input = h('input', { type: 'radio', name: group, value: p.id });
    input.addEventListener('change', () => { if (input.checked) choosePreset(p.id); });
    return { p, input, el: h('label', { class: 'ed-radio' }, input, p.label) };
  });
  const syncPreset = () => { const now = presetOf(); for (const r of radios) r.input.checked = r.p.id === now; };
  function choosePreset(pid) {
    const p = TEM.presets.find((q) => q.id === String(pid));
    if (!p) return;
    Object.assign(s, { apertureR: 0, apertureTheta: 0, apertureRadius: p.radius });
    syncPreset();
    changed();
  }
  const presetEl = h('div', { role: 'radiogroup', 'aria-label': 'Preset apertures' }, radios.map((r) => r.el));
  const preset = createControl({ id: 'aperture', label: 'Preset apertures', el: presetEl, get: presetOf, set: choosePreset });
  const showAtoms = toggle({ id: 'showAtoms', name: 'Show atoms', value: s.showAtoms,
    onChange: (v) => { if (v === s.showAtoms) return; s.showAtoms = v; changed(); } });

  // ── Displays ──
  const svgIn = (name) => { const body = h('div', { class: 'ed-tem-body', html: `<svg role="img" aria-label="${name}"></svg>` }); return [body, body.firstChild]; };
  const imageCv = h('canvas', { role: 'img', 'aria-label': 'Image' });
  const imageBody = h('div', { class: 'ed-tem-body' }, imageCv, h('div', { class: 'ed-tem-chip', hidden: '' }));
  const chip = imageBody.lastChild;
  const scaleBar = h('span', { class: 'ed-tem-bar' });
  const imagePane = h('div', { class: 'ed-tem-pane', 'data-display': 'image' }, imageBody,
    h('div', { class: 'ed-tem-foot ed-tem-imgfoot' }, h('span', {}, 'Flake 1'), scaleBar, h('span', {}, 'Flake 2')));

  const [rayBody, raySvg] = svgIn('Ray diagram');
  const key = h('div', { class: 'ed-tem-head ed-tem-key' },
    [['0', 'central'], ['10', '(10)'], ['11', '(11)']].map(([o, t]) => h('span', {}, h('i', { style: `background:${COLOURS[o]}` }), t)));
  const passing = h('b');
  const rayPane = h('div', { class: 'ed-tem-pane', 'data-display': 'ray' }, key, rayBody,
    h('div', { class: 'ed-tem-foot' }, 'Through the aperture: ', passing, h('br'),
      `Solid rays from A, dashed from B. Angles greatly exaggerated: 10${NB}mrad is only 0.57°.`),
    resolutionPanel.el);
  const tabs = displayTabs({ name: 'Image or ray diagram', panes: [
    { id: 'image', label: 'Image', el: imagePane }, { id: 'ray', label: 'Ray diagram', el: rayPane }], onShow: () => { redraw(); resolutionPanel.draw(); } });

  const [patternBody, patternSvg] = svgIn('Diffraction pattern');
  patternBody.classList.add('ed-tem-dark');
  const patternPane = h('div', { class: 'fw-display ed-tem-display', 'data-display': 'pattern' },
    h('div', { class: 'ed-tem-head' }, h('b', {}, 'Diffraction pattern'), h('span', { class: 'ed-tem-sub' }, ' in the back focal plane')),
    patternBody,
    h('div', { class: 'ed-tem-foot' }, 'Beams leaving the film at the same angle meet at one spot here. Yellow circle: the aperture. 1 and 2: each Flake’s (10) spots.'));

  const root = h('div', { class: 'fw-tool ed-tool', 'data-tool': 'electron-diffraction', 'data-mode': id },
    toolStylesheet(new URL('../electron-diffraction.css', import.meta.url)),
    h('div', { class: 'fw-controls' },
      section('Preset apertures', presetEl),
      section('Image', showAtoms.el),
      section('Microscope', h('p', { class: 'ed-given', html: `<i>V</i> = 200${NB}kV, fixed.` }),
        h('p', { class: 'fw-hint' }, 'The lens is ideal. The graphite film is treated as absorbing electrons; real graphite absorbs few, and would show much less contrast.'))),
    h('div', { class: 'fw-displays' }, h('div', { class: 'ed-tem' },
      h('div', { class: 'fw-display ed-tem-display' }, tabs.el), patternPane)));
  container.append(root);

  // ── Drawing, coalesced to one frame ──
  const scene = () => {
    const ap = aperture();
    return { aperture: ap, flakes: TEM.flakes, beams: TEM.flakes.map((f) => temBeams(f.rotation)),
      images: TEM.flakes.map((f) => flakeImage(f, ap)), showAtoms: s.showAtoms };
  };
  /** What passes the aperture, in words. */
  function passText(sc) {
    const orders = (m) => ['10', '11', '20'].filter((o) => m.beams.some((b) => b.order === o));
    const central = sc.images[0].beams.some((b) => b.order === '0');
    const bits = central ? ['central'] : [];
    if (isCentred(sc.aperture)) bits.push(...orders(sc.images[0]).map((o) => `(${o})`));
    else sc.images.forEach((m, i) => { for (const o of orders(m)) bits.push(`${m.beams.filter((b) => b.order === o).length} of 6 (${o}) from Flake ${i + 1}`); });
    return bits.length ? bits.join(' + ') : 'nothing';
  }
  function describeImage(sc, pass) {
    const has = (o) => sc.images.some((m) => m.beams.some((b) => b.order === o));
    let what = `${pass} admitted`;
    if (isCentred(sc.aperture) && has('0')) {
      if (!has('10') && !has('11')) what = 'central beam only: uniform, no lattice';
      else if (has('10') && !has('11')) what = 'the central beam and the (10) beams: a hexagonal lattice in each Flake, so the boundary shows';
      else if (has('11')) what = 'the central beam, the (10) and the (11) beams: a finer lattice in each Flake';
    }
    return `Image, ${TEM.imageWidth}${NB}nm wide, across the boundary between Flake 1 and Flake 2. ${what}.${s.showAtoms ? ' Atoms ringed.' : ''}`;
  }

  let frame = 0; let buffer = null; let bufferKey = '';
  function draw() {
    frame = 0;
    const sc = scene();
    const pass = passText(sc);
    passing.textContent = pass;
    // The image: repainted from its buffer unless the aperture or its size changed.
    const { ctx, W, H, laidOut } = prepCanvas(imageCv, '#000');
    const k = `${W}x${H}:${sc.aperture.r},${sc.aperture.theta},${sc.aperture.radius}`;
    if (k !== bufferKey) { buffer = null; bufferKey = k; }
    if (laidOut || !buffer) buffer = paintImage(ctx, W, H, sc, buffer);
    imageCv.setAttribute('aria-label', describeImage(sc, pass));
    const central = sc.images.some((m) => m.beams.some((b) => b.order === '0'));
    chip.hidden = central;
    chip.textContent = sc.images.some((m) => m.beams.length) ? 'Dark field: screen brightened' : 'No beam passes the aperture';
    const bar = 0.5;
    scaleBar.replaceChildren(h('i', { style: `width:${(bar / TEM.imageWidth) * W}px` }), `${bar}${NB}nm`);
    for (const [body, svg, paint, name] of [[rayBody, raySvg, rayDiagram, 'ray'], [patternBody, patternSvg, diffractionPattern, 'pattern']]) {
      const { width, height } = body.getBoundingClientRect();
      const Wd = width || 480; const Hd = height || 360;
      svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`);
      const out = paint(Wd, Hd, sc);
      svg.innerHTML = name === 'pattern' ? out.markup : out;
    }
    raySvg.setAttribute('aria-label', `Ray diagram: film, objective lens, back focal plane with the aperture, and image plane. Through the aperture: ${pass}.`);
    patternSvg.setAttribute('aria-label', `Diffraction pattern in the back focal plane, the aperture ${fixed1(s.apertureRadius)} mrad in radius${isCentred(sc.aperture) ? ', centred' : ''}. Through it: ${pass}.`);
  }
  const fixed1 = (v) => String(Math.round(v * 10) / 10);
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }
  function changed() { redraw(); emit(); }

  syncPreset();
  const stopResizing = [imageBody, rayBody, patternBody].map((el) => redrawOnResize(el, redraw));
  redraw();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([preset, showAtoms,
      resolutionPanel.controls.layer, resolutionPanel.controls.panelV, resolutionPanel.controls.corrector]),
    displays: [
      { id: 'image', label: 'Image', snapshot: canvasSnapshot(imageCv, draw) },
      { id: 'ray', label: 'Ray diagram', snapshot: svgSnapshot(raySvg, draw, '#FAF8F2') },
      { id: 'pattern', label: 'Diffraction pattern', snapshot: svgSnapshot(patternSvg, draw, '#14171a') },
    ],
    serialize,
    restore(saved = {}) {
      quiet = true;
      try {
        const r = readR(saved?.apertureR); if (r !== null) s.apertureR = r;
        const t = readTheta(saved?.apertureTheta); if (t !== null) s.apertureTheta = t;
        const rr = readRadius(saved?.apertureRadius); if (rr !== null) s.apertureRadius = rr;
        const a = readBool(saved?.showAtoms); if (a !== null) showAtoms.set(a);
        syncPreset();
      } finally {
        quiet = false;
      }
      changed();
    },
    resize: () => redraw(),
    destroy() {
      cancelAnimationFrame(frame);
      resolutionPanel.destroy();
      stopResizing.forEach((stop) => stop());
      changes.clear();
      root.remove();
    },
  };
}
