// Muon Time Dilation Tool: the masked scope face of a 1963 Tektronix 581, after the paper's Fig. 4
// and Fig. 5 (canvas drawing, no other DOM). The Exposure animation and the Exposure photos both
// draw with it, so a photo is exactly what the face built up.
//
// The face is 10 × 8 divisions at 1 µs a division, drawn at k px a division from the canvas
// origin (the caller sets any zoom or pan as a canvas transform first):
//   xOf(t, k), FACE                   the x of decay time t (µs): t = 0 sits 1 division in; the
//                                     baseline is near the top, at FACE.base divisions down, and
//                                     the mask's edge at FACE.edge
//   faceScale(W, H) -> { k, x0, y0 }  the largest face that fits a W × H box, centred
//   prepFace(cv) -> { ctx, W, H, k, x0, y0 }   prepCanvas on the face's dark ground, and the
//                                     face's scale in it (the caller translates to x0, y0 after
//                                     any zoom of its own)
//   drawFace(ctx, k, events, { look, upTo, seed, font })
//       look 'phosphor' (the live face during an Exposure: graticule lines, green trace, the
//       newest pulse flashing) or 'photo' (Fig. 5: a black-and-white print with grain, seeded by
//       `seed`). Draws each event with wall ≤ upTo (all by default) as the visible tip of its
//       right-triangle pulse below the mask edge, then the mask and its dotted t = 0 line.
//       `font` is a CSS font family for the mask's labels (≥ 13 px). Returns the events drawn.
//
//   drawLiveFace(ctx, k, traces, { now, persist, mask, font })
//       the live view: each trace ({ wall, kind, t?, depth? }, from ./live.js) as a whole sweep,
//       the baseline with the start pulse at t = 0 and any second pulse at t, fading on the
//       phosphor as exp(−age / persist) (seconds, `now` on the traces' clock). With `mask` the
//       Exposure's mask goes over it (Fig. 4c), so only the tips of second pulses show.
//
//   GRATICULE, drawGraticule(ctx, k, y, { s, font })
//       the reading graticule over a photo (1 µs lines, and a centre ruler with 0.2 µs minor
//       ticks at y divisions down, between GRATICULE.min and .max; GRATICULE.y is where a new
//       Exposure's starts). Draw it after drawFace in the same transform; s is the zoom.
//
// Pulses: right triangles hanging down from the baseline, with the sharp (vertical) edge at
// x = decay time and 0.2 µs wide at the baseline; each event's depth is in divisions. The mask
// hides the baseline and the whole start pulse (the first 0.5 µs), so only the tips show. No
// slit: the paper's slit S only positioned the trace (the mockup's verdict).

import { prepCanvas } from '../../framework/v1/canvas.js';
import { MASK_US, SWEEP_US } from './exposure.js';

export const FACE = Object.freeze({ cols: 10, rows: 8, t0: 1, base: 0.6, edge: 0.85, pulseUs: 0.2 });
export const xOf = (t, k) => (FACE.t0 + t) * k;

export function faceScale(W, H) {
  const k = Math.min(W / FACE.cols, H / FACE.rows);
  return { k, x0: (W - FACE.cols * k) / 2, y0: (H - FACE.rows * k) / 2 };
}

const FACE_BG = '#111'; // round the face: the scope's bezel, or the print's border

export function prepFace(cv) {
  const { ctx, W, H } = prepCanvas(cv, FACE_BG);
  return { ctx, W, H, ...faceScale(W, H) };
}

// The face and the print are objects, the same in every theme.
const LOOKS = {
  phosphor: { bg: '#07100a', grid: 'rgba(120, 200, 150, 0.2)', ink: '#8dffb4', glow: '#3dff7a', mask: '#3b3f40', label: 'rgba(230, 230, 230, 0.8)' },
  photo: { bg: '#0c0c0c', grid: null, ink: '#f2f2ee', glow: '#ffffff', mask: '#34342f', label: 'rgba(225, 225, 225, 0.8)' },
};
const FLASH_S = 1.5; // simulated seconds the newest pulse flashes on the phosphor

