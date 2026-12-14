// Rutherford Scattering Tool: the Counting Mode's chamber drawing (DOM, SVG), after ticket 01's
// verdict (chamber C): a line drawing in theme ink on white of the scattering chamber from above.
// The beam pipe comes in from the left, through the target ladder at the centre, to the exit port
// and the Faraday cup ("→ integrator"); the detector arm (collimator jaws and silicon detector)
// rotates about the centre to the arm angle over an angle scale with a tick every 5° and a label
// every 30°, and a red bar marks the arm's 10° stop. A side-view inset of the ladder, top left,
// shows every slot, one row per element with its thicknesses in µm, and fills the one in the beam;
// the chamber's title sits under it (above, it met the detector label with the arm near 90°);
// it is left out when, at the label floor, it would reach the chamber wall or the chamber's title
// (a narrow Display): the Foil select and the "Target ladder" label still name the slot.
// The upper half belongs to the arm and its "Silicon detector" label (the arm sweeps 10–170°);
// the beam pipe's labels (Beam pipe, the machine, the beam and K) sit below the pipe, with the
// "Target ladder" label moved down past them if they would meet.
//
//   createChamber() -> { el, draw(scene), flash(), setColors(colors) }
//     el      a .rf-chamber box holding the <svg>; it fills its parent
//     draw({ angle, beamName, K, machineName, slots: [{ foil, thickness, name, inBeam }], collimator, collimatorName, running })
//             slots in ladder order; thickness is the µm text ('0.05'), name the slot's label
//             redraws at the box's size. The picture is laid out on a 640 × 472 grid scaled to
//             fit, and every label is drawn at no less than 13 CSS px whatever the scale (the
//             Display text floor), so labels grow relative to the drawing in a small Display.
//             running: the beam is drawn on (animated dashes).
//     flash() pulses the flash at the detector: one hit
//     setColors({ paper, ink, dim, wall, det, red, foil, slot, cup, flash, font })
//             literal colours (themeVars), so a snapshot (an SVG rendered to PNG) keeps them
//
// The Mode decides what to draw; the physics is not here.

import { escapeHtml, h } from '../../framework/v1/ui-kit.js';
import { rad } from './units.js';

const GRID = { W: 640, H: 472, cx: 310, cy: 262, R: 168 };
const FLOOR_PX = 13;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const JAW_GAP = Object.freeze({ wide: 9, medium: 5, narrow: 2 }); // the mockup's, drawn wider than to scale

export function createChamber() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'rf-chamber-svg');
  svg.setAttribute('role', 'img');
  const el = h('div', { class: 'rf-chamber' }, svg);
  let colors = null;

  function draw(scene) {
    if (!colors) return;
    const box = el.getBoundingClientRect();
    const BW = box.width || GRID.W; const BH = box.height || GRID.H;
    const k = Math.min(BW / GRID.W, BH / GRID.H);
    const fs = (base) => Math.max(base, FLOOR_PX / k);
    svg.setAttribute('viewBox', `0 0 ${BW} ${BH}`);
    svg.setAttribute('aria-label', `The scattering chamber from above: ${scene.beamName} beam at ${scene.K} MeV through the ${scene.slots.find((s) => s.inBeam)?.name ?? ''} foil, detector arm at ${scene.angle.toFixed(1)}°`);
    const ox = (BW - GRID.W * k) / 2; const oy = (BH - GRID.H * k) / 2;
    svg.innerHTML = `<g transform="translate(${ox} ${oy}) scale(${k})" font-family="${escapeHtml(colors.font)}">${picture(scene, colors, fs)}</g>`;
  }

  function flash() {
    const f = svg.querySelector('.rf-flash');
    if (!f) return;
    f.style.transition = 'none';
    f.style.opacity = '1';
    f.getBoundingClientRect();
    f.style.transition = '';
    f.style.opacity = '0';
  }

  return { el, draw, flash, setColors(c) { colors = c; } };
}

