// Spectrometer Tool, Condenser Mode: how to fill the collimator lens with light, one part moved per
// step: a discharge tube, which fills it from close to the slit; a flame, which can't come close
// enough; and a given lens, the condenser, which puts the flame's image on the slit.
//
// Setup: { step, tube, flame, lens } (any subset).
// State (state.snapshot(), each with a label and unit in describe()): mode ('condenser'), step (a
//   key of STEPS: 'tube', 'flame', 'condenser'), tube and flame (each source's distance from the slit
//   in its own step, mm), lens (the condenser's, in the Condenser step, where the flame is fixed), and
//   for the step shown, in words, collimatorLens (the engine's COLLIMATOR_LENS: 'not filled',
//   'filled') and image (its SLIT_IMAGE: 'no image' without a lens, 'blurred', 'sharp, but too
//   short', 'sharp and covers the slit').
// Controls: 'step' (the row of step buttons); 'tube', 'flame' and 'lens' (sliders, also dragged on
//   the rail: the slider's lock and hide cover both); 'collimatorWedge', 'sentWedge' and 'rays' (toggles),
//   Revealable layers: unticked or hidden, the layer goes with the words about it; 'check' (button
//   "Check"), which answers in words. Its answer clears when a part moves or the step changes.
//   Only the parts the step moves are there to move. That is kept apart from the Controls' own lock
//   and hide (each slider and grip sits in a holder that the step hides), so the page unlocking
//   every Control, or a Task locking some, never opens another step's part.
// Displays: 'rail' (source, slit and collimator lens, from above without a condenser and from the side
//   with one), 'jaws' (the flame's image on the slit's jaws, shown in steps with a condenser) and
//   'through-slit' (the collimator lens seen through the open slit), drawn by ./condenser-draw.js.
// serialize() is { step, tube, flame, lens, collimatorWedge, sentWedge, rays }; restore() ignores what it
//   can't read, clamps, and reports once.
//
// To add a step: an entry in STEPS and, for a new part, its slider in ctl and its place in PARTS.
// The optics are the engine's (../engine.js).

import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, redrawOnResize } from '../../../framework/v1/canvas.js';
import { playLoop } from '../../../framework/v1/play.js';
import {
  assumedText, collimatorFill, collimatorLens, CONDENSER_FLAME, CONDENSER_RANGE, CONDENSER_START, condenserSetup, condenserVerdict, DIM,
  flameVerdict, imageFocusAt, SLIT_IMAGE, slitImage, SOURCES, TUBE_RAIL, tubeVerdict,
} from '../engine.js';
import { penFor, readColors } from '../draw.js';
import { dragPart } from '../drag-part.js';
import { drawJaws, drawRail, drawThroughSlit } from './condenser-draw.js';

export const id = 'condenser';
export const title = 'Condenser';
export const setupKeys = ['step', 'tube', 'flame', 'lens'];

const COLLIMATOR_SIZES = ['collimatorF', 'collimatorWidth', 'slitHeight'];

const NOT_BRIGHTER = 'The lens makes the flame look bigger from the slit, not brighter: a fully lit part has the same colour in every setup.';

// Each step: its words; `moves`, the ids of the Controls it opens; `setup`, the engine's setup from
// their values (a condenser in it turns the rail side-on and shows the jaws); `verdict`, Check's
// answer; `railShown` and `heightShown`, the mm of rail and either side of the axis drawn;
// `flutters`, whether the flame is shown; and the sizes it depends on, marked while they are assumed.
const STEPS = {
  tube: {
    title: 'Tube',
    goal: 'Fill the collimator lens with light from the discharge tube.',
    why: 'Any part left dark dims the spectral lines and blurs close ones together.',
    how: `Slide the tube along the rail. Its holder stops ${DIM.tubeClosest}\u202Fmm from the slit.`,
    sender: 'tube',
    moves: ['tube'],
    setup: ({ tube }) => ({ source: 'tube', distance: tube }),
    verdict: tubeVerdict,
    railShown: TUBE_RAIL,
    heightShown: 32,
    flutters: false,
    scale: 'Heights are stretched, and the space left of the slit is enlarged.',
    sizes: [...COLLIMATOR_SIZES, 'tubeWidth', 'tubeHeight', 'tubeClosest'],
  },
  flame: {
    title: 'Flame',
    goal: 'Fill as much of the collimator lens as you can with the flame alone.',
    why: 'It must stay back from the slit, which it would overheat.',
    how: `Slide the flame along the rail. It stays at least ${DIM.flameClosest}\u202Fmm from the slit.`,
    sender: 'flame',
    moves: ['flame'],
    setup: ({ flame }) => ({ source: 'flame', distance: flame }),
    verdict: flameVerdict,
    railShown: DIM.railLength,
    heightShown: 32,
    flutters: true,
    scale: 'Heights are stretched.',
    sizes: [...COLLIMATOR_SIZES, 'flameWidth', 'flameHeight', 'flameClosest', 'railLength'],
  },
  condenser: {
    title: 'Condenser',
    goal: 'Put a sharp image of the flame on the slit, tall enough to cover it.',
    why: 'Then look through the slit: is the collimator lens filled?',
    how: `The flame stays ${CONDENSER_FLAME}\u202Fmm from the slit. Slide the condenser lens (focal length ${DIM.condenserF}\u202Fmm, ${DIM.condenserWidth}\u202Fmm wide).`,
    sender: 'condenser',
    moves: ['lens'],
    setup: ({ lens }) => condenserSetup(lens),
    verdict: condenserVerdict,
    railShown: DIM.railLength,
    heightShown: 17,
    flutters: true,
    scale: `${NOT_BRIGHTER} Only the flame’s blue cone is imaged. Heights are stretched.`,
    sizes: [...COLLIMATOR_SIZES, 'flameWidth', 'flameHeight', 'railLength', 'condenserF', 'condenserWidth', 'condenserClosest'],
  },
};
const isStep = (v) => typeof v === 'string' && Object.hasOwn(STEPS, v);

