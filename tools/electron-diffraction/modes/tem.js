// Electron Diffraction Tool, TEM Mode: the same graphite film in a 200 kV transmission electron
// microscope. The diffraction pattern in the objective lens's back focal plane is always in view,
// with the aperture drawn on it; the student opens the aperture one ring at a time and watches the
// image, built only from the beams the aperture admits, go from blank to a lattice to finer
// detail (Abbe). The image spans the boundary between two Flakes with different rotations.
//
// Setup: { apertureR, apertureTheta, apertureRadius, showAtoms, magnification, panelV, corrector } (any).
//   apertureR the aperture centre's distance from the central beam, 0–25 mrad (0); apertureTheta
//   its direction, 0–360° counterclockwise from the right (0); apertureRadius its radius,
//   0.5–25 mrad (16, the + (10) preset); showAtoms whether the true atom positions are ringed on
//   the image (false); magnification 'high' (the 2.5 nm image across two Flakes) or 'low' (a
//   120 nm field, a mosaic of Flakes) ('high'); panelV the resolution panel's own voltage, whole kV
//   1–300 (200), and corrector whether its aberration corrector is on (false). The panel is
//   Standalone only (an Activity hides it), but its two values are saved like the rest.
// State: mode ('tem') and the Setup keys.
// Controls (sections of the side column):
//   Preset apertures: 'aperture' (radio group: Central beam only, + (10), + (11); each centres the
//     aperture and sets its radius; none is checked when the aperture matches no preset);
//     'apertureOffCentre' (Standalone only; radio group: Central + one (10) beam, One (10) beam
//     only, Flake 1's (10) spot at 8° with or without the central beam).
//   Manual aperture control (Standalone only): 'apertureR', 'apertureTheta', 'apertureRadius'
//     (sliders). 'aperturePosition' (Standalone only) is the aperture's 2-D handle on the
//     pattern: drag it, or focus it and use the arrow keys (0.5 mrad, Shift 2.5). Presets,
//     sliders and handle all stay in step.
//   Image: 'showAtoms' (toggle, "Show atoms"; unavailable at low magnification).
//   Magnification (Standalone only): 'magnification' (radio group: High, Low).
//   (layers.js lists the Standalone-only ids; the Activity hides them in every Task.)
//   Microscope: V = 200 kV, fixed, and a note that the lens is ideal and the film is treated as
//     absorbing.
// Displays: two side by side (stacked when narrow), neither scrolling:
//   'image' and 'ray', Display tabs in the first: the image, 2.5 nm wide, with Flake 1 and Flake 2
//     named under it and a 0.5 nm scale bar (at low magnification 120 nm wide, each Flake of the
//     mosaic at its brightness, with a 20 nm bar); and the ray diagram (../tem-drawings.js), with what
//     passes the aperture and the note that 10 mrad is only 0.57°.
//   'pattern': "Diffraction pattern, in the back focal plane", always in view.
//   Under the rays in the Ray diagram tab: the resolution panel (../resolution-panel.js),
//     minimized at first, with its Controls 'resolution' (the panel, a Revealable layer),
//     'panelV' and 'corrector'. Standalone only (../layers.js). It never changes the image.
// serialize() is the Setup keys; restore() ignores what it can't read.
//
// Seams: the physics is ../engine.js (TEM, temBeams, flakeImage, mosaic); the drawings are
// ../tem-drawings.js.

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { displayTabs, h, handle, section, slider, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { fixed } from '../../../framework/v1/format.js';
import { canvasSnapshot, prepCanvas, redrawOnResize, svgSnapshot } from '../../../framework/v1/canvas.js';
import { RESOLUTION, TEM, flakeImage, isCentred, mosaic, temBeams } from '../engine.js';
import { SCREEN, diffractionPattern, paintImage, rayDiagram, temColours } from '../tem-drawings.js';
import { createResolutionPanel } from '../resolution-panel.js';
import { fixed1, numberIn, roundTo as round } from '../numbers.js';
import { uniqueId } from '../ids.js';

export const id = 'tem';
export const title = 'TEM';
export const setupKeys = ['apertureR', 'apertureTheta', 'apertureRadius', 'showAtoms', 'magnification', 'panelV', 'corrector'];

const DEFAULTS = { apertureR: 0, apertureTheta: 0, apertureRadius: 16, showAtoms: false, magnification: 'high', panelV: 200, corrector: false };
const MOSAIC = mosaic();
const ORDERS = ['10', '11', '20']; // the diffracted orders, inner to outer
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

const reader = (lo, hi) => (v) => { const n = numberIn(v, lo, hi); return n === null ? null : round(n, 2); };
const readR = reader(0, TEM.centre.max);
const readTheta = reader(0, 360);
const readRadius = reader(TEM.radius.min, TEM.radius.max);
const readPanelV = (v) => { const n = numberIn(v, RESOLUTION.kV.min, RESOLUTION.kV.max); return n === null ? null : Math.round(n); };
const readBool = (v) => (typeof v === 'boolean' ? v : null);
const readMagnification = (v) => (v === 'high' || v === 'low' ? v : null);

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const s = {
    apertureR: readR(setup?.apertureR) ?? DEFAULTS.apertureR,
    apertureTheta: readTheta(setup?.apertureTheta) ?? DEFAULTS.apertureTheta,
    apertureRadius: readRadius(setup?.apertureRadius) ?? DEFAULTS.apertureRadius,
    showAtoms: readBool(setup?.showAtoms) ?? DEFAULTS.showAtoms,
    magnification: readMagnification(setup?.magnification) ?? DEFAULTS.magnification,
  };
  const resolutionPanel = createResolutionPanel({ kV: readPanelV(setup?.panelV) ?? DEFAULTS.panelV,
    corrector: readBool(setup?.corrector) ?? DEFAULTS.corrector, onChange: () => emit() });
  const panelState = () => { const p = resolutionPanel.value(); return { panelV: p.kV, corrector: p.corrector }; };
  const serialize = () => ({ apertureR: s.apertureR, apertureTheta: s.apertureTheta, apertureRadius: s.apertureRadius,
    showAtoms: s.showAtoms, magnification: s.magnification, ...panelState() });
  const getState = () => ({ mode: id, ...serialize() });
  const emit = () => { if (!quiet) changes.emit(getState()); };
  const aperture = () => ({ r: s.apertureR, theta: s.apertureTheta, radius: s.apertureRadius });

  // ── Controls ──
  const group = uniqueId('ed-aperture');
  /** A radio group Control; `name` shared by groups that should look like one. */
  function radioGroup({ id: cid, label, name, options, get, set }) {
    const inputs = options.map((o) => {
      const input = h('input', { type: 'radio', name, value: o.id });
      input.addEventListener('change', () => { if (input.checked) set(o.id); });
      return { o, input, el: h('label', { class: 'ed-radio' }, input, o.label) };
    });
    const el = h('div', { role: 'radiogroup', 'aria-label': label }, inputs.map((r) => r.el));
    const control = createControl({ id: cid, label, el, get, set });
    return { control, el, mark: () => { const now = get(); for (const r of inputs) r.input.checked = r.o.id === now; } };
  }
  const presetOf = () => TEM.presets.find((p) => s.apertureR === 0 && p.radius === s.apertureRadius)?.id ?? null;
  const offCentreOf = () => TEM.offCentre.find((p) => s.apertureR === p.r && s.apertureTheta === p.theta && s.apertureRadius === p.radius)?.id ?? null;
  const preset = radioGroup({ id: 'aperture', label: 'Preset apertures', name: group, options: TEM.presets, get: presetOf,
    set: (pid) => { const p = TEM.presets.find((q) => q.id === String(pid)); if (p) setAperture({ apertureR: 0, apertureTheta: 0, apertureRadius: p.radius }); } });
  const offCentre = radioGroup({ id: 'apertureOffCentre', label: 'Off-centre preset apertures', name: group, options: TEM.offCentre, get: offCentreOf,
    set: (pid) => { const p = TEM.offCentre.find((q) => q.id === String(pid)); if (p) setAperture({ apertureR: p.r, apertureTheta: p.theta, apertureRadius: p.radius }); } });
  const manual = (key, o) => slider({ id: key, unit: 'mrad', decimals: 1, step: 0.1, ...o, value: s[key],
    onChange: (v) => { const n = round(v, 2); if (n !== s[key]) setAperture({ [key]: n }); } });
  const sliders = {
    apertureR: manual('apertureR', { name: 'Centre r', label: 'Centre <i>r</i>', min: 0, max: TEM.centre.max, reset: 0 }),
    apertureTheta: manual('apertureTheta', { name: 'Centre θ', label: 'Centre <i>θ</i>', unit: '°', min: 0, max: 360, step: 1, decimals: 0, reset: 0 }),
    apertureRadius: manual('apertureRadius', { name: 'Radius', min: TEM.radius.min, max: TEM.radius.max, reset: DEFAULTS.apertureRadius }),
  };
  const showAtoms = toggle({ id: 'showAtoms', name: 'Show atoms', value: s.showAtoms,
    onChange: (v) => { if (v === s.showAtoms) return; s.showAtoms = v; changed(); } });
  const magnification = radioGroup({ id: 'magnification', label: 'Magnification', name: uniqueId('ed-magnification'),
    options: [{ id: 'high', label: 'High: the lattice' }, { id: 'low', label: 'Low: many Flakes' }], get: () => s.magnification,
    set: (v) => { const m = readMagnification(v); if (m && m !== s.magnification) { s.magnification = m; sync(); changed(); } } });

  // The aperture's handle on the pattern, in mrad from the central beam (x right, y up).
  const centreXY = () => ({ x: s.apertureR * Math.cos((s.apertureTheta * Math.PI) / 180), y: s.apertureR * Math.sin((s.apertureTheta * Math.PI) / 180) });
  let geo = null; let grab = [0, 0]; // the pattern's px per mrad and size; where the pointer took hold
  const toScreen = ({ x, y }) => {
    if (!geo) return null;
    const box = patternBody.getBoundingClientRect();
    return { x: box.left + geo.W / 2 + x * geo.k, y: box.top + geo.H / 2 - y * geo.k };
  };
  const axis = { unit: 'mrad', min: -TEM.centre.max, max: TEM.centre.max, step: 0.5, coarse: 2.5, decimals: 1 };
  const position = handle({ id: 'aperturePosition', name: 'Aperture position', x: { ...axis, name: 'x' }, y: { ...axis, name: 'y' },
    value: centreXY(), toScreen,
    fromScreen: (cx, cy) => {
      const box = patternBody.getBoundingClientRect();
      return { x: (cx - grab[0] - box.left - geo.W / 2) / geo.k, y: -(cy - grab[1] - box.top - geo.H / 2) / geo.k };
    },
    onChange: ({ x, y }) => moveTo(x, y) });
  position.el.classList.add('ed-tem-open');
  position.el.addEventListener('pointerdown', (e) => { const at = toScreen(centreXY()); grab = at ? [e.clientX - at.x, e.clientY - at.y] : [0, 0]; }, true);
  /** A drag or a key moved the handle; at the very centre θ keeps its last value. */
  function moveTo(x, y) {
    const r = Math.hypot(x, y);
    if (r < 0.05) setAperture({ apertureR: 0 });
    else setAperture({ apertureR: round(Math.min(TEM.centre.max, r), 2), apertureTheta: round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, 1) });
  }
  function setAperture(o) { Object.assign(s, o); sync(); changed(); }
  /** Bring every Control showing the aperture or the magnification into step with the State. */
  function sync() {
    preset.mark(); offCentre.mark(); magnification.mark();
    for (const [key, ctl] of Object.entries(sliders)) if (ctl.get() !== s[key]) ctl.set(s[key]);
    position.update(centreXY());
    const atoms = showAtoms.el.querySelector('input');
    atoms.disabled = s.magnification === 'low' || showAtoms.isLocked();
    showAtoms.el.classList.toggle('ed-unavailable', s.magnification === 'low');
    showAtoms.el.title = s.magnification === 'low' ? 'No atoms to ring at low magnification' : '';
  }
  for (const ctl of [offCentre.control, ...Object.values(sliders), magnification.control]) ctl.el.classList.add('ed-solo-ctl');

  // ── Displays ──
  const svgIn = (name) => { const body = h('div', { class: 'ed-tem-body', html: `<svg role="img" aria-label="${name}"></svg>` }); return [body, body.firstChild]; };
  const imageCv = h('canvas', { role: 'img', 'aria-label': 'Image' });
  const imageBody = h('div', { class: 'ed-tem-body' }, imageCv, h('div', { class: 'ed-tem-chip', hidden: '' }));
  const chip = imageBody.lastChild;
  const scaleBar = h('span', { class: 'ed-tem-bar' });
  const flakeNames = [h('span', {}, 'Flake 1'), h('span', {}, 'Flake 2')];
  const imagePane = h('div', { class: 'ed-tem-pane', 'data-display': 'image' }, imageBody,
    h('div', { class: 'ed-tem-foot ed-tem-imgfoot' }, flakeNames[0], scaleBar, flakeNames[1]));

  const [rayBody, raySvg] = svgIn('Ray diagram');
  const key = h('div', { class: 'ed-tem-head ed-tem-key' },
    [['0', 'central'], ['10', '(10)'], ['11', '(11)']].map(([o, t]) => h('span', {}, h('i', { 'data-order': o }), t)));
  const colourKey = () => key.querySelectorAll('i').forEach((i) => { i.style.background = colours.beams[i.dataset.order]; });
  const passing = h('b');
  const rayPane = h('div', { class: 'ed-tem-pane', 'data-display': 'ray' }, key, rayBody,
    h('div', { class: 'ed-tem-foot' }, 'Through the aperture: ', passing, h('br'),
      `Solid rays from A, dashed from B. Angles greatly exaggerated: 10${NB}mrad is only 0.57°.`),
    resolutionPanel.el);
  const tabs = displayTabs({ name: 'Image or ray diagram', panes: [
    { id: 'image', label: 'Image', el: imagePane }, { id: 'ray', label: 'Ray diagram', el: rayPane }], onShow: () => { redraw(); resolutionPanel.draw(); } });

  const [patternBody, patternSvg] = svgIn('Diffraction pattern');
  patternBody.classList.add('ed-tem-dark');
  patternBody.append(h('div', { class: 'fw-handle-layer' }, position.el));
  const patternFoot = h('div', { class: 'ed-tem-foot' });
  const patternPane = h('div', { class: 'fw-display ed-tem-display', 'data-display': 'pattern' },
    h('div', { class: 'ed-tem-head' }, h('b', {}, 'Diffraction pattern'), h('span', { class: 'ed-tem-sub' }, ' in the back focal plane')),
    patternBody, patternFoot);

  const root = h('div', { class: 'fw-tool ed-tool', 'data-tool': 'electron-diffraction', 'data-mode': id },
    toolStylesheet(new URL('../electron-diffraction.css', import.meta.url)),
    h('div', { class: 'fw-controls' },
      section('Preset apertures', preset.el, offCentre.el),
      solo(section('Manual aperture control', ...Object.values(sliders).map((c) => c.el),
        h('p', { class: 'fw-hint' }, 'Or drag the aperture on the diffraction pattern.'))),
      section('Image', showAtoms.el),
      solo(section('Magnification', magnification.el)),
      section('Microscope', h('p', { class: 'ed-given', html: `<i>V</i> = 200${NB}kV, fixed.` }),
        h('p', { class: 'fw-hint' }, 'The lens is ideal. The graphite film is treated as absorbing electrons; real graphite absorbs few, and would show much less contrast.'))),
    h('div', { class: 'fw-displays' }, h('div', { class: 'ed-tem' },
      h('div', { class: 'fw-display ed-tem-display' }, tabs.el), patternPane)));
  container.append(root);
  /** A Standalone-only section, which disappears when an Activity hides all its Controls. */
  function solo(el) { el.classList.add('ed-solo'); return el; }

  // ── Drawing, coalesced to one frame ──
  const scene = () => {
    const ap = aperture();
    const low = s.magnification === 'low';
    const flakes = low ? MOSAIC : TEM.flakes;
    return { aperture: ap, low, flakes, beams: flakes.map((f) => temBeams(f.rotation)),
      images: flakes.map((f) => flakeImage(f, ap)), showAtoms: s.showAtoms && !low, colours };
  };
  /** What passes the aperture, in words. */
  function passText(sc) {
    const orders = (m) => ORDERS.filter((o) => m.beams.some((b) => b.order === o));
    const central = sc.images[0].beams.some((b) => b.order === '0');
    const bits = central ? ['central'] : [];
    if (isCentred(sc.aperture)) bits.push(...orders(sc.images[0]).map((o) => `(${o})`));
    else if (sc.low) {
      for (const o of ORDERS) {
        const n = sc.images.filter((m) => orders(m).includes(o)).length;
        if (n) bits.push(`(${o}) from ${n} Flake${n === 1 ? '' : 's'}`);
      }
    } else sc.images.forEach((m, i) => { for (const o of orders(m)) bits.push(`${m.beams.filter((b) => b.order === o).length} of 6 (${o}) from Flake ${i + 1}`); });
    return bits.length ? bits.join(' + ') : 'nothing';
  }
  function describeImage(sc, pass) {
    const has = (o) => sc.images.some((m) => m.beams.some((b) => b.order === o));
    if (sc.low) {
      const lit = sc.images.filter((m) => m.mean > 0).length;
      const look = has('0') ? 'bright field: the Flakes look nearly alike'
        : lit ? `dark field: only the Flakes diffracting into the aperture light up, ${lit} of ${sc.images.length}` : 'nothing passes: dark';
      return `Image at low magnification, ${TEM.lowWidth}${NB}nm wide: a mosaic of Flakes. ${pass} admitted; ${look}.`;
    }
    let what = `${pass} admitted`;
    if (!isCentred(sc.aperture)) {
      const each = sc.images.map((m, i) => {
        const diffracted = m.beams.filter((b) => b.order !== '0');
        const name = `Flake ${i + 1}`;
        if (!diffracted.length) return `${name} ${has('0') ? 'an even grey' : 'dark'}`;
        if (!has('0')) return `${name} lit (dark field)`;
        if (diffracted.length === 1) return `line fringes ${fixed(1 / Math.hypot(diffracted[0].gx, diffracted[0].gy), 3)}${NB}nm apart in ${name}`;
        return `a lattice pattern in ${name}`;
      });
      what = `${pass} admitted: ${each.join('; ')}`;
    } else if (has('0')) {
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
    const { ctx, W, H, laidOut } = prepCanvas(imageCv, SCREEN.shade);
    const k = `${W}x${H}:${sc.aperture.r},${sc.aperture.theta},${sc.aperture.radius}:${s.magnification}`;
    if (k !== bufferKey) { buffer = null; bufferKey = k; }
    if (laidOut || !buffer) buffer = paintImage(ctx, W, H, sc, buffer);
    imageCv.setAttribute('aria-label', describeImage(sc, pass));
    const central = sc.images.some((m) => m.beams.some((b) => b.order === '0'));
    chip.hidden = central;
    chip.textContent = sc.images.some((m) => m.beams.length) ? 'Dark field: screen brightened' : 'No beam passes the aperture';
    const [bar, width] = sc.low ? [20, TEM.lowWidth] : [0.5, TEM.imageWidth];
    scaleBar.replaceChildren(h('i', { style: `width:${(bar / width) * W}px` }), `${bar}${NB}nm`);
    flakeNames.forEach((el, i) => { el.textContent = sc.low ? '' : `Flake ${i + 1}`; });
    patternFoot.textContent = `Beams leaving the film at the same angle meet at one spot here. Yellow circle: the aperture. ${sc.low ? 'Spots from all the Flakes in view.' : '1 and 2: each Flake’s (10) spots.'}`;
    for (const [body, svg, paint, name] of [[rayBody, raySvg, rayDiagram, 'ray'], [patternBody, patternSvg, diffractionPattern, 'pattern']]) {
      const { width, height } = body.getBoundingClientRect();
      const Wd = width || 480; const Hd = height || 360;
      svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`);
      const { markup, mradPx } = paint(Wd, Hd, sc);
      svg.innerHTML = markup;
      if (name === 'pattern') geo = { k: mradPx, W: Wd, H: Hd };
    }
    // The handle covers the aperture, and moves with it.
    const d = Math.max(26, 2 * s.apertureRadius * geo.k);
    Object.assign(position.el.style, { width: `${d}px`, height: `${d}px`, margin: `${-d / 2}px 0 0 ${-d / 2}px` });
    position.update(centreXY());
    raySvg.setAttribute('aria-label', `Ray diagram: film, objective lens, back focal plane with the aperture, and image plane. Through the aperture: ${pass}.`);
    patternSvg.setAttribute('aria-label', `Diffraction pattern in the back focal plane, the aperture ${fixed1(s.apertureRadius)} mrad in radius${isCentred(sc.aperture) ? ', centred' : ''}. Through it: ${pass}.`);
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }
  function changed() { redraw(); emit(); }

  let colours = temColours(null); // the drawings' colours, read from the theme
  function readTheme() { colours = temColours(root); colourKey(); }
  readTheme();
  sync();
  const stopResizing = [imageBody, rayBody, patternBody].map((el) => redrawOnResize(el, redraw));
  redraw();

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([preset.control, offCentre.control, ...Object.values(sliders), position, showAtoms, magnification.control,
      resolutionPanel.controls.layer, resolutionPanel.controls.panelV, resolutionPanel.controls.corrector]),
    displays: [
      { id: 'image', label: 'Image', snapshot: canvasSnapshot(imageCv, draw) },
      { id: 'ray', label: 'Ray diagram', snapshot: () => svgSnapshot(raySvg, draw, colours.paper)() },
      { id: 'pattern', label: 'Diffraction pattern', snapshot: svgSnapshot(patternSvg, draw, SCREEN.ground) },
    ],
    serialize,
    restore(saved = {}) {
      quiet = true;
      try {
        const r = readR(saved?.apertureR); if (r !== null) s.apertureR = r;
        const t = readTheta(saved?.apertureTheta); if (t !== null) s.apertureTheta = t;
        const rr = readRadius(saved?.apertureRadius); if (rr !== null) s.apertureRadius = rr;
        const a = readBool(saved?.showAtoms); if (a !== null) showAtoms.set(a);
        const m = readMagnification(saved?.magnification); if (m !== null) s.magnification = m;
        const kV = readPanelV(saved?.panelV); if (kV !== null) resolutionPanel.controls.panelV.set(kV);
        const c = readBool(saved?.corrector); if (c !== null) resolutionPanel.controls.corrector.set(c);
        sync();
      } finally {
        quiet = false;
      }
      changed();
    },
    resize: () => { readTheme(); redraw(); },
    destroy() {
      cancelAnimationFrame(frame);
      resolutionPanel.destroy();
      stopResizing.forEach((stop) => stop());
      changes.clear();
      root.remove();
    },
  };
}
