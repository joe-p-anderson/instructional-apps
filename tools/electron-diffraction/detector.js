// Electron Diffraction Tool, Transmission Mode: the detector (canvas drawing). A plain flat
// detector, dark with light spots, at a fixed scale: its half-width is L tan(detectorHalfAngle),
// so (20) at 2 kV still fits. It draws only what the engine returns; no ruler and no values.
//
//   drawDetector(cv, view, colors) -> geo { cx, cy, scale } (px per unit of R/L), or null if not laid out
//     view { spots, picked: { reflection, k }, trails: { own, picked }, rotation, halfAngle, others, gain }
//       spots    the selected Flake's spots from the engine (reflection, k, angle, R, strength)
//       trails   runs of rotations the Flake passed through lately, [from°, to°, visibility 0–1]:
//                own for all its spots (mod 60°), picked for the picked spot (mod 360°)
//       others   the other Flakes' rotations (degrees; none for one Flake)
//       gain     the brightness for this number of Flakes (each spot's light is strength × gain)
//     With other Flakes, the picked spot's whole ring is tinted orange and the selected Flake's
//     spots are circled in blue.
//   spotAt(geo, spots, x, y, { ringFirst }) -> the spot nearest the point (px in the canvas); with
//     ringFirst, the selected Flake's nearest spot on the ring nearest the point
//
// Light adds up in a float buffer, then one saturating curve turns it into brightness, so the
// faint (20) still shows. Each spot of the selected Flake is a sub-pixel Gaussian stamp. The other
// Flakes' spots on each ring are drawn at once: brightness along the ring (the same every 60°)
// times a spot's profile across it, the same picture as stamping up to 18 000 spots but fast
// enough for 1000 Flakes. They are exposed again only when V or the number of Flakes changes, so
// turning the selected Flake restamps only its own 18 spots.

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
  return { sigma, r, at: Array.from({ length: 8 }, (_, q) => Float32Array.from({ length: 2 * r + 2 },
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

const ALONG = 1024; // bins along a sixth of a ring
const mod = (x, m) => ((x % m) + m) % m;

/** One ring of the other Flakes' spots, R px from the centre, written into buf. */
function ringLight(buf, n, profile, R, light, firsts) {
  const along = new Float32Array(ALONG); const perRad = ALONG / (Math.PI / 3); const c = n / 2; const { sigma } = profile;
  const w = (sigma / R) * perRad; const m = Math.min(ALONG / 2, Math.ceil(2.8 * w));
  for (const first of firsts) {
    const at = rad(mod(first, 60)) * perRad; const i0 = Math.round(at);
    for (let j = -m; j < m; j++) along[mod(i0 + j, ALONG)] += light * Math.exp(-((i0 + j - at) ** 2) / (2 * w * w));
  }
  const reach = 2.8 * sigma; const lo = (R - reach) ** 2; const hi = (R + reach) ** 2;
  const y1 = Math.min(n - 1, Math.floor(c + R + reach));
  for (let y = Math.max(0, Math.ceil(c - R - reach)); y <= y1; y++) {
    const dy = c - y;
    for (let x = Math.max(0, Math.ceil(c - Math.sqrt(Math.max(0, hi - dy * dy)))); x < n; x++) {
      const dx = x - c; const r2 = dx * dx + dy * dy;
      if (r2 < lo) { x = Math.floor(c + Math.sqrt(lo - dy * dy)); continue; } // across the empty middle
      if (r2 > hi) break;
      const q = (Math.atan2(dy, dx) + 2 * Math.PI) * perRad;
      buf[y * n + x] = along[Math.floor(q) % ALONG] * Math.exp(-((Math.sqrt(r2) - R) ** 2) / (2 * sigma * sigma));
    }
  }
}

/** The exposure, kept between frames: re-exposed only when the spots or the pick change. */
function createExposure() {
  const ex = { n: 0, key: '', film: '' };
  return function expose(n, view, colors) {
    const { spots, picked, halfAngle, rotation, others = [], gain = 1 } = view;
    if (ex.n !== n) {
      Object.assign(ex, { n, key: '', film: '', sum: new Float32Array(n * n), tint: new Float32Array(n * n), img: new ImageData(n, n),
        cv: Object.assign(document.createElement('canvas'), { width: n, height: n }), profile: profileOf(Math.max(1.5, n * 0.0062)),
        rings: new Map() });
    }
    const { sum, tint, img, profile, rings } = ex;
    const c = n / 2; const scale = c / Math.tan(rad(halfAngle));
    // The other Flakes, one buffer per ring: turning the selected Flake doesn't change them.
    const firsts = spots.filter((s) => s.k === 0);
    const film = JSON.stringify([firsts.map((s) => [s.reflection, s.R, s.strength]), others.length, gain]);
    if (ex.film !== film) {
      ex.film = film;
      ex.key = '';
      rings.clear();
      if (others.length) {
        for (const f of firsts) {
          const buf = new Float32Array(n * n); const first = f.angle - rotation;
          ringLight(buf, n, profile, f.R * scale, f.strength * gain, others.map((t) => first + t));
          rings.set(f.reflection, buf);
        }
      }
    }
    const ring = others.length > 0;
    const key = JSON.stringify([film, spots.map((s) => [s.angle, s.R]), picked]);
    if (ex.key === key) return ex.cv;
    ex.key = key;
    sum.fill(0);
    for (const buf of rings.values()) for (let i = 0; i < sum.length; i++) sum[i] += buf[i];
    if (ring && rings.has(picked.reflection)) tint.set(rings.get(picked.reflection)); else tint.fill(0);
    for (const s of spots) {
      const t = rad(s.angle); const x = c + s.R * scale * Math.cos(t); const y = c - s.R * scale * Math.sin(t);
      stamp(sum, n, profile, x, y, s.strength * gain);
      if (s.reflection === picked.reflection && (ring || s.k === picked.k)) stamp(tint, n, profile, x, y, s.strength * gain);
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
  const { spots, picked, trails, rotation, halfAngle, others = [] } = view;
  const size = Math.min(W, H); const cx = W / 2; const cy = H / 2 + 8; // below the pane's title
  const scale = size / 2 / Math.tan(rad(halfAngle));
  if (!exposures.has(cv)) exposures.set(cv, createExposure());
  const n = Math.round(Math.min(MAX_BUFFER, size));
  ctx.drawImage(exposures.get(cv)(n, view, colors), cx - size / 2, cy - size / 2, size, size);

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

  // With other Flakes, blue circles mark the selected Flake's spots.
  const rm = Math.max(7, size * 0.024);
  if (others.length) {
    ctx.strokeStyle = `rgba(${colors.own},.85)`;
    ctx.lineWidth = 1.2;
    for (const s of spots) {
      const a = rad(s.angle);
      ctx.beginPath();
      ctx.arc(cx + s.R * scale * Math.cos(a), cy - s.R * scale * Math.sin(a), rm * 0.8, 0, 7);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(16, H - 16, 5.5, 0, 7);
    ctx.stroke();
    text(ctx, 'the blue Flake\'s spots', 28, H - 15, { size: 13, color: '#c9dcf5', font: colors.font });
  }

  // The picked spot: an orange circle, and its name in the gap beside it.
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
  if (ly < 34 || ly > H - (others.length ? 30 : 20) || lx < 24 || lx > W - 24) [lx, ly] = place(R - rm - 20);
  text(ctx, `(${picked.reflection})`, lx, ly, { size: 15, color: '#ffb366', font: colors.font, bold: true, align: 'center', halo: 'rgba(20,23,26,.8)' });
  return { cx, cy, scale };
}

export function spotAt(geo, spots, x, y, { ringFirst = false } = {}) {
  const dx = x - geo.cx; const dy = geo.cy - y;
  let best = null;
  let near = spots;
  if (ringFirst) { // the ring nearest the point, then the selected Flake's nearest spot on it
    const r = Math.hypot(dx, dy) / geo.scale;
    const ring = spots.reduce((a, b) => (Math.abs(b.R - r) < Math.abs(a.R - r) ? b : a)).reflection;
    near = spots.filter((s) => s.reflection === ring);
  }
  for (const s of near) {
    const R = s.R * geo.scale; const t = rad(s.angle);
    const d = Math.hypot(R * Math.cos(t) - dx, R * Math.sin(t) - dy);
    if (!best || d < best.d) best = { d, spot: s };
  }
  return best?.spot ?? null;
}