const PARTS = { tube: 'source', flame: 'source', lens: 'lens' }; // the part on the rail that each slider moves

const NOT_SIMULATED = 'A half-filled collimator lens dims the spectral lines, and blurs close ones because less of the prism’s width is used. This page doesn’t simulate that.';

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  step: { label: 'Step', unit: '' },
  tube: { label: 'Tube to slit', unit: 'mm' },
  flame: { label: 'Flame to slit', unit: 'mm' },
  lens: { label: 'Lens to slit', unit: 'mm' },
  collimatorLens: { label: 'Collimator lens', unit: '' },
  image: { label: 'Image on the slit', unit: '' },
};

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const howMuch = (v) => (v < 0.15 ? 'a thin strip' : v < 0.4 ? 'a small part' : v < 0.75 ? 'about half' : v < 0.9 ? 'most' : 'all');

function wedgeWords(sender, collimator, sent) {
  // Badly out of focus, a condenser wider than the wedge can still leave the collimator lens part dark.
  const when = sender === 'condenser' ? 'With a sharp image covering the slit, the collimator lens is filled when' : 'The collimator lens is filled when';
  if (collimator && sent) return `Yellow is the light the collimator lens can accept. Purple is the light the ${sender} can send through the slit. ${when} the purple wedge is at least as wide as the yellow one. Red shows the gaps.`;
  if (collimator) return `The shaded wedge is the light the collimator lens can accept. To fill that lens, the ${sender} must reach both edges of the wedge. Red shows the gaps.`;
  if (sent) return `The shaded wedge is the light the ${sender} can send through the slit. To fill the collimator lens, the wedge must reach both edges of that lens. Red shows the gaps.`;
  return '';
}

function rayWords(setup) {
  if (!setup.lens) return 'Strong rays pass through the slit and reach the collimator lens. Faint ones stop at the jaws.';
  const sharp = [SLIT_IMAGE.short, SLIT_IMAGE.covers].includes(slitImage(setup)), focus = imageFocusAt(setup);
  const meet = sharp ? 'They meet at the slit, so the image is sharp there.'
    : !focus ? 'Here they never meet.'
    : focus.beforeSlit > 0 ? 'They meet before the slit, at the black arrow, and have spread again by the time they get there.'
    : 'The jaws stop them before they can meet.';
  return `F marks the lens’s two foci. From the flame’s tip (orange), a ray that arrives parallel to the axis leaves through the far F, one through the near F leaves parallel, and one through the centre goes straight on. ${meet}${sharp ? ' Rays from the flame’s middle (blue) go on to the collimator lens. The slit is at that lens’s own focus, so they leave it parallel.' : ''}`;
}

