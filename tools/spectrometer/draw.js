// Spectrometer Tool: what every Display is drawn with (DOM). The canvas plumbing (prepCanvas,
// redrawOnResize, canvasSnapshot) is framework v1's canvas.js.
//
//   readColors(root) -> the theme's colours and font, with STYLE's fixed ones: the instrument's
//       materials and the light, the same in every theme; size is the plot text's, px, never under the
//       13 px Display text floor
//   keepDrawn(root, canvases, draw) -> stop()   calls draw() when a canvas changes size, as it does
//       when the text around it changes, and once the page's fonts have loaded
//   penFor(canvas, colors) -> { ctx, W, H, ...shapes }   clears the canvas; positions in CSS px
//       text(s, x, y, { size, color, align, bold })   with a paper halo, kept inside the canvas
//       line(points, { color, width, dash })
//       arrow([x, y], angle, color)      an arrowhead, its tip at [x, y]
//       lens(x, y, halfHeight, halfWidth)
//       tube(x0, x1, y, r, wall, color)  a tube cut along its length: two walls and a faint inside
//       collar(x, w, y, r, t, color)     a ring round the tube, cut: a block above and one below
//       letter(ch, x, y, on)             one of the manual's letters in a circle; on = highlighted
//       within({ x, y, w, h }, draw)     calls draw(pen) with a pen for that box alone: its own W and H,
//                                        positions from its corner, and nothing drawn outside it
//   letters() -> the letters drawn so far, which the legend names

import { prepCanvas, redrawOnResize } from '../../framework/v1/canvas.js';
import { themeVars } from '../../framework/v1/ui-kit.js';

const STYLE = {
  hot: '#C2410C', // the part this step moves (also in spectrometer.css)
  metal: '#4A453D', brass: '#B9A16A', darkBrass: '#8C7A4E', inside: 'rgba(185,161,106,.10)',
  glass: 'rgba(120,170,200,.35)', card: '#E9DDBB',
  lampField: '#F5E7BD', rim: '#2A241B', hair: [12, 10, 8],
  lamp: '#FFD84D', lampRay: '#D9A400', hairRay: '#C06A10', // the lamp's light; light from the Cross hairs
  returnRay: '#1B62AE', // the same light, back from the prism face
  slitRay: '#A87400', slit: [255, 226, 92], slitField: '#8E8474', // light from the slit; the slit and the field round it, in the eyepiece
  eyeLens: '#A9CBE0', ring: 'rgba(74,69,61,.10)', ridge: 'rgba(74,69,61,.35)',
  hotRing: 'rgba(194,65,12,.13)', hotRidge: 'rgba(194,65,12,.55)',
};

const TEXT_FLOOR = 13; // px

export function readColors(root) {
  const { size, ...colors } = themeVars(root, { size: '--fw-plot-font-size',
    ink: '--fw-text', dim: '--fw-text-dim', blue: '--fw-blue', red: '--fw-red',
    edge: '--fw-border-dk', paper: '--fw-paper', surface: '--fw-surface', font: '--fw-font' });
  return { ...STYLE, ...colors, size: Math.max(TEXT_FLOOR, parseFloat(size) || 0) };
}

export function keepDrawn(root, canvases, draw) {
  const stops = canvases.map((canvas) => redrawOnResize(canvas, draw));
  document.fonts?.ready.then(() => { if (root.isConnected) draw(); });
  return () => { for (const stop of stops) stop(); };
}

export function penFor(canvas, colors) {
  const { ctx, W, H } = prepCanvas(canvas, colors.paper);
  const seen = new Set();

  function text(s, x, y, { size = colors.size, color = colors.dim, align = 'left', bold = false, room = W } = {}) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${colors.font}`;
    const w = ctx.measureText(s).width;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const at = Math.max(4, Math.min(room - w - 4, left));
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = colors.paper; ctx.lineWidth = 4; ctx.strokeText(s, at, y);
    ctx.fillStyle = color; ctx.fillText(s, at, y);
  }
  function line(points, { color = colors.ink, width = 1.5, dash = [] } = {}) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }
  function arrow([x, y], angle, color) {
    ctx.beginPath(); ctx.moveTo(x, y);
    for (const side of [2.7, -2.7]) ctx.lineTo(x + 11 * Math.cos(angle + side), y + 11 * Math.sin(angle + side));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function lens(x, y, halfHeight, halfWidth) {
    ctx.beginPath(); ctx.ellipse(x, y, halfWidth, halfHeight, 0, 0, 7);
    ctx.fillStyle = colors.glass; ctx.fill(); ctx.strokeStyle = colors.blue; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function collar(x, w, y, r, t, color) {
    ctx.fillStyle = color; ctx.fillRect(x, y - r - t, w, t); ctx.fillRect(x, y + r, w, t);
  }
  function tube(x0, x1, y, r, wall, color) {
    ctx.fillStyle = colors.inside; ctx.fillRect(x0, y - r, x1 - x0, 2 * r);
    collar(x0, x1 - x0, y, r, wall, color);
  }
  function letter(ch, x, y, on = false) {
    seen.add(ch);
    ctx.beginPath(); ctx.arc(x, y, 10, 0, 7);
    ctx.fillStyle = on ? colors.hot : colors.paper; ctx.fill();
    ctx.strokeStyle = on ? colors.hot : colors.ink; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = `bold ${colors.size}px ${colors.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? '#fff' : colors.ink; ctx.fillText(ch, x, y + 0.5);
  }
  const pen = { ctx, W, H, text, line, arrow, lens, collar, tube, letter, letters: () => [...seen] };
  pen.within = ({ x, y, w, h }, draw) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x, y);
    draw({ ...pen, W: w, H: h, text: (s, tx, ty, style) => text(s, tx, ty, { ...style, room: w }) });
    ctx.restore();
  };
  return pen;
}