/** Whether boxes { x0, y0, x1, y1 } a and b overlap. */
const meets = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** A text's box (grid units), its width estimated at 0.55 em a character; anchor 'start' | 'middle' | 'end'. */
function textBox(x, y, size, body, anchor = 'start') {
  const w = 0.55 * size * body.length;
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return { x0, y0: y - size, x1: x0 + w, y1: y + 0.25 * size };
}

/** The drawing on the 640 × 472 grid, as SVG markup; fs(base) is a label's size in grid units. */
function picture(scene, p, fs) {
  const { W, H, cx, cy, R } = GRID;
  const pt = (r, a) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
  const text = (x, y, size, body, attrs = '') => `<text x="${x}" y="${y}" font-size="${fs(size)}" ${attrs}>${escapeHtml(body)}</text>`;
  const a = scene.angle;
  const gap = JAW_GAP[scene.collimator]; // the collimator's jaws, half-gap in grid units
  const parts = [];

  // Beam pipe in, the exit port and the Faraday cup
  parts.push(`<rect x="6" y="${cy - 9}" width="${cx - R - 2}" height="18" fill="${p.paper}" stroke="${p.wall}" stroke-width="1.5"/>`);
  parts.push(`<rect x="${cx + R - 2}" y="${cy - 9}" width="60" height="18" fill="${p.paper}" stroke="${p.wall}" stroke-width="1.5"/>`);
  const fx = cx + R + 58;
  parts.push(`<path d="M${fx} ${cy - 20} h34 v40 h-34 v-8 h26 v-24 h-26 z" fill="${p.cup}" stroke="${p.ink}" stroke-width="1.5"/>`);
  parts.push(text(fx + 17, cy + 22 + fs(13), 13, 'Faraday cup', `text-anchor="middle" fill="${p.ink}"`));
  parts.push(text(fx + 17, cy + 26 + fs(13) + fs(11), 11, '→ integrator', `text-anchor="middle" fill="${p.dim}"`));

  // The chamber
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="${p.paper}" stroke="${p.wall}" stroke-width="4"/>`);
  const TITLE = 'scattering chamber (vacuum), top view';
  // Under the chamber: the top is the detector label's when the arm is near 90°.
  const titleY = Math.min(cy + R + 8 + 0.8 * fs(12), H - 0.25 * fs(12));
  parts.push(text(cx, titleY, 12, TITLE, `text-anchor="middle" fill="${p.dim}" font-style="italic"`));
  const titleBox = textBox(cx, titleY, fs(12), TITLE, 'middle');

  // Angle scale: a tick every 5°, a label every 30°
  for (let d = 0; d <= 180; d += 5) {
    const major = d % 10 === 0;
    const [x1, y1] = pt(R - 4, d); const [x2, y2] = pt(R - (major ? 14 : 9), d);
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.dim}" stroke-width="${major ? 1.3 : 0.8}"/>`);
    if (d % 30 === 0 && d > 0 && d < 180) {
      const [tx, ty] = pt(R - 18 - fs(11), d);
      parts.push(text(tx, ty + fs(11) * 0.35, 11, `${d}°`, `text-anchor="middle" fill="${p.dim}"`));
    }
  }

  // The 10° stop
  {
    const [x1, y1] = pt(R - 40, 7); const [x2, y2] = pt(R - 18, 7);
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.red}" stroke-width="7" stroke-linecap="square"/>`);
    parts.push(text(cx + R - 20, cy + 10 + fs(11), 11, '10° stop ↑', `text-anchor="end" fill="${p.red}"`));
  }

  // The beam
  parts.push(`<line class="${scene.running ? 'rf-beam-on' : ''}" x1="8" y1="${cy}" x2="${fx + 26}" y2="${cy}" stroke="${p.red}" stroke-width="${scene.running ? 3 : 1.5}" opacity="${scene.running ? 1 : 0.45}"/>`);

  // The arm, with the collimator jaws and the detector
  parts.push(`<g transform="rotate(${-a} ${cx} ${cy})">
    <rect x="${cx}" y="${cy - 4}" width="${R - 22}" height="8" fill="${p.slot}" stroke="${p.ink}" stroke-width="0.8"/>
    <rect x="${cx + R - 62}" y="${cy - 12}" width="5" height="${12 - gap}" fill="${p.ink}"/>
    <rect x="${cx + R - 62}" y="${cy + gap}" width="5" height="${12 - gap}" fill="${p.ink}"/>
    <rect x="${cx + R - 50}" y="${cy - 11}" width="24" height="22" rx="2" fill="${p.det}" stroke="${p.ink}" stroke-width="1"/>
    <line x1="${cx + 18}" y1="${cy}" x2="${cx + R - 50}" y2="${cy}" stroke="${p.red}" stroke-width="1" stroke-dasharray="2 3" opacity="${scene.running ? 0.8 : 0.3}"/>
  </g>`);
  {
    const [dx, dy] = pt(R - 38, a);
    parts.push(`<circle class="rf-flash" cx="${dx}" cy="${dy}" r="17" fill="${p.flash}" opacity="0" style="mix-blend-mode:multiply"/>`);
  }

  // θ arc
  {
    const r0 = 56; const [ax, ay] = pt(r0, a);
    parts.push(`<path d="M${cx + r0} ${cy} A${r0} ${r0} 0 0 0 ${ax} ${ay}" fill="none" stroke="${p.det}" stroke-width="1.3"/>`);
    // Inside the angle while there is room; past the arm when it is near the beam.
    const [tx, ty] = pt(r0 + 8 + fs(13) * 0.6, a < 24 ? a + 9 : a / 2);
    parts.push(text(tx, ty + fs(13) * 0.35, 13, 'θ', `text-anchor="middle" font-style="italic" fill="${p.det}"`));
  }

  // The target ladder at the centre, turned 30° to the beam, and the pivot
  parts.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${p.dim}" stroke-width="1.5"/>`);
  parts.push(`<g transform="rotate(-30 ${cx} ${cy})"><rect x="${cx - 3}" y="${cy - 24}" width="6" height="48" fill="${p.slot}" stroke="${p.ink}" stroke-width="1"/><rect x="${cx - 3}" y="${cy - 7}" width="6" height="14" fill="${p.foil}"/></g>`);

  // Labels
  const line = (size) => fs(size) + 3;
  // The beam pipe's labels, all below the pipe: the upper half is the arm's.
  const by1 = cy + 12 + fs(13); const by2 = by1 + line(12); const by3 = by2 + line(13);
  const beamLine = `${scene.beamName} ${scene.K} MeV`;
  parts.push(text(10, by1, 13, 'Beam pipe', `fill="${p.ink}"`));
  parts.push(text(10, by2, 12, scene.machineName, `fill="${p.dim}"`));
  parts.push(`<text x="10" y="${by3}" font-size="${fs(13)}" fill="${p.ink}"><tspan font-weight="bold">${escapeHtml(scene.beamName)}</tspan> ${escapeHtml(`${scene.K} MeV`)}</text>`);
  const union = (...bs) => ({ x0: Math.min(...bs.map((q) => q.x0)), y0: Math.min(...bs.map((q) => q.y0)),
    x1: Math.max(...bs.map((q) => q.x1)), y1: Math.max(...bs.map((q) => q.y1)) });
  const beamBox = union(textBox(10, by1, fs(13), 'Beam pipe'), textBox(10, by2, fs(12), scene.machineName), textBox(10, by3, fs(13), beamLine));
  {
    const lx = cx - 40;
    const inBeam = scene.slots.find((s) => s.inBeam);
    const ladderBox = (y) => union(textBox(lx, y, fs(13), 'Target ladder', 'end'), textBox(lx, y + line(13), fs(13), inBeam?.name ?? '', 'end'));
    let ly = cy + 50 + fs(13);
    if (meets(ladderBox(ly), beamBox)) ly = beamBox.y1 + fs(13) + 6; // below the beam labels
    parts.push(`<line x1="${cx - 6}" y1="${cy + 12}" x2="${lx + 4}" y2="${ly - fs(13)}" stroke="${p.dim}" stroke-width="0.8"/>`);
    parts.push(text(lx, ly, 13, 'Target ladder', `text-anchor="end" fill="${p.ink}"`));
    if (inBeam) parts.push(text(lx, ly + line(13), 13, inBeam.name, `text-anchor="end" font-weight="bold" fill="${p.ink}"`));
  }
  {
    const anchor = a < 80 ? 'start' : a > 100 ? 'end' : 'middle';
    const yo = a >= 80 && a <= 100 ? -18 : a < 25 ? -26 : 0;
    const width = 0.55 * fs(13) * 'Silicon detector'.length;
    let [lx, ly] = pt(R + 22, a);
    if (a > 100) ly = Math.min(ly, cy - 14 - line(12) - yo); // both lines clear of the beam pipe
    lx = anchor === 'start' ? Math.min(lx, W - 4 - width) : anchor === 'end' ? Math.max(lx, 4 + width) : clamp(lx, 4 + width / 2, W - 4 - width / 2);
    parts.push(text(lx, ly + yo, 13, 'Silicon detector', `text-anchor="${anchor}" fill="${p.ink}"`));
    parts.push(text(lx, ly + yo + line(12), 12, `${scene.collimatorName} collimator`, `text-anchor="${anchor}" fill="${p.dim}"`));
  }

  // The ladder inset: a side view of every slot, one row per element with its thicknesses (µm),
  // the slot in the beam filled with the foil colour
  {
    const size = fs(11); const rh = size + 7;
    const charW = 0.6 * size;
    const x0 = 14; const y0 = 14 + fs(11) + 8;
    const rows = [];
    for (const sl of scene.slots) {
      const row = rows.find((r) => r.foil === sl.foil);
      if (row) row.slots.push(sl); else rows.push({ foil: sl.foil, slots: [sl] });
    }
    const elW = charW * 2 + 8;
    const chipW = charW * 4 + 8;
    const rowW = elW + Math.max(...rows.map((r) => r.slots.length)) * (chipW + 4);
    const title = 'ladder, side view (µm)';
    const boxW = Math.max(rowW, 0.55 * size * title.length) + 12;
    const boxH = y0 - 12 + rows.length * rh + 4;
    const box = { x0: x0 - 6, y0: 12, x1: x0 - 6 + boxW, y1: 12 + boxH };
    // Left out when it would reach the chamber wall (R + 4 about the centre) or the title.
    const nx = clamp(cx, box.x0, box.x1); const ny = clamp(cy, box.y0, box.y1);
    if (Math.hypot(cx - nx, cy - ny) < R + 4 || meets(box, titleBox)) return parts.join('');
    parts.push(`<rect x="${x0 - 6}" y="12" width="${boxW}" height="${boxH}" rx="4" fill="${p.paper}" stroke="${p.dim}" stroke-dasharray="3 2"/>`);
    parts.push(text(x0, 12 + fs(11) + 2, 11, title, `fill="${p.dim}" font-style="italic"`));
    rows.forEach((r, i) => {
      const y = y0 + i * rh;
      const here = r.slots.some((sl) => sl.inBeam);
      parts.push(text(x0, y + rh - 6, 11, r.foil, `fill="${here ? p.ink : p.dim}" ${here ? 'font-weight="bold"' : ''}`));
      r.slots.forEach((sl, j) => {
        const x = x0 + elW + j * (chipW + 4);
        parts.push(`<rect x="${x}" y="${y + 1}" width="${chipW}" height="${rh - 3}" fill="${sl.inBeam ? p.foil : p.slot}" stroke="${p.ink}" stroke-width="${sl.inBeam ? 1.4 : 0.6}"/>`);
        parts.push(text(x + chipW / 2, y + rh - 6, 11, sl.thickness, `text-anchor="middle" fill="${sl.inBeam ? p.ink : p.dim}" ${sl.inBeam ? 'font-weight="bold"' : ''}`));
      });
    });
  }
  return parts.join('');
}
