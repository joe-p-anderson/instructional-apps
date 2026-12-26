// Spectrometer Tool: the slider of a part that only some steps move, and whose start changes (DOM).
//
//   partSlider({ active, onLock, onHide, ...sliderOptions }) -> Control, with
//     renew(value, reset, { name })   puts the part at a new start: ↻ now goes back to `reset`, and
//                           the slider is called `name` if one is given. Silent, like mounting;
//                           everything set by a lock or a hide stays
//     sync()                call it when active() may have changed (the step did)
//   active() says whether the current step moves the part. When it doesn't, the slider is locked
//   whatever the page asked for: Standalone mode unlocks every Control and an Activity's Tasks lock
//   and unlock them, and neither can free a part out of its step. Back in its step, the page's own
//   lock holds. set() works on a locked slider, as on any Control.
//
// The kit's slider fixes its reset when it is made, so renew() makes a new one inside `el`.

import { createControl } from '../../framework/v1/control.js';
import { h, slider } from '../../framework/v1/ui-kit.js';

export function partSlider({ active, onLock, onHide, ...options }) {
  const el = h('div', { class: 'sp-part' });
  const ctl = createControl({
    id: options.id, label: options.name,
    get: () => inner.get(), set: (v) => inner.set(v),
    onLock: (locked) => { sync(); onLock?.(locked); }, onHide: (hidden) => { sync(); onHide?.(hidden); },
  });
  const isLocked = () => ctl.isLocked() || !active();
  let inner;
  function sync() {
    inner[isLocked() ? 'lock' : 'unlock']();
    inner[ctl.isHidden() ? 'hide' : 'show']();
  }
  function renew(value, reset, { name = options.name } = {}) {
    inner = slider({ ...options, name, value, reset });
    el.replaceChildren(inner.el);
    sync();
  }
  renew(options.value, options.reset ?? options.value);
  return { ...ctl, el, isLocked, renew, sync };
}
