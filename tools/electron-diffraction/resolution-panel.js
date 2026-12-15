// Electron Diffraction Tool, TEM Mode: the resolution panel (DOM). Standalone only.
//
// A panel under the rays in the Ray diagram tab, minimizable from its bar and minimized at first.
// It compares the electron's wavelength with what a real lens can resolve: a log–log plot of
// resolution against aperture angle α (diffraction, spherical aberration, and their total with
// the chromatic blur, the best point marked), with markers at graphite's (10) and (11) spacings,
// 0.213 and 0.123 nm. Beside the plot: its own voltage V (1–300 kV), the aberration corrector,
// λ relativistic and Newtonian, the best resolution, and whether each spacing is resolved.
// It never changes the TEM image, which keeps an ideal lens, and says so. Whether it is open is
// not State and not saved; its V and corrector are State and saved (the TEM Setup keys panelV, corrector).
//
//   createResolutionPanel({ kV, corrector, onChange }) -> { el, controls, draw(), value() }
//     controls  the three Controls: 'resolution' (the panel, a Revealable layer: ../layers.js
//               LAYERS), 'panelV' (slider V, kV) and 'corrector' (toggle Aberration corrector)
//     onChange  called after V or the corrector changes (not when the panel opens or closes)
//     draw()    redraws the plot and readouts (only while open and shown)
//
//   resolutionPlot(W, H, kV, corrector, colours) -> SVG markup (pure)
//   plotColours(el) -> colours   the theme's plot palette at el (plotTheme) and the TEM beams'
//              colours (./tem-drawings.js temColours), as literal values; with no el, the v1 palette

import { createControl } from '../../framework/v1/control.js';
import { h, slider, toggle } from '../../framework/v1/ui-kit.js';
import { fixed, sig } from '../../framework/v1/format.js';
import { RESOLUTION, bestResolution, resolution, wavelength, wavelengthNewtonian } from './engine.js';
import { plotTheme } from '../../framework/v1/plot-theme.js';
import { temColours } from './tem-drawings.js';
import { uniqueId } from './ids.js';

const NB = ' ';
const RUST = '#9a4600'; // (11)'s orange, darkened so its text reads on the plot

export function plotColours(el) {
  const p = plotTheme(el ?? undefined);
  const beams = temColours(el).beams;
  return { ...p, total: p.traces[1], marks: { 10: beams[10], 11: beams[11] }, markText: { 10: beams[10], 11: RUST } };
}
const n1 = (x) => x.toFixed(1);

