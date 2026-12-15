// Electron Diffraction Tool, Davisson–Germer Mode: the apparatus drawing as SVG markup (pure, no
// DOM; safe to import from Node). The Mode puts the markup in its <svg> and places the grab
// targets at the points this module gives.
//
//   layout(W, H, { wide })   -> geometry { ox, oy, R, W, H }: the crystal face's centre (ox, oy)
//                               and the arm's length R, in px. wide: the meter and the layer waves
//                               sit in the empty left of the drawing, so it keeps a wide margin.
//   at(g, r, deg)            -> [x, y] at r px from the crystal, deg from the incoming beam
//                               (clockwise, the collector's side).
//   scaleRadius(g)           -> the angle scale's radius (the Sweep stops sit on it).
//   apparatus(g, scene)      -> markup: angle scale with the Sweep stops (a thicker scale between
//                               them), the arm, the Ni (111) block with its end-on rows (shown
//                               only near a 60° multiple of azimuth, each layer shifted a third
//                               of a row, else "turned N°"), the beam, the gun and its voltage,
//                               the φ arc, and the collector with its label.
//     scene { V, phi, azimuth, from, to, sweeping }
//   angleAt(g, x, y)         -> { angle, r } of a point, angle from the beam (clockwise), r in px.

import { fixed } from '../../framework/v1/format.js';

const NB = ' '; // no-break thin space before a unit
const rad = (d) => (d * Math.PI) / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const n1 = (x) => x.toFixed(1);
const SCALE = 1.1; // the angle scale's radius, in arm lengths

export function layout(W, H, { wide }) {
  const left = wide ? 390 : 94; // the same with the waves open or minimized, so the drawing stays put
  const right = 44;
  const R = Math.max(60, Math.min((H - 84) / 1.27, (W - left - right) / 1.1));
  const spare = Math.max(0, W - left - right - 1.1 * R);
  return { W, H, R, ox: left + spare * 0.4, oy: (H - 84 - 1.27 * R) / 2 + 1.27 * R + 10 };
}

export const at = (g, r, deg) => [g.ox + r * Math.sin(rad(deg)), g.oy - r * Math.cos(rad(deg))];
export const scaleRadius = (g) => SCALE * g.R;
export function angleAt(g, x, y) {
  const dx = x - g.ox;
  const dy = g.oy - y;
  return { angle: (Math.atan2(dx, dy) * 180) / Math.PI, r: Math.hypot(dx, dy) };
}

const arc = (g, r, a, b) => `M${at(g, r, a).map(n1).join(' ')} A${n1(r)} ${n1(r)} 0 0 1 ${at(g, r, b).map(n1).join(' ')}`;

function angleScale(g, { from, to, sweeping }) {
  const r = scaleRadius(g);
  let s = `<path d="${arc(g, r, 20, 90)}" fill="none" stroke="var(--fw-border-dk)"/>`;
  for (let d = 20; d <= 90; d += 5) {
    const [x1, y1] = at(g, r, d);
    const [x2, y2] = at(g, r - (d % 10 ? 5 : 9), d);
    s += `<path d="M${n1(x1)} ${n1(y1)} L${n1(x2)} ${n1(y2)}" stroke="var(--fw-border-dk)"/>`;
    if (d % 10 === 0) {
      const [tx, ty] = at(g, r + 23, d);
      s += `<text x="${n1(tx)}" y="${n1(ty + 4.5)}" text-anchor="middle" style="fill:var(--fw-text-dim)">${d}°</text>`;
    }
  }
  s += `<path d="${arc(g, r, from, to)}" fill="none" stroke="var(--fw-border-dk)" stroke-width="2.6"/>`;
  const ink = sweeping ? 'var(--fw-border-dk)' : 'var(--fw-text-dim)';
  for (const d of [from, to]) { // a small slider on the scale, its index line at the angle
    const [x, y] = at(g, r, d);
    s += `<g class="ed-stop" transform="translate(${n1(x)} ${n1(y)}) rotate(${d})"><rect x="-5.5" y="-9" width="11" height="18" rx="1.5" fill="var(--fw-surface)" stroke="${ink}" stroke-width="1.5"/><path d="M0 -6 V6" stroke="${ink}" stroke-width="1.5"/></g>`;
  }
  return s;
}

