// Electron Diffraction Tool, Davisson–Germer Mode: the collector's needle meter (DOM).
//
// A dial from 0 to full scale (arbitrary units), marked every 0.2 and numbered at each unit. The
// red needle follows the current with a lag (τ = 100 ms), like a real meter's; it pushes the black
// maximum pointer up the scale and leaves it at the highest value reached. No number is shown.
//
//   createMeter({ full, resetMax }) -> { el, step(current, dt), resetMax(), place(where) }
//     resetMax  the meter's 'Reset max' button element (the Mode owns it as a Control)
//     step(current, dt)  moves the needle toward `current` over dt seconds, pushing the pointer
//     resetMax()  brings the pointer back to the needle
//     place('inside' | 'strip')  in the drawing's empty corner, or as a strip below it

import { h } from '../../framework/v1/ui-kit.js';

const LAG = 0.1; // s
const rad = (d) => (d * Math.PI) / 180;

export function createMeter({ full, resetMax: resetButton }) {
  const dialAngle = (i) => -60 + 120 * Math.min(1, Math.max(0, i / full));
  const marks = full * 5;
  const ticks = Array.from({ length: marks + 1 }, (_, i) => { // every 0.2, longer at each whole unit
    const a = rad(dialAngle(i / 5));
    const whole = i % 5 === 0;
    const p = (r) => [80 + r * Math.sin(a), 86 - r * Math.cos(a)];
    const [x1, y1] = p(60);
    const [x2, y2] = p(whole ? 68 : 64);
    const [tx, ty] = p(76);
    return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="var(--fw-text-dim)" stroke-width="${whole ? 1.3 : 0.8}"/>`
      + (whole ? `<text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" text-anchor="middle">${i / 5}</text>` : '');
  }).join('');
  const dial = h('div', { class: 'ed-dial', role: 'meter', 'aria-label': 'Collector current, arbitrary units',
    'aria-valuemin': '0', 'aria-valuemax': String(full), 'aria-valuenow': '0',
    html: `<svg viewBox="0 2 160 90" aria-hidden="true">${ticks}<path d="M28 56 A60 60 0 0 1 132 56" fill="none" stroke="var(--fw-text-dim)" stroke-width="1"/>`
      + '<g class="ed-max-hand"><path d="M80 86 V27" stroke="var(--fw-text)" stroke-width="1" stroke-dasharray="3 2"/><path d="M80 25 l-3.4 8 h6.8 z" fill="var(--fw-text)"/></g>'
      + '<path class="ed-needle" d="M80 86 V27" stroke="var(--fw-red)" stroke-width="1.5" stroke-linecap="round"/><circle cx="80" cy="86" r="4" fill="var(--fw-text)"/></svg>' });
  const needle = dial.querySelector('.ed-needle');
  const maxHand = dial.querySelector('.ed-max-hand');
  const el = h('div', { class: 'ed-meter', 'data-display': 'meter' }, dial,
    h('div', { class: 'ed-meter-foot' }, h('div', {}, 'Collector current (arb. units)'), resetButton));

  let needleAt = 0;
  let maxAt = 0;
  const turn = (node, i) => node.setAttribute('transform', `rotate(${dialAngle(i).toFixed(2)} 80 86)`);
  const show = () => {
    turn(needle, needleAt);
    turn(maxHand, maxAt);
    dial.setAttribute('aria-valuenow', needleAt.toFixed(1));
  };
  show();
  return {
    el,
    step(current, dt) {
      needleAt += (current - needleAt) * (1 - Math.exp(-dt / LAG));
      maxAt = Math.max(maxAt, needleAt);
      show();
    },
    resetMax() { maxAt = needleAt; show(); },
    place(where) { el.dataset.place = where; },
  };
}
