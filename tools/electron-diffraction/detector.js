// Electron Diffraction Tool, Transmission Mode: the detector (canvas drawing). A plain flat
// detector, dark with light spots, at a fixed scale: its half-width is L tan(detectorHalfAngle),
// so (20) at 2 kV still fits. It draws only what the engine returns; no ruler and no values.
//
//   drawDetector(cv, view, colors) -> geo { cx, cy, scale } (px per unit of R/L), or null if not laid out
//     view { spots, picked: { reflection, k }, trails: { own, picked }, rotation, halfAngle }
//       spots    the Flake's spots from the engine (reflection, k, angle, R, strength)
//       trails   runs of rotations the Flake passed through lately, [from°, to°, visibility 0–1]:
//                own for all its spots (mod 60°), picked for the picked spot (mod 360°)
//   spotAt(geo, spots, x, y) -> the spot nearest the point (px in the canvas)
//
// Light adds up in a float buffer, then one saturating curve turns it into brightness, so the
// faint (20) still shows. Each spot is a sub-pixel Gaussian stamp. Light from several Flakes
// (ticket 08) adds into the same buffer.

import { prepCanvas } from '../../framework/v1/canvas.js';

const rad = (d) => (d * Math.PI) / 180;
const MAX_BUFFER = 440; // px: spots are smooth at this size and a drag keeps up
const CURVE = Float32Array.from({ length: 2048 }, (_, i) => 1 - Math.exp((-2.3 * i) / 256)); // light 0 … 8

/** Canvas text with *italic* runs. */
export function text(ctx, s, x, y, { size = 14, color, font, align = 'left', bold = false, box, halo } = {}) {
  const runs = s.split('*').map((t, i) => [t, `${i % 2 ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${font}`]);
  let w = 0;
  for (const [t, f] of runs) { ctx.font = f; w += ctx.measureText(t).width; }
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (box) { ctx.fillStyle = box; ctx.fillRect(at - 5, y - size * 0.8, w + 10, size * 1.6); }
  ctx.fillStyle = color;
  for (const [t, f] of runs) {
    ctx.font = f;
    if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeText(t, at, y); }
    ctx.fillText(t, at, y);
    at += ctx.measureText(t).width;
  }
}

function profileOf(sigma) { // a spot's 1-D profile at 8 sub-pixel offsets
  const r = Math.ceil(2.8 * sigma);
  return { r, at: Array.from({ length: 8 }, (_, q) => Float32Array.from({ length: 2 * r + 2 },
    (__, i) => Math.exp(-((i - r - q / 8) ** 2) / (2 * sigma * sigma)))) };
}

function stamp(buf, n, profile, x, y, light) {
  const ix = Math.floor(x); const iy = Math.floor(y); const { r, at } = profile;
  if (ix - r < 0 || iy - r < 0 || ix + r + 1 >= n || iy + r + 1 >= n) return;
  const px = at[Math.floor((x - ix) * 8)]; const py = at[Math.floor((y - iy) * 8)];
  for (let j = 0; j < 2 * r + 2; j++) {
    const row = (iy - r + j) * n + ix - r; const f = light * py[j];
    for (let i = 0; i < 2 * r + 2; i++) buf[row + i] += f * px[i];
  }
}

/** The exposure, kept between frames: re-exposed only when the spots or the pick change. */
function createExposure() {
  const ex = { n: 0, key: '' };
  return function expose(n, spots, picked, halfAngle, colors) {
    if (ex.n !== n) {
      Object.assign(ex, { n, key: '', sum: new Float32Array(n * n), tint: new Float32Array(n * n), img: new ImageData(n, n),
        cv: Object.assign(document.createElement('canvas'), { width: n, height: n }), profile: profileOf(Math.max(1.5, n * 0.0062)) });
    }
    const key = JSON.stringify([spots.map((s) => [s.angle, s.R]), picked]);
    if (ex.key === key) return ex.cv;
    ex.key = key;
    const { sum, tint, img, profile } = ex;
    sum.fill(0);
    tint.fill(0);
    const c = n / 2; const scale = c / Math.tan(rad(halfAngle));
    for (const s of spots) {
      const t = rad(s.angle); const x = c + s.R * scale * Math.cos(t); const y = c - s.R * scale * Math.sin(t);
      stamp(sum, n, profile, x, y, s.strength);
      if (s.reflection === picked.reflection && s.k === picked.k) stamp(tint, n, profile, x, y, s.strength);
    }
    const d = img.data; const [br, bg, bb] = colors.det; const [lr, lg, lb] = colors.light; const [pr, pg, pb] = colors.picked;
    for (let i = 0, o = 0; i < sum.length; i++, o += 4) {
      const v0 = sum[i]; d[o + 3] = 255;
      if (v0 < 0.003) { d[o] = br; d[o + 1] = bg; d[o + 2] = bb; continue; }
      const v = CURVE[Math.min(2047, (v0 * 256) | 0)]; const m = Math.min(1, tint[i] / v0);
      d[o] = br + v * (lr + m * (pr - lr) - br);
      d[o + 1] = bg + v * (lg + m * (pg - lg) - bg);
      d[o + 2] = bb + v * (lb + m * (pb - lb) - bb);
    }
    ex.cv.getContext('2d').putImageData(img, 0, 0);
    return ex.cv;
  };
}