export function apparatus(g, scene) {
  const { V, phi, azimuth } = scene;
  const { ox, oy, R, W } = g;
  const gw = clamp(0.085 * R, 15, 30);
  const ink = 'var(--fw-text)';
  const dim = 'var(--fw-text-dim)';
  const half = Math.max(W < 560 ? 36 : 46, 0.24 * R);
  const deep = 46;
  let s = angleScale(g, scene);
  const turned = `transform="rotate(${n1(phi)} ${n1(ox)} ${n1(oy)})"`;
  // The arm
  s += `<g ${turned}><path d="M${n1(ox)} ${n1(oy)} V${n1(oy - R)}" stroke="var(--fw-border)" stroke-width="3"/></g>`;
  // Nickel: end-on rows, each layer shifted by a third of a row from the one above, not to scale
  s += `<rect x="${n1(ox - half)}" y="${n1(oy)}" width="${n1(2 * half)}" height="${deep}" fill="var(--fw-hint-bg)" stroke="${ink}" stroke-width="1.5"/>`;
  const a = ((azimuth % 60) + 60) % 60;
  const side = a < 4 || a > 56 ? (Math.round(azimuth / 60) % 2 ? -1 : 1) : 0;
  const gap = 24;
  if (side) {
    for (let layer = 0; layer < 3; layer++) {
      for (let i = -6; i <= 6; i++) {
        const x = i * gap + (side * layer * gap) / 3;
        if (Math.abs(x) < half - 5) s += `<circle cx="${n1(ox + x)}" cy="${n1(oy + 7 + layer * 14)}" r="4" fill="var(--fw-border-dk)" opacity="${[1, 0.6, 0.35][layer]}"/>`;
      }
    }
    s += `<path d="M${n1(ox)} ${n1(oy + deep + 4)} v8 M${n1(ox + gap)} ${n1(oy + deep + 4)} v8 M${n1(ox)} ${n1(oy + deep + 8)} h${gap}" stroke="${dim}" fill="none"/><text x="${n1(ox + gap + 7)}" y="${n1(oy + deep + 14)}" font-style="italic">D</text>`;
  } else {
    s += `<text x="${n1(ox + 12)}" y="${n1(oy + deep + 16)}" style="fill:${dim}">turned ${fixed(azimuth, 0)}°</text>`;
  }
  s += W >= 560 ? `<text x="${n1(ox + half + 8)}" y="${n1(oy + 28)}">Ni (111)</text>`
    : `<text x="${n1(ox - half - 16)}" y="${n1(oy + deep + 16)}" text-anchor="end">Ni (111)</text>`;
  // The beam
  s += `<path d="M${n1(ox)} ${n1(oy - R)} V${n1(oy - 8)}" stroke="var(--fw-red)" stroke-width="2"/><path d="M${n1(ox - 5)} ${n1(oy - 11)} h10 l-5 10 z" fill="var(--fw-red)"/>`;
  // The gun
  const top = oy - 1.25 * R;
  const muzzle = oy - 0.97 * R;
  s += `<path d="M${n1(ox - gw)} ${n1(top)} H${n1(ox + gw)} V${n1(muzzle - 10)} L${n1(ox + 5)} ${n1(muzzle)} H${n1(ox - 5)} L${n1(ox - gw)} ${n1(muzzle - 10)} Z" fill="var(--fw-surface)" stroke="${ink}" stroke-width="1.5"/>`
    + `<path d="M${n1(ox - 7)} ${n1(top + 8)} l4 9 l3 -9 l3 9 l4 -9" fill="none" stroke="var(--fw-red)" stroke-width="1.6"/>`
    + `<text x="${n1(ox - gw - 7)}" y="${n1(top + 14)}" text-anchor="end">electron</text><text x="${n1(ox - gw - 7)}" y="${n1(top + 30)}" text-anchor="end">gun, ${fixed(V, 0)}${NB}V</text>`;
  // φ, from the beam to the arm, just inside the collector
  const [fx, fy] = at(g, 0.92 * R, Math.max(phi / 2, 12));
  s += `<path d="${arc(g, 0.92 * R, 0, phi)}" fill="none" stroke="${dim}" stroke-width="1.2"/><text class="ed-halo" x="${n1(fx)}" y="${n1(fy + 4.5)}" text-anchor="middle" font-style="italic" style="font-size:16px">φ</text>`;
  // The collector: an open box facing the crystal, with arrows to say it moves
  const cw = clamp(0.045 * R, 11, 16);
  const cy = oy - R;
  s += `<g ${turned}><path d="M${n1(ox - cw)} ${n1(cy + 10)} V${n1(cy - 14)} H${n1(ox + cw)} V${n1(cy + 10)} H${n1(ox + 4)} M${n1(ox - cw)} ${n1(cy + 10)} H${n1(ox - 4)}" fill="var(--fw-blue)" fill-opacity=".2" stroke="var(--fw-blue)" stroke-width="2.4"/>`
    + `<path d="M${n1(ox - cw - 7)} ${n1(cy - 8)} l-7 6 l7 6 z M${n1(ox + cw + 7)} ${n1(cy - 8)} l7 6 l-7 6 z" fill="var(--fw-blue)"/></g>`;
  const [lx, ly] = at(g, scaleRadius(g) + 46, phi);
  const place = lx + 68 <= W ? `x="${n1(lx)}" y="${n1(ly + 4)}"`
    : `transform="translate(${at(g, R - 20, phi).map(n1).join(' ')}) rotate(${n1(phi - 90)})" y="17" text-anchor="end"`; // no room outside: along the arm
  return `${s}<text class="ed-halo" ${place} style="fill:var(--fw-blue)">collector</text>`;
}
