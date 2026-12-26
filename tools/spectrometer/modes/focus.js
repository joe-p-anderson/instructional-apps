// Spectrometer Tool, Focus and align Mode: the instrument from the side, one part moved per step.
// All steps are open from the start; each states its goal and moves its own part, with the others
// locked.
//   eyepiece    slide it in from nearly pulled out until the Cross hairs are sharp, and stop where
//               the eye is relaxed rather than straining
//   telescope   turn the ring M until the Reflection from the prism face is sharp and then still
//               when the eye moves: Auto-collimation
//   collimator  the prism is gone and the telescope faces the collimator: slide the slit, A, until
//               its image is sharp and still. Only a telescope in focus then means a parallel beam
//
// Setup: any subset of setupKeys. Without a seed the Mode picks one at random; the seed and the
//   start give where the parts stand, unless the Setup places them.
// State (state.snapshot(), each with a label and unit in describe()): mode ('focus'), step (a key
//   of STEPS), eyepiece, telescope and collimator (mm on their scales, 0 to their travel in DIM),
//   eye (mm sideways, + right; while it rocks, where it was last left), card (true: the student's
//   card blocks the light, in the telescope step), start (which start this is, from 1), seed, and in
//   words (the engine's FOCUS) eyepieceFocus, telescopeFocus and collimatorFocus. The last two don't
//   depend on the eyepiece. The collimator's is what the student sees through the telescope as it is
//   set: a parallel beam needs the telescope in focus too.
// Controls:
//   'step'                      the row of step buttons
//   'eyepiece', 'telescope', 'collimator'
//                               sliders (part-slider.js), also dragged in the close-up, 65, 80 and
//                               130 px per mm. Locked outside their step, whatever a Task or page
//                               unlocks
//   'eye'                       slider, also the eye dragged under the eyepiece view
//   'rock'                      toggle: the eye rocks by itself. Moving the eye stops it. Saved, but
//                               not started from a save when the system asks for reduced motion
//   'card'                      toggle, telescope step
//   'rays'                      toggle, a Revealable layer: unticked or hidden, the light, the image
//                               and focal-plane marks, the lines of sight, the words about the eye
//                               and the light go, and the instrument stays
//   'new-start'                 button: the next start of this seed, back at the eyepiece step
//   'check'                     button: answers in words. Its answer clears when a part, the card or
//                               the step changes, and goes with the button when an Activity hides it
// Displays: 'cutaway' (the whole instrument), 'close-up' (the end being adjusted) and 'view' (what
//   the eye sees), drawn by ./focus-draw.js. The legend under the cutaway names the letters that
//   the two drawings used.
// serialize() is State's values without the words, with rays and rock; restore() ignores what it
//   can't read, clamps, and reports once.
//
// To add a step: give it an entry in STEPS and its part a partSlider and a grip; draw its start in
// ../starts.js. The optics are the engine's (../engine.js).

import { controlRegistry } from '../../../framework/v1/control.js';
import { fixed, sig } from '../../../framework/v1/format.js';
import { createEmitter, readsAsNumber } from '../../../framework/v1/tool.js';
import { button, h, section, toggle, toolStylesheet } from '../../../framework/v1/ui-kit.js';
import { canvasSnapshot, redrawOnResize } from '../../../framework/v1/canvas.js';
import { assumedText, beamFocus, beamIsParallel, collimatorFocus, collimatorVerdict, crossHairs, DIM, drawnSlide, drawStart, eyepieceFocus,
  eyepieceLight, eyepieceVerdict, FOCUS, imageFocus, PARALLAX_TIMES, reflectionGap, SCALE_STEP, seenImage, slitGap, telescopeFocus,
  telescopeVerdict } from '../engine.js';
import { penFor, readColors } from '../draw.js';
import { dragPart } from '../drag-part.js';
import { partSlider } from '../part-slider.js';
import { reducedMotion, rockingEye } from '../rocking-eye.js';
import { stepButtons } from '../step-buttons.js';
import { drawCloseUp, drawCutaway, drawView, sightLinesFit } from './focus-draw.js';

