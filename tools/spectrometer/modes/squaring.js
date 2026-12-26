// Spectrometer Tool, Focus and align Mode: the squaring step's Controls and what they hold (DOM).
// The Mode (./focus.js) mounts them and owns State; the tilts are the engine's (../squaring.js), and
// ./squaring-draw.js draws them.
//
//   squaringControls({ active, onChange, redraw, onHide }) ->
//     controls    { face, telescopeScrew, tableScrew, tilts }   for the Mode's registry:
//                   'face' (1, 2 or 3; turning the table), the screws P and O (partSlider), in turns
//                   counted from when the student came to the face, and 'tilts' (toggle, a Revealable
//                   layer: the exaggerated tilts and the light, off at first)
//     grips       { telescope, table, face }: `el` and place(box), over the drawn parts. The first two
//                   drag, 160 px a turn; the third turns the table to the next face when clicked
//     now()       { tilts, face, angle, turning, tiltsShown, arrivals, turned, free }: angle is how far
//                   the table has turned, in faces, and turning whether it still is; turned and free
//                   are { telescope, table }: which screws have moved, and which aren't locked
//     sync()      call it when active() may have changed
//     begin(tilts)      a new start, at face 1
//     state(), serialize(), place(saved)     State's face and tilts; those with what else a reload
//                   keeps (the turns so far, for one); and back. place ignores what it can't read
//     stop()      ends the turning
//   onChange is called for anything State or the pictures show; redraw on each frame of the turning and
//   when a screw is locked;
//   onHide when the page hides or shows 'tilts'.

import { createControl } from '../../../framework/v1/control.js';
import { readsAsNumber } from '../../../framework/v1/tool.js';
import { h, toggle } from '../../../framework/v1/ui-kit.js';
import { FACES, SCREWS, tiltsFrom, tiltsState, turnsBetween, turnScrew } from '../engine.js';
import { dragPart } from '../drag-part.js';
import { partSlider } from '../part-slider.js';
import { reducedMotion } from '../rocking-eye.js';

const PX_PER_TURN = 160;
const TURNING = 600; // ms, the table from face to face
const SCREW_KEYS = ['telescope', 'table'];

