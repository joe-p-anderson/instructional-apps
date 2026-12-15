// Electron Diffraction Tool, TEM Mode: its three drawings (DOM-free markup and canvas painting;
// the Mode owns the elements and calls these on every redraw).
//
//   rayDiagram(W, H, scene) -> { markup }   SVG markup: film, objective lens, back focal plane with the
//                                aperture, image plane. The central, (10) and (11) beams from two
//                                film points A and B, each colour its own; the aperture plate stops
//                                the beams it blocks (a blob marks each, [data-stopped]); an mrad
//                                scale at the aperture; the (10) beam's angle marked where it
//                                leaves the film. An exact thin-lens construction, angles greatly
//                                exaggerated. One slice through the back focal plane: through the
//                                centre for a centred aperture, else through the beam nearest it.
//   diffractionPattern(W, H, scene) -> { markup, mradPx }   SVG markup: both Flakes' spots on a dark ground, numbered on
//                                their (10) spots, dimmed outside the aperture, which is a yellow
//                                circle (at low magnification, every Flake's spots, smaller and
//                                unnumbered); mradPx is px per mrad, for the aperture's handle.
//   paintImage(ctx, W, H, scene, buffer)   the image, 2.5 nm wide: each pixel's intensity from the
//                                Flake that covers it, on one fixed grey scale while the central
//                                beam passes (brightened when it does not), drawn from a buffer of
//                                at most BUFFER px across; then, with Show atoms, amber rings on
//                                the true atom positions. At low magnification the field is
//                                TEM.lowWidth wide, each Flake of the mosaic flat at its mean
//                                intensity. Returns the buffer for reuse.
//
//   temColours(el) -> colours    the theme's colours at el (themeVars), as literal values so
//                                svgSnapshot keeps them; with no el in a page, the v1 palette.
//                                { ink, paper, rule, dim, lens, beams: { 0, 10, 11 } }
//   SCREEN                       the diffraction pattern's dark screen: its ground, the aperture,
//                                the spot colours. A phosphor screen, the same in every theme.
//
// scene: { aperture: { r, theta, radius }, low, flakes: TEM.flakes (or the mosaic when low),
//          beams: [temBeams per Flake], images: [flakeImage per Flake], showAtoms, colours }.

import { fixed } from '../../framework/v1/format.js';
import { themeVars } from '../../framework/v1/ui-kit.js';
import { TEM, flakeAtoms, imageFlake, isCentred, mosaicFlake } from './engine.js';

export function temColours(el) {
  const c = themeVars(el, { ink: '--fw-text', paper: '--fw-surface', rule: '--fw-border-dk', dim: '--fw-text-dim',
    lens: '--fw-blue-dk', central: '--fw-green', b10: '--fw-blue', b11: '--fw-orange' });
  return { ink: c.ink, paper: c.paper, rule: c.rule, dim: c.dim, lens: c.lens, beams: { 0: c.central, 10: c.b10, 11: c.b11 } };
}

