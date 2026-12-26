// Spectrometer Tool, Focus and align Mode: the instrument from the side, one part moved per step.
// So far it has the first step, the eyepiece: slide it in from nearly pulled out until the Cross
// hairs are sharp, and stop where the eye is relaxed rather than straining.
//
// Setup: { step, eyepiece } (any subset).
// State (state.snapshot(), each with a label and unit in describe()): mode ('focus'), step (a key
//   of STEPS: 'eyepiece'), eyepiece (mm on its scale: 0 pushed in, DIM.eyepieceTravel pulled out)
//   and eyepieceFocus, in words (the engine's FOCUS: 'blurred', 'in focus', 'sharp, but the eye is
//   straining').
// Controls: 'eyepiece' (slider "Eyepiece (L)", also dragged in the close-up, 65 px per mm: the
//   slider's lock and hide cover both); 'rays' (toggle "Show the rays"), a Revealable layer:
//   unticked or hidden, the light, the eye's label and the words about the light go, and the
//   instrument stays; 'check' (button "Check"), which answers in words. Its answer clears when a
//   part moves, and goes with the button when an Activity hides it.
// Displays: 'cutaway' (the whole instrument), 'close-up' (the end being adjusted) and 'view' (what
//   the eye sees), drawn by ./focus-draw.js. The legend under the cutaway names the letters that
//   the two drawings used.
// serialize() is { step, eyepiece, rays }; restore() ignores what it can't read, clamps, and
//   reports once.
//
// The optics are the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, section, slider, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, redrawOnResize } from '../../../framework/v1/canvas.js';
import { assumedText, crossHairs, DIM, eyepieceFocus, eyepieceLight, eyepieceVerdict, EYEPIECE_START } from '../engine.js';
import { penFor, readColors } from '../draw.js';
import { dragPart } from '../drag-part.js';
import { drawCloseUp, drawCutaway, drawView } from './focus-draw.js';

export const id = 'focus';
export const title = 'Focus and align';
export const setupKeys = ['step', 'eyepiece'];

const STEPS = {
  eyepiece: {
    goal: 'Make the cross hairs sharp with your eye relaxed.',
    why: 'Everything after this is judged against them.',
    how: 'Slide the eyepiece (L) in, from nearly pulled out.',
    rays: 'The lamp lights the cross hairs by way of the slanted mirror (G). Light from them (orange) goes through the eyepiece to your eye. A relaxed eye needs it to arrive parallel.',
    notes: 'A card in front of the prism keeps its reflection out of view.',
  },
};
const isStep = (v) => typeof v === 'string' && Object.hasOwn(STEPS, v);

const STEP_MM = 0.01;
const EYEPIECE_PX_PER_MM = 65;

// The manual's letters, in the legend's order: from the eye to the slit.
const PARTS = { L: 'eyepiece', H: 'eye lens', G: 'slanted mirror', F: 'field lens', E: 'cross hairs',
  M: 'focusing ring', D: 'telescope objective', C: 'prism', B: 'collimator lens', A: 'slit' };

// The sizes this page depends on, marked while they are assumed.
const SIZES = ['objectiveF', 'collimatorF', 'eyepieceF', 'eyepieceTravel', 'objectiveToFace', 'objectiveToCollimator'];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  step: { label: 'Step', unit: '' },
  eyepiece: { label: 'Eyepiece (L)', unit: 'mm' },
  eyepieceFocus: { label: 'Eyepiece focus', unit: '' },
};