function graticule(ctx, k, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, k / 60);
  ctx.beginPath();
  for (let i = 1; i < FACE.cols; i += 1) { ctx.moveTo(i * k, 0); ctx.lineTo(i * k, FACE.rows * k); }
  for (let j = 1; j < FACE.rows; j += 1) { ctx.moveTo(0, j * k); ctx.lineTo(FACE.cols * k, j * k); }
  ctx.stroke();
}

/** A seeded speckle of film grain over the print. */
function grain(ctx, k, seed) {
  let x = (Math.abs(Math.round(seed)) % 2147483646) + 1;
  const next = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  ctx.save();
  ctx.fillStyle = '#ffffff';
  const n = 900;
  const s = Math.max(1, k / 50);
  for (let i = 0; i < n; i += 1) {
    ctx.globalAlpha = 0.04 + next() * 0.08;
    ctx.fillRect(next() * FACE.cols * k, next() * FACE.rows * k, s, s);
  }
  ctx.restore();
}

/** The visible tip of one pulse: down the sharp edge at t, back up the slope to the mask edge. */
function tip(ctx, k, e) {
  const bottom = FACE.base + e.depth;
  const frac = (bottom - FACE.edge) / e.depth; // the share of the slope below the mask edge
  ctx.beginPath();
  ctx.moveTo(xOf(e.t, k), FACE.edge * k);
  ctx.lineTo(xOf(e.t, k), bottom * k);
  ctx.lineTo(xOf(e.t + FACE.pulseUs * frac, k), FACE.edge * k);
  ctx.stroke();
}

