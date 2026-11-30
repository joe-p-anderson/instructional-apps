// Muon Time Dilation Tool: the apparatus schematic after the paper's Fig. 2 (canvas, no other
// DOM). The Oscilloscope Mode shows it beside the scope face; whatever plays the events (an
// Exposure or the live view) drives it through this small interface:
//
//   createSchematic(canvas) -> { setTheme(colors), setLayers(n), setRegister(n), pulse(event),
//                                clear(), draw(), destroy() }
//     setTheme(colors)  plotTheme(root): the ground, the wires and the text follow the theme;
//                       the objects (iron, scintillator, scope, register) are the same in every one
//     setLayers(n)      the iron pile's layer count (0–MAX_LAYERS)
//     setRegister(n)    the register's number (the caller keeps it equal to its counter)
//     pulse(event)      one event ({ kind: 'decay' | 'false' | 'through' }) flashes the scintillator
//                       and sends its pulses down the chain (signal-flow.js); the schematic animates
//                       on its own clock until they are through, then stands still. At most
//                       MAX_IN_FLIGHT events at once: past that a through-going muon is dropped,
//                       and a decay or false pulse replaces the oldest through-going one
//     clear()           drops the pulses in flight (a stopped Exposure, the live view stopping)
//
// Left: the muon's track down through the iron pile to the scintillator and its photomultiplier.
// The pulse splits at A: along the top branch through the amplifier and the discriminator to the
// scope's trigger input, and along the bottom down the delay cable to its vertical input. Above
// the Tektronix 581 the camera faces the masked face, and the counting PM, which sees only what
// shows below the mask edge, feeds the register. The figure scales to fit; its text stays at the
// font's own size (≥ 13 px).

import { MAX_LAYERS } from './engine.js';
import { flowAt, pointAlong, schedule } from './signal-flow.js';
import { label, prepCanvas } from './draw.js';

// The figure's own coordinates.
const BOX = { w: 440, h: 480 };
const PILE = { x: 20, w: 124, bottom: 230, layer: 11 };
const TRACK_X = 82;
const SCINT = { x: 58, y: 236, w: 48, h: 34 };
const A = [TRACK_X, 370];
const SCOPE = { x: 232, y: 110, w: 200, h: 190 };
const SCREEN = { x: 250, y: 126, w: 164, h: 112 };
const TRIG_IN = [292, 300];
const VERT_IN = [392, 300];
const AMP = { x: 118, y: 356, w: 72, h: 28 };
const DISC = { x: 204, y: 356, w: 72, h: 28 };
const COUNT_PM = { x: 262, y: 64, w: 16, h: 36 };
const REGISTER = { x: 322, y: 2, w: 110, h: 54 };
const CAMERA = { x: 336, y: 64, w: 92, h: 34 };
const COIL = { x0: 126, x1: 336, y: 440, turns: 9, amp: 11 };

const LEGS = {
  muon: [[TRACK_X, 28], [TRACK_X, SCINT.y + SCINT.h / 2]],
  pm: [[TRACK_X, 316], A],
  trigger: [A, [TRIG_IN[0], A[1]], TRIG_IN],
  delay: [A, [TRACK_X, COIL.y], [VERT_IN[0], COIL.y], VERT_IN],
  count: [[COUNT_PM.x + COUNT_PM.w / 2, COUNT_PM.y], [COUNT_PM.x + COUNT_PM.w / 2, REGISTER.y + REGISTER.h / 2], [REGISTER.x, REGISTER.y + REGISTER.h / 2]],
};

// The objects and the pulses: the same in every theme.
const OBJ = {
  iron: '#7d8590', ironEdge: '#4b5059',
  scint: '#cfe6ff', scintEdge: '#3a6ea5', flash: '#fff3a0',
  tube: '#8c8c8c', tubeEdge: '#444', tubeLit: '#ffd36b',
  box: '#f4f4f1', boxEdge: '#333', boxText: '#1d1f20',
  cabinet: '#d9d4c7', cabinetEdge: '#4a4a44', cabinetText: '#2a2a26',
  screen: '#07100a', trace: '#8dffb4', mask: '#55585a',
  register: '#111', digits: '#ffb347',
  camera: '#3a3a3a', lens: '#1a1a1a', lensRing: '#9a9a9a', cameraText: '#e8e8e8',
};
export const PULSE_COLORS = Object.freeze({ muon: '#dc2626', start: '#2563eb', decay: '#ea580c', false: '#9333ea' });
const MAX_IN_FLIGHT = 16; // events; more at once only clutters the wires
const FRAME_MS = 1000 / 30;

