// Gaussian Statistics Tool: the σ triangle, a Revealable layer. A right triangle with legs σ_X
// (along the bottom) and σ_Y (up the right side), drawn to one scale, and hypotenuse
// √(σ_X² + σ_Y²); the sampled σ of X + Y is laid as a bar along the hypotenuse, just outside
// it, once there are samples to measure it. It explains quadrature after the readouts have let
// the student judge σ_X + σ_Y against √(σ_X² + σ_Y²), so it starts off.
//
// sigmaTriangle({ get, value = false, onChange }) -> { el, control, render(), snapshot(),
//   resize(), destroy(), shown() }
//   get() -> { sigmaX, sigmaY, sigmaSampled (null or NaN until there are two samples), unit }
//     from the Mode (its Picture's shapes, not the dice), so any Picture can use it.
//   control is the toggle 'triangle' ("Show σ triangle"), a Control for Task hide and show
//     lists: unticking it or hiding it removes the drawing (el is hidden and emptied). It
//     publishes no State of its own: σ_X, σ_Y and the rest stay in the Mode's State.
//   onChange(on) runs after the student (or set()) ticks or unticks it, and after hide/show.
//   el is the Display's box (.fw-display[data-display="triangle"]), for the Mode's stage; call
//     render() after the σ's change. shown() -> ticked and not hidden.
// The sides carry data-side="x" | "y" | "quad" | "sampled" and data-length (drawn length in
// px), so tests can check the one scale.
//
// triangleLayout({ sigmaX, sigmaY, sigmaSampled }, { w, h, font }) -> null | { k, x0, y0,
//   a, b, c, sampled }   the pure geometry: k px per unit σ, the right angle at (x0 + a, y0),
//   legs a = k·σ_X and b = k·σ_Y px, hypotenuse c px and the sampled bar's length (0 with no
//   samples). The triangle and the bar both fit inside the box less room for the labels.

import { h, toggle } from '../../framework/v1/ui-kit.js';
import { sig } from '../../framework/v1/format.js';
import { drawTheme, s, svgBox, svgSnapshot } from './svg.js';

const positive = (v) => Number.isFinite(v) && v > 0;

export function triangleLayout({ sigmaX, sigmaY, sigmaSampled }, { w, h: ht, font }) {
  if (!positive(sigmaX) || !positive(sigmaY)) return null;
  const quad = Math.hypot(sigmaX, sigmaY);
  const sampled = positive(sigmaSampled) ? sigmaSampled : 0;
  const pad = { left: font * 1.5, right: font * 2.2, top: font * 3.2, bottom: font * 2.4 };
  const W = w - pad.left - pad.right;
  const H = ht - pad.top - pad.bottom;
  if (W < 10 || H < 10) return null;
  const reach = Math.max(quad, sampled) / quad; // the bar may run past the hypotenuse
  const k = Math.min(W / (sigmaX * reach), H / (sigmaY * reach));
  const a = k * sigmaX;
  const b = k * sigmaY;
  const x0 = pad.left + (W - a) / 2;
  const y0 = pad.top + H - (H - b) / 2;
  return { k, x0, y0, a, b, c: k * quad, sampled: k * sampled };
}