export function squaringControls({ active, onChange, redraw, onHide }) {
  let tilts = { telescope: 0, faces: [0, 0, 0] };
  let face = 1;
  let came = tilts; // the tilts on coming to this face, from which turns are counted
  let arrivals = 1;
  let turned = { telescope: false, table: false };
  let quiet = false;

  // ── The screws ──
  const tableName = () => `Table screw O, face ${face}`;
  const screw = (key, name) => partSlider({ id: `${key}Screw`, name, min: -SCREWS.most, max: SCREWS.most, step: SCREWS.step,
    decimals: 2, value: 0, active, onLock: () => { sync(); redraw(); }, onChange: (v) => { if (!quiet) turnTo(key, v); } });
  const screws = { telescope: screw('telescope', 'Telescope screw P'), table: screw('table', 'Table screw O') };
  function turnTo(key, wanted) {
    const { tilts: to, turns } = turnScrew(came, key, face, wanted);
    tilts = key === 'telescope' ? { ...tilts, telescope: to.telescope } : { ...tilts, faces: to.faces };
    if (Math.abs(turns - wanted) > SCREWS.step / 2) { // it met its end
      quiet = true;
      screws[key].set(turns);
      quiet = false;
    }
    if (turns !== 0) turned[key] = true;
    onChange();
  }
  /** The sliders as they stand at this face, ↻ going back to where they were on coming to it. */
  function renewScrews() {
    const turns = (key) => turnsBetween(came, tilts, key, face);
    screws.telescope.renew(turns('telescope'), 0);
    screws.table.renew(turns('table'), 0, { name: tableName() });
  }

  // ── The face, and the table turning to it ──
  const isFace = (n) => readsAsNumber(n) && FACES.includes(Number(n));
  const buttons = FACES.map((n) => h('button', { type: 'button', onclick: () => goTo(n) }, `Face ${n}`));
  const showFace = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(FACES[i] === face)));
  const faceControl = createControl({ id: 'face', label: 'Face toward the telescope', get: () => face, set: (n) => goTo(n),
    el: h('div', { class: 'sp-steps', role: 'group', 'aria-label': 'Face toward the telescope' }, buttons) });
  function goTo(n) {
    if (!isFace(n) || Number(n) === face) return;
    face = Number(n);
    came = tilts;
    arrivals += 1;
    renewScrews();
    showFace();
    turnTable();
    onChange();
  }
  let angle = 0, frame = 0; // the table's angle, in faces; frame is 0 while it stands still
  function standStill() {
    cancelAnimationFrame(frame);
    frame = 0;
    angle = face - 1;
  }
  function turnTable() {
    if (reducedMotion() || !active()) return standStill();
    cancelAnimationFrame(frame);
    const from = angle, started = performance.now();
    const by = ((face - 1 - from + 1.5) % 3 + 3) % 3 - 1.5; // the short way round
    const spin = (time) => {
      const k = Math.max(0, Math.min(1, (time - started) / TURNING));
      if (k < 1) {
        angle = from + by * k * k * (3 - 2 * k);
        frame = requestAnimationFrame(spin);
      } else standStill();
      redraw();
    };
    frame = requestAnimationFrame(spin);
  }

  const tiltsShown = toggle({ id: 'tilts', name: 'Show the tilts', onChange: () => onChange(), onHide });

  // ── Grips ──
  const grips = Object.fromEntries(SCREW_KEYS.map((key) => [key, dragPart({ slider: screws[key], pxPerMm: PX_PER_TURN, step: SCREWS.step, toward: 'up' })]));
  const tableGrip = h('div', { class: 'sp-grip', 'aria-hidden': 'true', title: 'Turn the table to the next face',
    onclick: () => { if (canTurn()) goTo(face % FACES.length + 1); } });
  const canTurn = () => !faceControl.isLocked() && !faceControl.isHidden();
  grips.face = { el: tableGrip, place: (box) => {
    Object.assign(tableGrip.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    tableGrip.toggleAttribute('data-off', !canTurn());
  } };
  for (const [key, grip] of Object.entries(grips)) grip.el.dataset.part = key;

  function sync() {
    for (const s of Object.values(screws)) {
      s.sync();
      s.el.toggleAttribute('data-active', !s.isLocked());
    }
    if (!active()) standStill();
  }
  function arrive(at, n, moved) {
    came = at; arrivals = n; turned = moved;
    renewScrews();
    showFace();
    standStill();
  }
  /** The arrival a save describes, if turning the screws from there does lead to these tilts. */
  function arrivedAt(saved) {
    if (saved === null || typeof saved !== 'object') return tilts;
    const at = tiltsFrom(saved, tilts);
    const lean = turnScrew(at, 'table', face, turnsBetween(at, tilts, 'table', face)).tilts.faces;
    return lean.every((p, i) => Math.abs(p - tilts.faces[i]) < 0.05) ? at : tilts;
  }

  return {
    controls: { face: faceControl, telescopeScrew: screws.telescope, tableScrew: screws.table, tilts: tiltsShown },
    grips,
    now: () => ({ tilts, face, angle, turning: frame !== 0, tiltsShown: tiltsShown.get() && !tiltsShown.isHidden(), arrivals, turned,
      free: Object.fromEntries(SCREW_KEYS.map((key) => [key, !screws[key].isLocked()])) }),
    sync,
    begin(at) {
      tilts = at; face = 1;
      arrive(at, 1, { telescope: false, table: false });
    },
    state: () => ({ face, ...tiltsState(tilts) }),
    serialize: () => ({ face, ...tiltsState(tilts), tilts: tiltsShown.get(), arrived: tiltsState(came), arrivals, turned: { ...turned } }),
    place(saved) {
      tilts = tiltsFrom(saved, tilts);
      if (isFace(saved.face)) face = Number(saved.face);
      const count = readsAsNumber(saved.arrivals) ? Math.trunc(Number(saved.arrivals)) : 1;
      arrive(arrivedAt(saved.arrived), Math.max(1, count), { telescope: saved.turned?.telescope === true, table: saved.turned?.table === true });
      if (typeof saved.tilts === 'boolean') tiltsShown.set(saved.tilts);
    },
    stop: standStill,
  };
}