export const SCREEN = Object.freeze({
  ground: '#14171a', shade: '#000', aperture: '#ffd84d', label: '#ddd', core: '#fff',
  spot: Object.freeze({ 0: '#9be89b', 10: '#86b8ff', 11: '#ffab5e', 20: '#b9b3a6' }),
});
const ATOM_RING = '#ffb000'; // Show atoms' rings, amber on the grey image
const NB = ' ';
const BUFFER = 420;
const rad = (d) => (d * Math.PI) / 180;
const line = (x1, y1, x2, y2, c, w = 1.5, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
const text = (x, y, t, extra = '') => `<text x="${x}" y="${y}" ${extra}>${t}</text>`;

/** The angle (mrad) at which each order leaves the film, from the engine's beams. */
export const orderAngle = (beams, order) => { const b = beams.find((x) => x.order === order); return Math.hypot(b.x, b.y); };

const centreOf = ({ r, theta }) => [r * Math.cos(rad(theta)), r * Math.sin(rad(theta))];

/** The aperture's opening on the slice drawn: [from, to] in mrad along the slice. */
function slice(aperture, beams) {
  if (isCentred(aperture)) return [-aperture.radius, aperture.radius];
  const [cx, cy] = centreOf(aperture);
  let best = null;
  for (const b of beams.flat()) if (b.order !== '0' && (!best || Math.hypot(b.x - cx, b.y - cy) < Math.hypot(best.x - cx, best.y - cy))) best = b;
  const g = Math.hypot(best.x, best.y); const ux = best.x / g; const uy = best.y / g;
  const along = (cx * ux + cy * uy) * (ux < 0 ? -1 : 1); const off = Math.abs(cx * uy - cy * ux);
  const half = off < aperture.radius ? Math.sqrt(aperture.radius ** 2 - off ** 2) : 0;
  return [along - half, along + half];
}

export function rayDiagram(W, H, { aperture, beams, colours }) {
  const { ink: INK, paper: PAPER, rule: RULE, dim: DIM, beams: BEAM } = colours;
  const lab = W < 420 ? 98 : 132; const cx = lab + (W - lab) / 2; const hw = Math.min((W - lab) / 2 - 10, 230);
  const m10 = orderAngle(beams[0], '10'); const m11 = orderAngle(beams[0], '11');
  // Thin lens: the film 1.6 f before it, so the image 1.6 f / 0.6 after, magnified 1 / 0.6.
  const yF = 44; const yI = H - 30; const f = (yI - yF) / (1.6 + 1.6 / 0.6); const yL = yF + 1.6 * f; const yB = yL + f; const M = 1 / 0.6;
  const k = (0.49 * hw) / m11; const hob = 0.13 * hw; // px per mrad in the back focal plane; half the film drawn
  const [from, to] = slice(aperture, beams);
  const lo = Math.max(-hw, from * k); const hi = Math.min(hw, to * k);
  let s = `<defs><marker id="ed-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${DIM}"/></marker></defs>`;
  for (let i = -2; i <= 2; i++) s += line(cx + i * hob, 8, cx + i * hob, yF - 7, DIM, 1.5, 'marker-end="url(#ed-arrow)"');
  for (const y of [yB, yI]) s += line(cx - hw, y, cx + hw, y, RULE, 1, 'stroke-dasharray="3 4"');
  s += `<rect x="${cx - 2.6 * hob}" y="${yF - 4}" width="${5.2 * hob}" height="8" fill="${RULE}"/>`;
  s += `<ellipse cx="${cx}" cy="${yL}" rx="${hw}" ry="10" fill="${BEAM[10]}" fill-opacity=".2" stroke="${colours.lens}" stroke-width="1.5"/>`;
  // Every order from film points A (solid) and B (dashed). One order meets at one point of the
  // back focal plane; every beam admitted from one film point meets at one point of the image.
  let any = false;
  const stopped = [];
  for (const [order, angle] of [['11', m11], ['10', m10], ['0', 0]]) {
    for (const side of angle ? [-1, 1] : [1]) {
      const X = side * angle * k; const pass = X > lo && X < hi;
      any ||= pass;
      for (const x0 of [-hob, hob]) {
        const xl = x0 + X * 1.6; const dash = x0 > 0 ? 'stroke-dasharray="7 3"' : '';
        s += line(cx + x0, yF + 4, cx + xl, yL, BEAM[order], 1.7, dash) + line(cx + xl, yL, cx + X, yB, BEAM[order], 1.7, dash);
        if (pass) s += line(cx + X, yB, cx - M * x0, yI, BEAM[order], 1.7, `${dash} data-passed="${order}"`);
      }
      if (!pass) stopped.push([X, BEAM[order]]);
    }
  }
  // The aperture plate, and a blob where it stops a beam.
  for (const [a, b] of hi > lo ? [[-hw, lo], [hi, hw]] : [[-hw, hw]]) if (b > a) s += `<rect x="${cx + a}" y="${yB - 4}" width="${b - a}" height="9" fill="${INK}"/>`;
  for (const [X, c] of stopped) s += `<path data-stopped="" d="M${cx + X - 7} ${yB - 4}a7 7 0 0 1 14 0z" fill="${c}" stroke="${PAPER}"/>`;
  // The back focal plane's scale in mrad: a place in that plane is an angle at the film.
  const halo = `style="paint-order:stroke;stroke:${PAPER};stroke-width:4px"`;
  for (const m of [-20, -10, 0, 10, 20]) {
    s += line(cx + m * k, yB + 5, cx + m * k, yB + 11, INK, 1.2);
    if (m % 20 === 0 || 10 * k >= 34) s += text(cx + m * k, yB + 25, `${m < 0 ? '−' : ''}${Math.abs(m)}`, `text-anchor="middle" ${halo}`);
  }
  s += text(cx + 20 * k + 14, yB + 25, 'mrad', halo);
  // The same angle where a (10) beam leaves film point A.
  const th = Math.atan2(m10 * k * 1.6, yL - yF); const ra = 0.62 * (yL - yF); const ax = cx - hob;
  const ex = ax - ra * Math.sin(th); const ey = yF + ra * Math.cos(th);
  s += `<path d="M${ax} ${yF + ra}A${ra} ${ra} 0 0 1 ${ex} ${ey}" fill="none" stroke="${INK}" stroke-width="1.5"/>` + line(lab - 14, ey, ex, ey, INK, 1, 'stroke-dasharray="2 3"');
  s += text(8, ey - 4, '(10) angle', `fill="${BEAM[10]}"`) + text(8, ey + 13, `${fixed(m10, 1)}${NB}mrad`, `fill="${BEAM[10]}"`);
  // Film points A and B, and their images, turned over.
  const dot = (x, y, full) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${full ? INK : PAPER}" stroke="${INK}" stroke-width="1.5"/>`;
  const tag = (x, y, t) => text(x, y, t, 'text-anchor="middle" font-weight="bold"');
  s += dot(cx - hob, yF, true) + dot(cx + hob, yF, false) + tag(cx - 2.6 * hob - 11, yF + 5, 'A') + tag(cx + 2.6 * hob + 11, yF + 5, 'B');
  if (any) s += dot(cx + M * hob, yI, true) + dot(cx - M * hob, yI, false) + tag(cx + M * hob, yI + 20, 'A′') + tag(cx - M * hob, yI + 20, 'B′');
  const L = (y, ...t) => t.map((x, i) => text(8, y + 4 + (i - (t.length - 1) / 2) * 16, x)).join('');
  const short = H < 300;
  s += L(14, 'beam') + L(yF, 'film') + L(yL, ...(short ? ['lens'] : ['objective', 'lens']))
    + L(yB, ...(short ? ['focal plane,', 'aperture'] : ['back focal', 'plane, with', 'aperture'])) + L(yI, 'image', 'plane');
  return { markup: s };
}

export function diffractionPattern(W, H, { aperture, beams, low }) {
  const m20 = orderAngle(beams[0], '20');
  const k = Math.min(W, H) / 2 / (m20 * 1.13); const X = (x) => W / 2 + x * k; const Y = (y) => H / 2 - y * k;
  const [ax, ay] = centreOf(aperture); const r = aperture.radius * k;
  const SPOT = SCREEN.spot;
  let s = `<defs>${Object.entries(SPOT).map(([o, c]) => `<radialGradient id="ed-spot-${o}"><stop offset="0" stop-color="${SCREEN.core}"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;
  s += `<rect width="${W}" height="${H}" fill="${SCREEN.ground}"/>`;
  const R = Math.max(4.5, k * 1.25);
  const size = low ? 0.5 : 1;
  beams.forEach((flake, i) => {
    for (const b of flake) {
      if (b.order === '0') continue;
      s += `<circle cx="${X(b.x)}" cy="${Y(b.y)}" r="${R * size * { 10: 1, 11: 0.95, 20: 0.6 }[b.order]}" fill="url(#ed-spot-${b.order})"/>`;
      if (b.order === '10' && !low) s += text(X(b.x * 1.22), Y(b.y * 1.22) + 4, i + 1, `text-anchor="middle" fill="${SCREEN.label}"`);
    }
  });
  s += `<circle cx="${X(0)}" cy="${Y(0)}" r="${R * 1.4}" fill="url(#ed-spot-0)"/>`;
  s += `<path fill-rule="evenodd" fill="${SCREEN.shade}" fill-opacity=".5" d="M0 0H${W}V${H}H0zM${X(ax) - r} ${Y(ay)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z"/>`;
  s += `<circle cx="${X(ax)}" cy="${Y(ay)}" r="${r}" fill="none" stroke="${SCREEN.aperture}" stroke-width="2"/>`;
  const halo = `style="paint-order:stroke;stroke:${SCREEN.ground};stroke-width:4px"`;
  const tag = (o, a, g) => text(X(g * Math.cos(rad(a))), Y(g * Math.sin(rad(a))) + 4, `(${o})`, `text-anchor="middle" fill="${SPOT[o]}" ${halo}`);
  s += tag('10', 50, orderAngle(beams[0], '10') * 0.68) + tag('11', 80, orderAngle(beams[0], '11')) + tag('20', 50, m20 * 1.02);
  return { markup: s, mradPx: k };
}

export function paintImage(ctx, W, H, { flakes, images, showAtoms, low }, buffer) {
  const s = TEM.imageWidth / W; // nm per CSS px
  if (!buffer) {
    const bw = Math.max(1, Math.min(BUFFER, Math.round(W))); const bh = Math.max(1, Math.round((bw * H) / W));
    const cv = document.createElement('canvas');
    cv.width = bw; cv.height = bh;
    const bctx = cv.getContext('2d'); const im = bctx.createImageData(bw, bh); const d = im.data;
    const bright = images.some((m) => m.beams.some((b) => b.order === '0'));
    // One fixed grey scale while the central beam passes; without it (dark field) the screen is
    // brightened to the brightest Flake.
    const peak = bright ? 2.6 : 1.25 * Math.max(1e-9, ...images.map((m) => (low ? m.mean : m.beams.reduce((t, b) => t + Math.abs(b.amplitude), 0) ** 2)));
    const bs = (low ? TEM.lowWidth : TEM.imageWidth) / bw;
    const at = low ? (x, y) => images[mosaicFlake(flakes, x, y)].mean : (x, y) => images[imageFlake(x, y)].intensity(x, y);
    for (let j = 0, n = 0; j < bh; j++) {
      const y = (bh / 2 - j - 0.5) * bs;
      for (let i = 0; i < bw; i++, n += 4) {
        const x = (i + 0.5 - bw / 2) * bs;
        const g = 255 * Math.min(1, at(x, y) / peak) ** 0.7;
        d[n] = g; d[n + 1] = g; d[n + 2] = g * 0.97; d[n + 3] = 255;
      }
    }
    bctx.putImageData(im, 0, 0);
    buffer = cv;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buffer, 0, 0, W, H);
  if (showAtoms) {
    ctx.strokeStyle = ATOM_RING; ctx.lineWidth = 1.5;
    const box = { x0: -W / 2 * s - 0.1, x1: W / 2 * s + 0.1, y0: -H / 2 * s - 0.1, y1: H / 2 * s + 0.1 };
    flakes.forEach((flake, i) => {
      for (const [x, y] of flakeAtoms(flake, box)) {
        if (imageFlake(x, y) !== i) continue;
        ctx.beginPath(); ctx.arc(W / 2 + x / s, H / 2 - y / s, 0.04 / s, 0, 2 * Math.PI); ctx.stroke();
      }
    });
  }
  return buffer;
}