export const id = 'focus';
export const title = 'Focus and align';
export const setupKeys = ['step', 'seed', 'start', 'eyepiece', 'telescope', 'collimator', 'eye', 'card'];

const linesOfSight = (image) => ` The two lines of sight, black to the cross hairs and dashed to the ${image}, are drawn as if your eye had moved up or down.`;
const sliding = (whose) => `${whose} sliding is drawn ${PARALLAX_TIMES} times too large, less when far out of focus.`;
function beamText(epsilon) {
  if (beamIsParallel(epsilon)) return 'Between the collimator and the telescope, the beam is parallel.';
  const meets = beamFocus(epsilon), away = `${sig(Math.abs(meets) / 1000, 2)}\u202Fm away`;
  return `The beam isn’t parallel. ${meets < 0 ? `It spreads, as if from a point ${away}.` : `It narrows toward a point ${away}.`}`;
}

// Each step's words. `moves` is the Control its close-up drags; `part` names it for a screen
// reader; `rays` (from the scene) goes with the rays; `check` is Check's answer.
const STEPS = {
  eyepiece: {
    title: 'Eyepiece', moves: 'eyepiece', part: 'the eyepiece, L',
    goal: 'Make the cross hairs sharp with your eye relaxed.',
    why: 'Everything after this is judged against them.',
    how: 'Slide the eyepiece (L) in, from nearly pulled out.',
    rays: () => 'The lamp lights the cross hairs by way of the slanted mirror (G). Light from them (orange) goes through the eyepiece to your eye. A relaxed eye needs it to arrive parallel.',
    notes: 'A card in front of the prism keeps its reflection out of view.',
    check: ({ out }) => eyepieceVerdict(out),
  },
  telescope: {
    title: 'Telescope', moves: 'telescope', part: 'the focusing ring, M',
    goal: 'Make the reflected cross hairs sharp, and still when you move your eye.',
    why: 'The telescope is then set for parallel light.',
    how: 'Turn the focusing ring (M). It moves the cross hairs and the eyepiece together.',
    rays: ({ card, sightLines }) => (card
      ? 'Light from the cross hairs (orange) stops at the card, so nothing comes back.'
      : `Light from the cross hairs (orange) goes out, reflects from the prism face, and comes back to a focus (blue, dashed). Bring that focus onto the cross hairs.${sightLines ? linesOfSight('reflection') : ''}`),
    notes: `The reflection sits a little low because the telescope isn’t squared yet. ${sliding('Its')}`,
    check: telescopeVerdict,
  },
  collimator: {
    title: 'Collimator', moves: 'collimator', part: 'the slit, A',
    goal: 'Without touching the telescope, make the slit sharp and still.',
    why: 'The collimator’s beam is then parallel.',
    how: 'Slide the slit (A) in or out on its draw tube.',
    rays: ({ epsilon, sightLines }) => `${beamText(epsilon)}${sightLines ? linesOfSight('slit’s image') : ''}`,
    notes: `The prism is off the table, and the telescope looks straight at the slit. ${sliding('The slit’s')}`,
    check: collimatorVerdict,
  },
};

const PX_PER_MM = { eyepiece: 65, telescope: 80, collimator: 130 }; // pointer travel for 1 mm
const EYE = { max: 2, step: 0.1, pxPerMm: 48, middle: 120, w: 46, h: 30 }; // mm, then px on its track

// The manual's letters, in the legend's order: from the eye to the slit.
const PARTS = { L: 'eyepiece', H: 'eye lens', G: 'slanted mirror', F: 'field lens', E: 'cross hairs',
  M: 'focusing ring', D: 'telescope objective', C: 'prism', B: 'collimator lens', A: 'slit' };