function mask(ctx, k, look, font) {
  const W = FACE.cols * k; const H = FACE.rows * k; const edgeX = xOf(MASK_US, k);
  ctx.save();
  ctx.fillStyle = look.mask;
  ctx.beginPath();
  ctx.rect(0, 0, W, FACE.edge * k);
  ctx.rect(0, FACE.edge * k, edgeX, H - FACE.edge * k);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(edgeX, H); ctx.lineTo(edgeX, FACE.edge * k); ctx.lineTo(W, FACE.edge * k); ctx.stroke();
  // The hidden t = 0, dotted on the mask (Fig. 4c).
  ctx.setLineDash([k * 0.08, k * 0.08]);
  ctx.strokeStyle = look.label;
  ctx.lineWidth = Math.max(1.2, k / 40);
  ctx.beginPath(); ctx.moveTo(xOf(0, k), 0.12 * k); ctx.lineTo(xOf(0, k), (FACE.rows - 0.1) * k); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = look.label;
  ctx.font = `${Math.max(13, Math.round(k * 0.22))}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillText('mask', W - 0.15 * k, (FACE.edge / 2) * k);
  ctx.textAlign = 'left';
  ctx.fillText('t = 0', xOf(0, k) + 0.08 * k, (FACE.edge / 2) * k);
  ctx.restore();
}

export function drawFace(ctx, k, events, { look = 'photo', upTo = Infinity, seed = 1, font = 'system-ui, sans-serif' } = {}) {
  const L = LOOKS[look];
  ctx.save();
  ctx.fillStyle = L.bg;
  ctx.fillRect(0, 0, FACE.cols * k, FACE.rows * k);
  if (L.grid) graticule(ctx, k, L.grid); else grain(ctx, k, seed);

  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = L.ink;
  ctx.shadowColor = L.glow;
  ctx.shadowBlur = Math.max(1.5, k / 30);
  ctx.lineWidth = Math.max(1, k / 110);
  ctx.lineJoin = 'miter';
  let shown = 0; let newest = null;
  for (const e of events) {
    if (e.wall > upTo) break;
    shown += 1; newest = e;
    if (e.t <= SWEEP_US) tip(ctx, k, e);
  }
  if (look === 'phosphor' && newest && upTo - newest.wall < FLASH_S) {
    ctx.globalAlpha = 1 - (upTo - newest.wall) / FLASH_S;
    ctx.lineWidth = Math.max(2, k / 30);
    ctx.shadowBlur = 16;
    tip(ctx, k, newest);
  }
  ctx.restore();
  mask(ctx, k, L, font);
  return shown;
}

// ── The live view ──
const START_DEPTH = 1.6; // divisions: a through-going muon's pulse

/** One whole sweep: the baseline from just before t = 0 to the sweep's end, with its pulses. */
function sweep(ctx, k, tr) {
  const y = FACE.base * k;
  const pulses = [{ t: 0, depth: START_DEPTH }];
  if (tr.kind !== 'through') pulses.push({ t: tr.t, depth: tr.depth });
  ctx.beginPath();
  ctx.moveTo(xOf(-0.1, k), y);
  for (const p of pulses) {
    ctx.lineTo(xOf(p.t, k), y);
    ctx.lineTo(xOf(p.t, k), y + p.depth * k);
    ctx.lineTo(xOf(p.t + FACE.pulseUs, k), y);
  }
  ctx.lineTo(xOf(SWEEP_US, k), y);
  ctx.stroke();
}

export function drawLiveFace(ctx, k, traces, { now, persist, mask: masked = false, font = 'system-ui, sans-serif' }) {
  const L = LOOKS.phosphor;
  ctx.save();
  ctx.fillStyle = L.bg;
  ctx.fillRect(0, 0, FACE.cols * k, FACE.rows * k);
  graticule(ctx, k, L.grid);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'miter';
  // The glow is a wide faint stroke under the line: shadowBlur, redrawn 30 times a second, costs
  // several times the rest of the frame.
  for (const tr of traces) {
    const a = Math.exp(-Math.max(0, now - tr.wall) / persist);
    if (a < 0.01) continue;
    ctx.strokeStyle = L.glow;
    ctx.globalAlpha = 0.22 * a;
    ctx.lineWidth = Math.max(3, k / 18);
    sweep(ctx, k, tr);
    ctx.strokeStyle = L.ink;
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(1, k / 60);
    sweep(ctx, k, tr);
  }
  ctx.restore();
  if (masked) mask(ctx, k, L, font);
}

// ── The reading graticule ──
// A transparent ruler laid over a photo, as in the film: faint 1 µs lines down the face, and a
// centre ruler at y divisions down with 0.2 µs minor and 1 µs major ticks, labelled in µs. The
// ruler moves up and down only (GRATICULE.min–max divisions), so t = 0 stays on the sweep's.
export const GRATICULE = Object.freeze({ y: 4.4, min: 1, max: 7.8 });
const RULER = 'rgba(255, 128, 64, 0.95)';

/** Draw the graticule at y divisions; s is the zoom (labels stay ≥ 13 CSS px on screen). */
export function drawGraticule(ctx, k, y, { s = 1, font = 'system-ui, sans-serif' } = {}) {
  const lw = 1.2 / s;
  const Y = y * k;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 128, 64, 0.32)';
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let t = 0; t <= 9; t += 1) { ctx.moveTo(xOf(t, k), 0); ctx.lineTo(xOf(t, k), FACE.rows * k); }
  ctx.stroke();
  ctx.strokeStyle = RULER;
  ctx.lineWidth = lw * 1.4;
  ctx.beginPath();
  ctx.moveTo(xOf(-0.5, k), Y); ctx.lineTo(xOf(SWEEP_US + 0.2, k), Y);
  for (let i = 0; i <= Math.round((SWEEP_US + 0.1) / 0.2); i += 1) {
    const half = (i % 5 === 0 ? 0.2 : 0.09) * k;
    ctx.moveTo(xOf(i * 0.2, k), Y - half); ctx.lineTo(xOf(i * 0.2, k), Y + half);
  }
  ctx.stroke();
  ctx.fillStyle = RULER;
  ctx.font = `${Math.max(13 / s, 0.22 * k)}px ${font}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  for (let t = 0; t <= 8; t += 1) ctx.fillText(String(t), xOf(t, k), Y - 0.27 * k);
  ctx.textAlign = 'left';
  ctx.fillText('µs', xOf(8.7, k), Y - 0.27 * k);
  // Grip tabs at both ends: it drags up and down only.
  ctx.fillStyle = 'rgba(255, 128, 64, 0.55)';
  for (const gx of [0.08, 9.6]) ctx.fillRect(gx * k, Y - 0.18 * k, 0.32 * k, 0.36 * k);
  ctx.restore();
}