export function mount(container, setup = {}) {
  let step = isStep(setup?.step) ? setup.step : 'eyepiece';
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  // ── Controls ──
  const ctl = {
    eyepiece: slider({ id: 'eyepiece', name: 'Eyepiece (L)', unit: 'mm', min: 0, max: DIM.eyepieceTravel, step: STEP_MM,
      decimals: 2, value: readsAsNumber(setup?.eyepiece) ? Number(setup.eyepiece) : EYEPIECE_START.eyepiece,
      reset: EYEPIECE_START.eyepiece, onChange: () => { clearCheck(); changed(); } }),
    rays: toggle({ id: 'rays', name: 'Show the rays', value: true, onChange: changed, onHide: () => draw() }),
    check: button({ id: 'check', name: 'Check', onClick: () => showCheck(eyepieceVerdict(out())),
      onHide: () => clearCheck() }),
  };
  const grip = dragPart({ slider: ctl.eyepiece, pxPerMm: EYEPIECE_PX_PER_MM, step: STEP_MM, toward: 'left' });

  const out = () => ctl.eyepiece.get() - EYEPIECE_START.relaxed; // mm out from the relaxed setting
  const raysShown = () => !ctl.rays.isHidden() && ctl.rays.get();
  const getState = () => ({ mode: id, step, eyepiece: ctl.eyepiece.get(), eyepieceFocus: eyepieceFocus(out()) });

  // ── Layout ──
  const canvas = () => h('canvas', { class: 'sp-canvas', role: 'img' });
  const cv = { cutaway: canvas(), closeUp: canvas(), view: canvas() };
  const goal = h('p', { class: 'sp-goal' });
  const how = h('p', { class: 'fw-hint' });
  const answer = h('p', { class: 'sp-answer', role: 'status', 'aria-label': 'Check' });
  const legend = h('ul', { class: 'sp-legend', 'aria-label': 'What the letters name' });
  const rayText = h('p', { class: 'sp-ray-text' });
  const notes = h('p');
  const root = h('div', { class: 'fw-tool sp-tool', 'data-tool': 'spectrometer', 'data-mode': id },
    toolStylesheet(new URL('../spectrometer.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Adjust', how, ctl.eyepiece.el),
      section('Look', ctl.rays.el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display' },
        h('div', { class: 'sp-box' }, h('div', { class: 'sp-focus' },
          h('div', { class: 'sp-head' }, goal, ctl.check.el, answer),
          h('div', { class: 'sp-cell sp-cutaway', 'data-display': 'cutaway' }, cv.cutaway),
          legend,
          h('div', { class: 'sp-cell sp-close-up', 'data-display': 'close-up' }, cv.closeUp, grip.el),
          h('div', { class: 'sp-cell sp-view', 'data-display': 'view' }, cv.view),
          h('div', { class: 'sp-foot' }, rayText, notes))))));
  container.append(root);

  function showCheck({ ok, text }) {
    answer.textContent = text;
    answer.toggleAttribute('data-ok', ok);
  }
  function clearCheck() { answer.textContent = ''; }

  function showStep() {
    const s = STEPS[step];
    goal.replaceChildren(h('b', {}, 'Goal: '), `${s.goal} `, h('span', {}, s.why));
    how.textContent = s.how;
    rayText.textContent = s.rays;
    notes.textContent = `${s.notes} Movements are drawn too large, and the parts aren’t to scale. ${assumedText(SIZES)}`;
  }

  let named = ''; // the letters the legend now names
  function nameLetters(letters) {
    const list = Object.keys(PARTS).filter((ch) => letters.includes(ch));
    if (list.join('') === named) return;
    named = list.join('');
    legend.replaceChildren(...list.map((ch) => h('li', {}, h('b', {}, ch), ` ${PARTS[ch]}`)));
  }

  // ── Drawing ──
  let colors = null;
  function draw() {
    colors ??= readColors(root);
    const eyepiece = crossHairs(out());
    const scene = { out: out(), eyepiece, focus: eyepieceFocus(out()), rays: raysShown() };
    rayText.hidden = !scene.rays; // before the canvases are measured: it changes their height
    const pens = { cutaway: penFor(cv.cutaway, colors), closeUp: penFor(cv.closeUp, colors), view: penFor(cv.view, colors) };
    drawCutaway(pens.cutaway, colors, scene);
    grip.place(drawCloseUp(pens.closeUp, colors, scene));
    drawView(pens.view, colors, scene);
    nameLetters([...pens.cutaway.letters(), ...pens.closeUp.letters()]);
    cv.cutaway.setAttribute('aria-label', 'The spectrometer from the side, cut open: the telescope faces the prism, with a card between them. This step moves the eyepiece, L.');
    cv.closeUp.setAttribute('aria-label', `Close-up of the eyepiece end, cut open${scene.rays
      ? `. Light reaches the eye ${eyepieceLight(out()).light}.` : ', without the light.'}`);
    cv.view.setAttribute('aria-label', `Eyepiece view. The cross hairs look ${eyepiece.sharp ? 'sharp' : 'blurred'}.`);
  }
  function update() {
    draw();
    changes.emit(getState());
  }
  const recolor = () => { colors = null; draw(); };

  const stopResizing = Object.values(cv).map((c) => redrawOnResize(c, draw)); // the text around them changes their size too
  showStep();
  update();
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
      display('cutaway', 'The instrument from the side', cv.cutaway),
      display('close-up', 'Close-up of the end being adjusted', cv.closeUp),
      display('view', 'Eyepiece view', cv.view),
    ],
    serialize: () => ({ step, eyepiece: ctl.eyepiece.get(), rays: ctl.rays.get() }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (isStep(saved?.step)) { step = saved.step; showStep(); }
        if (readsAsNumber(saved?.eyepiece)) ctl.eyepiece.set(Number(saved.eyepiece));
        if (typeof saved?.rays === 'boolean') ctl.rays.set(saved.rays);
      } finally {
        quiet = false;
      }
      update();
    },
    resize: recolor,
    destroy() {
      for (const stop of stopResizing) stop();
      changes.clear();
      root.remove();
    },
  };
}