// The sizes this page depends on, marked while they are assumed.
const SIZES = ['objectiveF', 'collimatorF', 'eyepieceF', 'eyepieceTravel', 'telescopeTravel', 'collimatorTravel', 'slitHeight', 'objectiveToFace', 'objectiveToCollimator'];

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  step: { label: 'Step', unit: '' },
  eyepiece: { label: 'Eyepiece (L)', unit: 'mm' },
  telescope: { label: 'Ring (M)', unit: 'mm' },
  collimator: { label: 'Slit (A)', unit: 'mm' },
  eye: { label: 'Eye position', unit: 'mm' },
  card: { label: 'Card blocks the light', unit: '' },
  start: { label: 'Start', unit: '' },
  seed: { label: 'Seed', unit: '' },
  eyepieceFocus: { label: 'Eyepiece focus', unit: '' },
  telescopeFocus: { label: 'Telescope focus', unit: '' },
  collimatorFocus: { label: 'Collimator focus', unit: '' },
};

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
const isWhole = (v, least) => readsAsNumber(v) && Number.isSafeInteger(Number(v)) && Number(v) >= least;

export function mount(container, setup = {}) {
  setup ??= {};
  const changes = createEmitter();
  let batches = 0;
  /** Everything fn changes, reported once. */
  function batch(fn) {
    batches += 1;
    try { fn(); } finally { batches -= 1; }
    changed();
  }
  const changed = () => { if (!batches) update(); };

  let seed = isWhole(setup.seed, 0) ? Number(setup.seed) : randomSeed();
  let startNo = isWhole(setup.start, 1) ? Number(setup.start) : 1;
  let start = drawStart(seed, startNo);

  // ── Controls ──
  const isStep = (key) => ctl.step.get() === key;
  const usesImage = () => !isStep('eyepiece'); // steps that judge an image, and so the parallax
  const movingPart = (key, name, travel) => partSlider({ id: key, name, unit: 'mm', min: 0, max: travel, step: SCALE_STEP, decimals: 2,
    value: start.at[key], active: () => STEPS[ctl.step.get()].moves === key, onChange: () => { clearCheck(); changed(); } });
  const ctl = {};
  ctl.step = stepButtons({ steps: STEPS, value: setup.step, onChange: () => { showStep(); changed(); } });
  ctl.eyepiece = movingPart('eyepiece', 'Eyepiece (L)', DIM.eyepieceTravel);
  ctl.telescope = movingPart('telescope', 'Ring (M)', DIM.telescopeTravel);
  ctl.collimator = movingPart('collimator', 'Slit (A)', DIM.collimatorTravel);
  ctl.eye = partSlider({ id: 'eye', name: 'Eye position', unit: 'mm', min: -EYE.max, max: EYE.max, step: EYE.step, decimals: 1,
    value: 0, active: usesImage, onChange: () => { letGo(); changed(); }, onHide: () => draw() });
  ctl.card = toggle({ id: 'card', name: 'Block the light with a card', onChange: () => { clearCheck(); changed(); } });
  ctl.rays = toggle({ id: 'rays', name: 'Show the rays', value: true, onChange: changed, onHide: () => { showLook(); draw(); } });
  ctl['new-start'] = button({ id: 'new-start', name: 'New start', onClick: () => batch(newStart) });
  ctl.check = button({ id: 'check', name: 'Check', onClick: () => showCheck(STEPS[ctl.step.get()].check(scene())), onHide: () => { clearCheck(); answer.hidden = ctl.check.isHidden(); } });
  ctl.rock = toggle({ id: 'rock', name: 'Rock your eye while you adjust', onChange: () => batch(holdOrRock), onHide: () => { holdOrRock(); draw(); } });
  const grips = Object.fromEntries([['eyepiece', 'left'], ['telescope', 'up'], ['collimator', 'right']].map(([key, toward]) =>
    [key, dragPart({ slider: ctl[key], pxPerMm: PX_PER_MM[key], step: SCALE_STEP, toward })]));
  const eyeGrip = dragPart({ slider: ctl.eye, pxPerMm: EYE.pxPerMm, step: EYE.step, toward: 'right', onGrab: () => { if (rocker.at() !== null) ctl.rock.set(false); } });

  // ── The rocking eye ──
  const rocker = rockingEye({ onMove: () => { if (root.getClientRects().length) draw(); } });
  const eyeAt = () => rocker.at() ?? ctl.eye.get();
  /** Follows the toggle and the step. Stopped by its toggle, the eye stays where it was. */
  function holdOrRock() {
    const at = rocker.at();
    if (ctl.rock.get() && !ctl.rock.isHidden() && usesImage()) return rocker.start(ctl.eye.get());
    rocker.stop();
    if (at !== null && !ctl.rock.get()) ctl.eye.set(Number(at.toFixed(1)));
  }
  /** The student has put the eye somewhere: it stops rocking, there. */
  function letGo() {
    if (!ctl.rock.get()) return;
    rocker.stop();
    batches += 1; // the eye's own change reports it
    try { ctl.rock.set(false); } finally { batches -= 1; }
  }

  // ── Starts ──
  function begin(newSeed, n) {
    seed = newSeed; startNo = n;
    start = drawStart(seed, startNo);
    for (const [key, at] of Object.entries(start.at)) ctl[key].renew(at, at);
  }
  function newStart() {
    begin(seed, startNo + 1);
    ctl.card.set(false);
    if (!ctl.rock.get()) ctl.eye.set(0);
    ctl.step.set(Object.keys(STEPS)[0]);
    clearCheck();
  }
  function place(saved) {
    for (const key of ['eyepiece', 'telescope', 'collimator', 'eye']) if (readsAsNumber(saved[key])) ctl[key].set(Number(saved[key]));
    if (typeof saved.card === 'boolean') ctl.card.set(saved.card);
  }

  // ── State ──
  const out = () => ctl.eyepiece.get() - start.focus.eyepiece; // mm out from the relaxed setting
  const delta = () => ctl.telescope.get() - start.focus.telescope; // the Cross hairs, mm outside the focal plane
  const epsilon = () => ctl.collimator.get() - start.focus.collimator; // the slit, mm outside the collimator's focal plane
  const getState = () => ({
    mode: id, step: ctl.step.get(), eyepiece: ctl.eyepiece.get(), telescope: ctl.telescope.get(), collimator: ctl.collimator.get(),
    eye: ctl.eye.get(), card: ctl.card.get(), start: startNo, seed,
    eyepieceFocus: eyepieceFocus(out()), telescopeFocus: telescopeFocus(delta()), collimatorFocus: collimatorFocus(epsilon(), delta()),
  });

  /** What the pictures and the words are made from; ./focus-draw.js says what each part means. */
  function scene() {
    const step = ctl.step.get(), eye = usesImage() ? eyeAt() : 0;
    const atSlit = step === 'collimator';
    const card = step === 'eyepiece' || (step === 'telescope' && ctl.card.get());
    const gap = atSlit ? slitGap(epsilon(), delta()) : reflectionGap(delta());
    const rays = !ctl.rays.isHidden() && ctl.rays.get();
    const image = card ? null : { of: atSlit ? 'slit' : 'reflection', gap, ...seenImage(out(), gap), slide: drawnSlide(eye, gap) };
    return { step, out: out(), delta: delta(), epsilon: epsilon(), turned: ctl.telescope.get(), eyepiece: crossHairs(out()),
      focus: eyepieceFocus(out()), image, card, eye, rays, sightLines: rays && image !== null && sightLinesFit(out(), delta(), gap) && (rocker.at() !== null || Math.abs(eye) > 0.05) };
  }

  // ── Layout ──
  const canvas = () => h('canvas', { class: 'sp-canvas', role: 'img' });
  const cv = { cutaway: canvas(), closeUp: canvas(), view: canvas() };
  const goal = h('p', { class: 'sp-goal' });
  const how = h('p', { class: 'fw-hint' });
  const answer = h('p', { class: 'sp-answer', role: 'status', 'aria-label': 'Check' });
  const legend = h('ul', { class: 'sp-legend', 'aria-label': 'What the letters name' });
  const rayText = h('p', { class: 'sp-ray-text' });
  const notes = h('p');
  const eyeSection = section('Eye', ctl.eye.el);
  const cardBox = h('div', {}, ctl.card.el);
  const lookSection = section('Look', cardBox, ctl.rays.el);
  const eyeTrack = h('div', {}, h('div', { class: 'sp-track' }, eyeGrip.el), 'Drag your eye sideways');
  const eyeBox = h('div', { class: 'sp-eye' }, eyeTrack, ctl.rock.el);
  const closeUpCell = h('div', { class: 'sp-cell sp-close-up', 'data-display': 'close-up' }, cv.closeUp, Object.values(grips).map((g) => g.el));
  const root = h('div', { class: 'fw-tool sp-tool', 'data-tool': 'spectrometer', 'data-mode': id },
    toolStylesheet(new URL('../spectrometer.css', import.meta.url)),
    h('aside', { class: 'fw-controls' },
      section('Adjust', how, ctl.eyepiece.el, ctl.telescope.el, ctl.collimator.el),
      eyeSection,
      lookSection,
      section('Practise', ctl['new-start'].el)),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display' },
        h('div', { class: 'sp-box' }, h('div', { class: 'sp-focus' },
          h('div', { class: 'sp-head' }, ctl.step.el, goal, ctl.check.el, answer),
          h('div', { class: 'sp-cell sp-cutaway', 'data-display': 'cutaway' }, cv.cutaway),
          legend,
          closeUpCell,
          h('div', { class: 'sp-cell sp-view', 'data-display': 'view' }, cv.view),
          eyeBox,
          h('div', { class: 'sp-foot' }, rayText, notes))))));
  container.append(root);

  function showCheck({ ok, text }) {
    answer.textContent = text;
    answer.toggleAttribute('data-ok', ok);
  }
  function clearCheck() { answer.textContent = ''; }

  /** The card and the rays: no heading over nothing. */
  function showLook() { lookSection.hidden = cardBox.hidden && ctl.rays.isHidden(); }

  /** What changes with the step, and not with the parts. */
  function showStep() {
    const s = STEPS[ctl.step.get()];
    goal.replaceChildren(h('b', {}, 'Goal: '), `${s.goal} `, h('span', {}, s.why));
    how.textContent = s.how;
    notes.textContent = `${s.notes} Movements are drawn too large, and the parts aren’t to scale. ${assumedText(SIZES)}`;
    for (const c of [ctl.eyepiece, ctl.telescope, ctl.collimator, ctl.eye]) c.sync();
    for (const [key, grip] of Object.entries(grips)) {
      grip.el.hidden = key !== s.moves;
      ctl[key].el.toggleAttribute('data-active', key === s.moves);
    }
    eyeSection.hidden = !usesImage();
    eyeBox.toggleAttribute('data-off', !usesImage());
    cardBox.hidden = !isStep('telescope');
    showLook();
    closeUpCell.toggleAttribute('data-split', isStep('collimator'));
    holdOrRock();
    clearCheck();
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
    const s = scene();
    const step = STEPS[s.step];
    rayText.hidden = !s.rays; // these before the canvases are measured: they change their height
    rayText.textContent = step.rays(s);
    eyeTrack.hidden = ctl.eye.isHidden();
    eyeGrip.place({ x: EYE.middle + s.eye * EYE.pxPerMm - EYE.w / 2, y: 2, w: EYE.w, h: EYE.h });
    const pens = { cutaway: penFor(cv.cutaway, colors), closeUp: penFor(cv.closeUp, colors), view: penFor(cv.view, colors) };
    drawCutaway(pens.cutaway, colors, s);
    grips[step.moves].place(drawCloseUp(pens.closeUp, colors, s));
    drawView(pens.view, colors, s);
    nameLetters([...pens.cutaway.letters(), ...pens.closeUp.letters()]);
    cv.cutaway.setAttribute('aria-label', `The spectrometer from the side, cut open: ${s.step === 'collimator' ? 'the prism is removed and the telescope faces the collimator' : `the telescope faces the prism${s.card ? ', with a card between them' : ''}`}. This step moves ${step.part}.`);
    cv.closeUp.setAttribute('aria-label', `Close-up of the eyepiece end${s.step === 'collimator' ? ' and of the slit' : ''}, cut open${s.rays ? `. ${lightText(s)}` : ', without the light.'}`);
    cv.view.setAttribute('aria-label', viewText(s));
  }
  function lightText(s) {
    if (s.step === 'eyepiece') return `Light reaches the eye ${eyepieceLight(s.out).light}.`;
    if (!s.image) return 'No light comes back from the prism.';
    return `The ${s.image.of === 'slit' ? 'slit’s image' : 'reflection'} is ${imageFocus(s.image.gap) === FOCUS.inFocus ? 'at the cross hairs' : `on the ${s.image.gap > 0 ? 'objective’s' : 'eye’s'} side of the cross hairs`}.`;
  }
  function viewText({ eyepiece, image, eye }) {
    const look = ({ sharp }) => (sharp ? 'sharp' : 'blurred');
    const hairs = `The cross hairs look ${look(eyepiece)}.`;
    if (!image) return `Eyepiece view. ${hairs}`;
    const side = (v, small) => (Math.abs(v) < small ? null : v < 0 ? 'left' : 'right');
    const rocking = rocker.at() !== null;
    const where = rocking ? 'rocking from side to side' : side(eye, 0.05) ? `${fixed(Math.abs(eye), 1)}\u202Fmm to the ${side(eye, 0.05)}` : 'centred';
    const slid = rocking ? (imageFocus(image.gap) === FOCUS.inFocus ? 'and stays still' : 'and slides from side to side')
      : side(image.slide, 0.02) ? `to the ${side(image.slide, 0.02)} of the vertical cross hair` : 'in line with the vertical cross hair';
    return `Eyepiece view, eye ${where}. ${hairs} The ${image.of} looks ${look(image)}, ${slid}.`;
  }
  function update() {
    draw();
    changes.emit(getState());
  }
  const recolor = () => { colors = null; draw(); };

  colors = readColors(root);
  eyeGrip.el.append(eyeIcon(colors));
  const stopResizing = Object.values(cv).map((c) => redrawOnResize(c, draw)); // the text around them changes their size too
  batch(() => { showStep(); place(setup); });
  document.fonts?.ready.then(() => { if (root.isConnected) draw(); });
  // A seed picked here is news to the page: report it once the page is listening, so that autosave
  // keeps even a start that nothing has touched yet.
  if (!isWhole(setup.seed, 0)) queueMicrotask(() => changes.emit(getState()));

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
    serialize() {
      const { step, eyepiece, telescope, collimator, eye, card } = getState();
      return { step, seed, start: startNo, eyepiece, telescope, collimator, eye, card, rays: ctl.rays.get(), rock: ctl.rock.get() };
    },
    restore(saved) {
      saved ??= {};
      batch(() => {
        if (isWhole(saved.seed, 0)) begin(Number(saved.seed), isWhole(saved.start, 1) ? Number(saved.start) : 1);
        ctl.step.set(saved.step);
        place(saved);
        if (typeof saved.rays === 'boolean') ctl.rays.set(saved.rays);
        if (typeof saved.rock === 'boolean') ctl.rock.set(saved.rock && !reducedMotion());
        clearCheck();
      });
    },
    resize: recolor,
    destroy() {
      rocker.stop();
      for (const stop of stopResizing) stop();
      changes.clear();
      root.remove();
    },
  };
}

function eyeIcon({ paper, ink, blue }) {
  const box = h('span', { html: `<svg viewBox="0 0 46 30"><path d="M2 15Q23 -8 44 15Q23 38 2 15Z" fill="${paper}" stroke="${ink}" stroke-width="2"/><circle cx="23" cy="15" r="9" fill="${blue}"/><circle cx="23" cy="15" r="4.5" fill="${ink}"/></svg>` });
  return box.firstElementChild;
}