/** The row of step buttons, as one Control: its value is the step's key. */
function stepButtons(onChoose) {
  let current = Object.keys(STEPS)[0];
  const buttons = Object.entries(STEPS).map(([key, s], i) => [key,
    h('button', { type: 'button', onclick: () => ctl.set(key) }, h('b', {}, String(i + 1)), ` ${s.title}`)]);
  const mark = () => { for (const [key, b] of buttons) b.setAttribute('aria-pressed', String(key === current)); };
  const el = h('div', { class: 'sp-steps', role: 'group', 'aria-label': 'Step' }, buttons.map(([, b]) => b));
  const ctl = createControl({ id: 'step', label: 'Step', el, get: () => current, set(v) {
    if (!isStep(v) || v === current) return;
    current = v;
    mark();
    onChoose();
  } });
  mark();
  return ctl;
}

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };
  const moved = () => { clearCheck(); changed(); };

  // ── Controls ──
  const distance = (key, { min, max }, step) => slider({ id: key, name: STATE_INFO[key].label, unit: 'mm', min, max, step, decimals: step < 1 ? 1 : 0, value: CONDENSER_START[key], onChange: moved });
  const layer = (key, name) => toggle({ id: key, name, value: true, onChange: changed, onHide: () => draw() });
  const ctl = {
    step: stepButtons(() => { showStep(); changed(); }),
    tube: distance('tube', { min: SOURCES.tube.closest, max: TUBE_RAIL }, 0.5),
    flame: distance('flame', { min: SOURCES.flame.closest, max: DIM.railLength }, 1),
    lens: distance('lens', CONDENSER_RANGE, 1),
    collimatorWedge: layer('collimatorWedge', 'Collimator’s wedge'),
    sentWedge: layer('sentWedge', 'Source’s wedge'), // named for the step's own sender on the page
    rays: layer('rays', 'Show the rays'),
    check: button({ id: 'check', name: 'Check', onClick: () => showCheck(step().verdict(setupNow())), onHide: () => clearCheck() }),
  };
  for (const key of ['collimatorWedge', 'sentWedge']) ctl[key].el.append(h('span', { class: `sp-swatch sp-${key}`, 'aria-hidden': 'true' }));

  let railPxPerMm = 1; // as last drawn: a part follows the pointer
  const movers = Object.keys(PARTS).map((key) => ({
    key,
    holder: h('div', {}, ctl[key].el), // hidden by the step; the Control's own hide is a Task's
    grip: dragPart({ slider: ctl[key], pxPerMm: () => railPxPerMm, step: key === 'tube' ? 0.5 : 1, toward: 'left' }),
  }));

  const step = () => STEPS[ctl.step.get()];
  const values = () => Object.fromEntries(movers.map(({ key }) => [key, ctl[key].get()]));
  const setupNow = () => step().setup(values());
  const shows = (key) => !ctl[key].isHidden() && ctl[key].get();
  const getState = () => ({ mode: id, step: ctl.step.get(), ...values(), collimatorLens: collimatorLens(setupNow()), image: slitImage(setupNow()) });

  // ── Layout ──
  const canvas = () => h('canvas', { class: 'sp-canvas', role: 'img' });
  const cv = { rail: canvas(), jaws: canvas(), through: canvas() };
  const goal = h('p', { class: 'sp-goal' });
  const how = h('p', { class: 'fw-hint' });
  const answer = h('p', { class: 'sp-answer', role: 'status', 'aria-label': 'Check' });
  const wedgeText = h('p', { class: 'sp-ray-text' });
  const rayText = h('p', { class: 'sp-ray-text' });
  const notes = h('p');
  const jawsBox = h('div', { class: 'sp-picture sp-jaws', 'data-display': 'jaws' },
    h('h3', {}, 'On the slit’s jaws'), h('div', { class: 'sp-cell' }, cv.jaws));
  const root = h('div', { class: 'fw-tool sp-tool', 'data-tool': 'spectrometer', 'data-mode': id },
    toolStylesheet(new URL('../spectrometer.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Move', how, ...movers.map((m) => m.holder)),
      section('Look', ctl.collimatorWedge.el, ctl.sentWedge.el, ctl.rays.el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display' },
        h('div', { class: 'sp-box' }, h('div', { class: 'sp-condenser' },
          h('div', { class: 'sp-head' }, ctl.step.el, goal, ctl.check.el, answer),
          h('div', { class: 'sp-cell sp-rail', 'data-display': 'rail' }, cv.rail, ...movers.map((m) => m.grip.el)),
          jawsBox,
          h('div', { class: 'sp-picture sp-through', 'data-display': 'through-slit' },
            h('h3', {}, 'Through the open slit: the collimator lens'), h('div', { class: 'sp-cell' }, cv.through)),
          h('div', { class: 'sp-foot' }, wedgeText, rayText, notes))))));
  container.append(root);

  function showCheck({ ok, text }) {
    answer.textContent = text;
    answer.toggleAttribute('data-ok', ok);
  }
  function clearCheck() { answer.textContent = ''; }

  function showStep() {
    const s = step();
    clearCheck();
    goal.replaceChildren(h('b', {}, 'Goal: '), `${s.goal} `, h('span', {}, s.why));
    how.textContent = s.how;
    for (const { key, holder, grip } of movers) holder.hidden = grip.el.hidden = !s.moves.includes(key);
    const name = `${capital(s.sender)}’s wedge`;
    ctl.sentWedge.el.querySelector('.fw-control-name').textContent = name;
    ctl.sentWedge.el.querySelector('input').setAttribute('aria-label', name);
    notes.textContent = `${NOT_SIMULATED} ${s.scale} ${assumedText(s.sizes)}`;
    jawsBox.hidden = !setupNow().lens;
    runFlicker();
  }

  // ── Drawing ──
  let colors = null;
  let flicker = 0;
  const scene = () => {
    const s = step();
    return { setup: setupNow(), moves: s.moves.map((key) => PARTS[key]), railShown: s.railShown, heightShown: s.heightShown,
      rays: shows('rays'), collimatorWedge: shows('collimatorWedge'), sentWedge: shows('sentWedge'), flicker };
  };
  function drawRailNow() {
    colors ??= readColors(root);
    const { pxPerMm, parts } = drawRail(penFor(cv.rail, colors), colors, scene());
    railPxPerMm = pxPerMm;
    for (const { key, grip } of movers) if (step().moves.includes(key)) grip.place(parts[PARTS[key]]);
  }
  function draw() {
    colors ??= readColors(root);
    const now = scene(), { source, distance: mm, lens } = now.setup, fill = collimatorFill(now.setup);
    // Before the canvases are measured: the words change their height.
    wedgeText.textContent = wedgeWords(step().sender, now.collimatorWedge, now.sentWedge);
    wedgeText.hidden = !wedgeText.textContent;
    rayText.textContent = rayWords(now.setup);
    rayText.hidden = !now.rays;
    drawRailNow();
    drawJaws(penFor(cv.jaws, colors), colors, now);
    drawThroughSlit(penFor(cv.through, colors), colors, now);
    cv.rail.setAttribute('aria-label', `The rail seen from ${lens ? 'the side' : 'above'}: the ${source} ${mm} mm from the slit, ${lens ? `the ${lens.width} mm lens ${lens.distance} mm from it, ` : ''}and the ${DIM.collimatorWidth} mm collimator lens ${DIM.collimatorF} mm behind it.`);
    cv.jaws.setAttribute('aria-label', `The slit’s jaws from the flame’s side. The flame’s image, upside down: ${slitImage(now.setup)}.`);
    cv.through.setAttribute('aria-label', `The collimator lens seen through the open slit. Light covers ${howMuch(fill.width)} of its width and ${howMuch(fill.height)} of its height.`);
  }
  function update() {
    draw();
    changes.emit(getState());
  }

  // The flame's gentle flutter, only while it is on show and the system allows motion.
  const lessMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const flutter = playLoop((dt, now) => {
    if (!cv.rail.offsetParent) return; // another Mode is open
    flicker = 0.6 * Math.sin(5.1 * now / 1000) + 0.4 * Math.sin(8.3 * now / 1000 + 1);
    drawRailNow();
  });
  function runFlicker() {
    const on = step().flutters && !lessMotion?.matches;
    if (on === flutter.running()) return;
    if (on) flutter.start();
    else { flutter.stop(); flicker = 0; }
  }
  const motionChanged = () => { runFlicker(); draw(); };
  lessMotion?.addEventListener('change', motionChanged);

  function restore(saved = {}) {
    quiet = true;
    try {
      ctl.step.set(saved?.step);
      for (const { key } of movers) if (readsAsNumber(saved?.[key])) ctl[key].set(Number(saved[key]));
      for (const key of ['collimatorWedge', 'sentWedge', 'rays']) if (typeof saved?.[key] === 'boolean') ctl[key].set(saved[key]);
    } finally {
      quiet = false;
    }
    update();
  }

  const stopResizing = Object.values(cv).map((c) => redrawOnResize(c, draw)); // the text around them changes their size too
  showStep();
  restore(setup);
  document.fonts?.ready.then(() => { if (root.isConnected) draw(); });

  const display = (did, label, canvasEl) => ({ id: did, label, snapshot: canvasSnapshot(canvasEl, draw) });
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry(ctl),
    displays: [
      display('rail', 'The rail', cv.rail),
      display('jaws', 'On the slit’s jaws', cv.jaws),
      display('through-slit', 'Through the open slit', cv.through),
    ],
    serialize: () => ({ step: ctl.step.get(), ...values(),
      ...Object.fromEntries(['collimatorWedge', 'sentWedge', 'rays'].map((key) => [key, ctl[key].get()])) }),
    restore,
    resize() { colors = null; draw(); },
    destroy() {
      flutter.stop();
      lessMotion?.removeEventListener('change', motionChanged);
      for (const stop of stopResizing) stop();
      changes.clear();
      root.remove();
    },
  };
}