export function createSchematic(canvas) {
  let colors = null;
  let layers = 0;
  let registerN = 0;
  let flights = []; // { segs, end }
  let frame = 0;

  const now = () => performance.now();
  let drawn = -Infinity;
  function tick() {
    frame = 0;
    const t = now();
    flights = flights.filter((f) => t < f.end);
    // About 30 frames a second: under the live view's 21 muons/s it is never still.
    if (t - drawn >= FRAME_MS - 2 || !flights.length) { drawn = t; draw(); }
    if (flights.length) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  function draw() {
    if (!colors) return;
    const { ctx, W, H } = prepCanvas(canvas, colors.background);
    const t = now();
    const segs = flights.flatMap((f) => f.segs);
    drawSchematic(ctx, W, H, { colors, layers, register: registerN, flow: flowAt(segs, t) });
  }

  return {
    setTheme(c) { colors = c; draw(); },
    setLayers(n) { layers = Math.max(0, Math.min(MAX_LAYERS, n)); draw(); },
    setRegister(n) { registerN = n; draw(); },
    pulse(event) {
      const kind = ['false', 'through'].includes(event?.kind) ? event.kind : 'decay';
      if (flights.length >= MAX_IN_FLIGHT) {
        // Full: a through-going muon is dropped, and a decay or false pulse (rare, and the point)
        // takes the place of the oldest through-going one.
        const oldest = kind === 'through' ? -1 : flights.findIndex((f) => f.kind === 'through');
        if (oldest < 0) return;
        flights.splice(oldest, 1);
      }
      const segs = schedule(kind, now());
      flights.push({ kind, segs, end: Math.max(...segs.map((s) => s.t0 + s.dur)) + 400 });
      wake();
    },
    clear() { flights = []; draw(); },
    draw,
    destroy() { if (frame) cancelAnimationFrame(frame); frame = 0; flights = []; },
  };
}

/** The whole figure, scaled to fit W × H, with `flow` from signal-flow.js's flowAt. */
export function drawSchematic(ctx, W, H, { colors, layers, register, flow }) {
  const size = Math.max(13, colors.font.size);
  const font = `${size}px ${colors.font.family}`;
  const lineH = size * 1.35;
  const legendH = 2 * lineH + 6; // room for the legend on two rows when it doesn't fit on one
  const s = Math.max(0.05, Math.min((W - 8) / BOX.w, (H - legendH - 8) / BOX.h));
  const ox = (W - BOX.w * s) / 2;
  const oy = Math.max(4, (H - legendH - BOX.h * s) / 2);
  const P = (x, y) => [ox + x * s, oy + y * s];
  const text = { color: colors.text, font, W };
  const at = (t, x, y, opts = {}) => { const [px, py] = P(x, y); label(ctx, t, px, py, { ...text, ...opts }); };

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';

  // The wires (theme ink), the delay cable drawn as a coil.
  ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.8;
  poly(ctx, LEGS.pm); poly(ctx, LEGS.trigger); poly(ctx, LEGS.count);
  ctx.beginPath();
  ctx.moveTo(...A); ctx.lineTo(TRACK_X, COIL.y); ctx.lineTo(COIL.x0, COIL.y);
  const n = COIL.turns * 16;
  for (let i = 0; i <= n; i += 1) {
    const x = COIL.x0 + ((COIL.x1 - COIL.x0) * i) / n;
    ctx.lineTo(x, COIL.y + COIL.amp * Math.sin((i / 16) * 2 * Math.PI));
  }
  ctx.lineTo(VERT_IN[0], COIL.y); ctx.lineTo(...VERT_IN);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(...A, 4.5, 0, 2 * Math.PI); ctx.fillStyle = colors.ink; ctx.fill();

  // The iron pile, one bar per layer, and the muon's track down through it (dashed).
  ctx.fillStyle = OBJ.iron; ctx.strokeStyle = OBJ.ironEdge; ctx.lineWidth = 1;
  for (let i = 0; i < layers; i += 1) {
    const y = PILE.bottom - (i + 1) * PILE.layer;
    ctx.fillRect(PILE.x, y + 1, PILE.w, PILE.layer - 2); ctx.strokeRect(PILE.x, y + 1, PILE.w, PILE.layer - 2);
  }
  ctx.save();
  ctx.strokeStyle = PULSE_COLORS.muon; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]);
  poly(ctx, LEGS.muon);
  ctx.restore();

  // Scintillator and its photomultiplier.
  rect(ctx, SCINT, flow.flash ? OBJ.flash : OBJ.scint, OBJ.scintEdge);
  tube(ctx, TRACK_X, 270, 316, OBJ.tube);

  // Amplifier and discriminator.
  rect(ctx, AMP, OBJ.box, OBJ.boxEdge, 4);
  rect(ctx, DISC, OBJ.box, OBJ.boxEdge, 4);

  // The Tektronix 581, its masked face and its two inputs.
  rect(ctx, SCOPE, OBJ.cabinet, OBJ.cabinetEdge, 8);
  rect(ctx, SCREEN, OBJ.screen, OBJ.cabinetEdge, 5);
  ctx.save();
  ctx.strokeStyle = OBJ.trace; ctx.globalAlpha = flow.trigger ? 1 : 0.25; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(SCREEN.x + 4, SCREEN.y + 12); ctx.lineTo(SCREEN.x + SCREEN.w - 4, SCREEN.y + 12); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = OBJ.mask; // the mask hides the baseline and the start pulse
  ctx.fillRect(SCREEN.x, SCREEN.y, SCREEN.w, 20);
  ctx.fillRect(SCREEN.x, SCREEN.y + 20, 22, SCREEN.h - 20);
  for (const p of [TRIG_IN, VERT_IN]) {
    ctx.beginPath(); ctx.arc(p[0], p[1] - 3, 5, 0, 2 * Math.PI);
    ctx.fillStyle = OBJ.lens; ctx.fill(); ctx.strokeStyle = OBJ.lensRing; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // The camera and the counting PM above the face, and the register.
  rect(ctx, CAMERA, OBJ.camera, OBJ.camera, 5);
  ctx.beginPath(); ctx.arc(CAMERA.x + CAMERA.w / 2, CAMERA.y + CAMERA.h + 4, 9, 0, Math.PI);
  ctx.fillStyle = OBJ.lens; ctx.fill(); ctx.strokeStyle = OBJ.lensRing; ctx.lineWidth = 1.5; ctx.stroke();
  tube(ctx, COUNT_PM.x + COUNT_PM.w / 2, COUNT_PM.y + COUNT_PM.h, COUNT_PM.y, flow.count ? OBJ.tubeLit : OBJ.tube);
  rect(ctx, REGISTER, OBJ.register, OBJ.register, 4);

  // The pulses in flight.
  for (const d of flow.dots) {
    const [x, y] = pointAlong(LEGS[d.leg], d.f);
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = d.leg === 'muon' ? PULSE_COLORS.muon : PULSE_COLORS[d.pulse];
    ctx.fill();
    ctx.strokeStyle = colors.background; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();

  // Text at the font's own size.
  at(`Iron: ${layers} layer${layers === 1 ? '' : 's'}`, PILE.x, 12, { align: 'left' });
  at('Scintillator', SCINT.x + SCINT.w + 8, SCINT.y + SCINT.h / 2, { align: 'left' });
  at('PM', TRACK_X + 16, 298, { align: 'left' });
  at('A', A[0] - 10, A[1] - 2, { align: 'right', font: `700 ${font}` });
  at('Amplifier', AMP.x + AMP.w / 2, AMP.y - 4, { baseline: 'bottom' });
  at('Discriminator', DISC.x + DISC.w / 2, DISC.y + DISC.h + 4, { baseline: 'top' });
  at('Delay cable', (COIL.x0 + COIL.x1) / 2, COIL.y + COIL.amp + 6, { baseline: 'top' });
  const cab = { ...text, color: OBJ.cabinetText };
  at('Tektronix 581', SCOPE.x + SCOPE.w / 2, 260, cab);
  at('trigger', TRIG_IN[0], 284, cab);
  at('vertical', VERT_IN[0], 284, cab);
  at('Camera', CAMERA.x + CAMERA.w / 2, CAMERA.y + CAMERA.h / 2, { ...text, color: OBJ.cameraText });
  at('Counting PM', COUNT_PM.x - 6, COUNT_PM.y + COUNT_PM.h / 2, { align: 'right' });
  at('Register', REGISTER.x + REGISTER.w / 2, REGISTER.y + 4, { baseline: 'top', color: OBJ.cameraText });
  at(String(register).padStart(5, '0'), REGISTER.x + REGISTER.w / 2, REGISTER.y + REGISTER.h - 4,
    { color: OBJ.digits, baseline: 'bottom', font: `700 ${Math.max(15, size + 2)}px ui-monospace, Consolas, monospace` });

  // The legend: what each dot is.
  const items = [['muon', 'Muon'], ['start', 'Start pulse'], ['decay', 'Decay pulse'], ['false', 'False pulse']];
  ctx.save(); ctx.font = font;
  const widths = items.map(([, t]) => 14 + ctx.measureText(t).width);
  ctx.restore();
  const gap = 14;
  const rows = [[]];
  let used = 0;
  items.forEach((item, i) => {
    if (used && used + gap + widths[i] > W - 8) { rows.push([]); used = 0; }
    used += (used ? gap : 0) + widths[i];
    rows.at(-1).push(i);
  });
  rows.forEach((row, r) => {
    const total = row.reduce((a, i) => a + widths[i], 0) + gap * (row.length - 1);
    let x = Math.max(4, (W - total) / 2);
    const y = oy + BOX.h * s + 4 + lineH * (r + 0.5);
    for (const i of row) {
      const [k, t] = items[i];
      ctx.beginPath(); ctx.arc(x + 5, y, 5, 0, 2 * Math.PI); ctx.fillStyle = PULSE_COLORS[k]; ctx.fill();
      label(ctx, t, x + 14, y, { ...text, align: 'left', W: Infinity });
      x += widths[i] + gap;
    }
  });
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function rect(ctx, r, fill, edge, radius = 0) {
  ctx.beginPath();
  if (radius) ctx.roundRect(r.x, r.y, r.w, r.h, radius); else ctx.rect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
}

/** A photomultiplier tube: its window at y0 (flared), its base at y1. */
function tube(ctx, cx, y0, y1, fill) {
  const mid = y0 + (y1 - y0) * 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - 12, y0); ctx.lineTo(cx + 12, y0); ctx.lineTo(cx + 7, mid); ctx.lineTo(cx + 7, y1);
  ctx.lineTo(cx - 7, y1); ctx.lineTo(cx - 7, mid); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OBJ.tubeEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