/** The plot's SVG markup for a W × H box: α from 1 to 50 mrad, resolution in nm, both on log scales. */
export function resolutionPlot(W, H, kV, corrector, colours = plotColours()) {
  const { grid: GRID, axis: RULE, text: TEXT, background: BG, total: RED } = colours;
  const l = 58; const r = 10; const t = 10; const b = 40;
  const { min: aMin, max: aMax } = RESOLUTION.alpha;
  const N = 160;
  const as = Array.from({ length: N + 1 }, (_, i) => aMin * (aMax / aMin) ** (i / N));
  const pts = as.map((a) => resolution(a, kV, { corrector }));
  const best = bestResolution(kV, { corrector });
  const y0 = 0.05; const y1 = Math.max(2, best.total * 4);
  const short = H - b - t < 120; // too short for every tick and the curves' names
  const X = (a) => l + ((W - l - r) * Math.log(a / aMin)) / Math.log(aMax / aMin);
  const Y = (v) => H - b - ((H - b - t) * Math.log(v / y0)) / Math.log(y1 / y0);
  const line = (x1, ya, x2, yb, c, w) => `<line x1="${n1(x1)}" y1="${n1(ya)}" x2="${n1(x2)}" y2="${n1(yb)}" stroke="${c}" stroke-width="${w}"/>`;
  const clip = `ed-res-clip-${Math.round(W)}-${Math.round(H)}`;
  let s = `<defs><clipPath id="${clip}"><rect x="${l}" y="${t}" width="${W - l - r}" height="${H - b - t}"/></clipPath></defs>`;
  for (const a of [1, 2, 5, 10, 20, 50]) s += line(X(a), t, X(a), H - b, GRID, 1) + `<text x="${n1(X(a))}" y="${H - b + 16}" text-anchor="middle" fill="${TEXT}">${a}</text>`;
  for (const v of [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20]) {
    if (v > y1 * 1.001 || ((y1 >= 8 || short) && ![0.1, 1, 10].includes(v))) continue;
    s += line(l, Y(v), W - r, Y(v), GRID, 1) + `<text x="${l - 6}" y="${n1(Y(v) + 4)}" text-anchor="end" fill="${TEXT}">${v}</text>`;
  }
  for (const m of RESOLUTION.markers) s += line(l, Y(m.d), W - r, Y(m.d), colours.marks[m.order], 1.5);
  const curve = (key, c, w, dash) => `<path clip-path="url(#${clip})" fill="none" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''} d="M${as.map((a, i) => `${n1(X(a))} ${n1(Y(Math.max(1e-4, pts[i][key])))}`).join('L')}"/>`;
  s += curve('diffraction', TEXT, 1.5, '5 4');
  if (!corrector) s += curve('spherical', TEXT, 1.5, '1.5 3');
  s += curve('total', RED, 2.8) + `<circle cx="${n1(X(best.alpha))}" cy="${n1(Y(best.total))}" r="5" fill="${RED}" stroke="${BG}"/>`;
  RESOLUTION.markers.forEach((m, i) => {
    s += `<text x="${l + 4}" y="${n1(Y(m.d) + (i ? 15 : -5))}" fill="${colours.markText[m.order]}" style="paint-order:stroke;stroke:${BG};stroke-width:4px">(${m.order}) ${fixed(m.d, 3)}${NB}nm</text>`;
  });
  // Curve names, placed where each curve is well apart from the others.
  const nameAt = (key, a, label, dy) => { const i = as.findIndex((x) => x >= a); return `<text x="${n1(X(as[i]))}" y="${n1(Y(pts[i][key]) + dy)}" fill="${TEXT}" text-anchor="middle" style="paint-order:stroke;stroke:${BG};stroke-width:4px">${label}</text>`; };
  if (!short) s += nameAt('diffraction', 1.6, 'diffraction', 16);
  if (!corrector && !short) {
    // Spherical aberration's name beside its curve, halfway up the plot.
    const a = 1000 * Math.cbrt(Math.sqrt(y0 * y1) / (0.25 * RESOLUTION.Cs));
    if (a < aMax) s += `<text x="${n1(X(a) + 8)}" y="${n1(Y(Math.sqrt(y0 * y1)))}" fill="${TEXT}" style="paint-order:stroke;stroke:${BG};stroke-width:4px">spherical</text>`;
  }
  s += `<rect x="${l}" y="${t}" width="${W - l - r}" height="${H - b - t}" fill="none" stroke="${RULE}"/>`;
  s += `<text x="${n1((l + W - r) / 2)}" y="${H - 6}" text-anchor="middle" fill="${TEXT}">aperture angle <tspan font-style="italic">α</tspan> (mrad)</text>`;
  s += `<text transform="translate(14 ${n1((t + H - b) / 2)}) rotate(-90)" text-anchor="middle" fill="${TEXT}">resolution (nm)</text>`;
  return s;
}

