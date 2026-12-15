// Electron Diffraction Tool, Davisson–Germer Mode: the layer waves window (DOM).
//
// A window in the Display, minimizable from its bar: the waves from the top four (111) layers as
// they leave along the lobe, each weaker than the one above, with each crest marked, and the blue
// sum of all layers, so students see the layers go in and out of step as V changes. A caption
// says how strong the lobe is against the most the layers can give. It draws only what the
// engine's layerWaves returns. Whether it is open is not State and not saved.
//
//   createWaves({ open }) -> { el, draw(waves, V), isOpen(), onToggle(fn) }
//     waves  layerWaves(V, azimuth) from ../engine.js, or null below the lobe's threshold

import { h } from '../../framework/v1/ui-kit.js';
import { fixed } from '../../framework/v1/format.js';
import { uniqueId } from './ids.js';

const NB = ' ';
const SVG = 'http://www.w3.org/2000/svg';
const n1 = (x) => x.toFixed(1);

export function createWaves({ open = true } = {}) {
  const bodyId = uniqueId('ed-waves-body');
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('role', 'img');
  const plot = h('div', { class: 'ed-plot' }, svg);
  const say = h('p', { class: 'ed-say' });
  const body = h('div', { class: 'ed-waves-body', id: bodyId },
    h('p', {}, 'As they leave along the lobe. Deeper layers send less.'), plot, say);
  const sign = h('span', { 'aria-hidden': 'true' });
  const toggled = [];
  const bar = h('button', { type: 'button', class: 'ed-waves-bar', 'aria-controls': bodyId,
    onclick: () => { setOpen(body.hidden); toggled.forEach((fn) => fn()); } }, 'Waves from each layer', sign);
  const el = h('section', { class: 'ed-waves', 'aria-label': 'Waves from each layer', 'data-display': 'layer-waves' }, bar, body);

  function setOpen(on) {
    body.hidden = !on;
    bar.setAttribute('aria-expanded', String(on));
    bar.title = on ? 'Minimize' : 'Open';
    sign.textContent = on ? '–' : '+';
  }
  setOpen(open);

  function draw(waves, V) {
    if (body.hidden) return;
    const { width: W, height: H } = plot.getBoundingClientRect();
    if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (!waves) {
      svg.innerHTML = '';
      svg.setAttribute('aria-label', 'No lobe, so no waves to compare');
      say.textContent = `No lobe leaves the crystal at ${fixed(V, 0)}${NB}V.`;
      return;
    }
    const { layers, total, strength, offPlane } = waves;
    // Row by row: each layer's wave, then the sum (as tall as 2u when in step, with r = ½).
    const rows = (u) => {
      const ys = [8 + u];
      layers.forEach((layer, n) => {
        const next = layers[n + 1];
        ys.push(ys[n] + (next ? Math.max(18, u * (layer.amplitude + next.amplitude) + 4) : u * layer.amplitude + 2 * u + 10));
      });
      return ys;
    };
    let u = 30; // the top layer's amplitude, px: the largest that fits the plot's height
    while (u > 6 && rows(u).at(-1) + 2 * u > H - 2) u -= 1;
    const ys = rows(u);
    const x0 = 78;
    const x1 = W - 8;
    const px = (c) => x0 + ((x1 - x0) * c) / 2; // two cycles across
    const wrap = (x) => x - Math.round(x);
    const wave = (y, amp, behind) => `M${Array.from({ length: 81 }, (_, i) => `${n1(px(i / 40))} ${n1(y - amp * Math.cos(2 * Math.PI * (i / 40 - 1 - behind)))}`).join(' L')}`;
    let out = '';
    layers.forEach((layer, n) => {
      const amp = u * layer.amplitude;
      const behind = wrap(layer.lag);
      out += `<text x="0" y="${n1(ys[n] + 4.5)}">Layer ${n + 1}</text><path d="${wave(ys[n], amp, behind)}" fill="none" stroke="var(--fw-text-dim)" stroke-width="1.6"/>`
        + `<circle cx="${n1(px(1 + behind))}" cy="${n1(ys[n] - amp)}" r="3.2" fill="var(--fw-red)"/>`;
    });
    const y = ys.at(-1);
    // The sum on the layers' scale: in step it is maxAmplitude times the top layer's wave.
    const sumAmp = u * total.amplitude;
    out = `<path d="M${n1(px(1))} 2 V${n1(y + 2 * u)}" stroke="var(--fw-red)" stroke-dasharray="3 4"/>${out}`
      + `<text x="0" y="${n1(y + 4.5)}" style="fill:var(--fw-blue);font-weight:700">All layers</text><path class="ed-total" d="${wave(y, sumAmp, total.lag)}" fill="none" stroke="var(--fw-blue)" stroke-width="2.6"/>`;
    svg.innerHTML = out;
    const word = strength > 0.8 ? 'In step' : strength > 0.35 ? 'Partly in step' : 'Out of step';
    svg.setAttribute('aria-label', `Waves from ${layers.length} layers and their sum at ${fixed(V, 0)} V. ${word}.`);
    say.innerHTML = `<b>${word}.</b> The lobe is ${fixed(100 * strength, 0)}% as strong as the layers can make it.`
      + (offPlane > 12 ? ` It points ${fixed(offPlane, 0)}° to the side of the collector.` : '');
  }

  return { el, draw, isOpen: () => !body.hidden, onToggle: (fn) => toggled.push(fn) };
}