const exposures = new WeakMap(); // canvas -> its exposure

export function drawDetector(cv, view, colors) {
  const { ctx, W, H, laidOut } = prepCanvas(cv, `rgb(${colors.det})`);
  if (!laidOut) return null;
  const { spots, picked, trails, rotation, halfAngle } = view;
  const size = Math.min(W, H); const cx = W / 2; const cy = H / 2 + 8; // below the pane's title
  const scale = size / 2 / Math.tan(rad(halfAngle));
  if (!exposures.has(cv)) exposures.set(cv, createExposure());
  const n = Math.round(Math.min(MAX_BUFFER, size));
  ctx.drawImage(exposures.get(cv)(n, spots, picked, halfAngle, colors), cx - size / 2, cy - size / 2, size, size);

  // Trails: blue arcs where the Flake's spots passed lately, orange where the picked spot did.
  const arc = (R, from, to) => {
    ctx.moveTo(cx + R * Math.cos(rad(from)), cy - R * Math.sin(rad(from)));
    ctx.arc(cx, cy, R, -rad(from), -rad(to), from < to);
  };
  ctx.lineWidth = Math.max(2, size * 0.009);
  for (const [from, to, v] of trails.own) {
    for (const s of spots) {
      ctx.beginPath();
      arc(s.R * scale, s.angle - rotation + from, s.angle - rotation + to);
      ctx.strokeStyle = `rgba(${colors.own},${v * (s.reflection === '20' ? 0.3 : 0.5)})`;
      ctx.stroke();
    }
  }
  const mine = spots.find((s) => s.reflection === picked.reflection && s.k === picked.k);
  for (const [from, to, v] of trails.picked) {
    ctx.beginPath();
    arc(mine.R * scale, mine.angle - rotation + from, mine.angle - rotation + to);
    ctx.strokeStyle = `rgba(${colors.picked},${v * 0.85})`;
    ctx.stroke();
  }

  // The undiffracted beam.
  const r0 = size * 0.045;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.35, 'rgba(255,252,240,.95)');
  glow.addColorStop(1, 'rgba(255,252,240,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r0, 0, 7);
  ctx.fill();

  // The picked spot: an orange circle, and its name in the gap beside it.
  const rm = Math.max(7, size * 0.024);
  const t = rad(mine.angle); const R = mine.R * scale;
  const place = (r) => [cx + r * Math.cos(t), cy - r * Math.sin(t)];
  const [x, y] = place(R);
  ctx.beginPath();
  ctx.arc(x, y, rm, 0, 7);
  ctx.strokeStyle = `rgb(${colors.picked})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const out = picked.reflection === '10' ? Math.max(R * 1.4, R + rm + 14) : picked.reflection === '11' ? R - rm - 18 : R + rm + 20;
  let [lx, ly] = place(out);
  if (ly < 34 || ly > H - 20 || lx < 24 || lx > W - 24) [lx, ly] = place(R - rm - 20);
  text(ctx, `(${picked.reflection})`, lx, ly, { size: 15, color: '#ffb366', font: colors.font, bold: true, align: 'center', halo: 'rgba(20,23,26,.8)' });
  return { cx, cy, scale };
}

export function spotAt(geo, spots, x, y) {
  const dx = x - geo.cx; const dy = geo.cy - y;
  let best = null;
  for (const s of spots) {
    const R = s.R * geo.scale; const t = rad(s.angle);
    const d = Math.hypot(R * Math.cos(t) - dx, R * Math.sin(t) - dy);
    if (!best || d < best.d) best = { d, spot: s };
  }
  return best?.spot ?? null;
}