export function createResolutionPanel({ kV = 200, corrector = false, onChange = () => {} } = {}) {
  const v = { kV, corrector };
  const bodyId = uniqueId('ed-res-body');
  const plotBox = h('div', { class: 'ed-res-plot', html: '<svg role="img" aria-label="Resolution against aperture angle"></svg>' });
  const svg = plotBox.firstChild;
  const lamRel = h('b'); const lamNewton = h('b'); const best = h('b', { class: 'ed-res-best' });
  const marks = RESOLUTION.markers.map((m) => ({ m, el: h('li') }));

  const panelV = slider({ id: 'panelV', name: 'V', unit: 'kV', min: RESOLUTION.kV.min, max: RESOLUTION.kV.max, step: 1, value: v.kV, reset: 200, decimals: 0,
    onChange: (x) => { if (x === v.kV) return; v.kV = x; draw(); onChange(); } });
  const correctorCtl = toggle({ id: 'corrector', name: 'Aberration corrector', value: v.corrector,
    onChange: (x) => { if (x === v.corrector) return; v.corrector = x; draw(); onChange(); } });

  const side = h('div', { class: 'ed-res-side' }, panelV.el, correctorCtl.el,
    h('p', {}, h('i', {}, 'λ'), ' = ', lamRel, ' relativistic'),
    h('p', {}, h('i', {}, 'λ'), ' = ', lamNewton, ' Newtonian'),
    h('p', {}, 'Best ', best),
    h('ul', { class: 'ed-res-marks' }, marks.map((x) => x.el)));
  const body = h('div', { class: 'ed-res-body', id: bodyId }, plotBox, side,
    h('p', { class: 'ed-res-note' }, `Red: the total blur, chromatic blur included. The image keeps an ideal lens, so it shows detail an uncorrected 200${NB}kV microscope could not.`));
  const sign = h('span', { class: 'ed-res-sign', 'aria-hidden': 'true' });
  const bar = h('button', { type: 'button', class: 'ed-res-bar', 'aria-controls': bodyId, onclick: () => setOpen(body.hidden) },
    sign, h('b', {}, 'Resolution of a real lens'), h('span', { class: 'ed-res-say' }, 'Does not change the image.'));
  const el = h('section', { class: 'ed-res', 'aria-label': 'Resolution of a real lens', 'data-display': 'resolution' }, bar, body);

  function setOpen(on) {
    body.hidden = !on;
    el.dataset.open = String(on);
    bar.setAttribute('aria-expanded', String(on));
    bar.title = on ? 'Minimize' : 'Open';
    sign.textContent = on ? '▾' : '▸';
    draw();
  }

  let frame = 0;
  function paint() {
    frame = 0;
    if (body.hidden || layer.isHidden()) return;
    const b = bestResolution(v.kV, { corrector: v.corrector });
    const V = v.kV * 1000;
    lamRel.textContent = `${sig(wavelength(V) * 1000, 3)}${NB}pm`;
    lamNewton.textContent = `${sig(wavelengthNewtonian(V) * 1000, 3)}${NB}pm`;
    best.textContent = `${sig(b.total, 3)}${NB}nm at ${sig(b.alpha, 2)}${NB}mrad`;
    for (const { m, el: li } of marks) li.textContent = `(${m.order}) ${b.total <= m.d ? 'resolved' : 'not resolved'}`;
    const { width: W, height: H } = plotBox.getBoundingClientRect();
    if (W < 150 || H < 100) { svg.innerHTML = ''; return; }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const colours = plotColours(el);
    for (const { m, el: li } of marks) li.style.color = colours.markText[m.order];
    svg.innerHTML = resolutionPlot(W, H, v.kV, v.corrector, colours);
    svg.setAttribute('aria-label', `Resolution against aperture angle α at ${fixed(v.kV, 0)} kV${v.corrector ? ', corrected' : ''}: best ${sig(b.total, 3)} nm at ${sig(b.alpha, 2)} mrad.`);
  }
  function draw() { if (!frame) frame = requestAnimationFrame(paint); }

  const layer = createControl({ id: 'resolution', label: 'Resolution panel', el,
    get: () => !layer.isHidden(), set: (x) => (x ? layer.show() : layer.hide()), onHide: () => draw() });
  setOpen(false);
  const stop = new ResizeObserver(() => draw());
  stop.observe(plotBox);

  return {
    el,
    controls: { layer, panelV, corrector: correctorCtl },
    draw,
    value: () => ({ ...v }),
    destroy() { cancelAnimationFrame(frame); stop.disconnect(); },
  };
}
