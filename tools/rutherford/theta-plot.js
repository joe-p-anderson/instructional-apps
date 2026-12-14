// Rutherford Scattering Tool: the Trajectories Mode's θ(b) plot, an inset bottom-right over the
// view (DOM, canvas). θ against b from 0 to the visible half-height, with the touching range of b
// shaded and the current shot as a dot (hollow when it touches). A collapse button shrinks it to a
// small "θ(b)" tab and back; it starts open and keeps the student's choice across zooms and shots.
//
//   createThetaPlot() -> { el, canvas, draw(scene, colors), isOpen() }
//     scene: { curve: [{ b, theta }] (b in fm, θ in rad, in the current frame), bMax (fm),
//              bTouch (fm, 0 if none), frame ('lab' | 'cm': the θ axis says which),
//              thetaMax (rad: the largest lab angle, drawn as a dashed line, or null),
//              note (text over the plot, or null), shot: { b, theta, touching } | null }
//     colors: draw.js/plot-theme colours ({ background, grid, axis, text, traces, font }).

import { h } from '../../framework/v1/ui-kit.js';
import { fontOf, label, prepCanvas } from '../../framework/v1/canvas.js';

const UNITS = [[1e5, 'Å'], [1000, 'pm'], [1, 'fm']];
const unitFor = (fm) => UNITS.find(([f]) => fm >= f) ?? UNITS[2];

function niceStep(span, n) {
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
}

export function createThetaPlot() {
  const canvas = h('canvas', { class: 'rf-inset-canvas', role: 'img', 'aria-label': 'Scattering angle θ against impact parameter b' });
  const toggle = h('button', { type: 'button', class: 'rf-inset-toggle', 'aria-expanded': 'true', 'aria-label': 'Collapse the θ(b) plot', title: 'Collapse the θ(b) plot' }, '–');
  const el = h('div', { class: 'rf-inset', 'data-display': 'plot' }, canvas, toggle);
  let open = true;
  let last = null;

  toggle.addEventListener('click', () => {
    open = !open;
    el.toggleAttribute('data-collapsed', !open);
    toggle.textContent = open ? '–' : 'θ(b)';
    toggle.setAttribute('aria-expanded', String(open));
    const name = open ? 'Collapse the θ(b) plot' : 'Open the θ(b) plot';
    toggle.setAttribute('aria-label', name);
    toggle.title = name;
    if (open && last) draw(...last);
  });

  function draw(scene, colors) {
    last = [scene, colors];
    if (!open || el.hidden) return;
    const { ctx, W, H } = prepCanvas(canvas, colors.background, { fallback: [480, 300] });
    const font = fontOf(colors);
    const m = { l: 46, r: 30, t: 12, b: 38 };
    const x0 = m.l; const x1 = W - m.r; const y0 = m.t; const y1 = H - m.b;
    if (x1 - x0 < 20 || y1 - y0 < 20) return;
    const { bMax } = scene;
    const X = (b) => x0 + (b / bMax) * (x1 - x0);
    const Y = (th) => y1 - (th / Math.PI) * (y1 - y0);

    if (scene.bTouch > 0) {
      ctx.fillStyle = colors.traces[1];
      ctx.globalAlpha = 0.12;
      ctx.fillRect(x0, y0, X(Math.min(scene.bTouch, bMax)) - x0, y1 - y0);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    const dTheta = y1 - y0 >= 150 ? 30 : 60;
    for (let d = 0; d <= 180; d += dTheta) {
      const y = Y((d * Math.PI) / 180);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      label(ctx, `${d}°`, x0 - 5, y, { color: colors.text, font, align: 'right', W });
    }
    const [uf, u] = unitFor(bMax);
    const step = niceStep(bMax, x1 - x0 > 220 ? 4 : 2);
    for (let b = 0; b <= bMax * (1 + 1e-9); b += step) {
      const x = X(b);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      label(ctx, String(Number((b / uf).toPrecision(3))), x, y1 + 11, { color: colors.text, font, W });
    }
    label(ctx, `b (${u})`, (x0 + x1) / 2, H - 9, { color: colors.text, font, W });

    ctx.strokeStyle = colors.traces[0];
    ctx.lineWidth = 2;
    ctx.beginPath();
    scene.curve.forEach((p, i) => (i ? ctx.lineTo(X(p.b), Y(p.theta)) : ctx.moveTo(X(p.b), Y(p.theta))));
    ctx.stroke();

    if (scene.thetaMax !== null && scene.thetaMax !== undefined) {
      ctx.strokeStyle = colors.traces[2];
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(x0, Y(scene.thetaMax)); ctx.lineTo(x1, Y(scene.thetaMax)); ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, 'θ max (lab)', x1 - 4, Y(scene.thetaMax) - 10, { color: colors.text, font, align: 'right', W });
    }
    if (scene.note) label(ctx, scene.note, (x0 + x1) / 2, y0 + (y1 - y0) / 2, { color: colors.text, font, W });

    const { shot } = scene;
    if (shot && shot.b <= bMax) {
      ctx.beginPath();
      ctx.arc(X(shot.b), Y(shot.theta), 5, 0, 2 * Math.PI);
      ctx.fillStyle = shot.touching ? colors.background : colors.traces[1];
      ctx.fill();
      ctx.strokeStyle = colors.traces[1];
      ctx.stroke();
    }
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    label(ctx, scene.frame === 'cm' ? 'θ (CM)' : 'θ (lab)', x0 + 8, y0 + 10, { color: colors.text, font, align: 'left', W });
  }

  return { el, canvas, draw, isOpen: () => open };
}
