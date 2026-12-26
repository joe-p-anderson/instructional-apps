// Spectrometer Tool: a part of the instrument dragged in a Display, and its slider, as one Control
// (DOM). The slider is the Control and the keyboard's way in; the grip is a box over the drawn part.
//
//   dragPart({ slider, pxPerMm, step, toward, onGrab }) -> { el, place({ x, y, w, h }) }
//     slider    the part's kit slider Control (its get, set and isLocked)
//     pxPerMm   pointer travel for 1 mm: geared, so the part moves less than the pointer; or a
//               function giving it, for a part that follows the pointer on a scale that can change
//     step      the slider's step, mm
//     toward    'left' | 'right' | 'up': the way the pointer goes to raise the value
//     onGrab    optional, called as a drag begins, before the slider's value is read
//     el        the grip; put it in the Display's positioned box, and place() it, in CSS px from
//               that box, on each draw
//   Pointing at, focusing or dragging either one marks both with data-hot (styled in
//   spectrometer.css). A locked or hidden slider can't be dragged.

import { h } from '../../framework/v1/ui-kit.js';

const ALONG = { left: (dx) => -dx, right: (dx) => dx, up: (dx, dy) => -dy };

export function dragPart({ slider, pxPerMm, step, toward, onGrab = () => {} }) {
  const el = h('div', { class: 'sp-grip', 'aria-hidden': 'true', 'data-toward': toward });
  const along = ALONG[toward];
  const fixed = () => slider.isLocked() || slider.isHidden();
  const travel = typeof pxPerMm === 'function' ? pxPerMm : () => pxPerMm;
  const onStep = (v) => Number((Math.round(v / step) * step).toFixed(6));
  let drag = null; // { x, y, v }: the pointer when last seen, and the value before rounding

  const on = { pointer: false, focus: false };
  function mark(change) {
    Object.assign(on, change);
    const hot = !fixed() && (on.pointer || on.focus || drag !== null);
    el.toggleAttribute('data-hot', hot);
    slider.el.toggleAttribute('data-hot', hot);
  }
  for (const target of [el, slider.el]) {
    target.addEventListener('pointerenter', () => mark({ pointer: true }));
    target.addEventListener('pointerleave', () => mark({ pointer: false }));
  }
  slider.el.addEventListener('focusin', () => mark({ focus: true }));
  slider.el.addEventListener('focusout', () => mark({ focus: false }));

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || fixed()) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    onGrab();
    drag = { x: e.clientX, y: e.clientY, v: slider.get() };
    mark();
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || fixed()) return;
    drag.v += along(e.clientX - drag.x, e.clientY - drag.y) / travel();
    drag.x = e.clientX; drag.y = e.clientY;
    const v = onStep(drag.v);
    if (v === slider.get()) return;
    slider.set(v);
    if (slider.get() !== v) drag.v = slider.get(); // stopped at an end: turning back moves it at once
  });
  for (const end of ['pointerup', 'pointercancel']) el.addEventListener(end, () => { drag = null; mark(); });

  return {
    el,
    place({ x, y, w, h: height }) {
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${height}px` });
    },
  };
}