export function sigmaTriangle({ get, value = false, onChange = () => {} }) {
  const el = h('div', { class: 'fw-display gs-display gs-triangle', 'data-display': 'triangle' });
  let theme = null;
  const control = toggle({ id: 'triangle', name: 'Show σ triangle', label: 'Show σ triangle', value,
    onChange: () => { render(); onChange(control.get()); },
    onHide: () => { render(); onChange(control.get()); } });
  const shown = () => control.get() && !control.isHidden();

  function draw(svg, { w, h: ht }) {
    if (!shown()) return;
    theme = drawTheme(el);
    const font = theme.font.size;
    const { sigmaX, sigmaY, sigmaSampled, unit = '' } = get();
    const g = triangleLayout({ sigmaX, sigmaY, sigmaSampled }, { w, h: ht, font });
    const value = (v) => `${sig(v, 3)}${unit ? ` ${unit}` : ''}`;
    const text = (x, y, parts, extra = {}) => s('text', { x, y, 'font-family': theme.font.family, 'font-size': font,
      fill: theme.text, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...extra }, ...parts);
    // σ with a subscript, kept at the Display text floor (13 px), lowered rather than shrunk.
    const sub = (t) => s('tspan', { 'baseline-shift': '-25%' }, t);
    const sigma = (t) => ['σ', sub(t)];
    const after = (t) => s('tspan', { 'baseline-shift': '0' }, t);

    svg.append(text(w / 2, font * 0.9, ['σ triangle'], { 'font-weight': 'bold' }));
    if (!g) return;
    const { x0, y0, a, b, c } = g;
    const right = [x0 + a, y0];
    const top = [x0 + a, y0 - b];
    const line = (side, [x1, y1], [x2, y2], len, colour, width) => s('line', { x1, y1, x2, y2, stroke: colour,
      'stroke-width': width, 'stroke-linecap': 'round', 'data-side': side, 'data-length': len.toFixed(2) });

    // Fill, then the right-angle mark, then the sides.
    svg.append(s('polygon', { points: [[x0, y0], right, top].map((p) => p.join(',')).join(' '),
      fill: theme.grid, 'fill-opacity': 0.35, stroke: 'none' }));
    const m = Math.min(font * 0.8, a / 4, b / 4);
    svg.append(s('polyline', { points: `${right[0] - m},${y0} ${right[0] - m},${y0 - m} ${right[0]},${y0 - m}`,
      fill: 'none', stroke: theme.axis, 'stroke-width': 1 }));
    svg.append(line('x', [x0, y0], right, a, theme.traces[0], 3));
    svg.append(line('y', right, top, b, theme.traces[0], 3));
    svg.append(line('quad', [x0, y0], top, c, theme.ink, 2));

    svg.append(text(x0 + a / 2, y0 + font * 1.2, [...sigma('X'), after(` = ${value(sigmaX)}`)]));
    const yx = right[0] + font * 1.1;
    const yy = y0 - b / 2;
    svg.append(text(yx, yy, [...sigma('Y'), after(` = ${value(sigmaY)}`)], { transform: `rotate(-90 ${yx} ${yy})` }));

    // The hypotenuse: its label inside, the sampled bar outside, both along it.
    const ux = a / c;
    const uy = -b / c; // screen y grows down
    const nx = uy; // the outward normal (up and to the left)
    const ny = -ux;
    const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
    const along = (t, off) => [x0 + ux * t - nx * off, y0 + uy * t - ny * off];
    const [qx, qy] = along(c / 2, font * 0.9);
    svg.append(text(qx, qy, ['√(', ...sigma('X'), after('² + '), ...sigma('Y'), after(`²) = ${value(Math.hypot(sigmaX, sigmaY))}`)],
      { transform: `rotate(${angle} ${qx} ${qy})`, 'data-label': 'quad' }));
    if (g.sampled > 0) {
      const off = font * 0.55;
      const start = [x0 + nx * off, y0 + ny * off];
      const end = [start[0] + ux * g.sampled, start[1] + uy * g.sampled];
      svg.append(line('sampled', start, end, g.sampled, theme.traces[1], 4));
      const [sx, sy] = [x0 + ux * (g.sampled / 2) + nx * font * 1.5, y0 + uy * (g.sampled / 2) + ny * font * 1.5];
      svg.append(text(sx, sy, [`sampled σ = ${value(sigmaSampled)}`],
        { transform: `rotate(${angle} ${sx} ${sy})`, fill: theme.traces[1], 'data-label': 'sampled' }));
    }
  }

  const box = svgBox(el, draw);

  function render() {
    el.hidden = !shown();
    if (el.hidden) box.svg.replaceChildren();
    else box.redraw();
  }
  render();

  return {
    el,
    control,
    shown,
    render,
    snapshot: () => svgSnapshot(box.svg, theme?.paper ?? '#fff'),
    resize: () => { if (shown()) box.redraw(); },
    destroy: () => box.disconnect(),
  };
}
