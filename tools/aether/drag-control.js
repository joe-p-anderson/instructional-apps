// Aether Tool: the plumbing a dragged Control shares (the micrometer drum, Interference Mode's
// mirror handle and Moving medium's wind dial). The Control supplies what a drag does; this
// wires the pointer, the keys and the lock.
//
//   dragControl({ id, label, el, target = el, get, set, keys, grab, move, release })
//     -> a v1 Control (../../framework/v1/control.js createControl), whose `target` (the
//        role="slider" element, focusable) takes the pointer and the keys.
//   grab(e)     pointerdown while neither locked nor hidden: the pointer is captured, target
//               takes focus, then grab(e) runs (the drag's start), and the default is prevented
//   move(e)     pointermove while the drag lasts
//   release()   the drag ends: pointerup, pointercancel, or the Control locking mid-drag
//   keys        { key: () => value }: a listed key, while neither locked nor hidden, set()s its
//               value and is consumed; other keys pass through
//   Locked: target is aria-disabled, out of the tab order, ignores pointer and keys; set() still
//   applies.

import { createControl } from '../../framework/v1/control.js';

export function dragControl({ id, label, el, target = el, get, set, keys = {}, grab = () => {}, move = () => {},
  release = () => {} }) {
  let dragging = false;
  const end = () => {
    if (!dragging) return;
    dragging = false;
    release();
  };

  target.addEventListener('pointerdown', (e) => {
    if (ctl.isLocked() || ctl.isHidden()) return;
    dragging = true;
    target.setPointerCapture?.(e.pointerId);
    target.focus();
    grab(e);
    e.preventDefault();
  });
  target.addEventListener('pointermove', (e) => { if (dragging) move(e); });
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);

  target.addEventListener('keydown', (e) => {
    if (ctl.isLocked() || ctl.isHidden() || !Object.hasOwn(keys, e.key)) return;
    set(keys[e.key]());
    e.preventDefault();
  });

  const ctl = createControl({
    id, label, el, get, set,
    onLock(locked) {
      if (locked) { target.setAttribute('aria-disabled', 'true'); target.tabIndex = -1; end(); }
      else { target.removeAttribute('aria-disabled'); target.tabIndex = 0; }
    },
  });
  return ctl;
}
